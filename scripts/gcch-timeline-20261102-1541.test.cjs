const { test } = require('node:test');
const assert = require('node:assert/strict');
const { documentActions, metadata, finishTimeline } = require('..\\tests\\gcch-batch-20261102-1541\\timeline.cjs');
const fs = require('node:fs/promises');
const os = require('node:os');
const path = require('node:path');
const { createInventoryWriter } = require('..\\tests\\gcch-batch-20261102-1541\\inventory-writer.cjs');

test('preparation failures leave downstream document targets explicitly not run', () => {
  const surface = 'Teams → My Planner → Open a plan → Open a task → Open Task Chat → Enter Content → Send';
  const scenario = { documentSurface: surface, reason: 'Existing task not found', availability: 'Not Available', steps: [
    { status: 'Passed', phase: 'target', documentActions: documentActions(surface).slice(0, 3) },
    { status: 'Failed', phase: 'preparation', documentActions: [] },
  ] };
  finishTimeline(scenario);
  assert.equal(scenario.failurePhase, 'preparation');
  assert.equal(scenario.availability, 'Inconclusive');
  assert.equal(scenario.earliestUnreachedTarget.text, 'Open a task');
  assert.deepEqual(scenario.remainingSteps.map(action => action.text), ['Open a task', 'Open Task Chat', 'Enter Content', 'Send']);
});

test('an attempted task-open failure does not mark Task Chat or Send as attempted', () => {
  const surface = 'Teams → My Planner → Open a plan → Open a task → Open Task Chat → Enter Content → Send';
  const scenario = { documentSurface: surface, reason: 'Details did not load', steps: [
    { status: 'Passed', phase: 'target', documentActions: documentActions(surface).slice(0, 3) },
    { status: 'Failed', phase: 'target', documentActions: [documentActions(surface)[3]] },
  ] };
  finishTimeline(scenario);
  assert.equal(scenario.failurePhase, 'target');
  assert.equal(scenario.documentActions[3].status, 'Blocked');
  assert.ok(scenario.documentActions.slice(4).every(action => action.status === 'Not run'));
});

test('turn-off preparation is not reported as the turn-off target', () => {
  const occurrence = { surface: 'Teams → Settings → General → Scroll → Schedule → Turn off → Enter vacation → Save' };
  const item = { id: 'api-015' };
  const preparation = metadata(item, occurrence, 'Turn on automatic replies → Enter test vacation information');
  const target = metadata(item, occurrence, 'Turn off automatic replies → Save → Reopen → Verify disabled');
  assert.equal(preparation.phase, 'preparation');
  assert.deepEqual(preparation.documentActions.map(action => action.index), [6]);
  assert.equal(target.phase, 'target');
  assert.deepEqual(target.documentActions.map(action => action.index), [5, 7]);
});

test('screenshot annotations are not additional document target actions', () => {
  assert.equal(documentActions('Teams → Calendar → Save Screenshot group: Teams → Calendar').length, 3);
  assert.throws(() => metadata({ id: 'api-001' }, { surface: 'Teams' }, 'Unknown event'), /no explicit document mapping/);
});

test('inventory replacement retries transient Windows sharing failures and preserves atomic updates', async t => {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'gcch-inventory-test-'));
  try {
    const filename = path.join(directory, 'inventory.json');
    await fs.writeFile(filename, '{"version":0}');
    const rename = fs.rename;
    let attempts = 0;
    const warnings = t.mock.method(console, 'warn', () => {});
    t.mock.method(fs, 'rename', async (...args) => {
      if (++attempts <= 2) throw Object.assign(new Error('Simulated Windows sharing violation'), { code: 'EPERM' });
      return rename(...args);
    });
    await createInventoryWriter(filename)('{"version":1}');
    assert.equal(JSON.parse(await fs.readFile(filename, 'utf8')).version, 1);
    assert.equal(attempts, 3);
    assert.equal(warnings.mock.callCount(), 2);
  } finally { await fs.rm(directory, { recursive: true }); }
});

test('concurrent inventory writes are serialized instead of competing for the pending file', async () => {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'gcch-inventory-test-'));
  try {
    const filename = path.join(directory, 'inventory.json');
    const write = createInventoryWriter(filename);
    await Promise.all([write('{"version":1}'), write('{"version":2}')]);
    assert.equal(JSON.parse(await fs.readFile(filename, 'utf8')).version, 2);
  } finally { await fs.rm(directory, { recursive: true }); }
});

test('unexpected inventory replacement errors remain explicit and leave the previous result intact', async t => {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'gcch-inventory-test-'));
  try {
    const filename = path.join(directory, 'inventory.json');
    await fs.writeFile(filename, '{"version":0}');
    const failure = Object.assign(new Error('Simulated IO failure'), { code: 'EIO' });
    const rename = t.mock.method(fs, 'rename', async () => { throw failure; });
    await assert.rejects(createInventoryWriter(filename)('{"version":1}'), error => error === failure);
    assert.equal(rename.mock.callCount(), 1);
    assert.equal(JSON.parse(await fs.readFile(filename, 'utf8')).version, 0);
  } finally { await fs.rm(directory, { recursive: true }); }
});

test('persistent sharing failures stop after exactly three retries and preserve the original file', async t => {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'gcch-inventory-test-'));
  try {
    const filename = path.join(directory, 'inventory.json');
    await fs.writeFile(filename, '{"version":0}');
    const failure = Object.assign(new Error('Persistent sharing violation'), { code: 'EPERM' });
    const warnings = t.mock.method(console, 'warn', () => {});
    const rename = t.mock.method(fs, 'rename', async () => { throw failure; });
    await assert.rejects(createInventoryWriter(filename)('{"version":1}'), error => error === failure);
    assert.equal(rename.mock.callCount(), 4);
    assert.equal(warnings.mock.callCount(), 3);
    assert.equal(JSON.parse(await fs.readFile(filename, 'utf8')).version, 0);
  } finally { await fs.rm(directory, { recursive: true }); }
});
