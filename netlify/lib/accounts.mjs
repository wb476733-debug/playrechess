// Rechess accounts, sessions, game results and the shared leaderboard.
// Everything is kept in Netlify Blobs (store "rechess"), so there is no database or extra service to pay for.
//   users/<email>      -> account: password hash, profile, rating, stats, last 60 games
//   handles/<handle>   -> { email }  (keeps usernames unique)
//   sessions/<sha256>  -> { email, exp }  (the browser holds the token, the server only its hash)
//   board              -> { players: { <handle>: { name, rating, w, l, d, n, t } } }
import { getStore } from '@netlify/blobs'
import crypto from 'node:crypto'
import { promisify } from 'node:util'
import { newGame, legal, make, posKey, status } from './engine.mjs'

const scrypt = promisify(crypto.scrypt)
export const json = (body, status = 200) => Response.json(body, { status, headers: { 'cache-control': 'no-store' } })
export const cleanEmail = e => (typeof e === 'string' ? e.trim().toLowerCase() : '')
export const validEmail = e => typeof e === 'string' && e.length <= 254 && /^[^@\s"]{1,64}@[^@\s"]+\.[^@\s"]{2,}$/.test(e)
export const HANDLE_RE = /^[a-z0-9._]{3,20}$/
const RESERVED = new Set(['kite', 'admin', 'support', 'help', 'team', 'official', 'rechess', 'chessit', 'moderator', 'staff'])
const SESSION_DAYS = 60
export const BOTS = [400, 800, 1300, 1800] // bot ratings by level, same as LV in the page
export const START_RATING = 800

let storeOverride = null
export const setStore = s => { storeOverride = s } // tests only
const db = () => storeOverride || getStore({ name: 'rechess', consistency: 'strong' })

// Read-modify-write with a conditional write, so two requests at once can't overwrite each other.
async function update(key, fn, tries = 6) {
  const s = db()
  for (let i = 0; i < tries; i++) {
    const cur = await s.getWithMetadata(key, { type: 'json' })
    const next = await fn(cur ? cur.data : null)
    if (next === undefined) return cur ? cur.data : null
    const r = await s.setJSON(key, next, cur ? { onlyIfMatch: cur.etag } : { onlyIfNew: true })
    if (r.modified !== false) return next
    await new Promise(r => setTimeout(r, 20 + Math.random() * 60))
  }
  throw Object.assign(new Error('busy, try again'), { http: 409, code: 'busy' })
}

/* ---------- passwords ---------- */
export const pwOk = p => typeof p === 'string' && p.length >= 8 && p.length <= 200 && /\d/.test(p) && /[a-z]/.test(p) && /[A-Z]/.test(p)
async function hashPw(pw, salt = crypto.randomBytes(16).toString('hex')) {
  const h = await scrypt(pw.normalize('NFKC'), salt, 32, { N: 16384, r: 8, p: 1 })
  return `scrypt$16384$${salt}$${h.toString('hex')}`
}
async function checkPw(pw, stored) {
  const [, , salt, hex] = String(stored).split('$')
  if (!salt || !hex) return false
  const again = (await hashPw(pw, salt)).split('$')[3]
  return crypto.timingSafeEqual(Buffer.from(again, 'hex'), Buffer.from(hex, 'hex'))
}

/* ---------- sessions ---------- */
const sha = t => crypto.createHash('sha256').update(t).digest('hex')
async function newSession(email) {
  const token = crypto.randomBytes(32).toString('base64url')
  await db().setJSON('sessions/' + sha(token), { email, exp: Date.now() + SESSION_DAYS * 864e5 })
  return token
}
export const tokenOf = req => (req.headers.get('authorization') || '').replace(/^Bearer\s+/i, '').trim()
export async function sessionUser(req) {
  const t = tokenOf(req)
  if (!t || t.length > 100) return null
  const s = await db().get('sessions/' + sha(t), { type: 'json' })
  if (!s || s.exp < Date.now()) return null
  const u = await db().get('users/' + s.email, { type: 'json' })
  return u ? { user: u, token: t } : null
}
export async function endSession(req) { const t = tokenOf(req); if (t) await db().delete('sessions/' + sha(t)) }

/* ---------- profile ---------- */
const clip = (v, n) => (typeof v === 'string' ? v.replace(/\s+/g, ' ').trim().slice(0, n) : '')
const ageOf = (y, m, d) => { const n = new Date(); let a = n.getFullYear() - y; if (n < new Date(n.getFullYear(), m, d)) a--; return a }
// What the page gets back about its own account (never the password hash).
export const publicUser = u => ({
  email: u.email, name: u.name, handle: u.handle, bio: u.bio || '', m: u.m, d: u.d, y: u.y, created: u.created,
  rating: u.rating, stats: u.stats, games: u.games || [],
})

export async function handleFree(h) {
  if (!HANDLE_RE.test(h) || RESERVED.has(h)) return false
  return !(await db().get('handles/' + h, { type: 'json' }))
}
async function claimHandle(h, email) {
  const r = await db().setJSON('handles/' + h, { email }, { onlyIfNew: true })
  return r.modified !== false
}

export async function exists(email) { return !!(await db().get('users/' + email, { type: 'json' })) }

// Imported data from an account that used to live only in this browser. Capped, since the browser can be edited.
function cleanImport(imp) {
  if (!imp || typeof imp !== 'object') return null
  const games = (Array.isArray(imp.games) ? imp.games : []).slice(0, 60).map(g => ({
    mode: g.mode === 'bot' ? 'bot' : 'pass', lvl: Math.max(0, Math.min(3, g.lvl | 0)), me: g.me === 'b' ? 'b' : 'w',
    r: ['w', 'l', 'd', 'b'].includes(g.r) ? g.r : 'd', why: clip(g.why, 30), n: Math.max(0, Math.min(1000, g.n | 0)),
    t: Number.isFinite(g.t) ? Math.min(g.t, Date.now()) : Date.now(), tc: Math.max(0, Math.min(3600, g.tc | 0)), d: Math.max(-40, Math.min(40, g.d | 0)), imported: true,
  }))
  const rating = Math.max(100, Math.min(1200, Math.round(Number(imp.rating) || START_RATING)))
  return { games, rating }
}

export async function signup(b) {
  const email = cleanEmail(b.email), handle = clip(b.handle, 20).toLowerCase(), name = clip(b.name, 60)
  const m = b.m | 0, d = b.d | 0, y = b.y | 0
  if (!validEmail(email)) return { err: 'bad_email' }
  if (!pwOk(b.password)) return { err: 'weak_password' }
  if (!name) return { err: 'bad_name' }
  if (!HANDLE_RE.test(handle) || RESERVED.has(handle)) return { err: 'bad_handle' }
  if (!(m >= 0 && m <= 11 && d >= 1 && d <= 31 && y > 1900) || ageOf(y, m, d) < 13) return { err: 'too_young' }
  if (await exists(email)) return { err: 'email_taken' }
  if (!(await claimHandle(handle, email))) return { err: 'handle_taken' }
  const imp = cleanImport(b.import)
  const games = imp ? imp.games : []
  const bot = games.filter(g => g.mode === 'bot')
  const user = {
    email, name, handle, bio: '', m, d, y, created: Number.isFinite(b.created) && b.created < Date.now() ? b.created : Date.now(),
    pw: await hashPw(b.password), rating: imp ? imp.rating : START_RATING,
    stats: { w: bot.filter(g => g.r === 'w').length, l: bot.filter(g => g.r === 'l').length, d: bot.filter(g => g.r === 'd').length, n: games.length },
    games, recent: [], fails: 0, lockUntil: 0,
  }
  const r = await db().setJSON('users/' + email, user, { onlyIfNew: true })
  if (r.modified === false) { await db().delete('handles/' + handle); return { err: 'email_taken' } }
  if (user.stats.w + user.stats.l + user.stats.d > 0) await putBoard(user)
  return { user, token: await newSession(email) }
}

export async function signin(b) {
  const email = cleanEmail(b.email)
  if (!validEmail(email) || typeof b.password !== 'string') return { err: 'bad_login' }
  const u = await db().get('users/' + email, { type: 'json' })
  if (!u) return { err: 'no_account' }
  if (u.lockUntil > Date.now()) return { err: 'locked', wait: Math.ceil((u.lockUntil - Date.now()) / 1000) }
  const ok = await checkPw(b.password, u.pw)
  if (!ok) {
    const after = await update('users/' + email, x => { if (!x) return; x.fails = (x.fails | 0) + 1; if (x.fails >= 5) { x.fails = 0; x.lockUntil = Date.now() + 30000 }; return x })
    if (after && after.lockUntil > Date.now()) return { err: 'locked', wait: Math.ceil((after.lockUntil - Date.now()) / 1000) }
    return { err: 'wrong_password', left: 5 - (after ? after.fails : 0) }
  }
  if (u.fails) await update('users/' + email, x => { if (!x) return; x.fails = 0; return x })
  return { user: u, token: await newSession(email) }
}

export async function deleteAccount(u, req) {
  await db().delete('users/' + u.email)
  await db().delete('handles/' + u.handle)
  await update('board', b => { if (!b || !b.players || !b.players[u.handle]) return; delete b.players[u.handle]; return b })
  await endSession(req)
}

/* ---------- games, rating, leaderboard ---------- */
const WHYS = new Set(['checkmate', 'stalemate', 'repetition', 'insufficient material', 'the 50-move rule', 'resignation', 'timeout'])
// Replays the moves with the real chess rules and works out how the game ended.
export function checkGame(g) {
  if (!g || !Array.isArray(g.moves) || g.moves.length > 1200) return { err: 'bad_game' }
  const s = newGame(); s.keys = [posKey(s)]
  for (const mv of g.moves) {
    if (!Array.isArray(mv)) return { err: 'bad_game' }
    const m = legal(s).find(x => x.f === mv[0] && x.t === mv[1] && (x.promo || '') === (mv[2] || ''))
    if (!m) return { err: 'illegal_move' }
    make(s, m); s.keys.push(posKey(s))
  }
  const st = status(s), why = g.why
  if (!WHYS.has(why)) return { err: 'bad_game' }
  if (st.over) { if (st.why !== why) return { err: 'result_mismatch' }; return { winner: st.winner, why } }
  if (why === 'resignation') { const w = g.winner === 'w' || g.winner === 'b' ? g.winner : null; return w ? { winner: w, why } : { err: 'bad_game' } }
  if (why === 'timeout' && (g.tc | 0) > 0) {
    // The side to move ran out of time. The other side wins, unless it has only its king left and can't checkmate: then it's a draw.
    const o = s.turn === 'w' ? 'b' : 'w'
    const bare = !s.b.some(p => p && p.toUpperCase() !== 'K' && (p === p.toUpperCase()) === (o === 'w'))
    if (bare) return { winner: null, why }
    if (g.winner === o) return { winner: o, why }
  }
  return { err: 'result_mismatch' }
}
export const eloDelta = (R0, botR, sc) => Math.round(32 * (sc - 1 / (1 + Math.pow(10, (botR - R0) / 400))))

export async function recordGame(email, g) {
  const res = checkGame(g)
  if (res.err) return res
  const mode = g.mode === 'bot' ? 'bot' : 'pass', lvl = Math.max(0, Math.min(3, g.lvl | 0)), me = g.me === 'b' ? 'b' : 'w'
  // In a bot game only the player can resign; the bot never does.
  if (mode === 'bot' && res.why === 'resignation' && res.winner === me) return { err: 'result_mismatch' }
  const key = crypto.createHash('sha256').update(JSON.stringify([g.moves, g.started | 0])).digest('hex').slice(0, 24)
  let out = null
  let u = await update('users/' + email, x => {
    if (!x) return
    x.recent = x.recent || []
    if (x.recent.includes(key)) { out = { dup: true }; return }
    if (mode === 'bot' && x.lastRated && Date.now() - x.lastRated < 8000) { out = { err: 'too_fast' }; return }
    x.stats = x.stats || { w: 0, l: 0, d: 0, n: 0 }
    const r = mode === 'bot' ? (!res.winner ? 'd' : res.winner === me ? 'w' : 'l') : (!res.winner ? 'd' : res.winner)
    let d = 0
    if (mode === 'bot') {
      // Hard and Master need Plus, checked when the game is played; the server only rates real, legal games.
      const R0 = x.rating ?? START_RATING, sc = r === 'w' ? 1 : r === 'd' ? 0.5 : 0
      d = eloDelta(R0, BOTS[lvl], sc); x.rating = Math.max(100, R0 + d)
      x.stats[r] = (x.stats[r] | 0) + 1; x.lastRated = Date.now()
    }
    x.stats.n = (x.stats.n | 0) + 1
    const entry = { mode, lvl, me, r, why: res.why, n: g.moves.length, t: Date.now(), tc: Math.max(0, Math.min(3600, g.tc | 0)), d }
    x.games = [entry, ...(x.games || [])].slice(0, 60)
    x.recent = [key, ...x.recent].slice(0, 100)
    out = { game: entry, rating: x.rating, d, stats: x.stats }
    return x
  })
  if (!u) return { err: 'no_account' }
  if (out.err) return out
  if (out.dup) return { dup: true, rating: u.rating, stats: u.stats, games: u.games }
  if (mode === 'bot') await putBoard(u)
  return out
}

async function putBoard(u) {
  await update('board', b => {
    b = b && b.players ? b : { players: {} }
    b.players[u.handle] = { name: u.name, rating: u.rating, w: u.stats.w | 0, l: u.stats.l | 0, d: u.stats.d | 0, t: Date.now() }
    return b
  })
}

export async function leaderboard(handle, limit = 50) {
  const b = await db().get('board', { type: 'json' })
  const all = Object.entries((b && b.players) || {}).map(([h, p]) => ({ handle: h, ...p, games: p.w + p.l + p.d }))
    .filter(p => p.games > 0)
    .sort((a, c) => c.rating - a.rating || c.w - a.w || a.t - c.t)
  all.forEach((p, i) => { p.rank = i + 1; delete p.t })
  return { players: all.slice(0, limit), total: all.length, me: handle ? all.find(p => p.handle === handle) || null : null }
}
