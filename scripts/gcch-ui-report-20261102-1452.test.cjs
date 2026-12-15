const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { execFileSync } = require('node:child_process');
const generator = path.join(__dirname, 'gcch-ui-report-20261102-1452.cjs');
const source = path.join(path.dirname(__dirname), 'artifacts', 'gcch-document-batch-20261102-1452');

function fixture(fn) {
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), 'gcch-styled-report-test-'));
  try {
    for (const name of ['source-reference.json', 'source-styles.xml', 'source-theme.xml']) fs.copyFileSync(path.join(source, name), path.join(directory, name));
    const screenshot = path.join(directory, 'fixture.png');
    fs.writeFileSync(screenshot, Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Wl6ZQAAAABJRU5ErkJggg==', 'base64'));
    const groups = [['Passed', 'Passed'], ['Failed'], ['Not applicable'], ['Not run']];
    const items = groups.map((statuses, index) => {
      const occurrences = statuses.map((status, scene) => ({
        name: `Operation ${index}-${scene} – GET /me/example/${index}`, endpointTitle: `Operation ${index}-${scene}`,
        endpointNumber: scene + 1, section: index < 2 ? 'Source feature A' : 'Source feature B',
        pythonFile: `source-${index}.py`, surface: `Teams → Panel ${index} → Check ${scene}`,
      }));
      const scenarios = occurrences.map((occurrence, scene) => ({
        documentSurface: occurrence.surface, status: statuses[scene],
        steps: ['Passed', 'Failed'].includes(statuses[scene]) ? [{ name: 'Teams → Panel', status: 'Passed' }, { name: 'Panel → Check', status: statuses[scene] }] : [],
        finalScreenshot: screenshot, failureScreenshot: screenshot, reason: 'Fixture reason',
      }));
      return { id: `api-${String(index + 1).padStart(3, '0')}`, method: 'GET', url: `https://graph.microsoft.us/v1.0/me/example/${index}`,
        status: statuses[0], occurrences, attempts: [{ number: 4, scenarios }], scenarios };
    });
    const batch = { cloud: 'GCCH', document: 'fixture.docx', status: 'Completed with results', session: { firstLoginAt: '2026-11-02T00:00:00Z' },
      finishedAt: '2026-11-02T00:01:00Z', runId: 'fixture', uiCounts: { Passed: 2, Failed: 1, 'Not applicable': 1, 'Not run': 1 }, items };
    const save = () => fs.writeFileSync(path.join(directory, 'batch-inventory.json'), JSON.stringify(batch));
    save();
    return fn({ directory, batch, save });
  } finally { fs.rmSync(directory, { recursive: true, force: true }); }
}

test('real DOCX retains source heading formats/theme, unique API hierarchy and final screenshot counts', () => fixture(({ directory }) => {
  execFileSync('powershell.exe', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', path.join(__dirname, 'gcch-ui-report-20261102-1452.ps1'), '-BatchDirectory', directory], { stdio: 'pipe' });
  const result = JSON.parse(fs.readFileSync(path.join(directory, 'ui-word-validation.json'), 'utf8').replace(/^\uFEFF/, ''));
  const manifest = JSON.parse(fs.readFileSync(path.join(directory, 'ui-report-manifest.json'), 'utf8'));
  assert.equal(result.validOpenXml, true);
  assert.equal(result.sourceHeadingStylesAndThemeRetained, true);
  assert.equal(result.endpointHeadings, 4);
  assert.equal(result.embeddedImages, 3);
  assert.equal(result.scenarioCount, 5);
  assert.equal(manifest.headingStructure.filter(h => h.level === 1 && h.text === 'Source feature A').length, 1);
  assert.equal(manifest.headingStructure.filter(h => h.level === 2).length, 4);
  assert.match(manifest.headingStructure.find(h => h.level === 3).text, /^Endpoint 1 – Operation 0-0 – GET \/me\/example\/0$/);
}));

test('actual UI paths omit HTTP details and use final UI attempt numbers only', () => fixture(({ directory }) => {
  execFileSync(process.execPath, [generator, directory], { stdio: 'pipe' });
  const manifest = JSON.parse(fs.readFileSync(path.join(directory, 'ui-report-manifest.json'), 'utf8'));
  for (const line of manifest.actualSteps) assert.doesNotMatch(line, /GET |https:|\/me\//);
  assert.match(manifest.actualSteps[0], /^尝试 4 \/ Operation 0-0：Teams → Panel → Check → Passed$/);
  const xml = fs.readFileSync(path.join(directory, 'ui-word-package', 'word', 'document.xml'), 'utf8');
  assert.equal((xml.match(/<a:blip /g) || []).length, 3);
  assert.equal((xml.match(/1\. API 名称与基本信息/g) || []).length, 5);
  assert.doesNotMatch(xml, /5\. 成功截图证据|3\. Teams UI 步骤/);
}));

test('rejects missing original Endpoint numbers rather than substituting attempt numbers', () => fixture(({ directory, batch, save }) => {
  delete batch.items[0].occurrences[0].endpointNumber;
  save();
  assert.throws(() => execFileSync(process.execPath, [generator, directory], { stdio: 'pipe' }), /Missing original Endpoint number/);
}));

test('rejects totals that do not reconcile with final UI scenario states', () => fixture(({ directory, batch, save }) => {
  batch.uiCounts.Passed = 99;
  save();
  assert.throws(() => execFileSync(process.execPath, [generator, directory], { stdio: 'pipe' }), /count mismatch/);
}));
