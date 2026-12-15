const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');
const root = path.dirname(__dirname);
const name = 'gcch-document-batch-20261102-1452';
const directory = path.join(root, 'artifacts', name);
const inventory = path.join(directory, 'batch-inventory.json');
const batch = JSON.parse(fs.readFileSync(inventory, 'utf8').replace(/^\uFEFF/, ''));
if (batch.preparedAt || batch.items.some(item => item.attempts.length)) throw new Error('Already prepared or executed.');
const reference = JSON.parse(fs.readFileSync(path.join(directory, 'source-reference.json'), 'utf8').replace(/^\uFEFF/, ''));
const modules = path.join(root, 'tests', 'gcch-batch-20261102-1452');
fs.mkdirSync(modules, { recursive: true });
batch.templateFile = 'GCCH-Template.js';
const hash = filename => createHash('sha256').update(fs.readFileSync(filename)).digest('hex').toUpperCase();
batch.templateHashBefore = hash(path.join(root, 'tests', batch.templateFile));
batch.otherTemplateHashBefore = hash(path.join(root, 'tests', 'Template.js'));
batch.sourceDocumentHash = hash(batch.document);
batch.authorization = 'Fresh full headed rerun explicitly authorized, with new independent per-interface limits of five executions and twenty minutes. Latest prompt preauthorizes test-account-owned or explicitly managed resources, including existing resources and necessary sending/publishing. No permission/security changes or out-of-scope recipients.';
batch.budgetAuthorizationAt = new Date().toISOString();
batch.restoreSettings = false;
batch.autoReplySafetyCleanup = 'Use a future scheduled interval; disable automation-test automatic replies after verification. Never enable external automatic replies.';
batch.cloud = null;
batch.schemaVersion = 4;
batch.preparedAt = new Date().toISOString();
batch.state = { created: {}, creationAttempts: [], deleted: [], changes: [] };
batch.testFile = path.join(root, 'tests', `${name}.spec.js`);
for (const item of batch.items) {
  item.completed = false;
  for (const occurrence of item.occurrences) {
    const metadata = reference.endpointsByParagraph[String(occurrence.paragraph)];
    if (!metadata?.number) throw new Error(`Missing original endpoint number: ${item.id}`);
    occurrence.endpointNumber = metadata.number;
    occurrence.endpointTitle = metadata.title;
  }
  item.testFile = path.join(modules, `${item.id}.js`);
  const content = `import { executeScenario } from './scenarios';\n\nexport async function run(env, occurrence) {\n  if (env.item.id !== '${item.id}') throw new Error('Scenario dispatch mismatch.');\n  return executeScenario(env, occurrence);\n}\n`;
  if (fs.existsSync(item.testFile)) {
    if (fs.readFileSync(item.testFile, 'utf8') !== content) throw new Error(`Conflicting scenario module: ${item.testFile}`);
  } else fs.writeFileSync(item.testFile, content, { flag: 'wx' });
}
let runner = fs.readFileSync(path.join(root, 'tests', 'gcch-document-batch-20261102.spec.js'), 'utf8').replace(/\r\n/g, '\n');
function replaceOnce(before, after) {
  if (runner.split(before).length !== 2) throw new Error(`Runner scaffolding anchor is not unique: ${before}`);
  runner = runner.replace(before, after);
}
runner = runner.replaceAll('gcch-document-batch-20261102', name);
replaceOnce("import { ValidationBlocked, detectFeatureRestriction } from './gcch-batch-20261030/scenarios';",
  "import { ValidationBlocked, detectFeatureRestriction, waitForTeamsReady, verifyAccount } from './gcch-batch-20261102-1452/readiness';");
replaceOnce("test('GCCH document UI validation 20261102 - sequential shared session'", "test('GCCH document UI validation 20261102-1452 - authorized full rerun'");
replaceOnce("    await checkSession();\n  }\n  batch.status", "    await checkSession();\n    await waitForTeamsReady(page);\n  }\n  batch.status");
replaceOnce("    authenticated = true;\n    batch.session.readyAt", "    await waitForTeamsReady(page);\n    batch.actor = await verifyAccount(page, secrets);\n    batch.cloud = batch.actor.cloud;\n    authenticated = true;\n    batch.session.readyAt");
replaceOnce("            try {\n              await ready();", `            const cleanup = async (name, action) => {
              const record = { name, status: 'Running', startedAt: new Date().toISOString() };
              scenario.cleanup ||= [];
              scenario.cleanup.push(record);
              try {
                await action();
                record.status = 'Passed';
                record.screenshot = await capture(item.evidenceDirectory, \`\${attempt.number}-\${attempt.scenarios.length}-cleanup-\${scenario.cleanup.length}\`);
                return true;
              } catch (error) {
                record.status = 'Failed'; record.error = safe(error);
                console.error('CLEANUP_FAILED:', record.error);
                return false;
              } finally {
                record.finishedAt = new Date().toISOString();
                await persist();
              }
            };
            try {
              await ready();`);
replaceOnce("step, persist, state: batch.state,", "step, persist, cleanup, state: batch.state,");
replaceOnce("    batch.finishedAt = new Date().toISOString();", `    batch.otherTemplateHashAfter = hash(await fs.readFile(path.join(root, 'tests', 'Template.js')));
    batch.otherTemplateUnchanged = batch.otherTemplateHashAfter === batch.otherTemplateHashBefore;
    batch.finishedAt = new Date().toISOString();`);
fs.writeFileSync(batch.testFile, runner, { flag: 'wx' });
fs.writeFileSync(inventory, JSON.stringify(batch, null, 2));
console.log(`Prepared ${batch.items.length} fresh API modules and ${path.basename(batch.testFile)}. Source headings and endpoint numbers retained.`);
