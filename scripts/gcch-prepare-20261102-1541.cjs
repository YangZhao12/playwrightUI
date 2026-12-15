const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');
const root = path.dirname(__dirname);
const name = 'gcch-document-batch-20261102-1541';
const directory = path.join(root, 'artifacts', name);
const modules = path.join(root, 'tests', 'gcch-batch-20261102-1541');
const inventory = path.join(directory, 'batch-inventory.json');
const batch = JSON.parse(fs.readFileSync(inventory, 'utf8').replace(/^\uFEFF/, ''));
if (batch.preparedAt || batch.items.some(item => item.attempts.length)) throw new Error('Batch already prepared or executed.');
const reference = JSON.parse(fs.readFileSync(path.join(directory, 'source-reference.json'), 'utf8').replace(/^\uFEFF/, ''));
const hash = filename => createHash('sha256').update(fs.readFileSync(filename)).digest('hex').toUpperCase();
const write = (filename, content) => fs.writeFileSync(filename, content, { flag: 'wx' });
batch.templateFile = 'GCCH-Template.js';
const template = fs.readFileSync(path.join(root, 'tests', batch.templateFile), 'utf8');
if (!template.includes('// 打开 Teams / Open Teams.') || template.indexOf('// Teams 已打开 / Teams is opened.') <= template.indexOf('// 打开 Teams / Open Teams.')) {
  throw new Error('Required original login boundaries missing.');
}
batch.templateHashBefore = hash(path.join(root, 'tests', batch.templateFile));
batch.otherTemplateHashBefore = hash(path.join(root, 'tests', 'Template.js'));
batch.sourceDocumentHash = hash(batch.document);
batch.authorization = { grantedAt: new Date().toISOString(), scope: 'User explicitly approved a fresh full headed run, unchanged-template login and new per-interface limits of five executions and twenty minutes. Resource operations follow the current prompt preauthorization.' };
batch.schemaVersion = 5;
batch.restoreSettings = true;
batch.cloud = null;
batch.preparedAt = new Date().toISOString();
batch.state = { created: {}, creationAttempts: [], deleted: [], changes: [] };
const previous = JSON.parse(fs.readFileSync(path.join(root, 'artifacts', 'gcch-document-batch-20261102-1452', 'batch-inventory.json'), 'utf8'));
if (previous.state.plannerFixture?.planCreated && previous.state.plannerFixture?.taskCreated) {
  batch.state.plannerReference = {
    planName: previous.state.plannerFixture.planName, taskName: previous.state.plannerFixture.taskName,
    previousAccountHash: previous.actor.accountHash, source: 'Existing dedicated test resource reference only; current presence and ownership must be reverified.',
  };
}
for (const item of batch.items) {
  item.completed = false;
  item.testFile = path.join(modules, `${item.id}.js`);
  for (const occurrence of item.occurrences) {
    const value = reference.endpointsByParagraph[String(occurrence.paragraph)];
    if (!value?.number) throw new Error(`Missing original Endpoint number: ${item.id}`);
    occurrence.endpointNumber = value.number;
    occurrence.endpointTitle = value.title;
  }
  write(item.testFile, `import { executeScenario } from './scenarios';\nexport async function run(env, occurrence) {\n  if (env.item.id !== '${item.id}') throw new Error('Scenario dispatch mismatch.');\n  return executeScenario(env, occurrence);\n}\n`);
}
const oldModules = path.join(root, 'tests', 'gcch-batch-20261102-1452');
for (const file of ['readiness.js', 'automatic-reply-safety.js']) write(path.join(modules, file), fs.readFileSync(path.join(oldModules, file), 'utf8'));
const settings = fs.readFileSync(path.join(oldModules, 'settings-and-planner.js'), 'utf8');
write(path.join(modules, 'automatic-reply.js'), settings.slice(0, settings.indexOf('async function createPrivatePlannerFixture')));
let runner = fs.readFileSync(path.join(root, 'tests', 'gcch-document-batch-20261102-1452.spec.js'), 'utf8').replace(/\r\n/g, '\n');
const replace = (before, after) => {
  if (runner.split(before).length !== 2) throw new Error(`Non-unique runner anchor: ${before}`);
  runner = runner.replace(before, after);
};
runner = runner.replaceAll('20261102-1452', '20261102-1541');
replace("const timezone =", "import timeline from './gcch-batch-20261102-1541/timeline.cjs';\nimport inventoryWriter from './gcch-batch-20261102-1541/inventory-writer.cjs';\n\nconst timezone =");
replace("const persist = async () => {", "const writeInventory = inventoryWriter.createInventoryWriter(inventory);\n  const persist = async () => {");
replace("await fs.writeFile(`${inventory}.pending`, JSON.stringify(batch, null, 2));\n    await fs.rename(`${inventory}.pending`, inventory);", "await writeInventory(JSON.stringify(batch, null, 2));");
replace("expect(batch.restoreSettings, 'Explicit no-restoration authorization').toBe(false);", "expect(batch.restoreSettings, 'Safe restoration enabled for this fresh batch').toBe(true);");
replace("const step = async (name, action) => {", "const step = async (name, action, details) => {");
replace("const entry = { name, status: 'Running', startedAt: new Date().toISOString() };", "const entry = { name, ...timeline.metadata(item, occurrence, name, details), status: 'Running', startedAt: new Date().toISOString() };");
replace("              await persist();\n              try {\n                await action();", "              try {\n                await persist();\n                entry.executionStartedAt = new Date().toISOString();\n                await action();");
replace("entry.status = 'Failed'; entry.error = safe(error);", `if (!entry.executionStartedAt) {
                  entry.status = 'Not run';
                  error.failurePhase = 'preparation';
                  scenario.steps.push({ name: 'Persist scenario checkpoint before UI action', phase: 'preparation',
                    documentActions: [], status: 'Failed', error: safe(error),
                    startedAt: entry.startedAt, finishedAt: new Date().toISOString() });
                } else {
                  entry.status = error.failurePhase === 'preparation' && entry.phase !== 'preparation' ? 'Not run' : 'Failed';
                  error.failurePhase ||= entry.phase;
                }
                entry.error = safe(error);`);
replace("step, persist, cleanup, state: batch.state,", "step, persist, cleanup, actor: batch.actor, state: batch.state,");
replace("scenario.finalScreenshot = scenario.steps.at(-1)?.screenshot;", "timeline.finishTimeline(scenario);\n              if (scenario.documentActions.some(action => action.status !== 'Passed')) throw new Error('Not all documented UI actions were completed.');\n              scenario.finalScreenshot = scenario.steps.filter(entry => entry.phase !== 'preparation').at(-1)?.screenshot;");
replace("scenario.finishedAt = new Date().toISOString();", "timeline.finishTimeline(scenario);\n              scenario.finishedAt = new Date().toISOString();");
batch.testFile = path.join(root, 'tests', `${name}.spec.js`);
write(batch.testFile, runner);
let report = fs.readFileSync(path.join(root, 'scripts', 'gcch-ui-report-20261102-1452.cjs'), 'utf8');
report = report.replaceAll('20261102-1452', '20261102-1541');
const reportBefore = "let actualPath = uiPath(steps.map(step => step.name));";
if (!report.includes(reportBefore)) throw new Error('Missing report path anchor.');
report = report.replace(reportBefore, "let actualPath = uiPath(steps.filter(step => step.phase !== 'preparation' && step.purpose !== 'internal' && step.status !== 'Not run').map(step => step.reportName));");
report = report.replace("if (!steps.some(step => step.status === 'Failed')) actualPath", "if (scenario.failurePhase === 'preparation') actualPath = uiPath([actualPath, '测试数据准备']);\n    if (!steps.some(step => step.status === 'Failed')) actualPath");
const assessmentStart = report.indexOf("  if (status === 'Failed') {\n    const review");
const assessmentEnd = report.indexOf("  const imageTitle", assessmentStart);
if (assessmentStart < 0 || assessmentEnd < 0) throw new Error('Missing report assessment anchors.');
report = report.slice(0, assessmentStart) + `  if (scenario?.failurePhase === 'preparation') {
    paragraph('准备阻塞：' + String(scenario.reason).replace(/\\\\u001b\\\\[[0-9;]*m/g, '').split('\\\\n')[0] +
      '；最早未到达的目标动作：' + (scenario.earliestUnreachedTarget?.text || '未知') + '。');
  }
` + report.slice(assessmentEnd);
write(path.join(root, 'scripts', 'gcch-ui-report-20261102-1541.cjs'), report);
for (const suffix of ['ps1', 'test.cjs']) {
  let content = fs.readFileSync(path.join(root, 'scripts', `gcch-ui-report-20261102-1452.${suffix}`), 'utf8').replaceAll('20261102-1452', '20261102-1541');
  if (suffix === 'test.cjs') content = content
    .replace("{ name: 'Teams → Panel', status:", "{ name: 'Teams → Panel', phase: 'target', reportName: 'Teams → Panel', status:")
    .replace("{ name: 'Panel → Check', status:", "{ name: 'Panel → Check', phase: 'target', reportName: 'Panel → Check', status:");
  write(path.join(root, 'scripts', `gcch-ui-report-20261102-1541.${suffix}`), content);
}
fs.writeFileSync(inventory, JSON.stringify(batch, null, 2));
console.log(`Prepared fresh batch: ${batch.items.length} APIs; phased evidence and target-only Word paths. No source templates modified.`);
