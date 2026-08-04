module.exports = function (eleventyConfig) {
  eleventyConfig.addPassthroughCopy({
    "site/css": "css",
    "site/js": "js",
    "site/favicon.svg": "favicon.svg",
    "assets": "assets",
  });

  eleventyConfig.addGlobalData("asciiScene", true);

  eleventyConfig.addPreprocessor("drafts", "*", (data) => {
    if (
      data.draft &&
      process.env.ELEVENTY_RUN_MODE === "build"
    ) {
      return false;
    }
  });

  eleventyConfig.addFilter("longDate", (date) =>
    new Date(date).toLocaleDateString("en-US", {
      year: "numeric",
      month: "long",
      day: "numeric",
      timeZone: "UTC",
    })
  );

  eleventyConfig.addCollection("posts", (collection) =>
    collection
      .getFilteredByGlob("site/posts/*.md")
      .filter((post) => post.fileSlug !== "README")
      .sort((a, b) => b.date - a.date)
  );

  return {
    dir: {
      input: "site",
      includes: "_includes",
      data: "_data",
      output: "_site",
    },
    markdownTemplateEngine: "njk",
    htmlTemplateEngine: "njk",
  };
};
