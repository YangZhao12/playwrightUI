const fs = require('node:fs');
const path = require('node:path');
const directory = path.join(path.dirname(__dirname), 'artifacts', 'gcch-document-batch-20261102-1452');
const inventory = path.join(directory, 'batch-inventory.json');
const batch = JSON.parse(fs.readFileSync(inventory, 'utf8'));
const item = batch.items.find(item => item.id === 'api-057');
if (batch.status !== 'Completed with results' || item.status !== 'Failed' || !batch.plannerContinuation) throw new Error('Unexpected Planner continuation state.');
if (item.attempts.length >= 5) throw new Error('Planner execution budget is exhausted.');
if (Date.parse(item.budgetStartedAt) + 20 * 60_000 - Date.now() < 90_000) throw new Error('Insufficient original time budget; no extension authorized.');
if (!batch.remainingPlannerAuthorization) {
  if (item.attempts.length !== 2) throw new Error('Remaining-attempt authorization must start after the observed second failure.');
  batch.remainingPlannerAuthorization = { grantedAt: new Date().toISOString(), maximumTotalAttempts: 5,
    deadline: batch.plannerContinuation.originalDeadline,
    scope: 'User explicitly authorized up to three further Planner-only attempts within the original deadline, including necessary unchanged-template logins and manual MFA. No retries of other interfaces.' };
}
const nextAttempt = item.attempts.length + 1;
fs.copyFileSync(inventory, path.join(directory, `batch-inventory-before-planner-attempt-${nextAttempt}.json`), fs.constants.COPYFILE_EXCL);
const fixture = batch.state.plannerFixture;
const lastError = item.scenarios[0]?.originalError || '';
if (fixture.creationAttempted && !fixture.planCreated && lastError.includes("name: 'Create', exact: true") &&
    lastError.includes('waiting for') && !lastError.includes('locator resolved') && !lastError.includes('attempting click action')) {
  fixture.unsubmittedCreationIntent = { at: fixture.creationAttemptedAt, attempt: item.attempts.at(-1).number,
    reason: 'The exact Create button never resolved, so its click was not dispatched. The actual observed button is Create basic plan.' };
  fixture.creationAttempted = false;
}
item.completed = false;
fs.writeFileSync(inventory, JSON.stringify(batch, null, 2));
console.log(`Prepared authorized Planner attempt ${nextAttempt}/5; original deadline ${batch.remainingPlannerAuthorization.deadline}.`);
