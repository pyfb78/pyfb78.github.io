const posthtml = require("posthtml");
const markdownIt = require("markdown-it");
const texmath = require("markdown-it-texmath");
const katex = require("katex");

module.exports = function (config) {
  const markdown = markdownIt({ html: true }).use(texmath, {
    engine: katex,
    delimiters: ["dollars", "brackets"],
  });
  // Inline fragments follow the actual line breaks, even around a floated portrait.
  config.addFilter("readingLines", html => posthtml([
    tree => tree.walk(node => {
      if (/^(p|h[1-6]|li)$/.test(node.tag) && node.content &&
          !node.content.some(child => /^(p|ul|ol|div|pre|eqn)$/.test(child.tag))) {
        node.content = [{ tag: "span", attrs: { class: "reading-line" }, content: node.content }];
      }
      return node;
    }),
  ]).process(html, { sync: true }).html);
  config.setLibrary("md", markdown);
  config.addPassthroughCopy({
    "node_modules/@fontsource/dm-sans/files/dm-sans-latin-700-normal.woff2": "fonts/dm-sans-bold.woff2",
    "site/css": "css",
    "site/js": "js",
    "site/media": "media",
    "site/favicon.svg": "favicon.svg",
    assets: "assets",
    "node_modules/katex/dist/katex.min.css": "math/katex.min.css",
    "node_modules/katex/dist/fonts": "math/fonts",
    "node_modules/katex/LICENSE": "math/LICENSE",
  });
  for (const family of ["dm-sans", "instrument-serif"]) {
    config.addPassthroughCopy({
      [`node_modules/@fontsource/${family}/files/${family}-latin-400-normal.woff2`]: `fonts/${family}.woff2`,
      [`node_modules/@fontsource/${family}/LICENSE`]: `fonts/${family}-LICENSE.txt`,
    });
  }
  config.addPreprocessor("drafts", "md", (data) => {
    if (data.draft && process.env.ELEVENTY_RUN_MODE === "build") return false;
  });
  config.addFilter("longDate", (date) => new Date(date).toLocaleDateString("en-US", {
    year: "numeric", month: "long", day: "numeric", timeZone: "UTC",
  }));
  const blogPosts = collection => collection.getFilteredByGlob("site/posts/*.md")
    .sort((a, b) => b.date - a.date);
  config.addCollection("posts", blogPosts);
  config.addCollection("blogTopics", collection => {
    const slugify = config.getFilter("slugify");
    const topics = new Map();
    function topic(label) {
      const slug = slugify(label);
      if (!topics.has(slug)) topics.set(slug, { label, slug, posts: [] });
      return topics.get(slug);
    }
    for (const label of ["Scaling laws", "Optimization", "Information theory", "Complexity"]) topic(label);
    for (const post of blogPosts(collection)) {
      for (const entry of new Set((post.data.tags || []).map(topic))) entry.posts.push(post);
    }
    return [...topics.values()];
  });
  return {
    dir: { input: "site", output: "_site" },
    markdownTemplateEngine: false,
    htmlTemplateEngine: "njk",
  };
};
