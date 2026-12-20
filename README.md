# Sage & Hearth (EcoPantry)

A modern, responsive food-waste reduction prototype built with React and Vite.

## Run locally

```sh
npm install
npm run build
npm start
```

Open `http://localhost:4173`.

## Gemini AI recipes

Copy `.env.example` to `.env`, set `GEMINI_API_KEY`, and optionally set `GEMINI_MODEL` (default: `gemini-3.5-flash-lite`). Run `npm run build && npm start` for the secure Express server.

The Gemini key is only read by `server.js` and is never included in the browser bundle. For GitHub Pages, deploy this Express server separately (for example, on Render or Railway), then add its public HTTPS origin as the GitHub Actions secret `VITE_API_URL`. GitHub Pages serves the frontend only; API credentials must remain on the backend.

If Gemini is unavailable or not configured, EcoPantry shows an explicit error and a safe demo fallback. Recipes always include a food-safety reminder; dates are not treated as proof of safety.

Gemini also receives refreshed, server-fetched text from [101 Cookbooks](https://www.101cookbooks.com/) and [Purna's Kitchen ebooks](https://www.purnaskitchen.com/ebooks.html) as general cooking-style inspiration. The app does not copy source pages verbatim and cannot treat those sources as proof that an ingredient is safe.

## Estimates

EcoPantry's impact dashboard is explicitly illustrative:

- CO₂e: 2.24 kg CO₂e per kg of mixed food waste avoided, based on US EPA WARM model methodology.
- Water: 1,600 litres per kg as a simplified global-average food-production footprint estimate.

Actual agricultural, transport, and waste impacts vary substantially by ingredient and location.

# React + Vite

This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the ESLint configuration

If you are developing a production application, we recommend using TypeScript with type-aware lint rules enabled. Check out the [TS template](https://github.com/vitejs/vite/tree/main/packages/create-vite/template-react-ts) for information on how to integrate TypeScript and [`typescript-eslint`](https://typescript-eslint.io) in your project.
