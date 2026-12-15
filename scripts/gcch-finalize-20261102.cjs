const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');
const root = path.dirname(__dirname);
const directory = path.join(root, 'artifacts', 'gcch-document-batch-20261102');
const inventory = path.join(directory, 'batch-inventory.json');
const batch = JSON.parse(fs.readFileSync(inventory, 'utf8'));
if (batch.finalEvidenceReview) throw new Error('Already finalized; refusing to overwrite the review.');
if (batch.status !== 'Completed with results' || batch.items.some(item => !item.completed)) throw new Error('Initial dispatch or authorized continuation is incomplete.');
const hash = filename => createHash('sha256').update(fs.readFileSync(filename)).digest('hex');
if (hash(batch.document) !== batch.sourceDocumentHash) throw new Error('Source document changed during the run.');
if (hash(path.join(root, 'tests', batch.templateFile)).toUpperCase() !== batch.templateHashBefore || !batch.templateUnchanged) throw new Error('Login template integrity check failed.');
const scenes = batch.items.flatMap(item => item.scenarios.map(scenario => ({ item, scenario })));
const count = status => scenes.filter(({ scenario }) => scenario.status === status).length;
const counts = Object.fromEntries(['Passed', 'Failed', 'Not applicable', 'Not run'].map(status => [status, count(status)]));
if (JSON.stringify(counts) !== JSON.stringify(batch.uiCounts)) throw new Error('UI count mismatch.');
const groups = {};
const reviews = [];
for (const { item, scenario } of scenes) {
  if (!['Passed', 'Failed'].includes(scenario.status)) continue;
  const screenshot = scenario.status === 'Passed' ? scenario.finalScreenshot : scenario.failureScreenshot;
  if (!screenshot || !fs.existsSync(screenshot)) throw new Error(`Missing final screenshot for ${item.id}: ${scenario.name}`);
  if (scenario.status !== 'Failed') continue;
  let group;
  if (/^Work hours and location are not supported for the account$/.test(scenario.reason)) group = 'Work-hours account restriction';
  else if (/^You can't use Places with this account/.test(scenario.reason)) group = 'Places account restriction';
  else if (['api-017', 'api-018'].includes(item.id) && /pre-core-title-bar/.test(scenario.reason)) group = 'Teams startup overlay blocks profile interaction';
  else if (item.id === 'api-023' && /name: 'Admin'/.test(scenario.reason)) group = 'Places loading/locator timeout; no account restriction established for this scene';
  else throw new Error(`Unreviewed failure category for ${item.id}: ${scenario.reason}`);
  groups[group] = (groups[group] || 0) + 1;
  reviews.push({ id: item.id, scene: scenario.name, category: group, screenshot, snapshot: scenario.snapshot });
}
batch.finalEvidenceReview = {
  at: new Date().toISOString(), uiCounts: counts, failureGroups: groups,
  userDecision: 'User declined any further UI runs and requested the report from current results.',
  finalAttemptsOnlyInWord: true, settingsRestoration: 'Not performed, as explicitly authorized by the user.',
  reviews,
};
batch.budgetAudit = batch.items.map((item, index) => ({
  id: item.id, uiAttempts: item.attempts.length,
  executionCountIncludingInitialLaunchFailure: item.attempts.length + (index === 0 ? 1 : 0),
  maximumExecutions: 5, budgetStartedAt: item.budgetStartedAt, deadline: new Date(Date.parse(item.budgetStartedAt) + 20 * 60_000).toISOString(),
}));
batch.commandAttempts.push({
  number: batch.commandAttempts.length + 1,
  at: batch.session.firstLoginAt, filter: 'gcch-document-batch-20261102.spec.js',
  scope: ['api-017', 'api-018'], authorization: 'Explicitly approved re-login and corrected-selector retry; existing deadlines retained.',
});
fs.writeFileSync(inventory, JSON.stringify(batch, null, 2));
console.log(JSON.stringify({ uiCounts: counts, failureGroups: groups, templateUnchanged: batch.templateUnchanged, sourceDocumentUnchanged: true }, null, 2));
