const fs = require('node:fs');
const path = require('node:path');
const directory = path.join(path.dirname(__dirname), 'artifacts', 'gcch-document-batch-20261102-1452');
const inventory = path.join(directory, 'batch-inventory.json');
const batch = JSON.parse(fs.readFileSync(inventory, 'utf8'));
if (batch.status !== 'Completed with results' || batch.plannerContinuation) throw new Error('Continuation requires a completed initial run and cannot be prepared twice.');
const item = batch.items.find(item => item.id === 'api-057');
if (item.status !== 'Failed' || item.attempts.length >= 5) throw new Error('Unexpected Planner status or exhausted attempt limit.');
if (Date.parse(item.budgetStartedAt) + 20 * 60_000 - Date.now() < 120_000) throw new Error('Insufficient original Planner budget; no deadline extension is authorized.');
fs.copyFileSync(inventory, path.join(directory, 'batch-inventory-before-planner-continuation.json'), fs.constants.COPYFILE_EXCL);
batch.plannerContinuation = { approvedAt: new Date().toISOString(),
  permission: 'User explicitly authorized another unchanged-template login and only Planner fixture creation/task-chat retest, retaining the original interface budget.',
  originalDeadline: new Date(Date.parse(item.budgetStartedAt) + 20 * 60_000).toISOString(),
};
const suffix = new Date().toISOString().replace(/[^0-9]/g, '').slice(0, 17);
batch.state.plannerFixture = { authorized: true, planName: `GCCH-UI-Plan-${suffix}`, taskName: `GCCH-UI-Task-${suffix}`, creationAttempted: false };
item.completed = false;
fs.writeFileSync(inventory, JSON.stringify(batch, null, 2));
console.log(`Prepared Planner-only continuation; deadline ${batch.plannerContinuation.originalDeadline}.`);
