const fs = require('node:fs');
const path = require('node:path');
const root = path.dirname(__dirname);
const filename = path.join(root, 'artifacts', 'gcch-document-batch-20261030', 'batch-inventory.json');
const batch = JSON.parse(fs.readFileSync(filename, 'utf8').replace(/^\uFEFF/, ''));
if (batch.schemaVersion === 2) throw new Error('Already migrated; do not repeat resume preparation.');
const now = new Date().toISOString();
const reviewed = new Set(['api-001', 'api-002', 'api-003', 'api-004', 'api-007', 'api-008', 'api-009']);
for (const item of batch.items) {
  const last = item.attempts.at(-1);
  item.completed = Boolean(last?.finishedAt && last.scenarios?.length);
  for (const attempt of item.attempts) {
    for (const scenario of attempt.scenarios || []) {
      scenario.originalStatus = scenario.status;
      if (scenario.status === 'Available') {
        scenario.status = 'Passed';
        scenario.availability = 'Available';
      } else if (['Inconclusive', 'Not Available'].includes(scenario.status)) {
        scenario.availability = scenario.status;
        scenario.status = 'Failed';
      } else {
        scenario.availability = scenario.status === 'Not applicable' ? 'Not applicable' : null;
      }
      if (reviewed.has(item.id) && scenario.failureScreenshot) {
        if (!fs.existsSync(scenario.failureScreenshot)) throw new Error(`Missing reviewed evidence: ${item.id}`);
        scenario.evidenceReview = {
          at: now, originalReason: scenario.reason,
          observation: 'Work hours and location are not supported for the account',
          evidence: scenario.failureScreenshot,
          scope: 'Current GCCH template account UI only; not a direct API or cloud-wide conclusion.',
        };
        scenario.status = 'Failed';
        scenario.availability = 'Not Available';
        scenario.reason = scenario.evidenceReview.observation;
        scenario.remainingSteps = [{ name: 'Remaining actions after the unsupported work-hours/location condition', status: 'Not run', reason: scenario.reason }];
      }
    }
  }
  if (reviewed.has(item.id)) {
    item.status = 'Failed';
    item.availability = 'Not Available';
    item.reasonBeforeEvidenceReview = item.reason;
    item.reason = 'Reviewed this interface own failure screenshot: Work hours and location are not supported for the account. UI unavailable for this account; direct Graph API was not independently tested.';
    item.scenarios = last.scenarios;
  } else if (item.status === 'Not applicable') {
    item.availability = 'Not applicable';
  } else if (item.status === 'Available') {
    item.status = 'Passed';
    item.availability = 'Available';
  } else if (item.status === 'Inconclusive') {
    item.status = 'Failed';
    item.availability = 'Inconclusive';
  } else if (item.status === 'Not run') {
    item.availability = null;
  }
  item.testFile ||= path.join(root, 'tests', 'gcch-batch-20261030', `${item.id}.js`);
  if (item.evidenceDirectory && item.completed) fs.writeFileSync(path.join(item.evidenceDirectory, 'result.json'), JSON.stringify(item, null, 2));
}
batch.schemaVersion = 2;
batch.status = 'Interrupted';
batch.stopReason = 'The previous process was stopped; its in-memory context cannot be recovered. User authorized a new GCCH-template login to resume from api-010.';
batch.reauthenticationAuthorizations ||= [];
batch.reauthenticationAuthorizations.push({ at: now, approved: true, resumeFrom: 'api-010', template: 'GCCH-Template.js', budgetReset: false });
batch.session.lostDetectedAt = now;
batch.session.interruption = 'Process stopped before finalization; detection timestamp is not an invented browser-close timestamp.';
batch.counts = Object.fromEntries(['Available', 'Not Available', 'Inconclusive', 'Not applicable', 'Not run'].map(value => [value, batch.items.filter(item => value === 'Not run' ? item.availability === null : item.availability === value).length]));
batch.statusCounts = Object.fromEntries(['Passed', 'Failed', 'Not applicable', 'Not run'].map(status => [status, batch.items.filter(item => item.status === status).length]));
batch.updatedAt = now;
fs.writeFileSync(filename, JSON.stringify(batch, null, 2));
console.log(`Saved schema v2: ${JSON.stringify(batch.statusCounts)}; resume only unfinished interfaces.`);
