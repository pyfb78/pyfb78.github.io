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
    "site/js/horizon.js": "js/horizon.js",
    "node_modules/@fontsource/bricolage-grotesque/files/bricolage-grotesque-latin-700-normal.woff2": "fonts/bricolage.woff2",
    "node_modules/@fontsource/bricolage-grotesque/LICENSE": "fonts/bricolage-LICENSE.txt",
    "site/media": "media",
    "site/favicon.svg": "favicon.svg",
    assets: "assets",
    "node_modules/@fontsource/dm-sans/files/dm-sans-latin-400-normal.woff2": "fonts/dm-sans.woff2",
    "node_modules/@fontsource/dm-sans/files/dm-sans-latin-600-normal.woff2": "fonts/dm-sans-semibold.woff2",
    "node_modules/@fontsource/dm-sans/LICENSE": "fonts/dm-sans-LICENSE.txt",
    "node_modules/katex/dist/katex.min.css": "math/katex.min.css",
    "node_modules/katex/dist/fonts": "math/fonts",
    "node_modules/katex/LICENSE": "math/LICENSE",
  });
  config.addPreprocessor("drafts", "md", (data) => {
    if (data.draft && process.env.ELEVENTY_RUN_MODE === "build") return false;
  });
  config.addFilter("longDate", (date) => new Date(date).toLocaleDateString("en-US", {
    year: "numeric", month: "long", day: "numeric", timeZone: "UTC",
  }));
  config.addFilter("shortDate", (date) => new Date(date).toLocaleDateString("en-US", {
    year: "numeric", month: "short", day: "2-digit", timeZone: "UTC",
  }));
  config.addCollection("writing", collection => collection
    .getFilteredByGlob(["site/posts/*.md", "site/thoughts/*.md"])
    .sort((a, b) => b.date - a.date));
  config.addFilter("writingTopics", posts =>
    [...new Set(posts.flatMap(post => post.data.tags || []))].sort());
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
