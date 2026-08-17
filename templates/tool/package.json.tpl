{
  "name": "{{packageName}}",
  "version": "0.1.0",
  "type": "module",
  "main": "lib/index.js",
  "files": ["lib", "cordis.patch.yml"],
  "scripts": { "build": "tsc" },
  "dependencies": {
    "@deepseek-ai/cordis": "latest",
    "@deepseek-ai/dsh-tools": "latest"
  },
  "devDependencies": { "typescript": "^5.5.0", "@types/node": "^22.0.0" },
  "dsh": { "bundle": { "patch": "./cordis.patch.yml" } }
}