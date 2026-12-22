# Predicting Occupational Automation Risk: project documentation site

A static portfolio page that documents our Data Science IGNITE 2026 notebook: occupational automation risk prediction with seed-aware validation, 13 models, research validation, and policy analysis.

- `index.html`: the page content
- `styles.css`: styling (light/dark follows the system setting)
- `app.js`: navigation, figure lightbox, interactive charts, and the scorecard calculator
- `assets/figs/`: the 35 figures exported from the notebook run
- `vercel.json`: Vercel config (clean URLs, long cache for assets)

No build step is needed.

## Deploy to Vercel

```bash
cd site
vercel          # preview deployment
vercel --prod   # production deployment
```

Or push this folder to GitHub and import it on vercel.com with Framework Preset **Other** and Root Directory `site`.

## Preview locally

Open `index.html` in a browser, or run `npx serve .` inside this folder.
