// Le programme en ligne, avec une base d'essai et un faux Google. Lancer : npm test
import assert from 'node:assert/strict'
import { createHash } from 'node:crypto'
import { readdirSync, readFileSync } from 'node:fs'
import { after, before, beforeEach, test } from 'node:test'
import { build } from 'esbuild'
import { convertV4MiniflareOptions, Miniflare, Response } from 'miniflare'

const SITE = 'https://fiches.test'
const PAPA = 'papa@example.com'
const MAMAN = 'maman@example.com'
const AUTRE = 'autre@example.com'
const RECIPE_PAGE = 'https://www.hellofresh.fr/recipes/soupe-1'
const PAGE_TEXT = '<script>recette</script>'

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
      if (request.url === RECIPE_PAGE) return new Response(PAGE_TEXT, { headers: { 'Content-Type': 'text/html' } })
      if (request.url.endsWith('/recipes/disparue')) return new Response('', { status: 404 })
      if (request.url.endsWith('/recipes/ailleurs')) return new Response(null, { status: 302, headers: { Location: 'https://evil.test/recipes/x' } })
      if (request.url.startsWith('https://evil.test')) return new Response('piège')
      assert.equal(request.url, 'https://oauth2.googleapis.com/token')
      asked = new URLSearchParams(await request.text())
      return Response.json({ id_token: `x.${encode(identity)}.x` })
    },
  }))
  db = await miniflare.getD1Database('DB')
  const folder = new URL('../migrations/', import.meta.url)
  const sql = readdirSync(folder).sort().map((name) => readFileSync(new URL(name, folder), 'utf8')).join('\n').replace(/--.*$/gm, '')
  for (const statement of sql.split(';').filter((part) => part.trim())) await db.prepare(statement).run()
})
after(() => miniflare.dispose())

beforeEach(async () => {
  for (const table of ['recipes', 'settings', 'sessions', 'links', 'accounts', 'spaces']) await db.prepare(`DELETE FROM ${table}`).run()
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

const keyOf = (password) => createHash('sha256').update(password).digest('base64url')
const addLink = (token, email, expiresIn = 60) => db.prepare('INSERT INTO links VALUES (?, ?, unixepoch() + ?)').bind(keyOf(token), email, expiresIn).run()
const choose = (token, email, password) => post('/api/login/choose-password', { token, email, key: keyOf(password) })
const enter = (email, password) => post('/api/login/password', { email, key: keyOf(password) })
const cookieOf = ({ response }) => cookiesOf(response)[0]?.split(';')[0]

test('un lien sert une fois à choisir son mot de passe, sans Google', async () => {
  await addLink('bon', MAMAN)
  await addLink('perime', MAMAN, -1)
  for (const token of ['faux', 'perime', '', null, 3]) assert.equal((await choose(token, MAMAN, 'secret')).status, 400, String(token))
  // Une erreur d'adresse n'use pas le lien, et le lien de maman ne change pas le mot de passe de papa
  assert.equal((await choose('bon', PAPA, 'secret')).status, 400)
  assert.equal((await post('/api/login/choose-password', { token: 'bon', email: MAMAN, key: 'court' })).status, 400)

  const cookie = cookieOf(await choose('bon', ' Maman@Example.com ', 'secret'))
  assert.deepEqual((await post('/api/load-data', {}, cookie)).account, { email: MAMAN, space: 'parents' })
  assert.equal((await choose('bon', MAMAN, 'autre')).status, 400)
  assert.equal((await db.prepare('SELECT password_hash FROM accounts WHERE email = ?').bind(MAMAN).first('password_hash')), keyOf(keyOf('secret')))
})

test("on entre avec son adresse et son mot de passe, sur autant d'appareils qu'on veut", async () => {
  await addLink('bon', MAMAN)
  await choose('bon', MAMAN, 'secret')
  for (const email of [MAMAN, 'MAMAN@example.com']) {
    assert.equal((await post('/api/load-data', {}, cookieOf(await enter(email, 'secret')))).account.email, MAMAN)
  }
  const wrong = await enter(MAMAN, 'faux')
  const unknown = await enter('inconnu@example.com', 'secret')
  const withoutPassword = await enter(PAPA, 'secret')
  assert.deepEqual([wrong.status, wrong.error, cookieOf(wrong)], [400, 'Adresse ou mot de passe incorrect.', undefined])
  assert.deepEqual([unknown.error, withoutPassword.error], [wrong.error, wrong.error])
  for (const body of [{}, { email: MAMAN }, { email: 3, key: keyOf('secret') }, { email: MAMAN, key: null }]) assert.equal((await post('/api/login/password', body)).status, 400)
  assert.equal((await post('/api/login/password', { email: MAMAN, key: keyOf('secret') }, null, { Origin: 'https://evil.test' })).status, 403)
})

const create = (email, password) => post('/api/login/create-account', { email, key: keyOf(password) })

test('une adresse autorisée crée son compte une seule fois, les autres non', async () => {
  const created = await create(' Maman@Example.com', 'secret')
  assert.deepEqual((await post('/api/load-data', {}, cookieOf(created))).account, { email: MAMAN, space: 'parents' })
  assert.equal((await enter(MAMAN, 'secret')).status, 200)

  // Quelqu'un d'autre ne peut pas reprendre le compte
  assert.equal((await create(MAMAN, 'voleur')).status, 409)
  assert.equal((await enter(MAMAN, 'voleur')).status, 400)
  await signIn(PAPA)
  const withGoogle = await create(PAPA, 'voleur')
  assert.deepEqual([withGoogle.status, cookieOf(withGoogle)], [409, undefined])
  assert.match(withGoogle.error, /Google/)

  const stranger = await create('inconnu@example.com', 'secret')
  assert.deepEqual([stranger.status, cookieOf(stranger)], [403, undefined])
  assert.equal(await db.prepare('SELECT count(*) AS n FROM accounts').first('n'), 3)
  assert.equal((await post('/api/login/create-account', { email: AUTRE, key: keyOf('x') }, null, { Origin: 'https://evil.test' })).status, 403)
})

test("un compte créé par quelqu'un d'autre se ferme quand la vraie personne vient avec Google", async () => {
  const thief = cookieOf(await create(PAPA, 'voleur'))
  const { cookie } = await signIn(PAPA)
  assert.equal((await post('/api/load-data', {}, thief)).status, 401)
  assert.equal((await enter(PAPA, 'voleur')).status, 400)
  assert.equal((await post('/api/load-data', {}, cookie)).status, 200)
  // Et la fois suivante ne ferme pas ses propres appareils
  await signIn(PAPA)
  assert.equal((await post('/api/load-data', {}, cookie)).status, 200)
})

test('on ne devine pas un mot de passe en essayant beaucoup', async () => {
  await addLink('un', MAMAN)
  await choose('un', MAMAN, 'secret')
  const answers = await Promise.all(Array.from({ length: 12 }, () => enter(MAMAN, 'faux')))
  assert.deepEqual(answers.map(({ status }) => status).sort(), [...Array(10).fill(400), 429, 429])
  assert.equal((await enter(MAMAN, 'secret')).status, 429)
  await db.prepare('UPDATE accounts SET tries_since = tries_since - 3601').run()
  assert.equal((await enter(MAMAN, 'secret')).status, 200)
})

test('un nouveau mot de passe ferme les autres appareils', async () => {
  await addLink('un', MAMAN)
  await addLink('deux', MAMAN)
  const before = cookieOf(await choose('un', MAMAN, 'secret'))
  const papa = await signIn(PAPA)
  const now = cookieOf(await choose('deux', MAMAN, 'nouveau'))
  assert.equal((await post('/api/load-data', {}, before)).status, 401)
  assert.equal((await post('/api/load-data', {}, now)).status, 200)
  assert.equal((await post('/api/load-data', {}, papa.cookie)).status, 200)
  assert.equal((await enter(MAMAN, 'secret')).status, 400)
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

test("une recette importée se voit dans tout l'espace, et pas dans l'autre", async () => {
  const papa = (await signIn(PAPA)).cookie
  const autre = (await signIn(AUTRE)).cookie
  assert.equal((await post('/api/save-recipe', { recipe: { id: 'soupe-1', name: 'Soupe' }, space: 'parents' }, papa)).status, 200)
  assert.equal((await post('/api/save-recipe', { recipe: { id: 'soupe-1', name: "Soupe à l'oignon" } }, papa)).status, 200)

  const maman = (await signIn(MAMAN)).cookie
  assert.deepEqual((await post('/api/load-recipes', {}, maman)).recipes, [{ id: 'soupe-1', name: "Soupe à l'oignon" }])
  assert.deepEqual((await post('/api/load-recipes', {}, autre)).recipes, [])
  // Une page restée ouverte sur l'autre espace n'enregistre rien ici
  assert.equal((await post('/api/save-recipe', { recipe: { id: 'x' }, space: 'parents' }, autre)).status, 401)
  for (const recipe of [undefined, null, 'x', {}, { id: 'a/b' }, { id: 'long', name: 'x'.repeat(100_001) }]) {
    assert.equal((await post('/api/save-recipe', { recipe }, papa)).status, 400)
  }
  for (const route of ['load-recipes', 'save-recipe', 'read-recipe-page']) assert.equal((await post(`/api/${route}`, { url: RECIPE_PAGE })).status, 401)
})

test('le site ne va chercher que des pages de recettes HelloFresh', async () => {
  const { cookie } = await signIn(PAPA)
  const read = (url) => fetchSite('/api/read-recipe-page', {
    method: 'POST', headers: { 'Origin': SITE, 'Content-Type': 'application/json', 'Cookie': cookie }, body: JSON.stringify({ url }),
  })
  const page = await read(RECIPE_PAGE)
  assert.equal(await page.text(), PAGE_TEXT)
  // Jamais comme une page de notre site
  assert.match(page.headers.get('Content-Type'), /^text\/plain/)

  const refused = [undefined, 'soupe', 'http://www.hellofresh.fr/recipes/x', 'https://www.hellofresh.fr/menus/x', 'https://evil.test/recipes/x',
    'https://www.hellofresh.fr.evil.test/recipes/x', 'https://www.hellofresh.fr:8443/recipes/x', 'https://www.hellofresh.fr/recipes/ailleurs']
  for (const url of refused) {
    const response = await read(url)
    assert.equal(response.status, 400, String(url))
    await response.text()
  }
  assert.match((await (await read('https://www.hellofresh.fr/recipes/disparue')).json()).error, /n'a plus/)
})
