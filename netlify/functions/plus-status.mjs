// GET /api/plus/status?email=... -> { active, plan, order }
import { json, cleanEmail, validEmail, plusFor } from '../lib/shopify.mjs'
export default async (req) => {
  const email = cleanEmail(new URL(req.url).searchParams.get('email'))
  if (!validEmail(email)) return json({ error: 'bad_email' }, 400)
  try { return json({ email, ...(await plusFor(email)) }) }
  catch (e) {
    console.error('status failed', e.message)
    return json({ error: e.code === 'not_configured' ? 'not_configured' : 'shopify_error' }, e.code === 'not_configured' ? 503 : 502)
  }
}
export const config = { path: '/api/plus/status', method: 'GET' }
