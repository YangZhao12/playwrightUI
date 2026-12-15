import { test, expect } from '@playwright/test';
import fs from 'node:fs/promises';
import path from 'node:path';

export async function runOneDriveDownload({ page }, testInfo) {
  test.setTimeout(240_000);
  page.setDefaultTimeout(30_000);
  const result = {
    endpoint: 'GET https://graph.microsoft.us/v1.0/drive/items/{item-id}/content',
    document: 'Inscope Override - GCCH - Feature Not Available.docx',
    surface: 'Teams > OneDrive > My files > Select file > More options > Download',
    documentSurface: 'OneDrice \u2192 My files \u2192 Select any file \u2192 .. (more options) \u2192 Download',
    documentActualResult: '302 - Download redirect returned; contradicts FEATURE_NOT_AVAILABLE',
    availability: 'Inconclusive',
    reason: 'The UI workflow has not completed.',
    steps: [],
    graphResponses: [],
  };
  let authenticated = false;
  let unavailableEvidence = '';
  let stepNumber = 0;

  async function screenshot(name) {
    const screenshotPath = testInfo.outputPath(`${name}.png`);
    await page.screenshot({
      path: screenshotPath,
      fullPage: true,
      mask: [page.locator('input[type="password"]')],
      timeout: 10_000,
    });
    await testInfo.attach(name, { path: screenshotPath, contentType: 'image/png' });
    return path.basename(screenshotPath);
  }

  async function step(name, action) {
    const entry = { name, status: 'Running', startedAt: new Date().toISOString() };
    result.steps.push(entry);
    const number = ++stepNumber;
    await test.step(name, async () => {
      try {
        await action();
        entry.status = 'Passed';
        entry.screenshot = await screenshot(`${number}-passed`);
      } catch (error) {
        entry.status = 'Failed';
        entry.failure = error instanceof Error ? error.message : String(error);
        try {
          entry.screenshot = await screenshot(`${number}-failed`);
        } catch (captureError) {
          entry.screenshotFailure = String(captureError);
          console.error('Failed to capture evidence:', captureError);
        }
        throw error;
      } finally {
        entry.finishedAt = new Date().toISOString();
      }
    });
  }

  async function availableControl(locator, description) {
    try {
      await expect(locator).toBeVisible({ timeout: 20_000 });
      await expect(locator).toBeEnabled({ timeout: 10_000 });
    } catch (error) {
      unavailableEvidence = `${description} is not visible or enabled after waiting.`;
      throw error;
    }
  }

  page.on('response', response => {
    const url = new URL(response.url());
    if (url.hostname === 'graph.microsoft.us' &&
        /^\/v1\.0\/(?:drive\/items|drives\/[^/]+\/items)\/[^/]+\/content$/.test(url.pathname)) {
      result.graphResponses.push({
        method: response.request().method(),
        path: url.pathname,
        status: response.status(),
      });
    }
  });

  try {
  await step('打开 Teams / Open Teams (reuse existing sign-in)', async () => {
  // 打开 Teams / Open Teams.
  await page.goto('https://gov.teams.microsoft.us/v2');
  await screenshot('login-page');
  await page.getByRole('textbox', { name: 'Enter your email or phone' }).click();
  await page.getByRole('textbox', { name: 'Enter your email or phone' }).fill('TarunAdmin@teamseugcch3.onmicrosoft.us');
  await page.getByRole('button', { name: 'Next' }).click();
  await page.getByRole('textbox', { name: 'Enter the password for' }).click();
  await page.getByRole('textbox', { name: 'Enter the password for' }).fill('GCCHnew@2026');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await screenshot('login-submitted');
  await page.getByRole('checkbox', { name: 'Don\'t show this again' }).check();
  await page.getByRole('button', { name: 'Yes' }).click();
  await page.goto('https://gov.teams.microsoft.us/v2');
  // Teams 已打开 / Teams is opened.
  await expect(page.getByRole('button', { name: 'View more apps' }))
    .toBeVisible({ timeout: 90_000 });
  authenticated = true;
  });

  const oneDrive = page.locator('iframe[title="OneDrive"]').contentFrame();
  await step('打开更多应用并搜索 OneDrive / Search apps', async () => {
    await page.getByRole('button', { name: 'View more apps' }).click();
    await page.getByRole('searchbox', { name: 'Search for apps' }).fill('onedrive');
  });
  await step('打开 OneDrive / Open OneDrive', async () => {
    const app = page.getByRole('button', { name: 'OneDrive', exact: true });
    await availableControl(app, 'OneDrive application');
    await app.click();
    await expect(page.locator('iframe[title="OneDrive"]')).toBeVisible({ timeout: 60_000 });
  });
  await step('查看我的文件 / Open My files', async () => {
    const myFiles = oneDrive.getByRole('link', { name: 'My files', exact: true });
    await availableControl(myFiles, 'My files navigation');
    await myFiles.click();
    await expect(oneDrive.getByRole('heading', { name: 'My files', exact: true }))
      .toBeVisible({ timeout: 30_000 });
  });

  let fileRow;
  await step('选择文件 / Select an existing file in My files', async () => {
    fileRow = oneDrive.getByRole('row')
      .filter({ has: oneDrive.getByRole('button', { name: 'Show more actions for this' }) })
      .filter({ has: oneDrive.getByRole('button', { name: /\.[a-z0-9]{1,10}$/i }) })
      .first();
    await expect(fileRow).toBeVisible({ timeout: 30_000 });
    result.selectedFileRow = await fileRow.innerText();
    const selection = fileRow.getByRole('checkbox');
    await selection.check();
    await expect(selection).toBeChecked();
  });
  await step('打开文件更多操作 / Open file More options', async () => {
    await fileRow.hover();
    const more = fileRow.getByRole('button', { name: 'Show more actions for this' });
    await availableControl(more, 'Selected file More options');
    await more.click();
  });
  await step('检查并点击下载 / Download selected file', async () => {
    const downloadButton = oneDrive.getByRole('menuitem', { name: 'Download', exact: true });
    await availableControl(downloadButton, 'Download menu item');
    const [download] = await Promise.all([
      page.waitForEvent('download', { timeout: 45_000 }),
      downloadButton.click(),
    ]);
    const downloadPath = testInfo.outputPath('downloads', path.basename(download.suggestedFilename()));
    await download.saveAs(downloadPath);
    const failure = await download.failure();
    expect(failure, 'The download must complete without a browser download error').toBeNull();
    const stat = await fs.stat(downloadPath);
    expect(stat.size, 'The downloaded file must not be empty').toBeGreaterThan(0);
    result.download = {
      filename: download.suggestedFilename(),
      savedAs: path.relative(testInfo.outputDir, downloadPath),
      bytes: stat.size,
      failure,
    };
    await testInfo.attach('downloaded-file', { path: downloadPath });
  });
  result.availability = 'Available';
  result.reason = 'OneDrive and My files are visible; file selection and More options work; Download is enabled and produces a non-empty file without download errors.';
  } catch (error) {
    result.failure = error instanceof Error ? error.message : String(error);
    result.availability = authenticated && unavailableEvidence ? 'Not Available' : 'Inconclusive';
    result.reason = unavailableEvidence ||
      (authenticated ? 'The UI workflow failed; investigate the recorded error before inferring feature unavailability.' :
        'Teams sign-in or application readiness was blocked; feature availability cannot be determined.');
    throw error;
  } finally {
    for (const name of [
      '打开 Teams / Open Teams (reuse existing sign-in)',
      '打开更多应用并搜索 OneDrive / Search apps',
      '打开 OneDrive / Open OneDrive',
      '查看我的文件 / Open My files',
      '选择文件 / Select an existing file in My files',
      '打开文件更多操作 / Open file More options',
      '检查并点击下载 / Download selected file',
    ]) {
      if (!result.steps.some(entry => entry.name === name)) {
        result.steps.push({ name, status: 'Not executed', reason: 'A preceding step failed.' });
      }
    }
    result.apiEvidenceNote = 'UI download success proves UI availability, not necessarily use of this exact Graph endpoint. Graph observations are supplemental; signed download URLs and tokens are not recorded.';
    const body = JSON.stringify(result, null, 2);
    const reportPath = testInfo.outputPath('availability-result.json');
    await fs.writeFile(reportPath, body);
    await testInfo.attach('availability-result', { path: reportPath, contentType: 'application/json' });
    testInfo.annotations.push({ type: 'availability', description: result.availability });
    console.log(`GCCH OneDrive download: ${result.availability}\n${result.reason}`);
    console.table(result.steps.map(({ name, status }) => ({ step: name, status })));
  }
}