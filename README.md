# Pavan K. Yeddanapudi

An academic website built with Eleventy, Markdown, and Nunjucks. Fonts, the portrait, the CV, and equation styling are served locally.

## Local development

Use Node.js 22 or newer.

```sh
npm ci
npm start
```

Open the local address printed by Eleventy (usually http://localhost:8080). Run `npm run build` to generate the production site in `_site/`. The build clears the generated directory first, so removed pages and drafts from a previous preview stay out of production.

## Editing the site

- Edit the Markdown pages in `site/`. Their front matter selects a layout and permalink. The blog index lives at `/blogs/`.
- Edit the homepage’s About me section in `site/index.md` and the bibliography in `site/publications.md`.
- Put project descriptions in `site/projects.md`. The full CV is `assets/Pavan_Yeddanapudi_CV.pdf`. Update `site/cv.md` when replacing the PDF.
- Site metadata and the navigation are in `site/_data/`. Reusable layouts are in `site/_includes/`, and theme styles are in `site/css/styles.css`.
- The original assets remain in `assets/`. Each page selects its ASCII illustration through the `sky` front matter field. The illustrations are generated at build time from `lib/sky.js` as full-viewport, colored character grids in landscape and portrait formats. The About page uses the optimized portrait in `site/media/`.

## Adding a note

Create a file such as `site/posts/example.md`. Its filename gives it the URL `/posts/example/`, and dated notes appear newest first on the Blogs page and under each of their topic tags.

```markdown
---
title: An example note
date: 2026-06-28
blurb: A short description for the blog index.
tags: [Optimization, Scaling laws]
draft: true
---

For a scalar $x$, consider the identity

$$
(x+1)^2 = x^2 + 2x + 1.
$$
```

Drafts are visible in the local dev server. Remove `draft: true` to publish. KaTeX renders math during the build. Both dollar and backslash delimiters are supported, and fenced code stays literal.

## GitHub Pages

The Pages workflow runs on pushes to `main`. After review, select **GitHub Actions** under **Settings → Pages → Build and deployment** and merge the approved design into `main`. The workflow installs from the lockfile, builds, and deploys the contents of `_site/`. Review branches can be previewed locally.
