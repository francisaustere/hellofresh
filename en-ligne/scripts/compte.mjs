// Qui a le droit d'entrer.
//   npm run compte -- ajouter prenom@gmail.com parents
//   npm run compte -- lien prenom@yahoo.com https://nos-fiches.<compte>.workers.dev
//   npm run compte -- retirer prenom@gmail.com
//   npm run compte -- liste
// « lien » : pour quelqu'un sans compte Google, ou qui a oublié son mot de passe. Le lien ouvre la page où choisir
// son mot de passe. Il marche une fois, pendant 7 jours.
// « parents » est le nom de l'espace : deux adresses avec le même espace partagent notes et courses.
// Ajouter --local pour la base d'essai de cet ordinateur.
import { spawnSync } from 'node:child_process'
import { createHash, randomBytes } from 'node:crypto'
import { fileURLToPath } from 'node:url'

const args = process.argv.slice(2).filter((arg) => arg !== '--local')
const where = process.argv.includes('--local') ? '--local' : '--remote'
const [action, rawEmail = '', option = ''] = args
const LINK_DAYS = 7
const email = rawEmail.toLowerCase()

const checkEmail = () => {
  if (!/^[a-z0-9._%+-]+@[a-z0-9.-]+\.[a-z]{2,}$/.test(email)) throw new Error(`adresse illisible : « ${rawEmail} »`)
}

// À afficher si la requête a trouvé l'adresse
let message = null

// L'adresse et l'espace n'ont que des caractères vérifiés : ils peuvent aller dans la requête
const ACTIONS = {
  ajouter: () => {
    checkEmail()
    const space = option
    if (!/^[a-z0-9-]+$/.test(space)) throw new Error("nom d'espace manquant ou illisible (lettres minuscules, chiffres, tirets), par exemple « parents »")
    return `INSERT INTO spaces (id) VALUES ('${space}') ON CONFLICT DO NOTHING;
      INSERT INTO accounts (email, space_id) VALUES ('${email}', '${space}') ON CONFLICT DO UPDATE SET space_id = excluded.space_id;`
  },
  lien: () => {
    checkEmail()
    const site = URL.parse(option)
    if (!site) throw new Error("adresse du site manquante, par exemple https://nos-fiches.<compte>.workers.dev")
    const token = randomBytes(32).toString('base64url')
    // Après « # » : cette partie n'est envoyée à aucun serveur
    message = `Lien pour choisir le mot de passe de ${email} (une seule fois, ${LINK_DAYS} jours) :\n${site.origin}/#lien=${token}`
    // Rien n'est ajouté si l'adresse n'est pas autorisée
    return `INSERT INTO links SELECT '${createHash('sha256').update(token).digest('base64url')}', email, unixepoch() + ${LINK_DAYS * 24 * 3600}
      FROM accounts WHERE email = '${email}' RETURNING email;`
  },
  // Les notes restent dans l'espace
  retirer: () => {
    checkEmail()
    return `DELETE FROM sessions WHERE email = '${email}'; DELETE FROM links WHERE email = '${email}'; DELETE FROM accounts WHERE email = '${email}';`
  },
  liste: () => 'SELECT email, space_id AS espace, google_id IS NOT NULL AS google, password_hash IS NOT NULL AS mot_de_passe FROM accounts ORDER BY space_id, email;',
}

try {
  if (!ACTIONS[action]) throw new Error('à écrire : ajouter <adresse> <espace>, lien <adresse> <site>, retirer <adresse>, ou liste')
  const wrangler = fileURLToPath(new URL('../node_modules/wrangler/bin/wrangler.js', import.meta.url))
  const { status, stdout } = spawnSync(process.execPath, [wrangler, 'd1', 'execute', 'nos-fiches', where, '--yes', '--json', '--command', ACTIONS[action]()], {
    cwd: fileURLToPath(new URL('..', import.meta.url)),
    stdio: ['inherit', 'pipe', 'inherit'],
    encoding: 'utf8',
  })
  if (status !== 0) throw new Error(stdout || "la base n'a pas répondu")
  const rows = JSON.parse(stdout).flatMap(({ results }) => results)
  if (action === 'liste') console.table(rows)
  else if (action === 'lien' && !rows.length) throw new Error(`${email} n'est pas autorisée. D'abord : ajouter ${email} <espace>`)
  else console.log(message ?? "C'est fait.")
} catch (error) {
  console.error(error.message)
  process.exitCode = 1
}
