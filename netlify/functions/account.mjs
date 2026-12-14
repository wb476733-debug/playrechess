// Rechess accounts API. All answers are JSON. Signed-in calls send "Authorization: Bearer <token>".
//   POST /api/auth/check    { email }                       -> { exists }
//   GET  /api/handle?h=     -> { ok }                         (is this username free?)
//   POST /api/auth/signup   { email, password, name, handle, m, d, y, import? } -> { token, user }
//   POST /api/auth/signin   { email, password }              -> { token, user }
//   POST /api/auth/signout  -> { ok }
//   GET  /api/me            -> { user }
//   POST /api/me/delete     -> { ok }
//   POST /api/games         { mode, lvl, me, tc, moves, why, winner, started } -> { game, rating, d, stats }
//   GET  /api/leaderboard   -> { players, total, me }
import * as A from '../lib/accounts.mjs'
const { json } = A
const body = async req => { try { return await req.json() } catch { return {} } }
const ERR = { bad_email: 400, weak_password: 400, bad_name: 400, bad_handle: 400, too_young: 400, email_taken: 409, handle_taken: 409,
  bad_login: 400, no_account: 404, wrong_password: 401, locked: 429, bad_game: 400, illegal_move: 400, result_mismatch: 400, too_fast: 429 }
const fail = r => json({ error: r.err, ...(r.left != null ? { left: r.left } : {}), ...(r.wait ? { wait: r.wait } : {}) }, ERR[r.err] || 400)

export default async (req) => {
  const p = new URL(req.url).pathname.replace(/\/+$/, ''), M = req.method
  try {
    if (p === '/api/auth/check' && M === 'POST') { const e = A.cleanEmail((await body(req)).email); if (!A.validEmail(e)) return fail({ err: 'bad_email' }); return json({ exists: await A.exists(e) }) }
    if (p === '/api/handle' && M === 'GET') { const h = (new URL(req.url).searchParams.get('h') || '').toLowerCase(); return json({ ok: await A.handleFree(h) }) }
    if (p === '/api/auth/signup' && M === 'POST') { const r = await A.signup(await body(req)); return r.err ? fail(r) : json({ token: r.token, user: A.publicUser(r.user) }) }
    if (p === '/api/auth/signin' && M === 'POST') { const r = await A.signin(await body(req)); return r.err ? fail(r) : json({ token: r.token, user: A.publicUser(r.user) }) }
    if (p === '/api/leaderboard' && M === 'GET') { const s = await A.sessionUser(req); return json(await A.leaderboard(s && s.user.handle)) }
    // everything below needs a signed-in player
    const s = await A.sessionUser(req)
    if (p === '/api/auth/signout' && M === 'POST') { await A.endSession(req); return json({ ok: true }) }
    if (!s) return json({ error: 'signed_out' }, 401)
    if (p === '/api/me' && M === 'GET') return json({ user: A.publicUser(s.user) })
    if (p === '/api/me/delete' && M === 'POST') { await A.deleteAccount(s.user, req); return json({ ok: true }) }
    if (p === '/api/games' && M === 'POST') { const r = await A.recordGame(s.user.email, await body(req)); return r.err ? fail(r) : json(r) }
    return json({ error: 'not_found' }, 404)
  } catch (e) {
    console.error('account api failed', p, e.message)
    return json({ error: e.code === 'busy' ? 'busy' : 'server_error' }, e.http || 500)
  }
}
export const config = { path: ['/api/auth/*', '/api/handle', '/api/me', '/api/me/*', '/api/games', '/api/leaderboard'] }
