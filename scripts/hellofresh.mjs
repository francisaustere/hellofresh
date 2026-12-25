// Lecture d'une page recette de hellofresh.fr, partagée par build-data.mjs (toutes les recettes)
// et nos-fiches/scripts/import-recipe.mjs (une recette à la fois).

// Valeurs par portion du site HelloFresh
const NUTRIENTS = { 'Sel': 'salt', 'Matières grasses': 'fat', 'dont acides gras saturés': 'satFat', 'dont sucres': 'sugar', 'Fibres alimentaires': 'fiber', 'Protéines': 'protein' }

const TAG_RENAME = { 'Rapido': 'Rapide', 'Oven-free': 'Sans four', 'Famille': 'Familial' }
const TAG_DROP = new Set(['SEO', 'Pre-Prepped'])

function decode(s) {
  return s
    .replace(/&#39;/g, "'").replace(/&quot;/g, '"').replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&nbsp;/g, ' ')
    .replace(/&#(\d+);/g, (_, n) => String.fromCharCode(+n))
}

function stripTags(s) {
  return decode(s.replace(/<[^>]+>/g, '')).replace(/\s+/g, ' ').trim()
}

// Une étape HelloFresh est une liste <li> suivie parfois d'un <p> de conseil.
function parseStep(html) {
  const items = [...html.matchAll(/<li>([\s\S]*?)<\/li>/g)].map(m => stripTags(m[1])).filter(Boolean)
  const paragraphs = [...html.matchAll(/<p>([\s\S]*?)<\/p>/g)].map(m => stripTags(m[1])).filter(Boolean)
  if (!items.length && !paragraphs.length) {
    const text = stripTags(html)
    return { items: text ? [text] : [], tips: [] }
  }
  // Sans liste, les paragraphes sont l'étape elle-même, pas des conseils.
  if (!items.length) return { items: paragraphs, tips: [] }
  return { items, tips: paragraphs }
}

function minutes(iso) {
  const m = /PT(?:(\d+)H)?(?:(\d+)M)?/.exec(iso || '')
  return m ? (+m[1] || 0) * 60 + (+m[2] || 0) : null
}

// Les noms de HelloFresh trompent : « prepTime » est le « Temps total » affiché sur la page, « totalTime » le temps passé
// en cuisine. Quelques recettes ont un temps en cuisine plus long que le total : il est faux, on l'écarte.
function readTimes(r) {
  const totalTime = minutes(r.prepTime)
  const prepTime = minutes(r.totalTime)
  return { totalTime, prepTime: totalTime && prepTime > totalTime ? null : prepTime }
}

// Étiquettes du site HelloFresh : on fusionne les doublons et on retire les étiquettes internes,
// reconnaissables à leur minuscule (« pork-free », « season-winter », « new »).
export function cleanTags(tags) {
  return [...new Set(tags.map(t => TAG_RENAME[t] || t).filter(t => !TAG_DROP.has(t) && !/^[a-z]/.test(t)))]
}

// Les données brutes de la recette, ou null si la page n'en contient pas.
export function readPage(html) {
  const json = html.match(/<script id="__NEXT_DATA__"[^>]*>([\s\S]*?)<\/script>/)
  return (json && JSON.parse(json[1]).props?.pageProps?.ssrPayload?.recipe) || null
}

// La fiche telle que les sites l'utilisent, sans les photos ni ce qui vient des commandes.
export function readRecipe(r) {
  return {
    id: r.id,
    name: r.name.trim(),
    headline: (r.headline || '').trim(),
    url: r.websiteUrl || null,
    ...readTimes(r),
    difficulty: r.difficulty,
    tags: cleanTags((r.tags || []).map(t => t.name).filter(Boolean)),
    kcal: Math.round(r.nutrition?.find(n => n.type === 'energy' || /kcal/i.test(n.unit || ''))?.amount || 0) || null,
    nutrition: Object.fromEntries((r.nutrition || []).filter(n => NUTRIENTS[n.name]).map(n => [NUTRIENTS[n.name], n.amount])),
    allergens: (r.allergens || []).map(a => a.name).filter(Boolean),
    utensils: (r.utensils || []).map(u => u.name).filter(Boolean),
    ingredients: r.ingredients.map(i => ({
      id: i.id,
      family: i.familyId || i.id,
      name: i.name.trim(),
      shipped: i.shipped !== false,
      allergens: (i.allergens || []).map(a => a.name || a).filter(Boolean),
    })),
    yields: Object.fromEntries((r.yields || []).map(y => [y.yields, Object.fromEntries(y.ingredients.map(i => [i.id, [i.amount ?? null, i.unit || '']]))])),
    steps: [...(r.steps || [])].sort((a, b) => a.index - b.index).map(s => parseStep(s.instructionsMarkdown || s.instructions || '')),
  }
}
