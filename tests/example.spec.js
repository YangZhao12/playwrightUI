import { test, expect, errors } from '@playwright/test';

test.use({
  locale: 'en-US'
});

/**
 * @param {string} feature
 * @param {import('@playwright/test').Locator} locator
 */
async function checkFeature(feature, locator) {
  const visibleMatches = locator.filter({ visible: true });
  try {
    await visibleMatches.first().waitFor({ state: 'visible', timeout: 5_000 });
  } catch (error) {
    if (!(error instanceof errors.TimeoutError)) {
      throw error;
    }
    console.log(`${feature}: NOT_AVAILABLE (not visible within 5000ms)`);
    return { feature, status: 'NOT_AVAILABLE' };
  }
  console.log(`${feature}: AVAILABLE`);
  return { feature, status: 'AVAILABLE' };
}

test('test', async ({ page }, testInfo) => {
  test.setTimeout(180_000);
  await page.goto('https://gov.teams.microsoft.us/v2');
  await page.getByRole('textbox', { name: 'Enter your email or phone' }).click();
  await page.getByRole('textbox', { name: 'Enter your email or phone' }).fill('TarunAdmin@teamseugcch3.onmicrosoft.us');
  await page.getByRole('button', { name: 'Next' }).click();
  await page.getByRole('textbox', { name: 'Enter the password for' }).click();
  await page.getByRole('textbox', { name: 'Enter the password for' }).fill('GCCHnew@2026');
  await page.getByRole('button', { name: 'Sign in' }).click();
  await page.getByRole('checkbox', { name: 'Don\'t show this again' }).check();
  await page.getByRole('button', { name: 'Yes' }).click();
  await page.goto('https://gov.teams.microsoft.us/v2');
  const calendar = page.getByRole('button', {
    name: 'Calendar (Ctrl+Shift+3)',
    exact: true,
  });
  await expect(calendar).toBeVisible({ timeout: 90_000 });
  await calendar.click();
  const calendarFrame = page.locator('iframe[name="embedded-page-container"]').contentFrame();
  await calendarFrame.getByRole('toolbar', { name: 'Calendar toolbar' }).getByRole('button', { name: 'More options' }).click();
  await calendarFrame.getByText('Calendar settings', { exact: true }).click();
  const workHoursTab = calendarFrame.getByRole('tab', { name: 'Work hours and location' });
  await expect(workHoursTab).toBeVisible({ timeout: 30_000 });
  await workHoursTab.click();
  await expect(workHoursTab).toHaveAttribute('aria-selected', 'true', { timeout: 30_000 });
  await expect(calendarFrame.getByRole('progressbar')).toHaveCount(0, { timeout: 30_000 });
  await expect(calendarFrame.locator('[aria-busy="true"]:visible')).toHaveCount(0, { timeout: 30_000 });
  console.log('Calendar Settings: LOADED');

  // Scope to the selected panel when the tab exposes its association.
  const panelId = await workHoursTab.getAttribute('aria-controls');
  const featureRoot = panelId
    ? calendarFrame.locator(`[id=${JSON.stringify(panelId)}]`)
    : calendarFrame;
  if (panelId) {
    await expect(calendarFrame.locator(`[id=${JSON.stringify(panelId)}]`)).toBeVisible({
      timeout: 30_000
    });
  }

  const featureChecks = [
    {
      feature: 'Work hours and location',
      locator: workHoursTab
    },
    {
      feature: 'Work hours time zone',
      locator: featureRoot.getByText(/^Work hours time zone\s*:/i)
    },
    {
      feature: 'Working days',
      locator: featureRoot.getByText('Mon', { exact: true })
        .or(featureRoot.getByRole('checkbox', { name: /^(Mon|Monday)$/i }))
        .or(featureRoot.getByRole('button', { name: /^(Mon|Monday)$/i }))
    },
    {
      feature: 'Work hours',
      locator: featureRoot.getByText('Work hours', { exact: true })
        .or(featureRoot.getByRole('combobox', { name: /start time|end time|work hours/i }))
    },
    {
      feature: 'Work location',
      locator: featureRoot.getByText('Work location', { exact: true })
        .or(featureRoot.getByRole('combobox', { name: /work location/i }))
    },
    {
      feature: 'Show work location on my calendar',
      locator: featureRoot.getByText('Show work location on my calendar', { exact: true })
    },
    {
      feature: 'Share your location',
      locator: featureRoot.getByText('Share your location', { exact: true })
    },
    {
      feature: 'Location visibility',
      locator: featureRoot.getByText('People in my organization', { exact: true })
    }
  ];

  const unsupportedMessage = calendarFrame.getByText(
    'Work hours and location are not supported for the account',
    { exact: true }
  );
  const results = [];
  let accountUnsupported = await unsupportedMessage.isVisible();
  if (!accountUnsupported) {
    for (const { feature, locator } of featureChecks) {
      results.push(await checkFeature(feature, locator));
    }
    accountUnsupported = await unsupportedMessage.isVisible();
  }
  if (accountUnsupported) {
    const reason = 'Work hours and location are not supported for the account';
    console.log(`Survey result: ${reason}`);
    testInfo.annotations.push({ type: 'account-unsupported', description: reason });
    results.length = 0;
    for (const { feature } of featureChecks) {
      results.push({ feature, status: 'NOT_AVAILABLE' });
    }
  }

  console.log('\nFeature Availability Result');
  console.table(results);
  await testInfo.attach('feature-availability', {
    body: JSON.stringify(results, null, 2),
    contentType: 'application/json'
  });
  const screenshot = await page.screenshot({
    path: 'screenshots/settings.png',
    fullPage: true
  });
  await testInfo.attach('work-hours-and-location', {
    body: screenshot,
    contentType: 'image/png'
  });
});