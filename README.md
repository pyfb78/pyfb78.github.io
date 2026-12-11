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

- Edit the Markdown pages in `site/`. Home, Papers, Blogs, Thoughts, and About me each have their own page and sky. Blogs and Thoughts each have topic archives and individual entry pages.
- Edit the About me page in `site/about-me.md` and the bibliography in `site/publications.md`.
- Put project descriptions in `site/projects.md`. The full CV is `assets/Pavan_Yeddanapudi_CV.pdf`. Update `site/cv.md` when replacing the PDF.
- Site metadata and the navigation are in `site/_data/`. Reusable layouts are in `site/_includes/`, and theme styles are in `site/css/styles.css`.
- The animated full-viewport skies live in `site/js/observatory.js`. They respond to pointer movement and honor reduced-motion preferences. Supporting pages select their ASCII illustrations through the `sky` front matter field. The illustrations are generated at build time in `site/_data/skies.js`. The About page uses the optimized portrait in `site/media/`.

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
