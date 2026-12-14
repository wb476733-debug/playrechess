// GET /api/plus/status  (signed in) -> { active, plan, order }  Plus is tied to the account's email.
import { json, plusFor } from '../lib/shopify.mjs'
import { sessionUser } from '../lib/accounts.mjs'
export default async (req) => {
  let s
  try { s = await sessionUser(req) } catch (e) { console.error('session lookup failed', e.message); return json({ error: 'server_error' }, 500) }
  if (!s) return json({ error: 'signed_out' }, 401)
  const email = s.user.email
  try { return json({ email, ...(await plusFor(email)) }) }
  catch (e) {
    console.error('status failed', e.message)
    return json({ error: e.code === 'not_configured' ? 'not_configured' : 'shopify_error' }, e.code === 'not_configured' ? 503 : 502)
  }
}
export const config = { path: '/api/plus/status', method: 'GET' }
