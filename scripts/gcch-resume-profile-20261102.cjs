const fs = require('node:fs');
const path = require('node:path');
const directory = path.join(path.dirname(__dirname), 'artifacts', 'gcch-document-batch-20261102');
const inventory = path.join(directory, 'batch-inventory.json');
const batch = JSON.parse(fs.readFileSync(inventory, 'utf8'));
if (batch.status !== 'Completed with results' || batch.authorizedProfileRetry) throw new Error('Retry requires a completed initial batch and cannot be prepared twice.');
const ids = ['api-017', 'api-018'];
for (const id of ids) {
  const item = batch.items.find(item => item.id === id);
  if (item.status !== 'Failed' || item.attempts.length !== 1 || !item.scenarios[0].originalError.includes("getByRole('menuitem'")) throw new Error(`Unexpected original failure in ${id}`);
  const remaining = Date.parse(item.budgetStartedAt) + 20 * 60_000 - Date.now();
  if (remaining < 60_000) throw new Error(`${id} has insufficient remaining budget; separate authorization to extend is required.`);
}
fs.copyFileSync(inventory, path.join(directory, 'batch-inventory-before-profile-retry.json'), fs.constants.COPYFILE_EXCL);
batch.authorizedProfileRetry = {
  ids, authorizedAt: new Date().toISOString(),
  permission: 'User explicitly authorized only API 017 and 018 to be retried after correcting the selector, with a new unchanged-template login and manual MFA.',
  correction: 'Observed Office and Remote have role menuitemradio, not menuitem. Assert both within the work-location menu.',
  originalBudgetsPreserved: true,
};
for (const item of batch.items.filter(item => ids.includes(item.id))) item.completed = false;
fs.writeFileSync(inventory, JSON.stringify(batch, null, 2));
console.log(`Authorized continuation prepared for ${ids.join(', ')} only. Original attempts and deadlines preserved.`);
