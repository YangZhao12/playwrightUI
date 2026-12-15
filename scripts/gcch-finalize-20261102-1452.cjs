const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');
const root = path.dirname(__dirname);
const directory = path.join(root, 'artifacts', 'gcch-document-batch-20261102-1452');
const inventory = path.join(directory, 'batch-inventory.json');
const batch = JSON.parse(fs.readFileSync(inventory, 'utf8'));
if (batch.finalEvidenceReview) throw new Error('Already finalized.');
if (batch.status === 'Running') throw new Error('Batch is still running.');
const hash = filename => createHash('sha256').update(fs.readFileSync(filename)).digest('hex').toUpperCase();
if (hash(batch.document) !== batch.sourceDocumentHash) throw new Error('Source document changed during execution.');
if (hash(path.join(root, 'tests', batch.templateFile)) !== batch.templateHashBefore || !batch.templateUnchanged) throw new Error('Selected login template changed.');
if (hash(path.join(root, 'tests', 'Template.js')) !== batch.otherTemplateHashBefore || !batch.otherTemplateUnchanged) throw new Error('Other source login template changed.');
if (batch.status === 'Completed with results' && batch.items.some(item => !item.completed)) throw new Error('Completed batch contains unfinished interfaces.');
const failures = [];
const cleanupReviews = [];
for (const item of batch.items) {
  for (const scenario of item.scenarios || []) {
    if (['Passed', 'Failed'].includes(scenario.status)) {
      const screenshot = scenario.status === 'Passed' ? scenario.finalScreenshot : scenario.failureScreenshot;
      if ((!screenshot || !fs.existsSync(screenshot)) && !scenario.evidenceError) throw new Error(`Missing final evidence without explicit error: ${item.id}`);
    }
    if (scenario.status === 'Failed') {
      const category = /^Work hours and location are not supported/.test(scenario.reason) ? 'Work-hours account restriction' :
        /^You can't use Places with this account/.test(scenario.reason) ? 'Places account restriction' : 'Other UI/loading/data/automation blocker';
      let assessment = scenario.reason;
      if (item.id === 'api-057' && batch.state.plannerFixture?.taskCreated &&
          scenario.originalError?.includes('task-editor-dismiss-button') &&
          fs.readFileSync(scenario.snapshot, 'utf8').includes('- dialog "Task details dialog for"')) {
        assessment = 'The dedicated private Personal plan and task were created and verified. Opening the task showed an empty Task details dialog; the expected dismiss control did not appear within 5 seconds. Task Chat and message sending were not reached. This is a UI loading/automation blocker, not proof that this account or GCCH does not support Task Chat. The authorized maximum of 5 attempts was reached.';
      }
      failures.push({ id: item.id, name: scenario.name, category, reason: scenario.reason, assessment, screenshot: scenario.failureScreenshot, snapshot: scenario.snapshot });
    }
    for (const cleanup of scenario.cleanup || []) {
      const verifiedOff = batch.state.changes.find(change => change.setting === 'Automatic replies' && change.finalEnabled === false &&
        Date.parse(change.at) >= Date.parse(cleanup.startedAt) && Date.parse(change.at) <= Date.parse(cleanup.finishedAt));
      if (cleanup.status === 'Failed') cleanupReviews.push({
        id: item.id, originalCleanupStatus: cleanup.status, originalError: cleanup.error,
        automaticRepliesDisabledBeforeDismissalFailure: Boolean(verifiedOff),
        disabledVerifiedAt: verifiedOff?.at,
        finalSameSessionSafetyVerifiedAt: batch.state.autoReplyFinalSafetyVerifiedAt,
        correctedDismissalVerified: batch.state.autoReplySettingsDismissalVerified === true,
        note: 'Retain the original dismissal failure. Do not convert a completed target UI test to failure merely because the later settings-page dismissal failed.',
      });
    }
  }
}
const groups = {};
for (const failure of failures) groups[failure.category] = (groups[failure.category] || 0) + 1;
batch.finalEvidenceReview = {
  reviewedAt: new Date().toISOString(), failureGroups: groups, failures, cleanupReviews,
  sourceDocumentUnchanged: true, sourceTemplatesUnchanged: true,
  latestOperationPreauthorizationApplied: true,
  finalAutomaticRepliesDisabled: batch.state.autoReplyPending === false && Boolean(batch.state.autoReplyFinalSafetyVerifiedAt),
  plannerResources: batch.state.plannerFixture?.planCreated ? {
    planName: batch.state.plannerFixture.planName, taskName: batch.state.plannerFixture.taskName,
    planCreated: true, taskCreated: batch.state.plannerFixture.taskCreated === true,
    ownershipVerified: batch.state.plannerFixture.ownershipVerified === true,
    disposition: 'Retained in Planner > My plans > Personal. No deletion was attempted.',
  } : null,
};
batch.budgetAudit = batch.items.map((item, index) => ({
  id: item.id, uiAttempts: item.attempts.length,
  executionCountIncludingInitialLaunchFailure: item.attempts.length + (index === 0 ? 1 : 0),
  maximumExecutions: 5, budgetStartedAt: item.budgetStartedAt, maximumDurationMs: 20 * 60_000,
  totalElapsedMs: item.attempts.at(-1)?.totalElapsedMs,
}));
fs.writeFileSync(inventory, JSON.stringify(batch, null, 2));
console.log(JSON.stringify({ status: batch.status, uiCounts: batch.uiCounts, failureGroups: groups, cleanupWarnings: cleanupReviews.length,
  finalAutomaticRepliesDisabled: batch.finalEvidenceReview.finalAutomaticRepliesDisabled,
  correctedDismissalVerified: batch.state.autoReplySettingsDismissalVerified,
  targetGraphRequestsObserved: batch.targetGraphRequestsObserved }, null, 2));
