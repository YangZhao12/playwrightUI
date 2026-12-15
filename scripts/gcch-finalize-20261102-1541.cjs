const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');
const root = path.dirname(__dirname);
const directory = path.join(root, 'artifacts', 'gcch-document-batch-20261102-1541');
const inventory = path.join(directory, 'batch-inventory.json');
const batch = JSON.parse(fs.readFileSync(inventory, 'utf8'));
if (batch.status === 'Running') throw new Error('Batch is still running.');
if (batch.finalEvidenceReview) {
  if (!process.argv.includes('--review-persistence') || batch.postRunPersistenceReview) throw new Error('Batch is already finalized.');
  const item = batch.items.find(item => item.id === 'api-033');
  const scenario = item.scenarios.find(scenario => scenario.name === 'Update a section');
  if (!scenario.originalError?.startsWith('EPERM: operation not permitted, rename ') ||
      scenario.steps.length !== 1 || scenario.steps[0].status !== 'Running' || scenario.steps[0].name !== 'Teams → Places' ||
      fs.readFileSync(scenario.snapshot, 'utf8').includes('- iframe')) {
    throw new Error('Evidence does not establish the reviewed before-action persistence failure.');
  }
  fs.copyFileSync(inventory, path.join(directory, 'batch-inventory-before-persistence-review.json'), fs.constants.COPYFILE_EXCL);
  const reviewedAt = new Date().toISOString();
  for (const record of [scenario, item.attempts.at(-1).scenarios.find(value => value.documentSurface === scenario.documentSurface)]) {
    record.failurePhase = 'preparation';
    record.failureKind = 'evidence-persistence';
    record.steps[0].originalStatus = record.steps[0].status;
    record.steps[0].status = 'Not run';
    record.steps[0].reason = 'Initial checkpoint persistence failed before this UI action was invoked.';
    record.steps.unshift({
      name: 'Persist scenario checkpoint before UI action', phase: 'preparation', status: 'Failed',
      documentActions: [], error: record.originalError, screenshot: record.failureScreenshot,
      startedAt: record.steps[0].startedAt, finishedAt: record.finishedAt,
      reviewedAt, reconstruction: 'Explicit post-run correction from the original runner call order, EPERM error and Teams-only failure snapshot. Original JSON retained in the before-review backup.',
    });
  }
  batch.postRunPersistenceReview = {
    reviewedAt, id: item.id, name: scenario.name, uiRetested: false,
    previousReport: 'gcch-document-batch-20261102-1541-report.docx',
    supersedingReport: 'gcch-document-batch-20261102-1541-report-v2.docx',
    fix: 'Serialize pending-file writes; retry only transient Windows rename errors with explicit warnings and a bounded delay. Original UI failure remains Failed/Inconclusive.',
  };
}
const hash = filename => createHash('sha256').update(fs.readFileSync(filename)).digest('hex').toUpperCase();
for (const [filename, expected] of [
  [batch.document, batch.sourceDocumentHash],
  [path.join(root, 'tests', 'GCCH-Template.js'), batch.templateHashBefore],
  [path.join(root, 'tests', 'Template.js'), batch.otherTemplateHashBefore],
]) if (hash(filename) !== expected) throw new Error(`Protected source changed: ${path.basename(filename)}`);
if (batch.status === 'Completed with results' && batch.items.some(item => !item.completed)) throw new Error('Completed batch contains unfinished interfaces.');
const counts = Object.fromEntries(['Passed', 'Failed', 'Not applicable', 'Not run'].map(status => [status, 0]));
const failures = [];
const warnings = [];
let executed = 0;
for (const item of batch.items) {
  if (item.attempts.length > 5) throw new Error(`Execution limit exceeded: ${item.id}`);
  const surfaces = [...new Set(item.occurrences.map(occurrence => occurrence.surface))];
  for (const surface of surfaces) {
    const scenario = item.attempts.at(-1)?.scenarios.find(scenario => scenario.documentSurface === surface);
    const status = scenario?.status || (item.status === 'Not applicable' ? 'Not applicable' : 'Not run');
    if (!(status in counts)) throw new Error(`Non-final status: ${item.id}: ${status}`);
    counts[status]++;
    if (['Passed', 'Failed'].includes(status)) {
      executed++;
      const screenshot = status === 'Passed' ? scenario.finalScreenshot : scenario.failureScreenshot;
      if ((!screenshot || !fs.existsSync(screenshot)) && !scenario.evidenceError) throw new Error(`Missing evidence: ${item.id}`);
    }
    if (scenario) {
      for (const step of scenario.steps) {
        if (!['preparation', 'target', 'verification'].includes(step.phase) || !Array.isArray(step.documentActions)) {
          throw new Error(`Missing structured phase or document mapping: ${item.id}: ${step.name}`);
        }
      }
      if (status === 'Passed' && scenario.documentActions.some(action => action.status !== 'Passed')) throw new Error(`Incomplete passed UI path: ${item.id}`);
      if (status === 'Failed') {
        let observation = scenario.reason;
        if (item.id === 'api-057' && scenario.steps.some(step => step.name === 'Open a task' && step.status === 'Passed') &&
            scenario.steps.some(step => step.name === 'Open Task Chat' && step.status === 'Failed')) {
          const snapshot = fs.readFileSync(scenario.snapshot, 'utf8');
          if (!snapshot.includes('tab "Task details"') || !snapshot.includes('tab "Attachments"')) {
            throw new Error('Planner task-details evidence no longer matches the reviewed observation.');
          }
          observation = '任务详情已加载，显示 Task details 和 Attachments；未定位到预期 Task Chat 入口。未进入输入或发送步骤；仍不能排除资源类型或入口差异，因此保留 Inconclusive，不推断账号、Graph API 或整个 GCCH 云不支持。';
        }
        failures.push({
          id: item.id, name: scenario.name, failurePhase: scenario.failurePhase,
          availability: scenario.availability, reason: scenario.reason, observation, failureKind: scenario.failureKind,
          earliestUnreachedTarget: scenario.earliestUnreachedTarget,
          remainingSteps: scenario.remainingSteps, screenshot: scenario.failureScreenshot, snapshot: scenario.snapshot,
          stopReason: 'Required continuation condition was not met after bounded checking. Evidence saved; no observed replacement control supports repeating the same failure.',
        });
      }
      for (const cleanup of scenario.cleanup || []) if (cleanup.status !== 'Passed') warnings.push({ id: item.id, ...cleanup });
    }
  }
}
const groups = {};
for (const failure of failures) {
  const category = /^Work hours and location are not supported/.test(failure.reason) ? 'Work-hours account restriction' :
    /^You can't use Places with this account/.test(failure.reason) ? 'Places account restriction' :
      failure.failureKind === 'evidence-persistence' ? 'Evidence persistence/preparation blocker' :
      failure.failurePhase === 'preparation' ? 'Preparation blocker; target unavailable for validation' : 'UI/loading/automation blocker';
  groups[category] = (groups[category] || 0) + 1;
}
batch.rawRunnerUiCounts = batch.uiCounts;
batch.uiCounts = counts;
batch.finalEvidenceReview = {
  reviewedAt: new Date().toISOString(), failureGroups: groups, failures, cleanupReviews: warnings,
  sourceDocumentUnchanged: true, sourceTemplatesUnchanged: true, executedScenarios: executed,
  targetPathsExcludePreparationAndInternalEvents: true,
  finalAutomaticRepliesDisabled: batch.state.autoReplyPending === false && Boolean(batch.state.autoReplyFinalSafetyVerifiedAt),
  plannerExistingResourceReference: batch.state.plannerReference,
};
batch.budgetAudit = batch.items.map(item => ({
  id: item.id, executions: item.attempts.length, maximumExecutions: 5,
  budgetStartedAt: item.budgetStartedAt, maximumDurationMs: 1_200_000,
  totalElapsedMs: item.attempts.at(-1)?.totalElapsedMs,
}));
fs.writeFileSync(inventory, JSON.stringify(batch, null, 2));
console.log(JSON.stringify({ status: batch.status, counts, failureGroups: groups, cleanupWarnings: warnings.length,
  sourceTemplatesUnchanged: true, finalAutomaticRepliesDisabled: batch.finalEvidenceReview.finalAutomaticRepliesDisabled,
  targetGraphRequestsObserved: batch.targetGraphRequestsObserved }, null, 2));
