import { test, expect } from '@playwright/test';
import fs from 'node:fs/promises';
import path from 'node:path';
import { createHash } from 'node:crypto';

// Authorized cleanup only. Never dispatch or repeat document API scenarios.
// Run: npx playwright test gcch-calendar-view-restore-20261030.spec.js --headed --project=chromium --retries=0 --repeat-each=1 --workers=1 --no-deps
const timezoneId = Intl.DateTimeFormat().resolvedOptions().timeZone;
test.use({ locale: 'en-US', timezoneId, trace: 'off', screenshot: 'off', video: 'off' });
test.describe.configure({ retries: 0 });

test('Restore original Calendar View work-week settings only', async ({ page }, testInfo) => {
  test.setTimeout(300_000);
  page.setDefaultTimeout(30_000);
  const root = path.dirname(testInfo.config.configFile);
  const batchDir = path.join(root, 'artifacts', 'gcch-document-batch-20261030');
  const batch = JSON.parse(await fs.readFile(path.join(batchDir, 'batch-inventory.json'), 'utf8'));
  const baseline = batch.items.find(item => item.id === 'api-019').attempts.at(-1).observations;
  const original = Object.fromEntries(baseline.map(value => {
    const match = /^(Monday|Tuesday|Wednesday|Thursday|Friday|Saturday|Sunday): (true|false)$/.exec(value);
    if (!match) throw new Error('Unrecognized original work-week observation.');
    return [match[1], match[2] === 'true'];
  }));
  expect(Object.keys(original)).toHaveLength(7);
  const templatePath = path.join(root, 'tests', 'GCCH-Template.js');
  const template = await fs.readFile(templatePath, 'utf8');
  const hash = data => createHash('sha256').update(data).digest('hex').toUpperCase();
  const directory = path.join(batchDir, 'settings-restoration', new Date().toISOString().replace(/[:.]/g, '-'));
  await fs.mkdir(directory, { recursive: true });
  const result = {
    startedAt: new Date().toISOString(), status: 'Running',
    authorization: 'User explicitly authorized one login solely to verify/restore original work-week settings, not to retest APIs.',
    original, changes: [], screenshots: [], templateHashBefore: hash(template),
  };
  let authenticated = false;
  let timer;
  let monitor = Promise.resolve();
  let mfa = false;
  async function screenshot(name) {
    const filename = path.join(directory, `${name}.png`);
    await page.screenshot({ path: filename, fullPage: true, mask: authenticated ? [page.locator('input[type="password"]')] : [page.locator('body')], timeout: 10_000 });
    result.screenshots.push({ name, filename, at: new Date().toISOString() });
    return filename;
  }
  const calendar = page.locator('iframe[name="embedded-page-container"]').contentFrame();
  async function openView() {
    await calendar.getByRole('toolbar', { name: 'Calendar toolbar' }).getByRole('button', { name: 'More options' }).click();
    await calendar.getByText('Calendar settings', { exact: true }).click();
    await calendar.getByRole('tab', { name: 'View', exact: true }).click();
    await expect(calendar.getByText('Show work week as:', { exact: true })).toBeVisible();
  }
  try {
    const start = template.indexOf('// 打开 Teams / Open Teams.');
    const endMarker = '// Teams 已打开 / Teams is opened.';
    const end = template.indexOf(endMarker);
    expect(start).toBeGreaterThanOrEqual(0);
    expect(end).toBeGreaterThan(start);
    timer = setInterval(() => {
      monitor = monitor.then(async () => {
        if (!mfa && !authenticated && await page.getByText(/Approve sign in request|Verify your identity|Enter verification code|Enter code/i).first().isVisible()) {
          mfa = true;
          await screenshot('mfa-redacted');
          console.log('MFA_REQUIRED: user must manually complete authentication for settings cleanup only.');
        }
      }).catch(error => {
        result.authenticationEvidenceError = error.message;
        console.error('Cleanup authentication evidence:', error.message);
      });
    }, 1500);
    const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor;
    page.setDefaultTimeout(150_000);
    await new AsyncFunction('page', template.slice(start, end + endMarker.length))(page);
    clearInterval(timer);
    await monitor;
    page.setDefaultTimeout(30_000);
    await expect(page.getByRole('button', { name: 'View more apps' })).toBeVisible({ timeout: 60_000 });
    authenticated = true;
    await page.getByRole('button', { name: /^Calendar(?: \(|$)/ }).click();
    await openView();
    result.before = {};
    for (const [day, checked] of Object.entries(original)) {
      const checkbox = calendar.getByRole('checkbox', { name: day, exact: true });
      result.before[day] = await checkbox.isChecked();
      if (result.before[day] !== checked) {
        await checkbox.setChecked(checked);
        await expect(checkbox).toBeChecked({ checked });
        result.changes.push({ day, from: result.before[day], to: checked });
      }
    }
    await screenshot('original-values-selected');
    if (result.changes.length) {
      const save = calendar.getByRole('button', { name: 'Save', exact: true });
      await expect(save).toBeEnabled();
      await save.click();
      await expect(save).toBeDisabled({ timeout: 30_000 });
    }
    await calendar.getByRole('button', { name: 'Close settings', exact: true }).click();
    await openView();
    result.afterReopen = {};
    for (const [day, checked] of Object.entries(original)) {
      const checkbox = calendar.getByRole('checkbox', { name: day, exact: true });
      await expect(checkbox).toBeChecked({ checked });
      result.afterReopen[day] = await checkbox.isChecked();
    }
    result.verificationScreenshot = await screenshot('original-settings-verified-after-reopen');
    result.status = 'Passed';
  } catch (error) {
    let message = error.message;
    for (const match of template.matchAll(/\.fill\('((?:\\.|[^'])*)'\)/g)) message = message.split(match[1]).join('[REDACTED]');
    result.status = 'Failed';
    result.error = message;
    try { await screenshot('cleanup-failure'); }
    catch (captureError) { result.screenshotError = captureError.message; }
    throw new Error(message);
  } finally {
    clearInterval(timer);
    await monitor;
    result.finishedAt = new Date().toISOString();
    result.templateHashAfter = hash(await fs.readFile(templatePath));
    result.templateUnchanged = result.templateHashBefore === result.templateHashAfter;
    await fs.writeFile(path.join(directory, 'result.json'), JSON.stringify(result, null, 2));
    await fs.writeFile(path.join(batchDir, 'settings-restoration-latest.json'), JSON.stringify({ ...result, directory }, null, 2));
    console.log(`Settings cleanup evidence: ${directory}`);
    expect(result.templateUnchanged).toBe(true);
  }
});
