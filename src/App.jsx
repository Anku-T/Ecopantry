import { useEffect, useState } from 'react'
import { Apple, ArrowRight, Award, ChefHat, Clock3, Leaf, Recycle, Salad, Sparkles, Trash2, Plus, X, Droplets, CloudSun, CheckCircle2, Moon, Sun, Download, RefreshCw } from 'lucide-react'
import './App.css'
import ecopantryHero from './assets/Ecopantry_heroart.svg'

const demoInventory = [
  { id: 1, name: 'Spinach', quantity: '1 bag', expiry: offsetDate(1) },
  { id: 2, name: 'Cherry tomatoes', quantity: '250 g', expiry: offsetDate(2) },
  { id: 3, name: 'Milk', quantity: '1 litre', expiry: offsetDate(4) },
  { id: 4, name: 'Carrots', quantity: '500 g', expiry: offsetDate(7) },
]

function offsetDate(days) {
  const date = new Date()
  date.setDate(date.getDate() + days)
  return date.toISOString().split('T')[0]
}

function daysUntil(date) {
  if (!date) return null
  const end = new Date(`${date}T23:59:59`)
  return Math.ceil((end - new Date()) / 86400000)
}

function App() {
  const [page, setPage] = useState('home')
  const [theme, setTheme] = useState(() => localStorage.getItem('ecopantry-theme') || 'light')
  const [inventory, setInventory] = useState(() => {
    try { return JSON.parse(localStorage.getItem('ecopantry-inventory')) || demoInventory } catch { return demoInventory }
  })
  const [savedKg, setSavedKg] = useState(() => Number(localStorage.getItem('ecopantry-saved-kg')) || 2.4)
  const [selected, setSelected] = useState([])
  const [recipes, setRecipes] = useState([])
  const [savedRecipes, setSavedRecipes] = useState(() => {
    try { return JSON.parse(localStorage.getItem('ecopantry-saved-recipes')) || [] } catch { return [] }
  })
  const [loading, setLoading] = useState(false)
  const [updatingId, setUpdatingId] = useState(null)
  const [error, setError] = useState('')
  const [formOpen, setFormOpen] = useState(false)
  const [form, setForm] = useState({ name: '', quantity: '', expiry: '' })

  useEffect(() => localStorage.setItem('ecopantry-inventory', JSON.stringify(inventory)), [inventory])
  useEffect(() => localStorage.setItem('ecopantry-saved-kg', String(savedKg)), [savedKg])
  useEffect(() => localStorage.setItem('ecopantry-saved-recipes', JSON.stringify(savedRecipes)), [savedRecipes])
  useEffect(() => {
    document.documentElement.dataset.theme = theme
    localStorage.setItem('ecopantry-theme', theme)
  }, [theme])

  const attention = inventory.filter(item => {
    const days = daysUntil(item.expiry)
    return days !== null && days <= 3
  })

  const navItems = [
    ['home', 'Home', Leaf], ['inventory', 'Pantry', Apple], ['recipes', 'Recipes', ChefHat],
    ['impact', 'Impact', Recycle], ['badges', 'Badges', Award],
  ]

  function addItem(event) {
    event.preventDefault()
    if (!form.name.trim() || !form.quantity.trim()) return
    const expiry = form.expiry || estimatedExpiry(form.name)
    setInventory(items => [...items, { ...form, id: Date.now(), name: form.name.trim(), quantity: form.quantity.trim(), expiry, expiryEstimated: !form.expiry }])
    setForm({ name: '', quantity: '', expiry: '' })
    setFormOpen(false)
  }

  function toggleSelected(id) {
    setSelected(current => current.includes(id) ? current.filter(item => item !== id) : [...current, id])
  }

  async function generateRecipes() {
    setError('')
    setLoading(true)
    setRecipes([])
    const usable = inventory
      .map(withEstimatedExpiry)
      .filter(item => (selected.length === 0 || selected.includes(item.id)) && daysUntil(item.expiry) >= 0)
      .sort((a, b) => daysUntil(a.expiry) - daysUntil(b.expiry))
    if (!usable.length) {
      setLoading(false)
      setError('No safe, unexpired ingredients are available. Update or add an ingredient first.')
      return
    }
    try {
      const apiBase = import.meta.env.VITE_API_URL || ''
      const response = await fetch(`${apiBase}/api/recipes`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ingredients: usable.map(item => ({ name: item.name, quantity: item.quantity, expiry: item.expiry })) }),
      })
      const data = await response.json().catch(() => ({}))
      if (!response.ok) throw new Error(data.error || `Recipe service returned ${response.status}`)
      setRecipes(Array.isArray(data.recipes) ? data.recipes : [])
    } catch (err) {
      setError(err.message || 'The AI service is unavailable. Showing a demo recipe instead.')
      setRecipes(makeDemoRecipes(usable))
    } finally { setLoading(false) }
  }

  function logSaved(item) {
    const amount = prompt(`How many kilograms of ${item.name} did you use?`, '0.25')
    if (!amount) return
    const kg = Number(amount)
    if (!Number.isFinite(kg) || kg <= 0) { setError('Enter a valid amount greater than zero.'); return }
    setSavedKg(value => Number((value + kg).toFixed(2)))
    setInventory(items => items.filter(food => food.id !== item.id))
    setPage('badges')
  }

  function deleteRecipe(recipe) {
    const id = recipe.id || recipe.name
    setRecipes(current => current.filter(item => (item.id || item.name) !== id))
    setSavedRecipes(current => current.filter(item => (item.id || item.name) !== id))
  }

  function saveRecipe(recipe) {
    const id = recipe.id || recipe.name
    setSavedRecipes(current => [{ ...recipe, id }, ...current.filter(item => (item.id || item.name) !== id)])
    const sections = [
      recipe.name,
      `Prep time: ${recipe.prepTime || 'Not specified'}`,
      `Cook time: ${recipe.cookTime || 'Not specified'}`,
      `Servings: ${recipe.servings || 'Not specified'}`,
      '', 'PANTRY INGREDIENTS USED', ...(recipe.selectedIngredientsUsed || []).map(item => `- ${item}`),
      '', 'INGREDIENTS WITH EXACT QUANTITIES', ...(recipe.ingredients || []).map(item => `- ${item}`),
      ...(recipe.additionalIngredients?.length ? ['', 'OPTIONAL EXTRAS', ...recipe.additionalIngredients.map(item => `- ${item}`)] : []),
      '', 'STEP-BY-STEP INSTRUCTIONS', ...(recipe.instructions || []).map((step, index) => `${index + 1}. ${step}`),
      '', 'SAFETY & WASTE-SAVING TIPS',
      ...(recipe.safetyTips || ['Inspect food carefully and discard anything moldy, unusually smelling, or suspected to be spoiled. A date alone does not prove safety.']).map(item => `- ${item}`),
      ...(recipe.wasteSavingTips || []).map(item => `- ${item}`)
    ]
    const blob = new Blob([sections.join('\n')], { type: 'text/plain;charset=utf-8' })
    const url = URL.createObjectURL(blob)
    const link = document.createElement('a')
    link.href = url
    link.download = `${recipe.name.replace(/[^a-z0-9]+/gi, '-').replace(/^-|-$/g, '').toLowerCase() || 'recipe'}.txt`
    document.body.appendChild(link)
    link.click()
    link.remove()
    URL.revokeObjectURL(url)
  }

  async function updateRecipe(recipe) {
    const id = recipe.id || recipe.name
    setUpdatingId(id)
    try {
      const apiBase = import.meta.env.VITE_API_URL || ''
      const usable = inventory.map(withEstimatedExpiry).filter(item => daysUntil(item.expiry) >= 0)
      const response = await fetch(`${apiBase}/api/recipes`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ mode: 'update', existingRecipe: recipe, ingredients: usable.map(item => ({ name: item.name, quantity: item.quantity, expiry: item.expiry, expiryEstimated: item.expiryEstimated })) }),
      })
      const data = await response.json().catch(() => ({}))
      if (!response.ok || !Array.isArray(data.recipes) || !data.recipes.length) throw new Error('Update unavailable')
      const updated = { ...data.recipes[0], id }
      setRecipes(current => current.map(item => ((item.id || item.name) === id ? updated : item)))
      setSavedRecipes(current => current.map(item => ((item.id || item.name) === id ? updated : item)))
    } catch {
      setError('The recipe could not be updated right now. Your existing recipe has been kept.')
    } finally {
      setUpdatingId(null)
    }
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <button className="brand" onClick={() => setPage('home')} aria-label="EcoPantry home">
          <span className="brand-mark"><Leaf size={22} fill="currentColor" /></span>
          <span>Ecopantry</span>
        </button>
        <nav>
          {navItems.map(([key, label, Icon]) => (
            <button key={key} className={page === key ? 'nav-item active' : 'nav-item'} onClick={() => setPage(key)}>
              <Icon size={20} /><span>{label}</span>
            </button>
          ))}
        </nav>
        <button className="theme-toggle" onClick={() => setTheme(theme === 'light' ? 'dark' : 'light')} aria-label={`Switch to ${theme === 'light' ? 'dark' : 'light'} mode`}>
          {theme === 'light' ? <Moon size={17} /> : <Sun size={17} />}
          <span>{theme === 'light' ? 'Evening mode' : 'Daylight mode'}</span>
        </button>
        <div className="sidebar-impact">
          <div className="impact-ring"><Leaf size={18} /></div>
          <div><small>Food saved</small><strong>{savedKg.toFixed(1)} kg</strong></div>
        </div>
      </aside>

      <main>
        {page === 'home' && <HomePage attention={attention} onStart={() => setPage('inventory')} />}
        {page === 'inventory' && (
          <InventoryPage inventory={inventory} formOpen={formOpen} setFormOpen={setFormOpen} form={form} setForm={setForm}
            addItem={addItem} deleteItem={id => setInventory(items => items.filter(item => item.id !== id))}
            onRecipes={() => setPage('recipes')} logSaved={logSaved} />
        )}
        {page === 'recipes' && (
          <RecipesPage inventory={inventory} selected={selected} toggleSelected={toggleSelected} generateRecipes={generateRecipes}
            loading={loading} updatingId={updatingId} error={error} recipes={recipes} savedRecipes={savedRecipes}
            deleteRecipe={deleteRecipe} saveRecipe={saveRecipe} updateRecipe={updateRecipe} setError={setError} />
        )}
        {page === 'impact' && <ImpactPage savedKg={savedKg} />}
        {page === 'badges' && <BadgesPage savedKg={savedKg} onInventory={() => setPage('inventory')} />}
      </main>

      <nav className="mobile-nav">
        {navItems.map(([key, label, Icon]) => (
          <button key={key} className={page === key ? 'active' : ''} onClick={() => setPage(key)}>
            <Icon size={20} /><span>{label}</span>
          </button>
        ))}
      </nav>
    </div>
  )
}

function HomePage({ attention, onStart }) {
  return (
    <div className="home-page">
      <section className="hero-card">
        <div className="hero-copy">
          <span className="eyebrow"><Sparkles size={15} /> Small steps, real impact</span>
          <h1>Make every ingredient count.</h1>
          <p>Track what you have, find delicious ways to use it, and keep good food out of the bin.</p>
          <button className="primary-button" onClick={onStart}>Start saving food <ArrowRight size={18} /></button>
        </div>
        <div className="hero-art" aria-label="Illustration of fresh pantry ingredients">
          <img src={ecopantryHero} alt="Fresh food and pantry ingredients" />
        </div>
      </section>

      <section className="quick-grid">
        <div className="quick-card">
          <span className="quick-icon green"><Clock3 size={21} /></span>
          <div><small>Needs attention</small><strong>{attention.length} ingredient{attention.length !== 1 ? 's' : ''}</strong></div>
          {attention.length > 0 && <span className="pulse" />}
        </div>
        <div className="quick-card">
          <span className="quick-icon orange"><ChefHat size={21} /></span>
          <div><small>Today's tip</small><strong>Use leafy greens first</strong></div>
        </div>
      </section>

      <section className="steps-section">
        <div><span className="step-number">1</span><h3>Add your pantry</h3><p>List ingredients and expiry dates.</p></div>
        <div><span className="step-number">2</span><h3>Find a recipe</h3><p>Let EcoPantry prioritize what needs use.</p></div>
        <div><span className="step-number">3</span><h3>Log your save</h3><p>Track progress and earn badges.</p></div>
      </section>
    </div>
  )
}

function InventoryPage({ inventory, formOpen, setFormOpen, form, setForm, addItem, deleteItem, onRecipes, logSaved }) {
  return (
    <div className="page">
      <header className="page-header">
        <div><span className="eyebrow">Your kitchen</span><h1>Ingredient inventory</h1></div>
        <button className="primary-button compact" onClick={() => setFormOpen(true)}><Plus size={18} /> Add ingredient</button>
      </header>

      {formOpen && (
        <form className="add-form" onSubmit={addItem}>
          <button type="button" className="close-button" onClick={() => setFormOpen(false)}><X size={18} /></button>
          <label>Ingredient name<input value={form.name} onChange={e => setForm({ ...form, name: e.target.value })} placeholder="e.g. Spinach" required /></label>
          <label>Quantity<input value={form.quantity} onChange={e => setForm({ ...form, quantity: e.target.value })} placeholder="e.g. 1 bag or 250 g" required /></label>
          <label>Expiry / best-before <small>(optional)</small><input type="date" value={form.expiry} onChange={e => setForm({ ...form, expiry: e.target.value })} /></label>
          <button className="primary-button" type="submit">Add to pantry</button>
        </form>
      )}

      {inventory.length === 0 ? (
        <div className="empty-state"><Apple size={42} /><h2>Your pantry is empty</h2><p>Add an ingredient to get started.</p></div>
      ) : (
        <div className="inventory-list">
          {inventory.map(item => {
            const days = daysUntil(item.expiry)
            const attention = days !== null && days <= 3
            const expired = days !== null && days < 0
            return (
              <article className={attention ? 'inventory-item attention' : 'inventory-item'} key={item.id}>
                <div className="food-emoji"><Apple size={28} /></div>
                <div className="food-info"><h3>{item.name}</h3><p>{item.quantity}</p></div>
                <div className="expiry"><span className={expired ? 'status expired' : attention ? 'status soon' : 'status'}>
                  {expired ? 'Expired' : days === 0 ? 'Use today' : `${days} day${days !== 1 ? 's' : ''} left`}
                </span><small>{new Date(`${item.expiry}T12:00:00`).toLocaleDateString(undefined, { month: 'short', day: 'numeric' })}{item.expiryEstimated && <b className="estimated-tag">Estimated</b>}</small></div>
                {!expired && <button className="use-button" onClick={() => logSaved(item)}><CheckCircle2 size={17} /> Used</button>}
                <button className="icon-button danger" aria-label={`Delete ${item.name}`} onClick={() => deleteItem(item.id)}><Trash2 size={18} /></button>
              </article>
            )
          })}
        </div>
      )}
      {inventory.length > 0 && <button className="recipes-link" onClick={onRecipes}><ChefHat size={19} /> Create recipes from my pantry <ArrowRight size={18} /></button>}
    </div>
  )
}

function makeDemoRecipes(items) {
  const names = items.map(item => item.name)
  const main = names[0] || 'Vegetables'
  return [
    { name: `${main} Garden Skillet`, prepTime: '10 min', cookTime: '15 min', difficulty: 'Easy', selectedIngredientsUsed: names.slice(0,4), additionalIngredients: ['1 tbsp olive oil', 'Salt and pepper'], ingredients: [...names.slice(0, 4).map(name => `As available: ${name}`), '1 tbsp olive oil', 'Salt and pepper'], instructions: ['Inspect every ingredient and discard any that looks, smells, or feels unsafe; use-by dates alone cannot establish safety.', 'Wash and chop all ingredients.', 'Warm olive oil in a large pan over medium heat.', `Add ${names.join(', ')} and cook until tender and heated through.`, 'Season to taste and serve warm.'] },
    { name: 'Use-It-Up Veggie Bowl', prepTime: '10 min', cookTime: '10 min', difficulty: 'Easy', selectedIngredientsUsed: names.slice(0,3), additionalIngredients: ['Cooked grains', 'Favourite dressing'], ingredients: [...names.slice(0, 3).map(name => `As available: ${name}`), 'Cooked grains', 'Favourite dressing'], instructions: ['Inspect each ingredient and discard anything suspected to be spoiled.', 'Prepare and chop the available ingredients.', 'Heat or steam sturdy vegetables first.', 'Arrange everything over cooked grains.', 'Finish with dressing and enjoy.'] },
  ]
}

function RecipesPage({ inventory, selected, toggleSelected, generateRecipes, loading, updatingId, error, recipes, savedRecipes, deleteRecipe, saveRecipe, updateRecipe, setError }) {
  const allRecipes = [
    ...recipes,
    ...savedRecipes.filter(saved => !recipes.some(recipe => (recipe.id || recipe.name) === (saved.id || saved.name)))
  ]

  function renderRecipeCard(recipe) {
    const id = recipe.id || recipe.name
    const isUpdating = updatingId === id
    return (
      <article className="recipe-card" key={id}>
        <div className="recipe-art"><Salad size={56} /><span>{recipe.cookTime || recipe.time || '20 min'} cook</span></div>
        <div className="recipe-body">
          <h2>{recipe.name}</h2>
          <div className="recipe-meta">
            <span><Clock3 size={15} /> Prep {recipe.prepTime || '10 min'}</span>
            <span><Clock3 size={15} /> Cook {recipe.cookTime || '20 min'}</span>
            <span>Servings {recipe.servings || '2'}</span>
            <span><ChefHat size={15} /> {recipe.difficulty || 'Easy'}</span>
          </div>
          {(recipe.selectedIngredientsUsed || []).length > 0 && <><h4>Pantry ingredients used</h4><div className="ingredient-tags">{recipe.selectedIngredientsUsed.map((item, i) => <span key={i}>{item}</span>)}</div></>}
          {(recipe.additionalIngredients || []).length > 0 && <><h4>Optional extras</h4><ul>{recipe.additionalIngredients.map((item, i) => <li key={i}>{item}</li>)}</ul></>}
          <h4>Ingredients &amp; exact quantities</h4><ul>{(recipe.ingredients || []).map((item, i) => <li key={i}>{item}</li>)}</ul>
          <h4>Step-by-step</h4><ol>{(recipe.instructions || []).map((step, i) => <li key={i}>{step}</li>)}</ol>
          {(recipe.safetyTips?.length || recipe.wasteSavingTips?.length) && <><h4>Safety &amp; waste-saving tips</h4><ul>{[...(recipe.safetyTips || []), ...(recipe.wasteSavingTips || [])].map((tip, i) => <li key={i}>{tip}</li>)}</ul></>}
          <p className="safety-note">Dates are estimates, not proof of safety. Discard food that is moldy, unusually smelling, or suspected to be spoiled.</p>
          <div className="recipe-actions" aria-label="Recipe actions">
            <button type="button" className="recipe-action delete" onClick={() => deleteRecipe(recipe)} disabled={loading || isUpdating}><Trash2 size={17} /> Delete</button>
            <button type="button" className="recipe-action save" onClick={() => saveRecipe(recipe)} disabled={loading || isUpdating}><Download size={17} /> Save</button>
            <button type="button" className="recipe-action update" onClick={() => updateRecipe(recipe)} disabled={loading || isUpdating}>{isUpdating ? <><span className="spinner" /> Updating…</> : <><RefreshCw size={17} /> Update</>}</button>
          </div>
        </div>
      </article>
    )
  }

  return (
    <div className="page">
      <header className="page-header"><div><span className="eyebrow">AI kitchen assistant</span><h1>Recipe generator</h1></div></header>
      <div className="ingredient-picker">
        <div className="picker-heading"><h3>Choose ingredients <small>({selected.length || 'All'} selected)</small></h3></div>
        <div className="chips">
          {inventory.map(withEstimatedExpiry).filter(item => daysUntil(item.expiry) >= 0).map(item => (
            <button key={item.id} className={selected.includes(item.id) ? 'chip selected' : 'chip'} onClick={() => toggleSelected(item.id)} disabled={loading || updatingId !== null}>
              <Apple size={16} />{item.name}{daysUntil(item.expiry) <= 3 && <i>Use soon</i>}
            </button>
          ))}
        </div>
        <button className="primary-button generate" onClick={generateRecipes} disabled={loading || updatingId !== null}>
          {loading ? <><span className="spinner" /> Creating recipes…</> : <><Sparkles size={18} /> Generate recipes</>}
        </button>
      </div>
      {error && <div className="error-message" role="status">{error}</div>}
      {allRecipes.length > 0 && <div className="recipe-grid">{allRecipes.map(renderRecipeCard)}</div>}
      {!loading && allRecipes.length === 0 && <div className="recipe-placeholder"><ChefHat size={46} /><h3>Ready to cook smarter?</h3><p>Select ingredients and EcoPantry will put them first.</p></div>}
    </div>
  )
}

function ImpactPage({ savedKg }) {
  const emissions = savedKg * 2.24
  const water = savedKg * 1600
  return (
    <div className="page">
      <header className="page-header"><div><span className="eyebrow">Your footprint</span><h1>Environmental impact</h1></div></header>
      <div className="impact-hero">
        <div className="impact-score"><Leaf size={32} /><strong>{savedKg.toFixed(1)} kg</strong><span>food saved</span></div>
        <div className="impact-bars"><div><span>Weekly goal</span><strong>{Math.min(100, Math.round(savedKg / 5 * 100))}%</strong></div><div className="bar"><span style={{ width: `${Math.min(100, savedKg / 5 * 100)}%` }} /></div></div>
      </div>
      <div className="metric-grid">
        <article className="metric-card"><span className="metric-icon cloud"><CloudSun size={23} /></span><small>Estimated emissions avoided</small><strong>{emissions.toFixed(1)} kg CO₂e</strong><p>Based on a published average of 2.24 kg CO₂e per kg of mixed food waste avoided. Actual impact varies.</p></article>
        <article className="metric-card"><span className="metric-icon water"><Droplets size={23} /></span><small>Estimated water footprint</small><strong>{water >= 1000 ? `${(water / 1000).toFixed(1)}k L` : `${water.toFixed(0)} L`}</strong><p>Illustrative calculation using a 1,600 L/kg food production footprint estimate. Values vary by ingredient.</p></article>
      </div>
      <div className="sources"><h3>How these estimates work</h3><p>CO₂e estimate: US EPA WARM model factors for preventing mixed food waste. Water estimate: a simplified global-average food water footprint reference. EcoPantry applies both as transparent estimates—not measured household results.</p></div>
    </div>
  )
}

function BadgesPage({ savedKg, onInventory }) {
  const badges = [
    { title: 'First Bite', text: 'Save your first 250 g', reached: savedKg >= 0.25, icon: '🌱' },
    { title: 'Planet Helper', text: 'Save 1 kg of food', reached: savedKg >= 1, icon: '🌿' },
    { title: 'Waste Warrior', text: 'Save 5 kg of food', reached: savedKg >= 5, icon: '🏆' },
  ]
  const earned = badges.filter(badge => badge.reached).length
  return (
    <div className="page">
      <header className="page-header"><div><span className="eyebrow">Your achievements</span><h1>Food saving badges</h1></div></header>
      <div className="badge-summary">
        <div className="badge-trophy"><Award size={42} /></div>
        <div><small>Total food saved</small><strong>{savedKg.toFixed(1)} kg</strong><p>{earned} of {badges.length} badges earned</p></div>
        <button className="primary-button compact" onClick={onInventory}>Log more food</button>
      </div>
      <div className="badges-grid">
        {badges.map(badge => (
          <article className={badge.reached ? 'badge-card earned' : 'badge-card'} key={badge.title}>
            <div className="badge-icon">{badge.icon}</div><h3>{badge.title}</h3><p>{badge.text}</p>
            <span>{badge.reached ? <><CheckCircle2 size={15} /> Earned</> : 'Locked'}</span>
          </article>
        ))}
      </div>
    </div>
  )
}

function estimatedExpiry(name) {
  const key = name.toLowerCase()
  let days = 7
  if (/spinach|lettuce|leaf|milk|fish|meat|berries|mushroom|tomato/.test(key)) days = 3
  else if (/bread|cheese|eggs?|yogurt|banana|avocado|herb/.test(key)) days = 5
  const date = new Date()
  date.setDate(date.getDate() + days)
  return date.toISOString().split('T')[0]
}

function withEstimatedExpiry(item) {
  if (!item.expiry) return { ...item, expiry: estimatedExpiry(item.name) }
  return item
}

export default App
