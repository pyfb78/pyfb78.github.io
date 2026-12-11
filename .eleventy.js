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
  function addWritingCollections(folder, postsName, topicsName, defaultTopics) {
    const posts = collection => collection.getFilteredByGlob(`site/${folder}/*.md`)
      .sort((a, b) => b.date - a.date);
    config.addCollection(postsName, posts);
    config.addCollection(topicsName, collection => {
      const slugify = config.getFilter("slugify");
      const topics = new Map();
      function topic(label) {
        const slug = slugify(label);
        if (!topics.has(slug)) topics.set(slug, { label, slug, posts: [] });
        return topics.get(slug);
      }
      for (const label of defaultTopics) topic(label);
      for (const post of posts(collection)) {
        for (const entry of new Set((post.data.tags || []).map(topic))) entry.posts.push(post);
      }
      return [...topics.values()];
    });
  }
  addWritingCollections("posts", "posts", "blogTopics", [
    "Scaling laws", "Optimization", "Information theory", "Complexity",
  ]);
  addWritingCollections("thoughts", "thoughts", "thoughtTopics", ["Philosophy", "Politics"]);
  return {
    dir: { input: "site", output: "_site" },
    markdownTemplateEngine: false,
    htmlTemplateEngine: "njk",
  };
};
