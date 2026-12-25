// Le compte et ce qui est enregistré : notes, fiches retirées, courses. Le programme en ligne est dans en-ligne/.
// Deux comptes du même espace partagent tout. Chaque valeur est enregistrée à part (« note/<fiche>/rating », « cart/<fiche> »…) :
// une étoile donnée sur le téléphone n'efface pas le commentaire tapé sur l'ordinateur.
const account = (() => {
  // Temps que met une case cochée sur un téléphone à se voir sur l'autre
  const REFRESH_DELAY = 10000
  // Lent exprès : il faudrait ce temps à chaque essai pour deviner un mot de passe. Le changer rend tous les mots de passe invalides.
  const PASSWORD_ITERATIONS = 600000

  class SignInNeeded extends Error {}
  class NoAnswer extends Error {}

  let me = null
  let version = null
  let saved = {}
  // Pas encore enregistré en ligne : attend dans le navigateur, même si la page se ferme
  let pending = {}
  let saveCount = 0
  let isSending = false
  let isRefreshing = false
  let hasFailed = false
  let listener = { onChange() {}, onFailed() {} }

  async function post(path, body = {}) {
    let answer
    try {
      const response = await fetch(path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })
      answer = await response.json()
    } catch (cause) {
      throw new NoAnswer('Pas de réponse du site. Vérifie ta connexion, puis réessaie.', { cause })
    }
    if (answer.needsSignIn) throw new SignInNeeded()
    if (!answer.ok) throw new Error(answer.error || 'Le site a un problème. Réessaie dans un moment.')
    return answer
  }

  const pendingKey = () => `mes-fiches/attente/${me.space}`
  function keepPending() {
    try { localStorage.setItem(pendingKey(), JSON.stringify(pending)) } catch {}
  }
  function readPending() {
    try { return JSON.parse(localStorage.getItem(pendingKey())) || {} } catch { return {} }
  }

  /** À appeler une fois, avant d'afficher quoi que ce soit. */
  async function open(callbacks) {
    listener = callbacks
    const answer = await post('/api/load-data')
    me = answer.account
    version = answer.version
    pending = readPending()
    saved = { ...answer.settings, ...pending }
    send()
    addEventListener('focus', refresh)
    setInterval(() => { if (document.visibilityState === 'visible') refresh() }, REFRESH_DELAY)
  }

  /** Enregistre des valeurs, par nom. null en retire une. */
  function save(values) {
    const updatedAt = new Date().toISOString()
    const changes = Object.fromEntries(Object.entries(values).map(([name, value]) => [name, { value, updatedAt }]))
    saved = { ...saved, ...changes }
    pending = { ...pending, ...changes }
    saveCount++
    keepPending()
    send()
  }

  async function send() {
    if (isSending || !Object.keys(pending).length) return
    isSending = true
    const batch = pending
    try {
      await post('/api/save-data', { settings: batch, space: me.space })
      // Une valeur changée entre-temps reste à envoyer
      pending = Object.fromEntries(Object.entries(pending).filter(([name, change]) => change !== batch[name]))
      keepPending()
      hasFailed = false
      isSending = false
      send()
    } catch (error) {
      isSending = false
      if (error instanceof SignInNeeded) return location.reload()
      console.error('[compte] enregistrement impossible', error)
      if (!hasFailed) listener.onFailed()
      hasFailed = true
    }
  }

  /** Reprend ce qui a changé sur un autre appareil. */
  async function refresh() {
    send()
    if (isRefreshing) return
    isRefreshing = true
    const count = saveCount
    try {
      const answer = await post('/api/load-data', { version, space: me.space })
      // Un changement fait pendant la demande n'est pas dans la réponse : on redemandera
      if (answer.isUnchanged || count !== saveCount || isSending) return
      version = answer.version
      const next = { ...answer.settings, ...pending }
      const hasChanged = JSON.stringify(sorted(next)) !== JSON.stringify(sorted(saved))
      saved = next
      if (hasChanged) listener.onChange()
    } catch (error) {
      if (error instanceof SignInNeeded) location.reload()
    } finally {
      isRefreshing = false
    }
  }
  const sorted = (settings) => Object.entries(settings).sort(([a], [b]) => (a < b ? -1 : 1))

  const read = (name, fallback) => saved[name]?.value ?? fallback
  /** Les valeurs d'une famille : « cart/abc » se lit { abc: … }. */
  function readAll(family) {
    const prefix = `${family}/`
    return Object.fromEntries(Object.entries(saved)
      .filter(([name, { value }]) => name.startsWith(prefix) && value !== null)
      .map(([name, { value }]) => [name.slice(prefix.length), value]))
  }

  // Le mot de passe ne quitte pas l'appareil : seule cette clé est envoyée
  async function stretchPassword(email, password) {
    const encoder = new TextEncoder()
    // Un même accent peut être tapé de deux façons selon l'appareil
    const material = await crypto.subtle.importKey('raw', encoder.encode(password.normalize('NFKC')), 'PBKDF2', false, ['deriveBits'])
    const salt = encoder.encode(`mes-fiches:${email.trim().toLowerCase()}`)
    const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt, iterations: PASSWORD_ITERATIONS }, material, 256)
    return btoa(String.fromCharCode(...new Uint8Array(bits))).replaceAll('+', '-').replaceAll('/', '_').replaceAll('=', '')
  }

  async function signOut() {
    await post('/api/logout')
    location.replace('/')
  }

  /* Page de connexion */
  const GOOGLE_LOGO = `<svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true">
    <path fill="#EA4335" d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"/>
    <path fill="#4285F4" d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"/>
    <path fill="#FBBC05" d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"/>
    <path fill="#34A853" d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"/>
  </svg>`
  const MODES = {
    signIn: { path: '/api/login/password', intro: 'Connecte-toi pour retrouver tes recettes, tes notes et tes courses.', submit: 'Se connecter', other: 'Créer un compte' },
    create: { path: '/api/login/create-account', intro: 'Entre ton adresse e-mail et choisis ton mot de passe.', submit: 'Créer mon compte', other: "J'ai déjà un compte" },
    // Avec un lien personnel, pour un mot de passe oublié
    choose: { path: '/api/login/choose-password', intro: 'Entre ton adresse e-mail et choisis ton nouveau mot de passe.', submit: 'Enregistrer et me connecter' },
  }
  const OUTCOMES = {
    refusee: "Cette adresse n'est pas autorisée. Demande à François.",
    echec: "La connexion n'a pas marché. Réessaie.",
  }

  function showSignIn(root) {
    const token = /^#lien=([\w-]+)$/.exec(location.hash)?.[1]
    const outcome = OUTCOMES[new URLSearchParams(location.search).get('connexion')]
    if (outcome) history.replaceState(null, '', location.pathname)
    let mode = token ? 'choose' : 'signIn'
    document.body.classList.add('signed-out')

    const render = (message = '', email = '') => {
      const { path, intro, submit, other } = MODES[mode]
      const isNew = mode !== 'signIn'
      root.innerHTML = `
        <section class="sign-in">
          <span class="brand-dot"></span>
          <h1>Mes fiches</h1>
          <p>${intro}</p>
          <p class="sign-in-message" role="alert" ${message ? '' : 'hidden'}></p>
          <form>
            <label>Adresse e-mail<input name="email" type="email" required autocomplete="username"></label>
            <label>${isNew ? 'Ton mot de passe (8 caractères ou plus)' : 'Mot de passe'}
              <input name="password" type="password" required ${isNew ? 'minlength="8"' : ''} autocomplete="${isNew ? 'new' : 'current'}-password"></label>
            <label class="show"><input name="show" type="checkbox"> Afficher le mot de passe</label>
            <button class="btn">${submit}</button>
          </form>
          ${isNew ? '' : '<p class="hint">Mot de passe oublié ? Demande un lien à François.</p>'}
          ${other ? `<button class="switch" type="button">${other}</button>
          <span class="hint">ou</span>
          <a class="btn ghost" href="/api/login">${GOOGLE_LOGO} Se connecter avec Google</a>` : ''}
        </section>`
      const form = root.querySelector('form')
      root.querySelector('.sign-in-message').textContent = message
      form.elements.email.value = email
      form.elements.show.addEventListener('change', (e) => { form.elements.password.type = e.target.checked ? 'text' : 'password' })
      root.querySelector('.switch')?.addEventListener('click', () => {
        mode = mode === 'signIn' ? 'create' : 'signIn'
        render('', form.elements.email.value)
      })
      form.addEventListener('submit', async (e) => {
        e.preventDefault()
        const button = form.querySelector('.btn')
        const typed = form.elements.email.value
        button.disabled = true
        try {
          await post(path, { email: typed, key: await stretchPassword(typed, form.elements.password.value), token })
          location.replace('/')
        } catch (error) {
          button.disabled = false
          const box = root.querySelector('.sign-in-message')
          box.hidden = false
          box.textContent = error.message
        }
      })
    }
    render(outcome)
  }

  return { open, save, read, readAll, signOut, showSignIn, SignInNeeded, get email() { return me?.email } }
})()
