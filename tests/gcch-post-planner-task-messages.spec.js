import { test, expect } from '@playwright/test';
import fs from 'node:fs/promises';
import path from 'node:path';
import { createHash } from 'node:crypto';

// Run: npx playwright test gcch-post-planner-task-messages.spec.js --headed
// Source: Inscope Override - GCCH - Feature Not Available.docx, Planner,
// plannertask-post-messages.py, Endpoint 1. A uniquely named comment is retained.
test.use({ locale: 'en-US', trace: 'off', video: 'off', screenshot: 'off' });

test('GCCH Planner task messages - send and persist a comment', async ({ page }, testInfo) => {
  test.setTimeout(420_000);
  page.setDefaultTimeout(30_000);
  const root = path.dirname(testInfo.config.configFile);
  const templatePath = path.join(root, 'tests', 'Template.js');
  const template = await fs.readFile(templatePath, 'utf8');
  const hash = content => createHash('sha256').update(content).digest('hex');
  const runId = `${new Date().toISOString().replace(/[:.]/g, '-')}-${process.pid}-${testInfo.retry}`;
  const evidenceDir = path.join(root, 'artifacts', 'gcch-post-planner-task-messages', runId);
  await fs.mkdir(evidenceDir, { recursive: true });
  const message = `GCCH UI validation ${runId}`;
  const names = [
    'Open Teams using the unchanged Template.js login block',
    'Open Planner and My plans',
    'Open a plan and select a task',
    'Open Comments and enter the unique message',
    'Send the message and verify it is displayed',
    'Reopen the task and verify the persisted message',
  ];
  const result = {
    startedAt: new Date().toISOString(),
    endpoint: 'POST https://graph.microsoft.us/beta/planner/tasks/{task-id}/messages',
    document: {
      filename: 'Inscope Override - GCCH - Feature Not Available.docx',
      section: 'Planner > plannertask-post-messages.py > Endpoint 1',
      surface: 'Planner > My planner > Select any planner > Select any task > Click Comments > Enter message > Send',
      prerequisites: 'GCCH tenant and authorized test account; a plan and a task accessible in Teams.',
      expectedApiStatus: 201,
      expectedOnGcch: 'Fail / not available on GCCH',
      historicalActual: "400 BadRequest - Resource not found for the segment 'messages'.",
      override: 'FEATURE_NOT_AVAILABLE; the document considers the override correct based on its API failure.',
    },
    availability: 'Inconclusive',
    reason: 'The workflow has not completed.',
    evidenceDir,
    templateHashBefore: hash(template),
    steps: names.map(name => ({ name, status: 'Not run' })),
    graphResponses: [],
    testData: { message, sendAttempted: false, retained: false },
    scope: {
      ui: 'Send a Planner task comment and verify persistence after reopening the task.',
      directApi: 'Passive observation only; no direct API request is made by this test.',
      formatConversion: 'Not applicable.',
    },
  };
  const secrets = [...template.matchAll(/\.fill\('((?:\\.|[^'])*)'\)/g)].map(match => match[1]);
  const safeError = error => {
    let text = error instanceof Error ? error.message : String(error);
    for (const secret of secrets) text = text.split(secret).join('[REDACTED]');
    return text.replace(/https?:\/\/[^\s"'<>]+/g, value => value.split('?')[0]);
  };
  const planner = page.locator('iframe[title="Planner"]').contentFrame();
  let authenticated = false;
  let activeStep;
  let taskCard;
  let explicitRestriction;
  let mfaMonitor;
  let mfaReported = false;

  async function screenshot(name) {
    const filename = path.join(evidenceDir, `${name}.png`);
    await page.screenshot({
      path: filename, fullPage: true, timeout: 10_000,
      mask: authenticated
        ? [page.locator('input'), page.locator('[contenteditable="true"][aria-label*="code" i]')]
        : [page.locator('body')],
    });
    await testInfo.attach(name, { path: filename, contentType: 'image/png' });
    return filename;
  }

  async function step(index, action) {
    activeStep = result.steps[index];
    activeStep.status = 'Running';
    activeStep.startedAt = new Date().toISOString();
    await test.step(activeStep.name, async () => {
      await action();
      activeStep.screenshot = await screenshot(`${index + 1}-passed`);
      activeStep.status = 'Passed';
      activeStep.finishedAt = new Date().toISOString();
    });
  }

  page.on('response', response => {
    const url = new URL(response.url());
    if (url.hostname === 'graph.microsoft.us' &&
        /^\/beta\/planner\/tasks\/[^/]+\/messages\/?$/.test(url.pathname) &&
        response.request().method() === 'POST') {
      result.graphResponses.push({
        method: 'POST', path: '/beta/planner/tasks/{task-id}/messages', status: response.status(),
      });
    }
  });

  try {
    await step(0, async () => {
      const startMarker = '// 打开 Teams / Open Teams.';
      const endMarker = '// Teams 已打开 / Teams is opened.';
      const start = template.indexOf(startMarker);
      const end = template.indexOf(endMarker);
      expect(start, 'Template login start marker must exist').toBeGreaterThanOrEqual(0);
      expect(end, 'Template login end marker must follow the start').toBeGreaterThan(start);
      const login = template.slice(start, end + endMarker.length);
      const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor;
      page.setDefaultTimeout(120_000);
      mfaMonitor = setInterval(async () => {
        if (mfaReported) return;
        try {
          const challenge = page.getByText(/Approve sign in request|Verify your identity|Enter the code displayed|Enter verification code|Enter code/i);
          if (await challenge.first().isVisible()) {
            mfaReported = true;
            console.log('MFA_REQUIRED: manual user completion is required in the headed browser.');
            result.authenticationCheckpoint = await screenshot('authentication-checkpoint');
          }
        } catch (error) {
          result.authenticationMonitorError = safeError(error);
          console.error('Authentication checkpoint monitor:', safeError(error));
        }
      }, 3000);
      try {
        await new AsyncFunction('page', login)(page);
      } finally {
        clearInterval(mfaMonitor);
        page.setDefaultTimeout(30_000);
      }
      await expect(page.getByRole('button', { name: 'View more apps' })).toBeVisible({ timeout: 90_000 });
      authenticated = true;
    });

    await step(1, async () => {
      const pinnedPlanner = page.locator('[id="com.microsoft.teamspace.tab.planner"]');
      if (await pinnedPlanner.isVisible()) {
        await pinnedPlanner.click();
      } else {
        await page.getByRole('button', { name: 'View more apps' }).click();
        await page.getByRole('searchbox', { name: 'Search for apps' }).fill('planner');
        await page.getByRole('button', { name: 'Planner', exact: true }).click();
      }
      await expect(page.locator('iframe[title="Planner"]')).toBeVisible({ timeout: 60_000 });
      await planner.getByTestId('left-nav-option-myplans').click({ timeout: 60_000 });
      await expect(planner.getByTestId('open-button').first()).toBeVisible({ timeout: 60_000 });
    });

    await step(2, async () => {
      await planner.getByTestId('open-button').first().click();
      const cards = planner.getByRole('listitem').filter({ has: planner.getByTestId('task-card-content') });
      await expect(cards.first()).toBeVisible({ timeout: 60_000 });
      const preferred = planner.getByRole('listitem', { name: 'Test Task', exact: true });
      taskCard = await preferred.isVisible() ? preferred : cards.first();
      result.testData.taskCardText = await taskCard.innerText();
      await taskCard.getByTestId('task-card-content').click();
      await expect(planner.getByTestId('task-editor-dismiss-button')).toBeVisible();
    });

    await step(3, async () => {
      await planner.getByRole('tab', { name: 'Comments', exact: true }).click();
      const comment = planner.getByRole('textbox', { name: 'New comment', exact: true });
      await expect(comment).toBeVisible();
      await expect(comment).toBeEditable();
      await comment.fill(message);
      await expect(comment).toHaveValue(message);
      await expect(planner.getByTestId('send-comment-button')).toBeEnabled();
    });

    await step(4, async () => {
      result.testData.sendAttempted = true;
      await planner.getByTestId('send-comment-button').click();
      await expect(planner.getByRole('textbox', { name: 'New comment', exact: true })).toBeEmpty({ timeout: 30_000 });
      await expect(planner.getByText(message, { exact: true })).toBeVisible({ timeout: 45_000 });
      result.testData.retained = true;
    });

    await step(5, async () => {
      await planner.getByTestId('task-editor-dismiss-button').click();
      await taskCard.getByTestId('task-card-content').click();
      await planner.getByRole('tab', { name: 'Comments', exact: true }).click();
      await expect(planner.getByText(message, { exact: true })).toBeVisible({ timeout: 45_000 });
      result.testData.persistedAfterReopen = true;
    });
    result.availability = 'Available';
    result.reason = 'The unique comment was sent, displayed, and still visible after closing and reopening the task.';
  } catch (error) {
    const failure = safeError(error);
    result.failure = failure;
    if (activeStep) {
      activeStep.status = 'Failed';
      activeStep.failure = failure;
      activeStep.finishedAt = new Date().toISOString();
    }
    try {
      result.failureScreenshot = await screenshot('failure');
    } catch (captureError) {
      result.screenshotFailure = safeError(captureError);
      console.error('Failure screenshot:', result.screenshotFailure);
    }
    if (authenticated) {
      try {
        const frame = page.frames().find(frame => frame.name() && frame.url().includes('tasks'));
        const plannerFrame = frame || await page.locator('iframe[title="Planner"]').elementHandle().then(handle => handle?.contentFrame());
        if (plannerFrame) {
          const snapshot = await plannerFrame.locator('body').ariaSnapshot({ timeout: 10_000 });
          const snapshotPath = path.join(evidenceDir, 'planner-failure-aria.txt');
          await fs.writeFile(snapshotPath, snapshot);
          result.failureSnapshot = snapshotPath;
          const restriction = plannerFrame.getByText(/comments (?:are |is )?(?:not available|disabled)|commenting (?:is )?disabled|your organization.*disabled.*comments/i);
          if (await restriction.first().isVisible()) explicitRestriction = await restriction.first().innerText();
        }
      } catch (snapshotError) {
        result.snapshotFailure = safeError(snapshotError);
        console.error('Planner failure evidence:', result.snapshotFailure);
      }
    }
    result.availability = explicitRestriction ? 'Not Available' : 'Inconclusive';
    result.reason = explicitRestriction || (authenticated
      ? 'A UI, loading, data, or automation failure prevented completion; this is not evidence of feature unavailability.'
      : 'Authentication or Teams readiness prevented the feature validation.');
    throw new Error(failure);
  } finally {
    clearInterval(mfaMonitor);
    result.templateHashAfter = hash(await fs.readFile(templatePath));
    result.templateUnchanged = result.templateHashBefore === result.templateHashAfter;
    result.finishedAt = new Date().toISOString();
    result.durationMs = Date.parse(result.finishedAt) - Date.parse(result.startedAt);
    result.directApiConclusion = result.graphResponses.length
      ? 'See the passively observed target request statuses; no independent direct API test was performed.'
      : 'No target Graph POST was observed; UI behavior does not prove this Graph endpoint is available.';
    const reportPath = path.join(evidenceDir, 'result.json');
    await fs.writeFile(reportPath, JSON.stringify(result, null, 2));
    await testInfo.attach('validation-result', { path: reportPath, contentType: 'application/json' });
    console.log(`Evidence: ${evidenceDir}`);
    console.log(`UI conclusion: ${result.availability}. Template unchanged: ${result.templateUnchanged}`);
    expect(result.templateUnchanged, 'Template.js must remain unchanged').toBe(true);
  }
});
