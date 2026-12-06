const {execFileSync} = require('node:child_process');
const path = require('node:path');
const cache = new Map();
exports.loadCatalog = locale => {
  if (!cache.has(locale)) cache.set(locale, JSON.parse(execFileSync('ruby', [path.join(__dirname, '../resolve-knowledge.rb'), locale], {maxBuffer: 16 * 1024 * 1024})));
  return structuredClone(cache.get(locale));
};
