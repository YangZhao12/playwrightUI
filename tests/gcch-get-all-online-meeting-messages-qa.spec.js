import { test, expect } from '@playwright/test';
import fs from 'node:fs/promises';
import path from 'node:path';
import { createHash } from 'node:crypto';

// Run: npx playwright test gcch-get-all-online-meeting-messages-qa.spec.js --headed
// Document: Inscope Override - GCCH - Feature Not Available.docx,
// Viva Engage - Online Meeting Engagement Conversation,
// cloudcommunications-getallonlinemeetingmessages.py, Endpoint 1.
// UI comments do not validate the application-permission tenant-wide export API.
// The unique test comment is retained in the webinar Q&A if posting succeeds.
test.use({ locale: 'en-US', trace: 'off', screenshot: 'off', video: 'off' });

test('GCCH online meeting messages - webinar Q&A comment', async ({ page }, testInfo) => {
  test.setTimeout(600_000);
  page.setDefaultTimeout(30_000);
  const root = path.dirname(testInfo.config.configFile);
  const templatePath = path.join(root, 'tests', 'Template.js');
  const template = await fs.readFile(templatePath, 'utf8');
  const hash = value => createHash('sha256').update(value).digest('hex');
  const runId = `${new Date().toISOString().replace(/[:.]/g, '-')}-${process.pid}-${testInfo.retry}`;
  const evidenceDir = path.join(root, 'artifacts', 'gcch-get-all-online-meeting-messages-qa', runId);
  await fs.mkdir(evidenceDir, { recursive: true });
  const message = `GCCH QA UI validation ${runId}`;
  const names = [
    'Open Teams using unchanged Template.js login',
    'Open Chat and the template webinar',
    'Open the webinar Q&A tab',
    'Write a unique Q&A comment',
    'Post the comment and verify it is displayed',
    'Reopen Q&A and verify the comment persists',
  ];
  const result = {
    startedAt: new Date().toISOString(),
    endpoint: 'GET https://graph.microsoft.us/v1.0/communications/getAllOnlineMeetingMessages',
    document: {
      filename: 'Inscope Override - GCCH - Feature Not Available.docx',
      section: 'Viva Engage - Online Meeting Engagement Conversation',
      script: 'cloudcommunications-getallonlinemeetingmessages.py',
      endpoint: 'Endpoint 1 - cloudCommunications: getAllOnlineMeetingMessages',
      surface: 'Teams Chat > Open a Webinar > Select Q&A > Enter a Q&A comment > Post the Q&A comment',
      prerequisites: 'GCCH tenant, authorized test account and accessible webinar with Q&A. The API requires application permissions.',
      expectedApiStatus: 200,
      expectedApiShape: 'A collection of engagementConversationMessage objects representing Q&A messages.',
      expectedOnGcch: 'Fail / not available on GCCH',
      historicalActual: "400 BadRequest - Resource not found for the segment 'getAllOnlineMeetingMessages'.",
      override: 'FEATURE_NOT_AVAILABLE; the historical API failure matches the override.',
    },
    availability: 'Inconclusive',
    reason: 'UI workflow has not completed.',
    templateHashBefore: hash(template),
    evidenceDir,
    steps: names.map(name => ({ name, status: 'Not run' })),
    graphResponses: [],
    relatedWriteResponses: [],
    testData: { webinar: 'Webinar-oneTset', message, postAttempted: false, confirmedPosted: false },
    scope: {
      ui: 'Documented webinar Q&A comment workflow, with persistence verification.',
      directApi: 'Passive observation only; application-permission tenant-wide export is not executed.',
      formatConversion: 'Not applicable.',
    },
  };
  const secrets = [...template.matchAll(/\.fill\('((?:\\.|[^'])*)'\)/g)].map(match => match[1]);
  function safeError(error) {
    let text = error instanceof Error ? error.message : String(error);
    for (const secret of secrets) text = text.split(secret).join('[REDACTED]');
    return text.replace(/https?:\/\/[^\s"'<>]+/g, value => value.split('?')[0]);
  }
  let authenticated = false;
  let activeStep;
  let authMonitor;
  let authMonitorTask = Promise.resolve();
  let mfaReported = false;
  const qa = page.locator('iframe[title="Q&A"]').contentFrame();
  const messagePattern = new RegExp(message.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  const publishedComment = qa.getByRole('group').filter({
    has: qa.getByRole('heading', { name: messagePattern }),
  });

  async function openQa() {
    const directTab = page.getByRole('tab', { name: 'Q&A', exact: true });
    if (await directTab.isVisible()) {
      await directTab.click();
    } else {
      await page.getByRole('tab', { name: /^(?:\d+ )?more tabs\.$/ }).click();
      await page.getByText('Q&A', { exact: true }).click();
    }
    await expect(page.locator('iframe[title="Q&A"]')).toBeVisible({ timeout: 60_000 });
    await expect(qa.getByRole('button', { name: 'Write a comment', exact: true })).toBeVisible({ timeout: 60_000 });
  }

  async function screenshot(name) {
    const filename = path.join(evidenceDir, `${name}.png`);
    await page.screenshot({
      path: filename, fullPage: true, timeout: 10_000,
      mask: authenticated ? [page.locator('input[type="password"]')] : [page.locator('body')],
    });
    await testInfo.attach(name, { path: filename, contentType: 'image/png' });
    return filename;
  }

  async function step(index, action) {
    activeStep = result.steps[index];
    activeStep.startedAt = new Date().toISOString();
    activeStep.status = 'Running';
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
        url.pathname.replace(/\/$/, '') === '/v1.0/communications/getAllOnlineMeetingMessages' &&
        response.request().method() === 'GET') {
      result.graphResponses.push({
        method: 'GET', path: '/v1.0/communications/getAllOnlineMeetingMessages', status: response.status(),
      });
    }
    if (authenticated && response.request().method() === 'POST' &&
        /comment|discussion|message/i.test(url.pathname) &&
        /yammer|engage|qna|qasvc/i.test(url.hostname)) {
      result.relatedWriteResponses.push({
        method: 'POST', host: url.hostname, path: '[redacted Q&A-related write path]', status: response.status(),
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
      page.setDefaultTimeout(300_000);
      authMonitor = setInterval(() => {
        authMonitorTask = authMonitorTask.then(async () => {
          if (mfaReported || authenticated) return;
          const challenge = page.getByText(/Approve sign in request|Verify your identity|Enter verification code|Enter code/i).first();
          if (await challenge.isVisible()) {
            mfaReported = true;
            result.authenticationCheckpoint = await screenshot('authentication-checkpoint-redacted');
            console.log(`MFA_REQUIRED: complete authentication manually in the headed browser. Evidence: ${evidenceDir}`);
          }
        }).catch(error => {
          result.authenticationMonitorError = safeError(error);
          console.error('Authentication evidence monitor:', result.authenticationMonitorError);
        });
      }, 1500);
      try {
        await new AsyncFunction('page', login)(page);
      } finally {
        clearInterval(authMonitor);
        await authMonitorTask;
        page.setDefaultTimeout(30_000);
      }
      await expect(page.getByRole('button', { name: 'View more apps' })).toBeVisible({ timeout: 90_000 });
      authenticated = true;
    });

    await step(1, async () => {
      await page.getByRole('button', { name: 'Chat (Ctrl+Shift+2)' }).click();
      const webinar = page.getByTestId('simple-collab-dnd-rail').getByText(result.testData.webinar, { exact: true });
      await webinar.click({ timeout: 45_000 });
    });

    await step(2, async () => {
      await openQa();
    });

    await step(3, async () => {
      await qa.getByRole('button', { name: 'Write a comment', exact: true }).click();
      const editor = qa.getByRole('textbox', { name: 'Write a comment', exact: true });
      await expect(editor).toBeEditable();
      await editor.fill(message);
      if (await editor.evaluate(element => element.matches('input, textarea'))) {
        await expect(editor).toHaveValue(message);
      } else {
        await expect(editor).toContainText(message);
      }
      await expect(qa.getByRole('button', { name: 'Post', exact: true })).toBeEnabled();
    });

    await step(4, async () => {
      result.testData.postAttempted = true;
      await qa.getByRole('button', { name: 'Post', exact: true }).click();
      await expect(publishedComment).toBeVisible({ timeout: 90_000 });
      await expect(publishedComment.getByText(message, { exact: true })).toBeVisible();
      result.testData.confirmedPosted = true;
    });

    await step(5, async () => {
      await page.getByRole('tab', { name: 'Chat', exact: true }).click();
      await expect(page.locator('iframe[title="Q&A"]')).not.toBeVisible({ timeout: 30_000 });
      await openQa();
      await expect(publishedComment).toBeVisible({ timeout: 60_000 });
      await expect(publishedComment.getByText(message, { exact: true })).toBeVisible();
      result.testData.persistedAfterReopen = true;
    });
    result.availability = 'Available';
    result.reason = 'The documented webinar Q&A comment was posted, displayed and remained visible after switching to Chat and reopening Q&A. This verifies the UI only, not the tenant-wide Graph export API.';
  } catch (error) {
    const failure = safeError(error);
    result.failure = failure;
    result.reason = authenticated
      ? 'The documented UI workflow could not complete. Inspect failure evidence; a loading, data, permissions or automation problem does not prove GCCH feature unavailability.'
      : 'Authentication or Teams readiness prevented Q&A validation.';
    if (activeStep) {
      activeStep.status = 'Failed';
      activeStep.failure = failure;
      activeStep.finishedAt = new Date().toISOString();
    }
    try {
      result.failureScreenshot = await screenshot('failure');
      if (authenticated) {
        const snapshotPath = path.join(evidenceDir, 'failure-aria.txt');
        const sections = [await page.locator('body').ariaSnapshot({ timeout: 10_000 })];
        await fs.writeFile(snapshotPath, sections[0]);
        result.failureSnapshot = snapshotPath;
        const iframe = page.locator('iframe[title="Q&A"]');
        const handle = await iframe.count() ? await iframe.elementHandle() : null;
        const frame = handle ? await handle.contentFrame() : null;
        if (frame) sections.push(await frame.locator('body').ariaSnapshot({ timeout: 10_000 }));
        await fs.writeFile(snapshotPath, sections.join('\n--- Q&A iframe ---\n'));
        result.failureSnapshot = snapshotPath;
      }
    } catch (captureError) {
      result.evidenceError = safeError(captureError);
      console.error('Failure evidence:', result.evidenceError);
    }
    throw new Error(failure);
  } finally {
    clearInterval(authMonitor);
    await authMonitorTask;
    result.templateHashAfter = hash(await fs.readFile(templatePath));
    result.templateUnchanged = result.templateHashBefore === result.templateHashAfter;
    result.finishedAt = new Date().toISOString();
    result.durationMs = Date.parse(result.finishedAt) - Date.parse(result.startedAt);
    result.directApiConclusion = result.graphResponses.length
      ? 'See passively observed target GET statuses; application-permission export response shape and tenant coverage were not independently validated.'
      : 'No target Graph GET was observed. The tenant-wide export API remains unverified.';
    const reportPath = path.join(evidenceDir, 'result.json');
    await fs.writeFile(reportPath, JSON.stringify(result, null, 2));
    await testInfo.attach('validation-result', { path: reportPath, contentType: 'application/json' });
    console.log(`Evidence: ${evidenceDir}`);
    console.log(`UI conclusion: ${result.availability}. Template unchanged: ${result.templateUnchanged}`);
    expect(result.templateUnchanged, 'Template.js must remain unchanged').toBe(true);
  }
});
