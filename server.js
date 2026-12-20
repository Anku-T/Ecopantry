import express from 'express'
import path from 'path'
import { fileURLToPath } from 'url'
import dotenv from 'dotenv'

dotenv.config()

const app = express()
const port = process.env.PORT || 4173
const __dirname = path.dirname(fileURLToPath(import.meta.url))

app.use(express.json({ limit: '1mb' }))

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
    const model = process.env.GEMINI_MODEL || 'gemini-2.5-flash'
    const prompt = `You are a safe home-cooking recipe assistant named EcoPantry.
Create 2 creative, beginner-friendly recipes using the provided selected ingredients.
Prioritize ingredients nearing their use-by date, but never treat a date alone as proof of safety.
Never include, recommend, or imply using spoiled or unsafe food. If spoilage is suspected, the instructions must tell the user to discard the food.
Only return ordinary edible ingredients and quantities that can realistically be purchased or prepared.
Return only valid JSON, no markdown.
Use this exact shape:
{"recipes":[{"name":"string","prepTime":"string","cookTime":"string","difficulty":"string","selectedIngredientsUsed":["string"],"additionalIngredients":["string"],"ingredients":["Ingredient with quantity"],"instructions":["step"]}]}
Selected ingredients, quantities, and use-by dates: ${JSON.stringify(safeIngredients)}.`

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
      difficulty: String(recipe.difficulty || 'Easy'),
      selectedIngredientsUsed: Array.isArray(recipe.selectedIngredientsUsed) ? recipe.selectedIngredientsUsed : [],
      additionalIngredients: Array.isArray(recipe.additionalIngredients) ? recipe.additionalIngredients : [],
      ingredients: Array.isArray(recipe.ingredients) ? recipe.ingredients : [],
      instructions: Array.isArray(recipe.instructions) ? recipe.instructions : []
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
