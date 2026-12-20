# EcoPantry

**Make every ingredient count.**

EcoPantry is a responsive food-waste companion that helps you track pantry ingredients, prioritize items nearing their use-by date, generate practical recipes with available food, and measure illustrative environmental impact.

[![Live Demo](https://img.shields.io/badge/Live_Demo-Visit_EcoPantry-4A6B53?style=for-the-badge&logo=github-pages&logoColor=white)](https://anku-t.github.io/Ecopantry/)
[![React](https://img.shields.io/badge/React-19-20232A?style=flat-square&logo=react&logoColor=61DAFB)](https://react.dev/)
[![Vite](https://img.shields.io/badge/Vite-8-646CFF?style=flat-square&logo=vite&logoColor=white)](https://vite.dev/)
[![Express](https://img.shields.io/badge/Express-5-000000?style=flat-square&logo=express&logoColor=white)](https://expressjs.com/)

> EcoPantry is a frontend prototype. Pantry and preference data is stored in the browser. Recipe generation is optional and runs through a secure server endpoint.

---

## Why EcoPantry?

Food waste is expensive, wasteful, and avoidable. EcoPantry turns an everyday question - "What can I cook before this goes bad?" - into a simple five-step experience:

1. Add the ingredients already in your kitchen.
2. See which items need attention soon.
3. Select ingredients or let the app include the whole pantry.
4. Generate creative recipes through Gemini.
5. Record food as used and track your estimated environmental impact.

## Features

### Pantry management
- Add ingredients with quantities and expiry or best-before dates.
- Automatically estimate a reasonable expiry period when no date is provided.
- Clearly identify items due today, due soon, or already past an entered date.
- Delete unused entries or mark ingredients as used.

### AI recipe generation
- Generate two diverse, beginner-friendly recipe ideas from selected pantry ingredients.
- Prioritize ingredients nearing expiry.
- Receive servings, exact ingredient quantities, preparation steps, difficulty, safety tips, and waste-saving tips.
- Use current web text from [101 Cookbooks](https://www.101cookbooks.com/) and [Purna's Kitchen](https://www.purnaskitchen.com/ebooks.html) as general cooking inspiration.

### Progress and engagement
- Log kilograms of food saved.
- Earn the First Bite, Planet Helper, and Waste Warrior badges.
- View an animated, recipe-focused interface with mobile navigation.
- Switch between light and evening themes.

### Privacy and safety
- Pantry items, saved recipes, theme, and saved-kilogram totals remain in browser `localStorage`.
- Gemini API keys are read only by the Express server and are never shipped to the browser.
- The recipe endpoint filters expired entries before requesting generated recipes.
- Date labels are presented as estimates, never as proof that food is safe.
- The interface and generated prompts repeatedly encourage users to inspect food and discard anything suspected to be unsafe.

## Screenshots

The live demo is available at: **https://anku-t.github.io/Ecopantry/**

You can capture and add screenshots under `docs/screenshots/` with:

```md
![EcoPantry dashboard](docs/screenshots/dashboard.png)
![EcoPantry recipes](docs/screenshots/recipes.png)
```

## Tech Stack

| Area | Technology |
| --- | --- |
| UI | React 19, Lucide React |
| Styling | Modern CSS, responsive layouts, light/dark themes |
| Build tool | Vite 8 |
| Backend | Express 5 |
| AI | Google Gemini API |
| Persistence | Browser `localStorage` |
| Deployment | GitHub Pages + separately hosted Express API |

## How It Works

```text
Browser inventory
      |
      |  POST /api/recipes
      v
Express API (server.js)
      |
      |  API key stored on the server
      v
Gemini API
      |
      |  Structured JSON recipes
      v
React recipe cards
```

The Express server:
- Validates and removes expired or malformed ingredient entries.
- Fetches optional public recipe-reference text.
- Sends a constrained prompt to Gemini.
- Normalizes the response into a predictable recipe shape.
- Returns demo or error responses when the AI service is unavailable.

No Gemini key is included in the browser bundle.

## Getting Started

### Prerequisites

- Node.js 22 or newer
- npm
- A Gemini API key for AI-powered recipes (optional)

### 1. Clone the repository

```bash
git clone https://github.com/Anku-T/Ecopantry.git
cd Ecopantry
```

### 2. Install dependencies

```bash
npm install
```

### 3. Configure environment variables

```bash
cp .env.example .env
```

Edit `.env`:

```dotenv
PORT=4173
GEMINI_API_KEY=your_gemini_api_key
GEMINI_MODEL=gemini-3.5-flash-lite
```

`GEMINI_API_KEY` and `GEMINI_MODEL` are optional. If the key is missing, the server returns a usable built-in demo recipe. If Gemini returns an error, the browser displays a clear error and fallback recipe experience.

### 4. Build and run

```bash
npm run build
npm start
```

Open **http://localhost:4173**.

### Development mode

Run the Vite development server:

```bash
npm run dev
```

When developing locally with an Express server on port `4173`, set `VITE_API_URL=http://localhost:4173` if needed.

## Available Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start the Vite development server |
| `npm run build` | Create a production frontend build in `dist/` |
| `npm run preview` | Preview the built frontend locally |
| `npm start` | Run the Express server and serve `dist/` |
| `npm run lint` | Run ESLint |

## Environment Variables

### Express server

| Variable | Required | Default | Purpose |
| --- | --- | --- | --- |
| `PORT` | No | `4173` | Express listening port |
| `GEMINI_API_KEY` | No | - | Server-side Gemini API credential |
| `GEMINI_MODEL` | No | `gemini-3.5-flash-lite` | Gemini model used for recipe generation |
| `FRONTEND_URL` | No | `*` | CORS allowed frontend origin |

### Vite frontend

| Variable | Required | Purpose |
| --- | --- | --- |
| `VITE_API_URL` | For separate hosting | Public HTTPS URL of the Express API |
| `GITHUB_PAGES` | GitHub Actions only | Enables the `/Ecopantry/` Vite base path |

Never prefix secrets with `VITE_`. Browser-visible variables are not suitable for API keys.

## Deployment

### GitHub Pages

The repository includes `.github/workflows/deploy-pages.yml`. Pushing to `main` builds the React app and deploys it to GitHub Pages.

If the API is hosted separately, add `VITE_API_URL` as a GitHub Actions repository secret:

```text
https://your-api-host.example
```

The Pages workflow builds this value into the frontend so requests are sent to:

```text
https://your-api-host.example/api/recipes
```

### Express API

Deploy `server.js` to a Node-compatible host such as Render or Railway. Configure `GEMINI_API_KEY`, `GEMINI_MODEL`, and `FRONTEND_URL` on the host.

Example production configuration:

```dotenv
PORT=4173
FRONTEND_URL=https://anku-t.github.io
GEMINI_API_KEY=server_only_secret
GEMINI_MODEL=gemini-3.5-flash-lite
```

## Impact Estimates

EcoPantry's impact dashboard is explicitly illustrative, not a measured household-carbon report.

- **CO2e:** `saved kilograms x 2.24`
- **Water:** `saved kilograms x 1,600 litres`

The CO2e factor uses published mixed-food-waste methodology from the US EPA WARM model. The water factor uses a simplified global-average food-production footprint estimate.

Real emissions and water use vary greatly by ingredient, origin, season, transportation, storage, and disposal method.

## Food Safety

EcoPantry does not determine whether food is safe. The app:
- Does not treat best-before or use-by dates as food-safety guarantees.
- Removes entered past-dated items from AI recipe requests.
- Shows clear safety guidance in every demo and generated recipe.
- Encourages users to inspect food and follow local food-safety guidance.

When mold, unusual odor, texture, leakage, or other spoilage is suspected, discard the food.

## Project Structure

```text
Ecopantry/
├── .github/workflows/
│   └── deploy-pages.yml
├── public/
├── src/
│   ├── App.jsx          # Pages and application state
│   ├── App.css          # Component and layout styles
│   ├── index.css        # Global tokens and base styles
│   └── main.jsx         # React entry point
├── .env.example
├── index.html
├── package.json
├── server.js            # Express API and Gemini integration
└── vite.config.js
```

## Contributing

Contributions are welcome.

1. Fork the repository.
2. Create a branch:

   ```bash
   git checkout -b feature/my-improvement
   ```

3. Make and test your changes.
4. Run `npm run lint` and `npm run build`.
5. Open a pull request with a clear description and, where relevant, screenshots.

## Security

- Do not commit `.env` files or API keys.
- Restrict the Gemini key using provider-side quotas and restrictions where available.
- Configure `FRONTEND_URL` to a specific origin in production.
- Review third-party API usage and privacy expectations before using recipe-generation features in production.

## License

No license has been added to this repository yet. Until one is provided, standard copyright applies and reuse is not automatically granted.
