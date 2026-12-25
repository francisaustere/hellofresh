// Lit parents/recipes.txt, récupère chaque recette sur hellofresh.fr et écrit parents/raw/data.json
// avec les images du site : photo de chaque recette, planche des étapes, planche des ingrédients.
// Usage : node scripts/build-data.mjs [liste.txt dossier-du-site]
// (par défaut parents/recipes.txt et parents/raw)
import fs from 'node:fs/promises'
import path from 'node:path'
import sharp from 'sharp'
import { readPage, readRecipe } from './hellofresh.mjs'

const ROOT = path.resolve(import.meta.dirname, '..')
const CACHE = path.join(ROOT, '.cache')
const LIST = path.resolve(ROOT, process.argv[2] || 'parents/recipes.txt')
const SITE = path.resolve(ROOT, process.argv[3] || 'parents/raw')
const IMG = path.join(SITE, 'img')
const UA = 'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130 Safari/537.36'

const HERO_W = 800
const STEP_W = 480
const STEP_H = 320
const ICON = 64
const ICON_COLS = 16

await fs.mkdir(CACHE, { recursive: true })
await fs.mkdir(IMG, { recursive: true })

async function cached(key, url, binary = false) {
  const file = path.join(CACHE, key)
  try {
    return await fs.readFile(file, binary ? undefined : 'utf8')
  } catch {}
  const res = await fetch(url, { headers: { 'User-Agent': UA } })
  if (!res.ok) throw new Error(`${res.status} ${url}`)
  const data = binary ? Buffer.from(await res.arrayBuffer()) : await res.text()
  await fs.writeFile(file, data)
  return data
}

function slugFromUrl(url) {
  return url.split('/recipes/')[1].replace(/[^a-z0-9-]/gi, '')
}

// Une ligne peut donner plusieurs URL (versions d'une même recette) : on prend la première qui répond.
const lines = (await fs.readFile(LIST, 'utf8'))
  .split('\n').map(l => l.trim()).filter(l => l && !l.startsWith('#'))

const recipes = []
const seen = new Map() // id ou nom → recette gardée
const icons = new Map() // ingredient id -> imagePath

for (const line of lines) {
  let url, html
  for (const candidate of line.split(/\s+/)) {
    try {
      html = await cached(`${slugFromUrl(candidate)}.html`, candidate)
      url = candidate
      break
    } catch (e) {
      console.warn('✗', candidate, e.message)
    }
  }
  if (!html) continue
  const r = readPage(html)
  if (!r) {
    console.warn('✗ pas de données', url)
    continue
  }
  // Une recette revient sous plusieurs versions (une par semaine où HelloFresh l'a proposée) :
  // on garde la première ligne de la liste pour chaque nom, et on note les URL des autres dans sources.
  const nameKey = r.name.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/\bet\b/g, '&').replace(/[^a-z0-9&]+/g, ' ').trim()
  const kept = seen.get(r.id) || seen.get(nameKey)
  if (kept) {
    kept.sources.push(...line.split(/\s+/))
    console.log('= doublon', r.name)
    continue
  }

  for (const i of r.ingredients) if (i.imagePath) icons.set(i.id, i.imagePath)

  const { url: websiteUrl, ...recipe } = readRecipe(r)
  const { steps } = recipe
  const stepPhotos = [...(r.steps || [])].sort((a, b) => a.index - b.index).map(s => s.images?.[0]?.path || null)

  // Photo principale
  let hasPhoto = false
  try {
    const hero = await cached(`${r.id}-hero.jpg`, `https://img.hellofresh.com/f_auto,fl_lossy,q_auto,w_1200/hellofresh_s3${r.imagePath}`, true)
    await sharp(hero).resize(HERO_W).webp({ quality: 70 }).toFile(path.join(IMG, `${r.id}.webp`))
    hasPhoto = true
  } catch (e) {
    console.warn('  pas de photo', e.message)
  }

  // Planche des étapes, une image à côté de l'autre
  const stepImgs = []
  for (const [i, photo] of stepPhotos.entries()) {
    if (!photo) continue
    try {
      const buf = await cached(`${r.id}-step${i}.jpg`, `https://media.hellofresh.com/w_750,q_auto,f_auto,c_limit,fl_lossy/hellofresh_s3${photo}`, true)
      stepImgs.push({ i, buf: await sharp(buf).resize(STEP_W, STEP_H, { fit: 'cover' }).toBuffer() })
    } catch (e) {
      console.warn('  étape sans image', i + 1, e.message)
    }
  }
  if (stepImgs.length) {
    await sharp({ create: { width: STEP_W * stepImgs.length, height: STEP_H, channels: 3, background: '#ffffff' } })
      .composite(stepImgs.map((s, k) => ({ input: s.buf, left: k * STEP_W, top: 0 })))
      .webp({ quality: 62 })
      .toFile(path.join(IMG, `${r.id}-steps.webp`))
    stepImgs.forEach((s, k) => { steps[s.i].sprite = k })
  }

  recipes.push({
    ...recipe,
    url: websiteUrl || url,
    sources: line.split(/\s+/),
    photo: hasPhoto,
    stepCount: stepImgs.length,
  })
  seen.set(r.id, recipes.at(-1))
  seen.set(nameKey, recipes.at(-1))
  console.log('✓', r.name)
}

// Planche des icônes d'ingrédients, en grille
const iconIds = [...icons.keys()]
const iconIndex = {}
const tiles = []
for (const id of iconIds) {
  try {
    const buf = await cached(`ing-${id}.png`, `https://img.hellofresh.com/w_128,q_auto,f_auto/hellofresh_s3${icons.get(id)}`, true)
    const k = tiles.length
    tiles.push({
      input: await sharp(buf).resize(ICON, ICON, { fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer(),
      left: (k % ICON_COLS) * ICON,
      top: Math.floor(k / ICON_COLS) * ICON,
    })
    iconIndex[id] = k
  } catch {}
}
if (tiles.length) {
  const rows = Math.ceil(tiles.length / ICON_COLS)
  await sharp({ create: { width: ICON * ICON_COLS, height: ICON * rows, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0 } } })
    .composite(tiles)
    .webp({ quality: 80 })
    .toFile(path.join(IMG, 'ingredients.webp'))
}

recipes.sort((a, b) => a.name.localeCompare(b.name, 'fr'))
await fs.writeFile(path.join(SITE, 'data.json'), JSON.stringify({ icons: { size: ICON, cols: ICON_COLS, index: iconIndex }, recipes }))
console.log(`\n${recipes.length} recettes, ${tiles.length} icônes d'ingrédients`)
