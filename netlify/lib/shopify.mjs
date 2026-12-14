// Rechess Plus sold as a one-time unlock on the Shopify store. No npm dependency.
// Needs either SHOPIFY_CLIENT_ID + SHOPIFY_CLIENT_SECRET (an app made in Shopify's Dev Dashboard with read_orders,
// installed on the store; tokens come from the client credentials grant and last 24 hours) or an older
// SHOPIFY_ADMIN_TOKEN from a legacy admin-created custom app.
const env = k => (globalThis.Netlify?.env?.get?.(k)) ?? process.env[k]
export const cfg = () => ({
  shopUrl: env('SHOPIFY_SHOP_URL') || 'https://www.cozydecor.org',
  adminDomain: env('SHOPIFY_ADMIN_DOMAIN') || 'dt40-017ay8-kp.myshopify.com',
  adminBase: env('SHOPIFY_ADMIN_BASE') || null, // override only for local tests
  variantId: env('SHOPIFY_PLUS_VARIANT_ID') || '68477561045246',
  productId: env('SHOPIFY_PLUS_PRODUCT_ID') || '15604572291326',
  token: env('SHOPIFY_ADMIN_TOKEN'),
  clientId: env('SHOPIFY_CLIENT_ID'),
  clientSecret: env('SHOPIFY_CLIENT_SECRET'),
})
export const json = (body, status = 200) => Response.json(body, { status, headers: { 'cache-control': 'no-store' } })
export const cleanEmail = e => (typeof e === 'string' ? e.trim().toLowerCase() : '')
export const validEmail = e => /^[^@\s"]{1,64}@[^@\s"]+\.[^@\s"]{2,}$/.test(e) && e.length <= 254

let cached = null // { key, token, until } kept while the function instance stays warm
async function accessToken(c, base, fresh) {
  if (c.token) return c.token
  if (!c.clientId || !c.clientSecret) throw Object.assign(new Error('Shopify key not set up yet'), { code: 'not_configured' })
  const key = c.clientId + '|' + base
  if (!fresh && cached && cached.key === key && cached.until > Date.now()) return cached.token
  const res = await fetch(`${base}/admin/oauth/access_token`, {
    method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ grant_type: 'client_credentials', client_id: c.clientId, client_secret: c.clientSecret }),
  })
  const d = await res.json().catch(() => ({}))
  if (!res.ok || !d.access_token) throw Object.assign(new Error('Shopify token error ' + res.status + ' ' + (d.error || '')), { status: res.status })
  cached = { key, token: d.access_token, until: Date.now() + Math.max(60, (d.expires_in || 86399) - 300) * 1000 }
  return cached.token
}

export async function admin(query, variables) {
  const c = cfg()
  const base = c.adminBase || `https://${c.adminDomain}`
  for (let attempt = 0; ; attempt++) {
    const token = await accessToken(c, base, attempt > 0)
    const res = await fetch(`${base}/admin/api/2026-10/graphql.json`, {
      method: 'POST', headers: { 'content-type': 'application/json', 'x-shopify-access-token': token },
      body: JSON.stringify({ query, variables }),
    })
    if (res.status === 401 && !c.token && attempt === 0) continue // token expired early: get a fresh one once
    const data = await res.json().catch(() => ({}))
    if (!res.ok || data.errors) throw Object.assign(new Error('Shopify error ' + res.status + ' ' + JSON.stringify(data.errors || '')), { status: res.status })
    return data.data
  }
}

const PAID = new Set(['PAID', 'PARTIALLY_REFUNDED'])
// Plus is on when this email has a paid, not cancelled, not fully refunded order that still holds the Plus product.
export async function plusFor(email) {
  const c = cfg(), pid = `gid://shopify/Product/${c.productId}`
  const d = await admin(`query($q:String!){orders(first:50,query:$q,sortKey:CREATED_AT,reverse:true){nodes{id name email createdAt cancelledAt displayFinancialStatus lineItems(first:30){nodes{currentQuantity product{id}}}}}}`,
    { q: `email:"${email}"` })
  const hit = (d.orders?.nodes || []).find(o => cleanEmail(o.email) === email && !o.cancelledAt && PAID.has(o.displayFinancialStatus)
    && o.lineItems.nodes.some(li => li.product?.id === pid && li.currentQuantity > 0))
  return hit ? { active: true, plan: 'life', order: hit.name, since: Date.parse(hit.createdAt) } : { active: false }
}
