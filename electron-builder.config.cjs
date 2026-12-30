const fs = require("fs"), path = require("path"), cfg = require("./app.config.json");
module.exports = {
  appId: cfg.appId,
  productName: cfg.name,
  directories: { output: "release" },
  files: ["dist/**", "electron/**", "package.json", "app.config.json", "!**/node_modules/**/*.{map,ts,mts,cts,md}", "!**/node_modules/**/src/**"],
  // Compilateur WebGPU (25 Mo) : Cap dessine en WebGL et ne s'en sert pas.
  afterPack: async (c) => { for (const f of ["dxcompiler.dll", "dxil.dll"]) fs.rmSync(path.join(c.appOutDir, f), { force: true }); },
  extraResources: [{ from: "electron/icones", to: "icones", filter: ["*.ico"] }],
  electronLanguages: ["fr", "en-US"],
  win: { target: ["dir"], icon: "build/icon.png" },
};
