const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const generator = path.join(__dirname, 'gcch-ui-report-20261102.cjs');

function fixture(fn) {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'gcch-ui-report-test-'));
  try {
    const screenshot = path.join(directory, 'fixture.png');
    fs.writeFileSync(screenshot, Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Wl6ZQAAAABJRU5ErkJggg==', 'base64'));
    const statuses = ['Passed', 'Failed', 'Not applicable', 'Not run'];
    const items = statuses.map((status, index) => {
      const occurrence = { name: `Operation ${index}`, surface: `Teams → Panel ${index} → Check`, pythonFile: `source-${index}.py` };
      const scenario = { name: occurrence.name, documentSurface: occurrence.surface, status,
        steps: ['Passed', 'Failed'].includes(status) ? [{ name: 'Teams → Panel', status: 'Passed' }, { name: 'Panel → Check', status }] : [],
        finalScreenshot: screenshot, failureScreenshot: screenshot, reason: 'Fixture reason' };
      return { id: `api-${String(index + 1).padStart(3, '0')}`, method: 'GET', url: `https://graph.microsoft.us/v1.0/example/${index}`,
        status, occurrences: [occurrence], attempts: [{ number: 2, scenarios: [scenario] }], scenarios: [scenario] };
    });
    const batch = { document: 'fixture.docx', status: 'Completed with results', session: { firstLoginAt: '2026-11-02T00:00:00Z' },
      finishedAt: '2026-11-02T00:01:00Z', runId: 'fixture', uiCounts: Object.fromEntries(statuses.map(status => [status, 1])), items };
    const save = () => fs.writeFileSync(path.join(directory, 'batch-inventory.json'), JSON.stringify(batch));
    save();
    return fn({ directory, batch, save });
  } finally {
    fs.rmSync(directory, { recursive: true, force: true });
  }
}

test('one final screenshot per executed scenario and UI-only summary', () => fixture(({ directory }) => {
  execFileSync(process.execPath, [generator, directory]);
  const manifest = JSON.parse(fs.readFileSync(path.join(directory, 'ui-report-manifest.json'), 'utf8'));
  const xml = fs.readFileSync(path.join(directory, 'ui-word-package', 'word', 'document.xml'), 'utf8');
  assert.equal(manifest.scenarioCount, 4);
  assert.equal(manifest.imageCount, 2);
  assert.equal((xml.match(/<a:blip /g) || []).length, 2);
  assert.equal((xml.match(/w:val="Heading2"/g) || []).length, 16);
  assert.match(xml, /Teams → Panel → Check → Passed/);
  assert.match(xml, /Teams → Panel → Check（阻塞点） → Failed/);
  assert.doesNotMatch(xml, /Available|Inconclusive|override|6\. 运行完成/);
  assert.equal(manifest.counts.Passed, 1);
  assert.equal(manifest.counts.Failed, 1);
}));

test('rejects mismatching scenario totals', () => fixture(({ directory, batch, save }) => {
  batch.uiCounts.Passed = 2;
  save();
  assert.throws(() => execFileSync(process.execPath, [generator, directory], { stdio: 'pipe' }), /count mismatch/);
}));

test('rejects success without a completed target assertion', () => fixture(({ directory, batch, save }) => {
  batch.items[0].attempts[0].scenarios[0].steps[1].status = 'Running';
  save();
  assert.throws(() => execFileSync(process.execPath, [generator, directory], { stdio: 'pipe' }), /unfinished UI steps/);
}));

test('packages valid DOCX and checks scenario-specific image counts', () => fixture(({ directory }) => {
  execFileSync('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', path.join(__dirname, 'gcch-ui-report-20261102.ps1'), '-BatchDirectory', directory], { stdio: 'pipe' });
  const result = JSON.parse(fs.readFileSync(path.join(directory, 'ui-word-validation.json'), 'utf8').replace(/^\uFEFF/, ''));
  assert.equal(result.validOpenXml, true);
  assert.equal(result.oneFinalScreenshotPerExecutedScenario, true);
  assert.equal(result.summaryAtEnd, true);
  assert.equal(result.embeddedImages, 2);
}));
