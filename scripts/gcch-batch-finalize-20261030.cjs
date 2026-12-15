const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');
const root = path.dirname(__dirname);
const directory = path.join(root, 'artifacts', 'gcch-document-batch-20261030');
const filename = path.join(directory, 'batch-inventory.json');
const batch = JSON.parse(fs.readFileSync(filename, 'utf8'));
if (batch.finalEvidenceReview) throw new Error('Already finalized; refusing to repeat evidence review.');
const now = new Date().toISOString();
let scenarioReviews = 0;
function review(item, scenario) {
  if (scenario.status !== 'Failed') return;
  let observation;
  if (scenario.snapshot && fs.existsSync(scenario.snapshot)) {
    const snapshot = fs.readFileSync(scenario.snapshot, 'utf8');
    if (snapshot.includes("You can't use Places with this account")) {
      observation = "You can't use Places with this account. Contact your IT admin for assistance.";
    }
  }
  if (item.id === 'api-010' && scenario.failureScreenshot) {
    observation = 'Work hours and location are not supported for the account';
  }
  if (!observation) return;
  if (!scenario.failureScreenshot || !fs.existsSync(scenario.failureScreenshot)) throw new Error(`Missing restriction screenshot for ${item.id}.`);
  scenario.evidenceReview = {
    at: now, originalReason: scenario.reason, observation,
    evidence: scenario.failureScreenshot, snapshot: scenario.snapshot,
    scope: 'Current template account UI only. No direct API or cloud-wide availability conclusion.',
  };
  scenario.availability = 'Not Available';
  scenario.reason = observation;
  scenarioReviews++;
}
for (const item of batch.items) {
  for (const attempt of item.attempts) for (const scenario of attempt.scenarios || []) review(item, scenario);
  if (item.attempts.at(-1)?.scenarios?.length) item.scenarios = item.attempts.at(-1).scenarios;
  if (item.status === 'Failed') {
    item.availability = item.scenarios.every(scenario => ['Not Available', 'Not applicable'].includes(scenario.availability)) ? 'Not Available' : 'Inconclusive';
    item.reason = item.scenarios.map(scenario => `${scenario.name}: ${scenario.status} / ${scenario.availability} - ${scenario.reason}`).join('\n');
  }
  if (item.evidenceDirectory) fs.writeFileSync(path.join(item.evidenceDirectory, 'result.json'), JSON.stringify(item, null, 2));
}
batch.settingsRestoration = JSON.parse(fs.readFileSync(path.join(directory, 'settings-restoration-latest.json'), 'utf8'));
if (batch.settingsRestoration.status !== 'Passed' ||
    JSON.stringify(batch.settingsRestoration.original) !== JSON.stringify(batch.settingsRestoration.afterReopen)) {
  throw new Error('Original work-week settings were not verified.');
}
batch.finalEvidenceReview = { at: now, reviewedScenarioCount: scenarioReviews, noUiRetest: true, settingsCleanupIsNotApiRetest: true };
batch.counts = Object.fromEntries(['Available', 'Not Available', 'Inconclusive', 'Not applicable', 'Not run'].map(value => [value, batch.items.filter(item => value === 'Not run' ? item.availability === null : item.availability === value).length]));
batch.statusCounts = Object.fromEntries(['Passed', 'Failed', 'Not applicable', 'Not run'].map(status => [status, batch.items.filter(item => item.status === status).length]));
batch.targetGraphRequestsObserved = batch.items.flatMap(item => item.attempts.flatMap(attempt => attempt.graphResponses || [])).length;
for (const record of batch.templateHistory || []) {
  record.hashAfter = createHash('sha256').update(fs.readFileSync(path.join(root, 'tests', record.filename))).digest('hex').toUpperCase();
  record.unchanged = record.hashBefore.toUpperCase() === record.hashAfter;
}
batch.templateHashAfter = createHash('sha256').update(fs.readFileSync(path.join(root, 'tests', batch.templateFile))).digest('hex').toUpperCase();
batch.templateUnchanged = batch.templateHashBefore.toUpperCase() === batch.templateHashAfter;
if (!batch.templateUnchanged || batch.templateHistory.some(record => !record.unchanged)) throw new Error('Source template hash changed.');
if (batch.items.some(item => !item.completed)) throw new Error('Some APIs have not been handled.');
batch.updatedAt = now;
fs.writeFileSync(filename, JSON.stringify(batch, null, 2));
console.log(JSON.stringify({ counts: batch.counts, statusCounts: batch.statusCounts, targetGraphRequestsObserved: batch.targetGraphRequestsObserved, settingsRestoration: batch.settingsRestoration.status, templateUnchanged: batch.templateUnchanged }, null, 2));
