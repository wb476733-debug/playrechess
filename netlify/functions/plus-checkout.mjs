// POST /api/plus/checkout { email } -> { url }  Shopify checkout for Rechess Plus with the player's email filled in.
import { json, cfg, cleanEmail, validEmail } from '../lib/shopify.mjs'
export default async (req) => {
  let b = {}
  try { b = await req.json() } catch {}
  const email = cleanEmail(b.email)
  if (!validEmail(email)) return json({ error: 'bad_email' }, 400)
  const c = cfg()
  const url = `${c.shopUrl}/cart/${c.variantId}:1?checkout[email]=${encodeURIComponent(email)}&attributes[rechess_email]=${encodeURIComponent(email)}&ref=rechess`
  return json({ url })
}
export const config = { path: '/api/plus/checkout', method: 'POST' }
