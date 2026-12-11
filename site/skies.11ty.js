const { renderSky, scenes } = require("../lib/sky");

module.exports = class {
  data() {
    return {
      plates: Object.keys(scenes).flatMap(scene =>
        ["landscape", "portrait"].map(format => ({ scene, format }))),
      pagination: { data: "plates", size: 1, alias: "plate" },
      permalink: ({ plate }) => `skies/${plate.scene}-${plate.format}.svg`,
      eleventyExcludeFromCollections: true,
    };
  }

  render({ plate }) {
    return renderSky(plate.scene, plate.format);
  }
};
