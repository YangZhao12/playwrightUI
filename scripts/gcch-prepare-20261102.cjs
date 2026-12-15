const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');
const root = path.dirname(__dirname);
const directory = path.join(root, 'artifacts', 'gcch-document-batch-20261102');
const inventory = path.join(directory, 'batch-inventory.json');
const batch = JSON.parse(fs.readFileSync(inventory, 'utf8').replace(/^\uFEFF/, ''));
if (batch.preparedAt || batch.items.some(item => item.attempts.length)) throw new Error('Already prepared or executed.');
const modules = path.join(root, 'tests', 'gcch-batch-20261102');
fs.mkdirSync(modules, { recursive: true });
batch.templateFile = 'GCCH-Template.js';
batch.templateHashBefore = createHash('sha256').update(fs.readFileSync(path.join(root, 'tests', batch.templateFile))).digest('hex').toUpperCase();
batch.sourceDocumentHash = createHash('sha256').update(fs.readFileSync(batch.document)).digest('hex');
batch.authorization = 'User authorized a fresh complete UI run and current-account setting changes without restoration. No message sending or existing-data deletion. Task-created data only for Places writes.';
batch.restoreSettings = false;
batch.testFile = path.join(root, 'tests', 'gcch-document-batch-20261102.spec.js');
batch.schemaVersion = 3;
batch.preparedAt = new Date().toISOString();
batch.state = { created: {}, creationAttempts: [], deleted: [] };
for (const item of batch.items) {
  item.completed = false;
  item.testFile = path.join(modules, `${item.id}.js`);
  fs.writeFileSync(item.testFile, `import { executeScenario } from './scenarios';\n\nexport async function run(env, occurrence) {\n  if (env.item.id !== '${item.id}') throw new Error('Scenario dispatch mismatch.');\n  return executeScenario(env, occurrence);\n}\n`, { flag: 'wx' });
}
fs.writeFileSync(inventory, JSON.stringify(batch, null, 2));
console.log(`Prepared ${batch.items.length} independent modules with unchanged ${batch.templateFile}; restoration disabled by user authorization.`);
