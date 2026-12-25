const cfg = require("./app.config.json");
module.exports = {
  appId: cfg.appId,
  productName: cfg.name,
  directories: { output: "release" },
  files: ["dist/**", "electron/**", "package.json", "app.config.json"],
  extraResources: [{ from: "electron/icones", to: "icones", filter: ["*.ico"] }],
  electronLanguages: ["fr", "en-US"],
  win: { target: ["dir"], icon: "build/icon.png" },
};
