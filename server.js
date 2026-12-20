import express from 'express'
import path from 'path'
import { fileURLToPath } from 'url'
import dotenv from 'dotenv'

dotenv.config()

const app = express()
const port = process.env.PORT || 4173
const __dirname = path.dirname(fileURLToPath(import.meta.url))

app.use(express.json({ limit: '1mb' }))
app.use((req, res, next) => {
  res.setHeader('Access-Control-Allow-Origin', process.env.FRONTEND_URL || '*')
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type')
  res.setHeader('Access-Control-Allow-Methods', 'POST, OPTIONS')
  if (req.method === 'OPTIONS') return res.sendStatus(204)
  next()
})

const RECIPE_REFERENCE_URLS = [
  'https://www.101cookbooks.com/',
  'https://www.purnaskitchen.com/ebooks.html'
]

let referenceCache = { text: '', expiresAt: 0 }

function stripHtml(html) {
  return html
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, ' ')
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, ' ')
    .replace(/<noscript\b[^>]*>[\s\S]*?<\/noscript>/gi, ' ')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&nbsp;/gi, ' ')
    .replace(/&amp;/gi, '&')
    .replace(/&quot;/gi, '"')
    .replace(/&#39;|&apos;/gi, "'")
    .replace(/&[a-z0-9#]+;/gi, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

async function fetchRecipeReferences() {
  if (referenceCache.expiresAt > Date.now()) return referenceCache.text

  const results = await Promise.all(RECIPE_REFERENCE_URLS.map(async url => {
    try {
      const response = await fetch(url, {
        headers: { 'User-Agent': 'EcoPantry recipe assistant/1.0' },
        signal: AbortSignal.timeout(8000)
      })
      if (!response.ok) throw new Error(`Reference returned ${response.status}`)
      const html = await response.text()
      const text = stripHtml(html).slice(0, 12000)
      return text ? `SOURCE: ${url}\n${text}` : ''
    } catch (error) {
      console.warn(`Could not fetch recipe reference ${url}:`, error.message)
      return ''
    }
  }))

  const text = results.filter(Boolean).join('\n\n')
  referenceCache = { text, expiresAt: Date.now() + 6 * 60 * 60 * 1000 }
  return text
}

app.post('/api/recipes', async (req, res) => {
  const ingredients = Array.isArray(req.body.ingredients) ? req.body.ingredients : []
  const safeIngredients = ingredients.filter(item => {
    if (!item?.expiry) return false
    const expiry = new Date(`${item.expiry}T23:59:59`)
    return Number.isFinite(expiry.getTime()) && expiry >= new Date()
  })

  if (!safeIngredients.length) {
    return res.status(400).json({ error: 'No usable, unexpired ingredients were provided.' })
  }

  const apiKey = process.env.GEMINI_API_KEY
  if (!apiKey) {
    const first = safeIngredients[0]
    return res.json({
      recipes: [{
        name: `${first.name} Use-It-Up Skillet`,
        prepTime: '10 min',
        cookTime: '15 min',
        difficulty: 'Easy',
        selectedIngredientsUsed: safeIngredients.map(item => item.name),
        additionalIngredients: ['1 tbsp cooking oil', 'Salt and pepper'],
        ingredients: [...safeIngredients.map(item => `${item.quantity} ${item.name}`), '1 tbsp cooking oil', 'Salt and pepper'],
        instructions: [
          'Inspect every ingredient first. Discard anything with mold, an unusual smell or texture, leaking packaging, or other signs of spoilage. A date alone is not proof that food is safe.',
          'Wash and prepare the ingredients, keeping different foods safely separated.',
          'Warm the oil in a pan over medium heat.',
          `Cook ${safeIngredients.map(item => item.name).join(', ')} until tender and heated through.`,
          'Season to taste and serve promptly.'
        ]
      }]
    })
  }

  try {
    const model = process.env.GEMINI_MODEL || 'gemini-3.5-flash-lite'
    const referenceText = await fetchRecipeReferences()
    const existingRecipeNote = req.body.mode === 'update' && req.body.existingRecipe
      ? `This is an UPDATE request. Adapt and regenerate the existing recipe creatively: ${JSON.stringify(req.body.existingRecipe)}. Keep the dish useful and change it to fit the latest safe pantry ingredients.`
      : 'This is a NEW recipe request.'
    const prompt = `You are a safe home-cooking recipe assistant named EcoPantry.
${existingRecipeNote}
Create 2 highly diverse, creative, beginner-friendly recipes using the provided selected ingredients.
Choose real dishes such as pizza, momo, cake, curry, tacos, fritters, soup, salad, pasta, dumplings, or another fitting dish—do not default to skillet or veggie bowl for every ingredient.
Prioritize ingredients nearing their use-by date, but never treat a date alone as proof of safety.
Never include, recommend, or imply using spoiled or unsafe food. If spoilage is suspected, the instructions must tell the user to discard the food.
Use the supplied reference website text only as inspiration for dish style and cooking technique. Do not copy text, headings, or recipes verbatim. You may not use the source websites as claims that an ingredient is safe.
Only return ordinary edible ingredients and exact usable quantities. Include servings.
Return only valid JSON, no markdown.
Use this exact shape:
{"recipes":[{"name":"string","prepTime":"string","cookTime":"string","servings":"string","difficulty":"string","selectedIngredientsUsed":["string"],"additionalIngredients":["string"],"ingredients":["Ingredient with exact quantity"],"instructions":["step"],"safetyTips":["tip"],"wasteSavingTips":["tip"]}]}
Selected ingredients, quantities, and use-by dates: ${JSON.stringify(safeIngredients)}.
Reference website inspiration:
${referenceText || 'No reference text could be fetched; use general cooking knowledge.'}`

    const aiResponse = await fetch(`https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(model)}:generateContent?key=${encodeURIComponent(apiKey)}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        generationConfig: { temperature: 0.7, responseMimeType: 'application/json' },
        contents: [{ role: 'user', parts: [{ text: prompt }] }]
      })
    })

    if (!aiResponse.ok) {
      const detail = await aiResponse.text()
      console.error('Gemini API error:', aiResponse.status, detail)
      throw new Error(`Gemini returned ${aiResponse.status}`)
    }

    const data = await aiResponse.json()
    const content = data.candidates?.[0]?.content?.parts?.map(part => part.text || '').join('')
    if (!content) throw new Error('Gemini returned no recipe text')

    const parsed = JSON.parse(content)
    if (!Array.isArray(parsed.recipes)) throw new Error('Unexpected Gemini response')

    const normalized = parsed.recipes.map(recipe => ({
      name: String(recipe.name || 'Pantry creation'),
      prepTime: String(recipe.prepTime || '10 min'),
      cookTime: String(recipe.cookTime || '20 min'),
      servings: String(recipe.servings || '2 servings'),
      difficulty: String(recipe.difficulty || 'Easy'),
      selectedIngredientsUsed: Array.isArray(recipe.selectedIngredientsUsed) ? recipe.selectedIngredientsUsed : [],
      additionalIngredients: Array.isArray(recipe.additionalIngredients) ? recipe.additionalIngredients : [],
      ingredients: Array.isArray(recipe.ingredients) ? recipe.ingredients : [],
      instructions: Array.isArray(recipe.instructions) ? recipe.instructions : [],
      safetyTips: Array.isArray(recipe.safetyTips) ? recipe.safetyTips : ['Inspect food before use and discard anything that is moldy, unusually smelling, or suspected to be unsafe. A use-by date alone is not proof of safety.'],
      wasteSavingTips: Array.isArray(recipe.wasteSavingTips) ? recipe.wasteSavingTips : ['Use remaining ingredients promptly and refrigerate leftovers safely.']
    }))

    res.json({ recipes: normalized })
  } catch (error) {
    console.error(error)
    res.status(502).json({ error: 'The AI recipe service could not generate recipes. Please try again shortly.' })
  }
})

app.use(express.static(path.join(__dirname, 'dist')))
app.use((req, res, next) => {
  if (req.method === 'GET' && req.accepts('html')) {
    return res.sendFile(path.join(__dirname, 'dist', 'index.html'))
  }
  next()
})

app.listen(port, () => console.log(`EcoPantry running at http://localhost:${port}`))
