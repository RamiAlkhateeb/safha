// A Supabase project that does not exist, answered inside the tests. Its rows keep the table's rule: a change is saved
// only over the revision it names. Share one between pages to have two devices with one account.
import type { BrowserContext, Page, Route } from '@playwright/test'

const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString('base64url')
const CORS = { 'access-control-allow-origin': '*', 'access-control-allow-headers': '*', 'access-control-allow-methods': '*' }
const json = (route: Route, status: number, body: unknown) => route.fulfill({ status, contentType: 'application/json', headers: CORS, body: JSON.stringify(body) })

export class FakeProject {
  rows: Record<string, { rev: number; data: Record<string, unknown> }> = {}
  calls: string[] = []
  bodies: Record<string, Record<string, unknown>> = {}
  user = { id: '11111111-1111-4111-8111-111111111111', aud: 'authenticated', role: 'authenticated', email: 'reader@example.com', app_metadata: {}, user_metadata: { name: 'ليلى' } as Record<string, unknown>, created_at: '2026-01-01T00:00:00Z' }

  session() {
    const exp = Math.floor(Date.now() / 1000) + 3600
    return { access_token: `${b64({ alg: 'HS256', typ: 'JWT' })}.${b64({ sub: this.user.id, exp, role: 'authenticated' })}.c2ln`, token_type: 'bearer', expires_in: 3600, expires_at: exp, refresh_token: 'fake', user: this.user }
  }

  on(target: Page | BrowserContext) {
    return target.route('https://fake-project.supabase.co/**', (route) => this.answer(route))
  }

  private answer(route: Route) {
    const req = route.request()
    const url = new URL(req.url())
    const path = url.pathname.replace(/^\/(auth|rest)\/v1\//, '')
    const method = req.method()
    if (method === 'OPTIONS') return route.fulfill({ status: 204, headers: CORS })
    const body = (method === 'GET' ? {} : (req.postDataJSON() ?? {})) as Record<string, unknown>
    this.calls.push(`${method} ${path}${url.search.includes('scope=') ? url.search : ''}`)
    this.bodies[path] = body
    if (path === 'safha_state') return this.table(route, url, method, body)
    if (path === 'signup') {
      if (body.email === 'taken@example.com') return json(route, 422, { code: 'user_already_exists', error_code: 'user_already_exists', msg: 'User already registered' })
      this.user = { ...this.user, email: body.email as string, user_metadata: body.data as Record<string, unknown> }
      return json(route, 200, this.session())
    }
    if (path === 'token') return body.password === 'right-pass-1' ? json(route, 200, this.session()) : json(route, 400, { code: 'invalid_credentials', error_code: 'invalid_credentials', msg: 'Invalid login credentials' })
    if (path === 'user') {
      if (method === 'PUT' && body.data) this.user = { ...this.user, user_metadata: body.data as Record<string, unknown> }
      return json(route, 200, this.user)
    }
    if (path === 'recover') return json(route, 200, {})
    if (path === 'logout' || path === 'rpc/delete_my_account') return route.fulfill({ status: 204, headers: CORS })
    return json(route, 404, { message: `not faked: ${path}` })
  }

  private table(route: Route, url: URL, method: string, body: Record<string, unknown>) {
    const eq = (name: string) => url.searchParams.get(name)?.replace(/^eq\./, '')
    if (method === 'GET') return json(route, 200, Object.entries(this.rows).map(([key, r]) => ({ key, ...r })))
    if (method === 'POST') {
      const key = body.key as string
      if (this.rows[key]) return json(route, 409, { code: '23505', message: 'duplicate key' })
      this.rows[key] = { rev: 1, data: body.data as Record<string, unknown> }
      return json(route, 201, [{ rev: 1 }])
    }
    const row = this.rows[eq('key')!]
    if (!row || String(row.rev) !== eq('rev')) return json(route, 200, [])
    row.rev++
    row.data = body.data as Record<string, unknown>
    return json(route, 200, [{ rev: row.rev }])
  }
}
