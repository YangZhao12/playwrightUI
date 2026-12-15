import { test, expect } from '@playwright/test';
import fs from 'node:fs/promises';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { ValidationBlocked, detectFeatureRestriction } from './gcch-batch-20261030/scenarios';

// Run: npx playwright test gcch-document-batch-20261030.spec.js --headed --project=chromium --retries=0 --repeat-each=1 --workers=1 --no-deps
// One context, one unchanged selected-template login, sequential independent API modules.
const localTimezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
if (!localTimezone || process.env.TZ) throw new Error('Local machine timezone must be verified without a TZ environment override.');
test.use({ locale: 'en-US', timezoneId: localTimezone, trace: 'off', video: 'off', screenshot: 'off' });
test.describe.configure({ retries: 0 });

test('GCCH document batch - sequential UI validation', async ({ page, context }, testInfo) => {
  const root = path.dirname(testInfo.config.configFile);
  const batchDir = path.join(root, 'artifacts', 'gcch-document-batch-20261030');
  const inventoryPath = path.join(batchDir, 'batch-inventory.json');
  const batch = JSON.parse((await fs.readFile(inventoryPath, 'utf8')).replace(/^\uFEFF/, ''));
  const templatePath = path.join(root, 'tests', batch.templateFile || 'Template.js');
  const template = await fs.readFile(templatePath, 'utf8');
  const hash = data => createHash('sha256').update(data).digest('hex');
  if (hash(template).toUpperCase() !== batch.templateHashBefore.toUpperCase()) {
    throw new Error('Template changed after inventory preparation; explicit reconciliation is required.');
  }
  test.setTimeout(batch.items.length * 20 * 60_000 + 120_000);
  page.setDefaultTimeout(15_000);
  page.setDefaultNavigationTimeout(45_000);
  const runId = `${new Date().toISOString().replace(/[:.]/g, '-')}-${process.pid}`;
  const batchId = runId.replace(/[^0-9]/g, '').slice(0, 17);
  const authDir = path.join(batchDir, 'authentication', runId);
  await fs.mkdir(authDir, { recursive: true });
  batch.status = 'Running';
  delete batch.stopReason;
  batch.runId = runId;
  batch.testFile = testInfo.file;
  batch.runner = { project: testInfo.project.name, retries: testInfo.project.retries, repeatEach: testInfo.project.repeatEach, workers: testInfo.config.workers, noDeps: true };
  batch.authorization = 'Current-account settings may be changed and restored; task-created data may be modified/deleted. Message sending and existing-data deletion are excluded.';
  batch.state ||= { created: {}, creationAttempts: [], deleted: [] };
  batch.sessions ||= [];
  if (batch.session) batch.sessions.push(batch.session);
  batch.session = { firstLoginAt: new Date().toISOString(), loginExecutions: 0, templateFile: path.basename(templatePath), mode: 'Memory only; no storageState, cookies, tokens or local storage exported.' };
  batch.commandAttempts ||= [];
  batch.commandAttempts.push({ runId, at: new Date().toISOString(), command: 'npx playwright test gcch-document-batch-20261030.spec.js --headed --project=chromium --retries=0 --repeat-each=1 --workers=1 --no-deps' });
  let authenticated = false;
  let active;
  let activeAttempt;
  let monitor;
  let monitorTask = Promise.resolve();
  let mfaReported = false;
  let stopping = false;
  const loginItem = batch.items.find(item => !item.completed);
  if (!loginItem) throw new Error('No unfinished interfaces remain; no login is needed.');
  const loginAttempt = {
    number: loginItem.attempts.length + 1, startedAt: new Date().toISOString(),
    scenarios: [], graphResponses: [], observations: [], phase: 'Shared login and first pending interface',
  };
  if (loginAttempt.number > 5) throw new Error('First pending interface attempt budget is exhausted.');
  loginItem.budgetStartedAt ||= new Date().toISOString();
  const firstDeadline = Date.parse(loginItem.budgetStartedAt) + 20 * 60_000;
  if (Date.now() >= firstDeadline - 30_000) throw new Error('First pending interface time budget is exhausted.');
  loginItem.attempts.push(loginAttempt);
  active = loginItem;
  activeAttempt = loginAttempt;
  const persist = async () => {
    batch.updatedAt = new Date().toISOString();
    const pending = `${inventoryPath}.pending`;
    await fs.writeFile(pending, JSON.stringify(batch, null, 2));
    await fs.rename(pending, inventoryPath);
  };
  const secrets = [...template.matchAll(/\.fill\('((?:\\.|[^'])*)'\)/g)].map(match => match[1]);
  function safeError(error) {
    let text = error instanceof Error ? error.message : String(error);
    for (const secret of secrets) text = text.split(secret).join('[REDACTED]');
    return text.replace(/https?:\/\/[^\s"'<>]+/g, value => value.split('?')[0]);
  }
  async function capture(directory, name) {
    const file = path.join(directory, `${name}.png`);
    await page.screenshot({
      path: file, fullPage: true, timeout: 10_000,
      mask: authenticated ? [page.locator('input[type="password"]')] : [page.locator('body')],
    });
    return file;
  }
  function sessionLost() {
    return page.isClosed() || !context.browser()?.isConnected() ||
      /login\.microsoft|login\.usgovcloudapi|login\.microsoftonline/.test(page.url());
  }
  async function checkSession() {
    if (sessionLost()) throw new ValidationBlocked('Shared authentication or browser session was lost.', 'Shared blocker');
    if (await page.getByText(/Too many requests|account has been locked|temporarily locked|access has been blocked/i).first().isVisible()) {
      throw new ValidationBlocked('Account lock, rate limit or access policy blocks this shared session.', 'Shared blocker');
    }
  }
  page.on('response', response => {
    if (!activeAttempt) return;
    const url = new URL(response.url());
    if (url.hostname !== 'graph.microsoft.us') return;
    const expected = new URL(active.url);
    const pattern = expected.pathname.split(/(%7B[^/]+?%7D|\{[^/]+?\})/i).map(part =>
      /^(?:%7B|\{)/i.test(part) ? '[^/]+' : part.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('');
    if (new RegExp(`^${pattern}/?$`).test(url.pathname) && response.request().method() === active.method) {
      activeAttempt.graphResponses.push({ method: active.method, path: expected.pathname, status: response.status() });
    }
  });
  try {
    batch.environment = await page.evaluate(() => ({
      language: navigator.language,
      timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      utcOffsetMinutes: -new Date().getTimezoneOffset(),
    }));
    expect(batch.environment.language).toBe('en-US');
    expect(batch.environment.timezone).toBe(localTimezone);
    expect(batch.environment.utcOffsetMinutes).toBe(-new Date().getTimezoneOffset());
    loginItem.budgetStartedAt ||= new Date().toISOString();
    await persist();
    const startMarker = '// 打开 Teams / Open Teams.';
    const endMarker = '// Teams 已打开 / Teams is opened.';
    const start = template.indexOf(startMarker);
    const end = template.indexOf(endMarker);
    expect(start, 'Template login start marker').toBeGreaterThanOrEqual(0);
    expect(end, 'Template login end marker').toBeGreaterThan(start);
    const login = template.slice(start, end + endMarker.length);
    const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor;
    page.setDefaultTimeout(Math.min(180_000, firstDeadline - Date.now() - 30_000));
    monitor = setInterval(() => {
      monitorTask = monitorTask.then(async () => {
        if (mfaReported || authenticated || stopping) return;
        if (await page.getByText(/Approve sign in request|Verify your identity|Enter verification code|Enter code/i).first().isVisible()) {
          mfaReported = true;
          batch.session.mfaAt = new Date().toISOString();
          batch.session.mfaScreenshot = await capture(authDir, 'mfa-redacted');
          await persist();
          console.log(`MFA_REQUIRED: user must manually complete authentication. Evidence: ${authDir}`);
        }
      }).catch(error => {
        batch.session.evidenceError = safeError(error);
        console.error('Authentication monitor:', batch.session.evidenceError);
      });
    }, 1500);
    batch.session.loginExecutions++;
    try {
      await new AsyncFunction('page', login)(page);
      await expect(page.getByRole('button', { name: 'View more apps' })).toBeVisible({ timeout: 90_000 });
      authenticated = true;
      batch.session.readyAt = new Date().toISOString();
      batch.session.readyScreenshot = await capture(authDir, 'teams-ready');
    } finally {
      clearInterval(monitor);
      await monitorTask;
      page.setDefaultTimeout(15_000);
    }
    for (const item of batch.items) {
      if (item.completed) continue;
      active = item;
      item.budgetStartedAt ||= new Date().toISOString();
      const deadline = Date.parse(item.budgetStartedAt) + 20 * 60_000;
      if (Date.now() >= deadline) {
        item.status = 'Failed'; item.availability = 'Inconclusive'; item.completed = true;
        item.reason = 'Per-interface 20-minute budget exhausted before dispatch.';
        await persist();
        continue;
      }
      const occurrenceScenarios = [...new Map(item.occurrences.map(occurrence => [occurrence.surface, occurrence])).values()];
      item.evidenceDirectory = path.join(batchDir, item.id, runId);
      await fs.mkdir(item.evidenceDirectory, { recursive: true });
      item.testFile = path.join(root, 'tests', 'gcch-batch-20261030', `${item.id}.js`);
      console.log(`START ${item.id}: ${item.method} ${item.url}`);
      const attempt = item === loginItem ? loginAttempt : {
        number: item.attempts.length + 1, startedAt: new Date().toISOString(),
        scenarios: [], graphResponses: [], observations: [],
        maxAttempts: 5, maxDurationMs: 20 * 60_000, deadline: new Date(deadline).toISOString(),
      };
      activeAttempt = attempt;
      if (item !== loginItem) item.attempts.push(attempt);
      let timeout;
      try {
        await checkSession();
        await page.goto('https://gov.teams.microsoft.us/v2');
        await checkSession();
        await expect(page.getByRole('button', { name: 'View more apps' })).toBeVisible({ timeout: 60_000 });
        const module = await import(pathToFileURL(item.testFile).href);
        const dispatch = async () => {
          for (const occurrence of occurrenceScenarios) {
            const scenario = { name: occurrence.name, documentSurface: occurrence.surface, status: 'Running', availability: null, steps: [], startedAt: new Date().toISOString() };
            attempt.scenarios.push(scenario);
            let stepIndex = 0;
            const step = async (name, action) => {
              if (Date.now() >= deadline) throw new ValidationBlocked('Per-interface deadline reached.');
              const entry = { name, status: 'Running', startedAt: new Date().toISOString() };
              scenario.steps.push(entry);
              await persist();
              try {
                await action();
                entry.screenshot = await capture(item.evidenceDirectory, `${attempt.number}-${attempt.scenarios.length}-${++stepIndex}-passed`);
                entry.status = 'Passed';
              } catch (error) {
                entry.status = 'Failed'; entry.error = safeError(error);
                throw error;
              } finally {
                entry.finishedAt = new Date().toISOString();
                await persist();
              }
            };
            try {
              await module.run({ page, context, item, attempt, step, state: batch.state, batchId, persist }, occurrence);
              scenario.status = 'Passed';
              scenario.availability = 'Available';
              scenario.reason = 'Documented UI operation and result assertions completed.';
            } catch (error) {
              if (sessionLost() || error.category === 'Shared blocker') throw new ValidationBlocked(safeError(error), 'Shared blocker');
              let category = error instanceof ValidationBlocked ? error.category : 'Inconclusive';
              let restriction;
              if (!['Not applicable', 'Not run'].includes(category)) {
                try { restriction = await detectFeatureRestriction(page); }
                catch (inspectionError) {
                  scenario.conditionInspectionError = safeError(inspectionError);
                  console.error('Feature restriction inspection:', scenario.conditionInspectionError);
                }
              }
              if (restriction) category = 'Not Available';
              scenario.status = ['Not applicable', 'Not run'].includes(category) ? category : 'Failed';
              scenario.availability = category === 'Not applicable' ? 'Not applicable' : category === 'Not run' ? null :
                category === 'Not Available' ? 'Not Available' : 'Inconclusive';
              scenario.originalError = safeError(error);
              scenario.reason = restriction || scenario.originalError;
              scenario.blockedCondition = error.condition || {
                expected: scenario.steps.at(-1)?.name || 'Required document-mapped UI prerequisite',
                actual: scenario.reason,
                evidenceType: 'Failure; no unsupported inference of cloud-wide API unavailability.',
              };
              scenario.context = { cloud: 'GCCH', account: 'Current template test account; identifier omitted.', page: new URL(page.url()).origin };
              scenario.remainingSteps = [{ name: 'All subsequent actions after the blocked condition', status: 'Not run', reason: `Blocked at ${scenario.steps.at(-1)?.name || 'scenario prerequisites'}: ${scenario.reason}` }];
              if (scenario.status !== 'Not applicable' && scenario.status !== 'Not run') {
                try {
                  scenario.failureScreenshot = await capture(item.evidenceDirectory, `${attempt.number}-${attempt.scenarios.length}-failure`);
                  const file = path.join(item.evidenceDirectory, `${attempt.number}-${attempt.scenarios.length}-aria.txt`);
                  const snapshots = [await page.locator('body').ariaSnapshot({ timeout: 8000 })];
                  for (const selector of ['iframe[title="Places"]', 'iframe[title="Planner"]', 'iframe[name="embedded-page-container"]']) {
                    const locator = page.locator(selector);
                    if (await locator.count()) {
                      const handle = await locator.elementHandle();
                      const frame = await handle.contentFrame();
                      if (frame) snapshots.push(await frame.locator('body').ariaSnapshot({ timeout: 8000 }));
                    }
                  }
                  await fs.writeFile(file, snapshots.join('\n--- iframe ---\n'));
                  scenario.snapshot = file;
                } catch (captureError) {
                  scenario.evidenceError = safeError(captureError);
                  console.error('Scenario evidence:', scenario.evidenceError);
                }
              }
            } finally {
              scenario.finishedAt = new Date().toISOString();
              await persist();
            }
            if (occurrenceScenarios.length > 1) {
              await page.goto('https://gov.teams.microsoft.us/v2');
              await checkSession();
              await expect(page.getByRole('button', { name: 'View more apps' })).toBeVisible({ timeout: 60_000 });
            }
          }
        };
        await Promise.race([
          dispatch(),
          new Promise((resolve, reject) => {
            timeout = setTimeout(async () => {
              stopping = true;
              reject(new ValidationBlocked('Per-interface deadline exceeded; stopping the shared context to prevent continuing timed-out operations.', 'Shared blocker'));
              await context.close().catch(error => console.error('Context close:', safeError(error)));
            }, Math.max(1, deadline - Date.now() - 15_000));
          }),
        ]);
        const statuses = attempt.scenarios.map(scenario => scenario.status);
        item.status = statuses.every(status => status === 'Not applicable') ? 'Not applicable' :
          statuses.every(status => ['Passed', 'Not applicable'].includes(status)) ? 'Passed' :
            statuses.every(status => status === 'Not run') ? 'Not run' : 'Failed';
        const availability = attempt.scenarios.map(scenario => scenario.availability);
        item.availability = item.status === 'Passed' ? 'Available' : item.status === 'Not applicable' ? 'Not applicable' :
          item.status === 'Not run' ? null : availability.every(value => ['Not Available', 'Not applicable'].includes(value)) ? 'Not Available' : 'Inconclusive';
        item.completed = true;
        item.reason = attempt.scenarios.map(scenario => `${scenario.name}: ${scenario.status} / ${scenario.availability || 'Not assessed'} - ${scenario.reason}`).join('\n');
        item.scenarios = attempt.scenarios;
      } catch (error) {
        item.status = 'Failed'; item.availability = 'Inconclusive'; item.reason = safeError(error);
        item.completed = !(sessionLost() || error.category === 'Shared blocker');
        if (sessionLost() || error.category === 'Shared blocker') throw error;
      } finally {
        clearTimeout(timeout);
        attempt.finishedAt = new Date().toISOString();
        attempt.durationMs = Date.parse(attempt.finishedAt) - Date.parse(attempt.startedAt);
        attempt.totalElapsedMs = Date.now() - Date.parse(item.budgetStartedAt);
        attempt.remainingMs = Math.max(0, deadline - Date.now());
        attempt.stopReason = item.status === 'Passed' ? 'Success: do not rerun.' : 'Item ended; retain failure evidence and continue unrelated interfaces. Do not retry confirmed missing prerequisites.';
        attempt.directApiConclusion = attempt.graphResponses.length ? 'Passive statuses only; API response shape and permissions not independently validated.' : 'No target Graph request observed; direct API availability not verified.';
        await fs.writeFile(path.join(item.evidenceDirectory, 'result.json'), JSON.stringify(item, null, 2));
        await persist();
        activeAttempt = null;
        console.log(`END ${item.id}: ${item.status}`);
      }
    }
    batch.status = 'Completed with results';
  } catch (error) {
    stopping = true;
    batch.status = 'Interrupted';
    batch.stopReason = safeError(error);
    batch.session.interruptedAt = new Date().toISOString();
    const item = active || loginItem;
    item.status = 'Failed'; item.availability = 'Inconclusive'; item.completed = false; item.reason = batch.stopReason;
    try { batch.session.failureScreenshot = await capture(authDir, 'shared-blocker'); }
    catch (captureError) { batch.session.screenshotError = safeError(captureError); }
    for (const remaining of batch.items) {
      if (remaining.status === 'Not run' && !remaining.attempts.length) {
        remaining.reason = `Not run because the shared session/batch stopped: ${batch.stopReason}`;
      }
    }
    console.error('BATCH_INTERRUPTED:', batch.stopReason);
  } finally {
    stopping = true;
    clearInterval(monitor);
    await monitorTask;
    batch.templateHashAfter = hash(await fs.readFile(templatePath)).toUpperCase();
    batch.templateUnchanged = batch.templateHashBefore.toUpperCase() === batch.templateHashAfter;
    for (const record of batch.templateHistory || []) {
      record.hashAfter = hash(await fs.readFile(path.join(root, 'tests', record.filename))).toUpperCase();
      record.unchanged = record.hashBefore.toUpperCase() === record.hashAfter;
    }
    if (!loginAttempt.finishedAt) {
      loginAttempt.finishedAt = new Date().toISOString();
      loginAttempt.durationMs = Date.parse(loginAttempt.finishedAt) - Date.parse(loginAttempt.startedAt);
      loginAttempt.totalElapsedMs = Date.now() - Date.parse(loginItem.budgetStartedAt);
      loginAttempt.stopReason = batch.stopReason || 'Shared login completed.';
    }
    batch.finishedAt = new Date().toISOString();
    batch.counts = Object.fromEntries(['Available', 'Not Available', 'Inconclusive', 'Not applicable', 'Not run'].map(value => [value, batch.items.filter(item => value === 'Not run' ? item.availability === null : item.availability === value).length]));
    batch.statusCounts = Object.fromEntries(['Passed', 'Failed', 'Not applicable', 'Not run'].map(status => [status, batch.items.filter(item => item.status === status).length]));
    await persist();
    await context.close();
    console.log(`Batch inventory: ${inventoryPath}`);
    console.log(`Counts: ${JSON.stringify(batch.counts)}`);
  }
  expect(batch.templateUnchanged, 'Template.js must remain unchanged').toBe(true);
  expect(batch.status, batch.stopReason || 'Batch must not be interrupted').toBe('Completed with results');
  expect(batch.items.filter(item => ['Failed', 'Not run'].includes(item.status)), 'Runner must reflect unverified, blocked and failed interfaces').toHaveLength(0);
});
