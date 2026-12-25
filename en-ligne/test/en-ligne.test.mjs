// Le programme en ligne, avec une base d'essai et un faux Google. Lancer : npm test
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { after, before, beforeEach, test } from 'node:test'
import { build } from 'esbuild'
import { convertV4MiniflareOptions, Miniflare, Response } from 'miniflare'

const SITE = 'https://fiches.test'
const PAPA = 'papa@example.com'
const MAMAN = 'maman@example.com'
const AUTRE = 'autre@example.com'

let miniflare
let db
// Ce que le faux Google répond, et ce qu'on lui a demandé
let identity
let asked

const encode = (value) => Buffer.from(JSON.stringify(value)).toString('base64url')

before(async () => {
  const { outputFiles: [bundle] } = await build({
    entryPoints: [new URL('../src/index.ts', import.meta.url).pathname], bundle: true, format: 'esm', write: false,
  })
  miniflare = new Miniflare(convertV4MiniflareOptions({
    modules: true,
    script: bundle.text,
    compatibilityDate: '2026-12-01',
    d1Databases: ['DB'],
    bindings: { GOOGLE_CLIENT_ID: 'client-id', GOOGLE_CLIENT_SECRET: 'client-secret' },
    outboundService: async (request) => {
      assert.equal(request.url, 'https://oauth2.googleapis.com/token')
      asked = new URLSearchParams(await request.text())
      return Response.json({ id_token: `x.${encode(identity)}.x` })
    },
  }))
  db = await miniflare.getD1Database('DB')
  const sql = readFileSync(new URL('../migrations/0001_spaces.sql', import.meta.url), 'utf8').replace(/--.*$/gm, '')
  for (const statement of sql.split(';').filter((part) => part.trim())) await db.prepare(statement).run()
})
after(() => miniflare.dispose())

beforeEach(async () => {
  for (const table of ['settings', 'sessions', 'links', 'accounts', 'spaces']) await db.prepare(`DELETE FROM ${table}`).run()
  await db.prepare("INSERT INTO spaces (id) VALUES ('parents'), ('autre')").run()
  await db.prepare('INSERT INTO accounts (email, space_id) VALUES (?, ?), (?, ?), (?, ?)').bind(PAPA, 'parents', MAMAN, 'parents', AUTRE, 'autre').run()
})

const cookiesOf = (response) => response.headers.getSetCookie().filter((cookie) => !cookie.includes('Max-Age=0'))
const fetchSite = (path, options) => miniflare.dispatchFetch(SITE + path, { redirect: 'manual', ...options })

async function signIn(email, changes = {}, { state: forcedState } = {}) {
  const start = await fetchSite('/api/login')
  const google = new URL(start.headers.get('Location'))
  identity = {
    iss: 'https://accounts.google.com', aud: 'client-id', exp: Date.now() / 1000 + 600,
    nonce: google.searchParams.get('nonce'), sub: `google-${email}`, email, email_verified: true, ...changes,
  }
  const state = forcedState ?? google.searchParams.get('state')
  const back = await fetchSite(`/api/login/callback?code=abc&state=${state}`, { headers: { Cookie: cookiesOf(start)[0].split(';')[0] } })
  const session = cookiesOf(back).find((cookie) => cookie.startsWith('__Host-session='))
  return { google, location: back.headers.get('Location'), session, cookie: session?.split(';')[0] }
}

async function post(path, body, cookie, headers = {}) {
  const response = await fetchSite(path, {
    method: 'POST',
    headers: { 'Origin': SITE, 'Content-Type': 'application/json', ...(cookie && { Cookie: cookie }), ...headers },
    body: typeof body === 'string' ? body : JSON.stringify(body ?? {}),
  })
  return { status: response.status, response, ...await response.json() }
}

test('une adresse autorisée entre, et reste connectée', async () => {
  const { google, location, session, cookie } = await signIn(PAPA)
  assert.equal(google.origin + google.pathname, 'https://accounts.google.com/o/oauth2/v2/auth')
  assert.equal(google.searchParams.get('redirect_uri'), `${SITE}/api/login/callback`)
  assert.equal(asked.get('client_secret'), 'client-secret')
  assert.ok(asked.get('code_verifier'))
  assert.equal(location, '/')
  assert.match(session, /HttpOnly; Secure; SameSite=Lax/)
  const loaded = await post('/api/load-data', {}, cookie)
  assert.deepEqual(loaded.account, { email: PAPA, space: 'parents' })
})

test('les autres restent dehors', async () => {
  for (const [name, email, changes] of [
    ['inconnu', 'inconnu@example.com', {}],
    ['adresse non vérifiée par Google', PAPA, { email_verified: false }],
  ]) {
    const { location, session } = await signIn(email, changes)
    assert.equal(location, '/?connexion=refusee', name)
    assert.equal(session, undefined, name)
  }
  for (const [name, changes, options] of [
    ['autre application', { aud: 'autre' }],
    ['autre émetteur', { iss: 'https://evil.test' }],
    ['identité périmée', { exp: 1 }],
    ['identité rejouée', { nonce: 'vieux' }],
    ['retour non demandé', {}, { state: 'faux' }],
  ]) {
    const { location, session } = await signIn(PAPA, changes, options)
    assert.equal(location, '/?connexion=echec', name)
    assert.equal(session, undefined, name)
  }
})

test("une adresse déjà liée à un compte Google n'accepte pas un autre compte", async () => {
  await signIn(PAPA)
  assert.equal((await signIn(PAPA, { sub: 'quelqu-un-d-autre' })).location, '/?connexion=refusee')
  assert.equal((await signIn(PAPA)).location, '/')
})

test('un lien personnel marche une fois, sans Google', async () => {
  const addLink = (token, expiresIn) => db.prepare('INSERT INTO links VALUES (?, ?, unixepoch() + ?)')
    .bind(createHash('sha256').update(token).digest('base64url'), MAMAN, expiresIn).run()
  await addLink('bon', 60)
  await addLink('perime', -1)
  for (const token of ['faux', 'perime', '', null, 3]) assert.equal((await post('/api/login/link', { token })).status, 400, String(token))
  assert.equal((await post('/api/login/link', { token: 'bon' }, null, { Origin: 'https://evil.test' })).status, 403)

  const { response } = await post('/api/login/link', { token: 'bon' })
  const cookie = cookiesOf(response)[0].split(';')[0]
  assert.deepEqual((await post('/api/load-data', {}, cookie)).account, { email: MAMAN, space: 'parents' })
  assert.equal((await post('/api/login/link', { token: 'bon' })).status, 400)
})

test('rien ne sort sans connexion, ni pour un autre site', async () => {
  assert.equal((await post('/api/load-data')).status, 401)
  assert.equal((await post('/api/save-data', { settings: { a: {} } })).status, 401)
  assert.equal((await post('/api/load-data', {}, '__Host-session=devine')).needsSignIn, true)
  const { cookie } = await signIn(PAPA)
  assert.equal((await post('/api/load-data', {}, cookie, { Origin: 'https://evil.test' })).status, 403)
  assert.equal((await post('/api/load-data', {}, cookie, { 'Content-Type': 'text/plain' })).status, 403)
  assert.equal((await fetchSite('/api/load-data', { headers: { Cookie: cookie } })).status, 403)
})

const at = (second, value) => ({ value, updatedAt: `2026-12-25T10:00:${String(second).padStart(2, '0')}.000Z` })

test('papa et maman partagent, les autres non', async () => {
  const [papa, maman, autre] = [await signIn(PAPA), await signIn(MAMAN), await signIn(AUTRE)]
  await post('/api/save-data', { settings: { 'note/r1/stars': at(0, 5) } }, papa.cookie)
  await post('/api/save-data', { settings: { 'checked/ail': at(0, true) } }, maman.cookie)
  const seen = await post('/api/load-data', {}, maman.cookie)
  assert.equal(seen.settings['note/r1/stars'].value, 5)
  assert.equal((await post('/api/load-data', {}, papa.cookie)).settings['checked/ail'].value, true)
  assert.deepEqual((await post('/api/load-data', {}, autre.cookie)).settings, {})

  assert.equal((await post('/api/load-data', { version: seen.version }, maman.cookie)).isUnchanged, true)
  await post('/api/save-data', { settings: { 'note/r1/stars': at(1, 1) } }, papa.cookie)
  assert.equal((await post('/api/load-data', { version: seen.version }, maman.cookie)).settings['note/r1/stars'].value, 1)
})

test("un mot écrit sans réseau arrive, même si l'autre a noté la recette entre-temps", async () => {
  const [papa, maman] = [await signIn(PAPA), await signIn(MAMAN)]
  await post('/api/save-data', { settings: { 'note/r1/stars': at(30, 5) } }, papa.cookie)
  await post('/api/save-data', { settings: { 'note/r1/comment': at(10, 'moins de sel') } }, maman.cookie)
  const { settings } = await post('/api/load-data', {}, papa.cookie)
  assert.deepEqual([settings['note/r1/stars'].value, settings['note/r1/comment'].value], [5, 'moins de sel'])
})

test("un vieux changement n'écrase rien, une page restée sur un autre espace non plus", async () => {
  const { cookie } = await signIn(PAPA)
  await post('/api/save-data', { settings: { 'note/r1/comment': at(5, 'neuf') } }, cookie)
  await post('/api/save-data', { settings: { 'note/r1/comment': at(4, 'vieux') } }, cookie)
  assert.equal((await post('/api/save-data', { space: 'autre', settings: { 'note/r1/comment': at(9, 'intrus') } }, cookie)).status, 401)
  assert.equal((await post('/api/load-data', {}, cookie)).settings['note/r1/comment'].value, 'neuf')
})

test('toutes les notes de papa passent en une fois', async () => {
  const { cookie } = await signIn(PAPA)
  const settings = Object.fromEntries(Array.from({ length: 1500 }, (_, index) => [`note/r${index}/comment`, at(0, `l'ail « ${index} »`)]))
  assert.equal((await post('/api/save-data', { settings }, cookie)).ok, true)
  assert.deepEqual((await post('/api/load-data', {}, cookie)).settings, settings)
})

test('une demande abîmée est refusée sans rien changer', async () => {
  const { cookie } = await signIn(PAPA)
  for (const body of ['[1', '[]', '{}', '{"settings":3}', '{"settings":{"a":3}}']) assert.equal((await post('/api/save-data', body, cookie)).status, 400, body)
})

test('se déconnecter ferme la session, retirer un compte aussi', async () => {
  const [papa, maman] = [await signIn(PAPA), await signIn(MAMAN)]
  const { response } = await post('/api/logout', {}, papa.cookie)
  assert.match(response.headers.get('Set-Cookie'), /Max-Age=0/)
  assert.equal((await post('/api/load-data', {}, papa.cookie)).status, 401)
  await db.prepare('DELETE FROM accounts WHERE email = ?').bind(MAMAN).run()
  assert.equal((await post('/api/load-data', {}, maman.cookie)).status, 401)
})
