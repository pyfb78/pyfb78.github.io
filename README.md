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

- About is the homepage. The planet icon opens `/black-hole/` using `site/_includes/black-hole.njk`. The Writing index in `site/archive.njk` combines blog posts and thoughts. Visitors can search the list and filter by tags from published entries.
- Edit the About me page in `site/about-me.md` and the bibliography in `site/publications.md`.
- Put project descriptions in `site/projects.md`. The full CV is `assets/Pavan_Yeddanapudi_CV.pdf`. Replace that file to update the CV.
- Site metadata and the navigation are in `site/_data/`. Reusable layouts are in `site/_includes/`, and theme styles are in `site/css/styles.css`.
- The Research & Preprints index in `site/research.njk` reuses the Papers page. Projects remain at `/projects/`.
- The panorama uses `site/media/black-hole-4k.jpg` for the spacecraft, planet and disk, and `site/media/black-hole.webp` for the extra sky at the left. The full-screen view pans the scene in `site/js/horizon.js` unless the visitor prefers reduced motion. The black hole theme is the default. The menu remembers a visitor’s theme choice for the current tab session.

## Adding a blog post or thought

Create `site/posts/example.md` for a blog post at `/posts/example/`, or `site/thoughts/example.md` for a thought at `/thoughts/example/`. Each section lists its own entries newest first and links to them from their topic pages. Use the same front matter for either section.

```markdown
---
title: An example note
date: 2026-06-28
blurb: A short description for the section index.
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
