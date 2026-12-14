// POST /api/plus/checkout  (signed in) -> { url }  Shopify checkout for Rechess Plus with the account's email filled in.
import { json, cfg } from '../lib/shopify.mjs'
import { sessionUser } from '../lib/accounts.mjs'
export default async (req) => {
  let s
  try { s = await sessionUser(req) } catch (e) { console.error('session lookup failed', e.message); return json({ error: 'server_error' }, 500) }
  if (!s) return json({ error: 'signed_out' }, 401)
  const email = s.user.email, c = cfg()
  const url = `${c.shopUrl}/cart/${c.variantId}:1?checkout[email]=${encodeURIComponent(email)}&attributes[rechess_email]=${encodeURIComponent(email)}&ref=rechess`
  return json({ url })
}
export const config = { path: '/api/plus/checkout', method: 'POST' }
