import { test, expect } from '@playwright/test';
import fs from 'node:fs/promises';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { pathToFileURL } from 'node:url';
import { ValidationBlocked, detectFeatureRestriction, waitForTeamsReady, verifyAccount } from './gcch-batch-20261102-1541/readiness';

import timeline from './gcch-batch-20261102-1541/timeline.cjs';
import inventoryWriter from './gcch-batch-20261102-1541/inventory-writer.cjs';

const timezone = Intl.DateTimeFormat().resolvedOptions().timeZone;
if (!timezone || process.env.TZ) throw new Error('Cannot verify machine-local timezone with a TZ override.');
test.use({ locale: 'en-US', timezoneId: timezone, trace: 'off', video: 'off', screenshot: 'off' });
test.describe.configure({ retries: 0 });

test('GCCH document UI validation 20261102-1541 - authorized full rerun', async ({ page, context }, testInfo) => {
  const root = path.dirname(testInfo.config.configFile);
  const directory = path.join(root, 'artifacts', 'gcch-document-batch-20261102-1541');
  const inventory = path.join(directory, 'batch-inventory.json');
  const batch = JSON.parse((await fs.readFile(inventory, 'utf8')).replace(/^\uFEFF/, ''));
  const templatePath = path.join(root, 'tests', batch.templateFile);
  const template = await fs.readFile(templatePath, 'utf8');
  const hash = data => createHash('sha256').update(data).digest('hex').toUpperCase();
  expect(hash(template), 'Source login template must match preparation hash').toBe(batch.templateHashBefore);
  expect(batch.restoreSettings, 'Safe restoration enabled for this fresh batch').toBe(true);
  test.setTimeout(batch.items.length * 20 * 60_000 + 120_000);
  page.setDefaultTimeout(15_000);
  page.setDefaultNavigationTimeout(45_000);
  const runId = `${new Date().toISOString().replace(/[:.]/g, '-')}-${process.pid}`;
  const authDir = path.join(directory, 'authentication', runId);
  await fs.mkdir(authDir, { recursive: true });
  const pending = batch.items.find(item => !item.completed);
  if (!pending) throw new Error('All interfaces are already processed; do not log in again.');
  const secrets = [...template.matchAll(/\.fill\('((?:\\.|[^'])*)'\)/g)].map(match => match[1]);
  function safe(error) {
    let text = error instanceof Error ? error.message : String(error);
    for (const secret of secrets) if (secret) text = text.split(secret).join('[REDACTED]');
    return text.replace(/https?:\/\/[^\s"'<>]+/g, value => value.split('?')[0]);
  }
  const writeInventory = inventoryWriter.createInventoryWriter(inventory);
  const persist = async () => {
    batch.updatedAt = new Date().toISOString();
    await writeInventory(JSON.stringify(batch, null, 2));
  };
  let authenticated = false;
  let active = pending;
  let activeAttempt;
  let monitor;
  let monitorTask = Promise.resolve();
  let stopping = false;
  const lost = () => page.isClosed() || !context.browser()?.isConnected() ||
    /login\.microsoft|login\.usgovcloudapi/.test(page.url());
  const capture = async (dir, name) => {
    const filename = path.join(dir, `${name}.png`);
    await page.screenshot({ path: filename, fullPage: true, timeout: 10_000,
      mask: authenticated ? [page.locator('input[type="password"]')] : [page.locator('body')] });
    return filename;
  };
  async function checkSession() {
    if (lost()) throw new ValidationBlocked('Shared browser or authentication session was lost.', 'Shared blocker');
    if (await page.getByText(/Too many requests|account has been locked|temporarily locked|access has been blocked/i).first().isVisible()) {
      throw new ValidationBlocked('Shared session is blocked by rate limiting, account lock or access policy.', 'Shared blocker');
    }
  }
  async function ready() {
    await checkSession();
    await page.goto('https://gov.teams.microsoft.us/v2');
    await expect(page.getByRole('button', { name: 'View more apps' })).toBeVisible({ timeout: 60_000 });
    await checkSession();
    await waitForTeamsReady(page);
  }
  batch.status = 'Running';
  delete batch.finishedAt;
  batch.runId = runId;
  batch.runner = { project: testInfo.project.name, headed: !testInfo.project.use.headless,
    retries: testInfo.project.retries, repeatEach: testInfo.project.repeatEach, workers: testInfo.config.workers, noDeps: true };
  batch.command = 'npx playwright test gcch-document-batch-20261102-1541.spec.js --headed --project=chromium --retries=0 --repeat-each=1 --workers=1 --no-deps';
  batch.sessions ||= [];
  if (batch.session) batch.sessions.push(batch.session);
  batch.session = { firstLoginAt: new Date().toISOString(), loginExecutions: 0, mode: 'Memory only; no authentication state exported.' };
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
  let loginDeadline;
  try {
    batch.environment = await page.evaluate(() => ({
      language: navigator.language, timezone: Intl.DateTimeFormat().resolvedOptions().timeZone,
      utcOffsetMinutes: -new Date().getTimezoneOffset(),
    }));
    expect(batch.environment.language).toBe('en-US');
    expect(batch.environment.timezone).toBe(timezone);
    expect(batch.environment.utcOffsetMinutes).toBe(-new Date().getTimezoneOffset());
    pending.budgetStartedAt ||= batch.discoveryStartedAt || new Date().toISOString();
    loginDeadline = Date.parse(pending.budgetStartedAt) + 20 * 60_000;
    if (Date.now() >= loginDeadline - 30_000) throw new Error('First-interface time budget exhausted before login.');
    const start = template.indexOf('// 打开 Teams / Open Teams.');
    const endMarker = '// Teams 已打开 / Teams is opened.';
    const end = template.indexOf(endMarker);
    if (start < 0 || end <= start) throw new Error('Required unchanged-template login boundaries are missing.');
    await persist();
    monitor = setInterval(() => {
      monitorTask = monitorTask.then(async () => {
        if (stopping || authenticated || batch.session.mfaAt) return;
        if (await page.getByText(/Approve sign in request|Verify your identity|Enter verification code|Enter code/i).first().isVisible()) {
          batch.session.mfaAt = new Date().toISOString();
          batch.session.mfaScreenshot = await capture(authDir, 'mfa-redacted');
          await persist();
          console.log('MFA_REQUIRED: user must manually complete authentication in the headed browser.');
        }
      }).catch(error => {
        batch.session.monitorError = safe(error);
        console.error('Authentication monitor error:', batch.session.monitorError);
      });
    }, 1500);
    const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor;
    batch.session.loginExecutions++;
    page.setDefaultTimeout(Math.min(600_000, loginDeadline - Date.now() - 30_000));
    await new AsyncFunction('page', template.slice(start, end + endMarker.length))(page);
    await expect(page.getByRole('button', { name: 'View more apps' })).toBeVisible({ timeout: 60_000 });
    await waitForTeamsReady(page);
    batch.actor = await verifyAccount(page, secrets);
    batch.cloud = batch.actor.cloud;
    authenticated = true;
    batch.session.readyAt = new Date().toISOString();
    batch.session.readyScreenshot = await capture(authDir, 'teams-ready');
    clearInterval(monitor);
    await monitorTask;
    page.setDefaultTimeout(15_000);
    for (const item of batch.items) {
      if (item.completed) continue;
      active = item;
      item.budgetStartedAt ||= new Date().toISOString();
      const deadline = Date.parse(item.budgetStartedAt) + 20 * 60_000;
      if (item.attempts.length >= 5 || Date.now() >= deadline - 30_000) {
        item.status = 'Not run'; item.reason = 'Interface attempt or time budget exhausted before dispatch.'; item.completed = true;
        await persist();
        continue;
      }
      const attempt = { number: item.attempts.length + 1, startedAt: new Date().toISOString(), scenarios: [], graphResponses: [], observations: [] };
      item.attempts.push(attempt);
      activeAttempt = attempt;
      item.evidenceDirectory = path.join(directory, item.id, runId);
      await fs.mkdir(item.evidenceDirectory, { recursive: true });
      console.log(`START ${item.id}: ${item.method} ${item.url}`);
      let timeout;
      try {
        const dispatch = async () => {
          const module = await import(pathToFileURL(item.testFile).href);
          const occurrences = [...new Map(item.occurrences.map(occurrence => [occurrence.surface, occurrence])).values()];
          for (const occurrence of occurrences) {
            const scenario = { name: occurrence.name, documentSurface: occurrence.surface, status: 'Running', steps: [], startedAt: new Date().toISOString() };
            attempt.scenarios.push(scenario);
            let stepIndex = 0;
            const step = async (name, action, details) => {
              if (Date.now() >= deadline - 15_000) throw new ValidationBlocked('Per-interface deadline reached.');
              const entry = { name, ...timeline.metadata(item, occurrence, name, details), status: 'Running', startedAt: new Date().toISOString() };
              scenario.steps.push(entry);
              try {
                await persist();
                entry.executionStartedAt = new Date().toISOString();
                await action();
                entry.status = 'Passed';
                entry.screenshot = await capture(item.evidenceDirectory, `${attempt.number}-${attempt.scenarios.length}-${++stepIndex}-passed`);
              } catch (error) {
                if (!entry.executionStartedAt) {
                  entry.status = 'Not run';
                  error.failurePhase = 'preparation';
                  scenario.steps.push({
                    name: 'Persist scenario checkpoint before UI action', phase: 'preparation',
                    documentActions: [], status: 'Failed', error: safe(error),
                    startedAt: entry.startedAt, finishedAt: new Date().toISOString(),
                  });
                } else {
                  entry.status = error.failurePhase === 'preparation' && entry.phase !== 'preparation' ? 'Not run' : 'Failed';
                  error.failurePhase ||= entry.phase;
                }
                entry.error = safe(error);
                throw error;
              } finally {
                entry.finishedAt = new Date().toISOString();
                await persist();
              }
            };
            const cleanup = async (name, action) => {
              const record = { name, status: 'Running', startedAt: new Date().toISOString() };
              scenario.cleanup ||= [];
              scenario.cleanup.push(record);
              try {
                await action();
                record.status = 'Passed';
                record.screenshot = await capture(item.evidenceDirectory, `${attempt.number}-${attempt.scenarios.length}-cleanup-${scenario.cleanup.length}`);
                return true;
              } catch (error) {
                record.status = 'Failed'; record.error = safe(error);
                console.error('CLEANUP_FAILED:', record.error);
                return false;
              } finally {
                record.finishedAt = new Date().toISOString();
                await persist();
              }
            };
            try {
              await ready();
              await module.run({ page, context, item, attempt, step, persist, cleanup, actor: batch.actor, state: batch.state,
                batchId: runId.replace(/[^0-9]/g, '').slice(0, 17), restoreSettings: batch.restoreSettings }, occurrence);
              scenario.status = 'Passed'; scenario.availability = 'Available';
              scenario.reason = 'Document-mapped UI path and final UI assertions completed.';
              timeline.finishTimeline(scenario);
              if (scenario.documentActions.some(action => action.status !== 'Passed')) throw new Error('Not all documented UI actions were completed.');
              scenario.finalScreenshot = scenario.steps.filter(entry => entry.phase !== 'preparation').at(-1)?.screenshot;
              if (!scenario.finalScreenshot) throw new Error('No final UI success screenshot was captured.');
            } catch (error) {
              if (lost() || error.category === 'Shared blocker') throw new ValidationBlocked(safe(error), 'Shared blocker');
              const category = error instanceof ValidationBlocked ? error.category : 'Inconclusive';
              scenario.status = ['Not run', 'Not applicable'].includes(category) ? category : 'Failed';
              scenario.availability = category === 'Not run' ? null : category;
              scenario.reason = safe(error);
              scenario.originalError = scenario.reason;
              if (scenario.status === 'Failed') {
                try {
                  const restriction = await detectFeatureRestriction(page);
                  if (restriction) { scenario.availability = 'Not Available'; scenario.reason = restriction; }
                } catch (inspectionError) {
                  scenario.inspectionError = safe(inspectionError);
                  console.error('Restriction inspection:', scenario.inspectionError);
                }
                try {
                  scenario.failureScreenshot = await capture(item.evidenceDirectory, `${attempt.number}-${attempt.scenarios.length}-failure`);
                  scenario.finalScreenshot = scenario.failureScreenshot;
                  const snapshots = [];
                  for (const frame of page.frames()) snapshots.push(await frame.locator('body').ariaSnapshot({ timeout: 5000 }));
                  scenario.snapshot = path.join(item.evidenceDirectory, `${attempt.number}-${attempt.scenarios.length}-aria.txt`);
                  await fs.writeFile(scenario.snapshot, snapshots.join('\n--- frame ---\n'));
                } catch (captureError) {
                  scenario.evidenceError = safe(captureError);
                  console.error('Failure evidence:', scenario.evidenceError);
                }
                scenario.remainingSteps = [{ name: 'Subsequent planned actions', status: 'Not run', reason: scenario.reason }];
              }
            } finally {
              timeline.finishTimeline(scenario);
              scenario.finishedAt = new Date().toISOString();
              await persist();
            }
          }
        };
        await Promise.race([dispatch(), new Promise((resolve, reject) => {
          timeout = setTimeout(() => {
            stopping = true;
            reject(new ValidationBlocked('Interface deadline exceeded; stopping shared session to prevent timed-out operations continuing.', 'Shared blocker'));
            context.close().catch(error => console.error('Context close:', safe(error)));
          }, Math.max(1, deadline - Date.now() - 10_000));
        })]);
        const statuses = attempt.scenarios.map(scenario => scenario.status);
        item.status = statuses.every(value => value === 'Not applicable') ? 'Not applicable' :
          statuses.every(value => ['Passed', 'Not applicable'].includes(value)) ? 'Passed' :
            statuses.every(value => value === 'Not run') ? 'Not run' : 'Failed';
        item.scenarios = attempt.scenarios;
        item.completed = true;
        item.availability = item.status === 'Passed' ? 'Available' : item.status === 'Not applicable' ? 'Not applicable' :
          item.status === 'Not run' ? null : attempt.scenarios.filter(s => s.status === 'Failed').every(s => s.availability === 'Not Available') ? 'Not Available' : 'Inconclusive';
        item.reason = attempt.scenarios.map(s => `${s.name}: ${s.status} - ${s.reason}`).join('\n');
      } finally {
        clearTimeout(timeout);
        attempt.finishedAt = new Date().toISOString();
        attempt.durationMs = Date.parse(attempt.finishedAt) - Date.parse(attempt.startedAt);
        attempt.totalElapsedMs = Date.now() - Date.parse(item.budgetStartedAt);
        attempt.remainingMs = Math.max(0, deadline - Date.now());
        attempt.directApiConclusion = attempt.graphResponses.length ? 'Passive matching response only; no independent direct API validation.' : 'No target Graph request observed; direct API not verified.';
        await fs.writeFile(path.join(item.evidenceDirectory, 'result.json'), JSON.stringify({ item, attempt }, null, 2));
        await persist();
        activeAttempt = null;
        console.log(`END ${item.id}: ${item.status}`);
      }
    }
    batch.status = 'Completed with results';
  } catch (error) {
    batch.status = 'Interrupted';
    batch.stopReason = safe(error);
    active.status = 'Not run'; active.completed = false; active.reason = `Shared interruption: ${batch.stopReason}`;
    if (activeAttempt) {
      const scenario = activeAttempt.scenarios.at(-1);
      if (scenario?.status === 'Running') { scenario.status = 'Not run'; scenario.reason = active.reason; }
      active.scenarios = activeAttempt.scenarios;
    }
    for (const item of batch.items.filter(item => !item.completed && item !== active)) item.reason = `Not run after shared interruption: ${batch.stopReason}`;
    try { batch.session.failureScreenshot = await capture(authDir, 'shared-blocker'); }
    catch (captureError) { batch.session.evidenceError = safe(captureError); }
    console.error('BATCH_INTERRUPTED:', batch.stopReason);
  } finally {
    stopping = true;
    clearInterval(monitor);
    await monitorTask;
    batch.templateHashAfter = hash(await fs.readFile(templatePath));
    batch.templateUnchanged = batch.templateHashAfter === batch.templateHashBefore;
    batch.otherTemplateHashAfter = hash(await fs.readFile(path.join(root, 'tests', 'Template.js')));
    batch.otherTemplateUnchanged = batch.otherTemplateHashAfter === batch.otherTemplateHashBefore;
    batch.finishedAt = new Date().toISOString();
    batch.statusCounts = Object.fromEntries(['Passed', 'Failed', 'Not applicable', 'Not run'].map(status => [status, batch.items.filter(item => item.status === status).length]));
    const scenarios = batch.items.flatMap(item => item.scenarios || []);
    batch.uiCounts = Object.fromEntries(['Passed', 'Failed', 'Not applicable', 'Not run'].map(status => [status, scenarios.filter(scenario => scenario.status === status).length]));
    batch.targetGraphRequestsObserved = batch.items.reduce((sum, item) => sum + item.attempts.reduce((n, attempt) => n + attempt.graphResponses.length, 0), 0);
    await persist();
    await context.close();
    console.log(`UI_COUNTS: ${JSON.stringify(batch.uiCounts)}`);
    console.log(`INVENTORY: ${inventory}`);
  }
  expect(batch.templateUnchanged, 'GCCH-Template.js must remain unchanged').toBe(true);
  expect(batch.status, batch.stopReason || 'Batch should finish dispatch').toBe('Completed with results');
  expect(batch.items.filter(item => ['Failed', 'Not run'].includes(item.status)), 'Aggregate runner status must retain failed or unexecuted UI tests').toHaveLength(0);
});
