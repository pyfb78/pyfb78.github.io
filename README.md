# Pavan K. Yeddanapudi — planetary portfolio

This version follows the Eleventy/Nunjucks structure and interaction model of Allan Zhang's public portfolio repository rather than the previous single-file layout.

## Structure

- `site/_includes/` — shared base, navigation, and post layouts
- `site/_data/` — site, navigation, and research data
- `site/js/` — planet ASCII renderer, cursor ripple, theme switch, per-planet color picker, optional ASCII brush, and KaTeX initialization
- `site/posts/` — Markdown writing collection
- `.eleventy.js` — collections, draft handling, filters, and passthrough assets
- `.github/workflows/deploy-pages.yml` — GitHub Pages build/deploy

## Planet map

- Home — Jupiter
- Research — Saturn
- Writing/posts — Luna
- Contact/about — Earth

## Local preview

```bash
npm install
npm run serve
```

The build copies the repository's existing `assets/` directory, so the current portrait and CV remain in use.

## Writing

Add Markdown files to `site/posts/` with `layout: post.njk`. Drafts with `draft: true` remain visible locally and are removed from production builds. Inline and display LaTeX render through KaTeX.
