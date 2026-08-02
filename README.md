# Pavan K. Yeddanapudi — Portfolio

A static portfolio site designed for GitHub Pages.

## Included

- Full-screen Milky Way hero image
- Cursor-responsive constellation interaction
- About section with portrait
- Work section featuring only:
  - Signals, Information, and Algorithms Laboratory — Dr. Jongha Ryu
  - Rigollet Group — Mara Daniels
- Public read-only blog with Markdown and KaTeX/LaTeX rendering
- CV PDF
- Automatic GitHub Pages deployment workflow

## Publish on GitHub Pages

### Option A: personal homepage

Create a repository named exactly:

```text
YOUR-GITHUB-USERNAME.github.io
```

Upload the **contents of this folder** to the repository root, not the containing folder itself.

### Option B: project site

Use any repository name, such as `portfolio`. The resulting address will normally be:

```text
https://YOUR-GITHUB-USERNAME.github.io/portfolio/
```

### Push from a terminal

From inside this directory:

```bash
git init
git add .
git commit -m "Initial portfolio site"
git branch -M main
git remote add origin https://github.com/YOUR-GITHUB-USERNAME/YOUR-REPOSITORY.git
git push -u origin main
```

Then open the repository on GitHub:

1. Go to **Settings → Pages**.
2. Under **Build and deployment**, choose **GitHub Actions**.
3. Open the **Actions** tab and wait for “Deploy to GitHub Pages” to finish.

The included `.github/workflows/deploy-pages.yml` republishes the site after every push to `main`.

## Write a blog post

Only people with write access to the GitHub repository can publish posts.

1. Add a Markdown file to `posts/`, for example:

   ```text
   posts/fisher-information-llms.md
   ```

2. Add its metadata to `posts/index.json`:

   ```json
   {
     "title": "Fisher Information for LLMs",
     "date": "2026-08-02",
     "file": "fisher-information-llms.md"
   }
   ```

3. Commit and push. GitHub Actions republishes the site.

Both inline and display math work:

```markdown
Inline math: $I(X;Y)$

Display math:

$$
\mathcal{I}(\theta)
=\mathbb{E}\left[\nabla_\theta\log p_\theta(X)\nabla_\theta\log p_\theta(X)^\top\right].
$$
```

## Preview locally

Because the blog loads Markdown files over HTTP, use a local server instead of opening `index.html` directly:

```bash
python3 -m http.server 8000
```

Then visit:

```text
http://localhost:8000
```

## Main files

```text
index.html
styles.css
script.js
assets/
posts/
.github/workflows/deploy-pages.yml
```
