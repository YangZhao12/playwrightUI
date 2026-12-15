import { test, expect } from '@playwright/test';
import fs from 'node:fs/promises';
import path from 'node:path';
import { createHash } from 'node:crypto';

// Run: npx playwright test gcch-drive-content-template.spec.js --headed
// Source: Inscope Override - GCCH - Feature Not Available.docx, Drive Item, Endpoint 1.
// UI: Open Teams > View more apps > OneDrive > My files > select file > More Actions > Download.
// The test uploads its own small file first; it leaves that uniquely named file in My files.
// Login is executed from Template.js, not copied or replaced. Complete MFA manually if prompted.
test.use({ locale: 'en-US', trace: 'off', screenshot: 'only-on-failure' });

test('GCCH drive content - executable Teams UI template', async ({ page }, testInfo) => {
  test.setTimeout(420_000);
  page.setDefaultTimeout(30_000);
  const root = path.dirname(testInfo.config.configFile);
  const runId = `${new Date().toISOString().replace(/[:.]/g, '-')}-${process.pid}-${testInfo.retry}`;
  const evidenceDir = path.join(root, 'artifacts', 'gcch-drive-content-template', runId);
  await fs.mkdir(evidenceDir, { recursive: true });
  const templatePath = path.join(path.dirname(testInfo.file), 'Template.js');
  const template = await fs.readFile(templatePath, 'utf8');
  const templateHash = createHash('sha256').update(template).digest('hex');
  const filename = `gcch-drive-content-${Date.now()}.txt`;
  const content = `Teams GCCH download verification: ${filename}\r\n`;
  const stepNames = [
    'Open Teams using Template.js',
    'Search for OneDrive',
    'Open OneDrive',
    'Open My files',
    'Upload and locate the test file',
    'Select the test file',
    'Open More Actions and inspect Download',
    'Download and verify filename and content',
  ];
  const result = {
    endpoint: 'GET https://graph.microsoft.us/v1.0/drive/items/{item-id}/content',
    sourceDocument: 'Inscope Override - GCCH - Feature Not Available.docx',
    documentSurface: 'OneDrice > My files > Select any file > More options > Download',
    documentApiResult: '302; contradicts FEATURE_NOT_AVAILABLE (historical document evidence only)',
    scope: 'Documented Teams UI download; no file format conversion is requested by this UI workflow.',
    availability: 'Inconclusive',
    evidenceDir,
    templateHashBefore: templateHash,
    testData: { filename, content },
    steps: [],
    graphResponses: [],
  };
  const oneDrive = page.locator('iframe[title="OneDrive"]').contentFrame();
  let activeStep;
  let featureControl;
  let teamsReady = false;

  page.on('response', response => {
    const url = new URL(response.url());
    if (response.request().method() === 'GET' && url.hostname === 'graph.microsoft.us' &&
        /^\/v1\.0\/(?:drive\/items|drives\/[^/]+\/items)\/[^/]+\/content$/.test(url.pathname)) {
      result.graphResponses.push({ method: 'GET', path: url.pathname, status: response.status() });
    }
  });

  async function screenshot(name) {
    const file = path.join(evidenceDir, `${name}.png`);
    await page.screenshot({
      path: file, fullPage: true, timeout: 10_000,
      mask: [page.locator('input[type="password"]')],
    });
    await testInfo.attach(name, { path: file, contentType: 'image/png' });
    return file;
  }

  async function step(index, action) {
    activeStep = { name: stepNames[index], status: 'Running', startedAt: new Date().toISOString() };
    result.steps.push(activeStep);
    await test.step(activeStep.name, async () => {
      await action();
      activeStep.screenshot = await screenshot(`${index + 1}-passed`);
      activeStep.status = 'Passed';
      activeStep.finishedAt = new Date().toISOString();
    });
  }

  try {
    await step(0, async () => {
      const startMarker = '// 打开 Teams / Open Teams.';
      const endMarker = '// Teams 已打开 / Teams is opened.';
      const start = template.indexOf(startMarker);
      const end = template.indexOf(endMarker, start);
      expect(start, 'Template login start marker must exist').toBeGreaterThanOrEqual(0);
      expect(end, 'Template login end marker must follow the start').toBeGreaterThan(start);
      const openTeams = template.slice(start, end + endMarker.length);
      const AsyncFunction = Object.getPrototypeOf(async function () {}).constructor;
      // Execute the existing block verbatim without registering Template's unrelated tests.
      page.setDefaultTimeout(120_000);
      console.log('Reusing Template login. If MFA appears, complete it manually in the headed browser.');
      try {
        await new AsyncFunction('page', openTeams)(page);
      } finally {
        page.setDefaultTimeout(30_000);
      }
      await expect(page.getByRole('button', { name: 'View more apps' }))
        .toBeVisible({ timeout: 90_000 });
      teamsReady = true;
    });
    await step(1, async () => {
      await page.getByRole('button', { name: 'View more apps' }).click();
      await page.getByRole('searchbox', { name: 'Search for apps' }).fill('onedrive');
    });
    await step(2, async () => {
      featureControl = page.getByRole('button', { name: 'OneDrive', exact: true });
      await featureControl.click();
      await expect(page.locator('iframe[title="OneDrive"]')).toBeVisible({ timeout: 60_000 });
    });
    await step(3, async () => {
      featureControl = oneDrive.getByRole('link', { name: 'My files', exact: true });
      await featureControl.click();
      await expect(oneDrive.getByRole('heading', { name: 'My files', exact: true }))
        .toBeVisible({ timeout: 60_000 });
      await expect(oneDrive.getByRole('grid', { name: 'My files', exact: true }))
        .toBeVisible({ timeout: 60_000 });
    });
    await step(4, async () => {
      featureControl = undefined;
      await oneDrive.getByRole('button', { name: 'Create or upload', exact: true }).click();
      const [chooser] = await Promise.all([
        page.waitForEvent('filechooser'),
        oneDrive.getByRole('menuitem', { name: /files|upload file/i }).click(),
      ]);
      await chooser.setFiles({ name: filename, mimeType: 'text/plain', buffer: Buffer.from(content) });
      const file = oneDrive.getByRole('button', { name: filename, exact: true });
      await oneDrive.getByRole('grid', { name: 'My files', exact: true }).hover();
      // My files virtualizes rows; scroll the UI instead of matching upload notifications.
      await expect.poll(async () => {
        if (await file.isVisible()) return true;
        await page.mouse.wheel(0, 500);
        return false;
      }, { timeout: 60_000, intervals: [500], message: 'Uploaded file must appear in My files' })
        .toBe(true);
    });
    const row = oneDrive.getByRole('row')
      .filter({ has: oneDrive.getByRole('button', { name: filename, exact: true }) });
    await step(5, async () => {
      await row.getByRole('gridcell', { name: 'Select row', exact: true }).click();
      await expect(row.getByRole('checkbox')).toBeChecked();
    });
    await step(6, async () => {
      await row.hover();
      featureControl = row.getByRole('button', { name: /^(?:More Actions|Show more actions for this.*)$/i });
      await featureControl.click();
      featureControl = oneDrive.getByRole('menuitem', { name: 'Download', exact: true });
      await expect(featureControl).toBeVisible();
      await expect(featureControl).toBeEnabled();
    });
    await step(7, async () => {
      const [download] = await Promise.all([
        page.waitForEvent('download', { timeout: 60_000 }),
        featureControl.click(),
      ]);
      const savedAs = path.join(evidenceDir, path.basename(download.suggestedFilename()));
      await download.saveAs(savedAs);
      expect(await download.failure(), 'Browser download must succeed').toBeNull();
      expect(download.suggestedFilename()).toBe(filename);
      const stat = await fs.stat(savedAs);
      expect(stat.size).toBe(Buffer.byteLength(content));
      expect(await fs.readFile(savedAs, 'utf8'), 'Downloaded content must match uploaded content').toBe(content);
      result.download = { filename: download.suggestedFilename(), savedAs, bytes: stat.size };
      await testInfo.attach('downloaded-file', { path: savedAs, contentType: 'text/plain' });
    });
    result.availability = 'Available';
    result.reason = 'The documented Teams UI downloaded the selected file; filename, byte count and content match.';
  } catch (error) {
    result.error = error instanceof Error ? error.message : String(error);
    result.failedStep = activeStep?.name;
    if (activeStep) activeStep.status = 'Failed';
    result.reason = teamsReady
      ? 'UI execution failed; a timeout or locator failure alone does not prove feature unavailability.'
      : 'Template login or Teams startup was blocked before the target UI could be tested.';
    try {
      result.failureScreenshot = await screenshot(`${result.steps.length}-failed`);
      if (!teamsReady && await page.getByRole('heading', { name: /Enter code/i }).isVisible()) {
        result.blocker = 'Microsoft Authenticator MFA requires manual completion.';
        result.reason = result.blocker;
      }
      if (teamsReady && featureControl && await featureControl.isVisible() &&
          await featureControl.isDisabled()) {
        result.availability = 'Not Available';
        result.reason = 'The target UI control is visibly disabled; see the failure screenshot.';
      }
      if (teamsReady && await page.locator('iframe[title="OneDrive"]').isVisible()) {
        const snapshotPath = path.join(evidenceDir, 'onedrive-failure-aria.txt');
        await fs.writeFile(snapshotPath, await oneDrive.locator('body').ariaSnapshot());
        await testInfo.attach('onedrive-failure-aria', { path: snapshotPath, contentType: 'text/plain' });
      }
    } catch (evidenceError) {
      result.evidenceError = String(evidenceError);
      console.error('Failure evidence capture failed:', evidenceError);
    }
    throw error;
  } finally {
    result.steps.push(...stepNames.slice(result.steps.length).map(name => ({ name, status: 'Not run' })));
    result.templateHashAfter = createHash('sha256').update(await fs.readFile(templatePath)).digest('hex');
    result.templateUnchanged = result.templateHashAfter === templateHash;
    result.finishedAt = new Date().toISOString();
    const reportPath = path.join(evidenceDir, 'availability-result.json');
    await fs.writeFile(reportPath, JSON.stringify(result, null, 2));
    await testInfo.attach('availability-result', { path: reportPath, contentType: 'application/json' });
    console.log(`UI availability: ${result.availability}. ${result.reason}`);
    console.log(`Evidence report: ${reportPath}`);
    expect(result.templateUnchanged, 'Template.js must remain unchanged').toBe(true);
  }
});
