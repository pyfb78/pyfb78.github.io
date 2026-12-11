const markdownIt = require("markdown-it");
const texmath = require("markdown-it-texmath");
const katex = require("katex");

module.exports = function (config) {
  const markdown = markdownIt({ html: true }).use(texmath, {
    engine: katex,
    delimiters: ["dollars", "brackets"],
  });
  config.setLibrary("md", markdown);
  config.addPassthroughCopy({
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
  config.addCollection("posts", (collection) => collection
    .getFilteredByGlob("site/posts/*.md").sort((a, b) => b.date - a.date));
  config.addCollection("areas", (collection) => collection
    .getFilteredByGlob("site/areas/*.md").sort((a, b) => a.data.order - b.data.order));
  return {
    dir: { input: "site", output: "_site" },
    markdownTemplateEngine: false,
    htmlTemplateEngine: "njk",
  };
};
