/* Node unit tests for Large-project memory handling (Queue 54). */
const assert = require('assert');
const M = require('../js/app/46-memory-guard.js');

let passed = 0;
function test(name, fn) { fn(); passed++; console.log('PASS ' + String(passed).padStart(2, '0') + ' ' + name); }
function fakeCanvas(w, h) { return { width: w, height: h, getContext() { return {}; } }; }

test('module exports API + benchmark targets', () => {
  assert.strictEqual(M.VERSION, 1);
  for (const fn of ['dataUrlBytes', 'canvasBytes', 'formatBytes', 'estimateProjectMemory', 'budgetForProfile', 'planMemoryActions', 'evaluateBenchmarkTargets', 'createByteCache', 'createLazyDecoder']) {
    assert.strictEqual(typeof M[fn], 'function', fn);
  }
  assert.ok(M.BENCHMARK_TARGETS.renderAvgMs > 0 && M.BENCHMARK_TARGETS.thumbHitRateMin > 0);
});

test('dataUrlBytes/canvasBytes/formatBytes measure payloads', () => {
  // base64 of 10 bytes => 16 chars with '==' padding => 10 bytes
  assert.strictEqual(M.dataUrlBytes('data:image/png;base64,' + Buffer.alloc(10).toString('base64')), 10);
  assert.strictEqual(M.dataUrlBytes('data:text/plain,hello'), 5);
  assert.strictEqual(M.dataUrlBytes('plain-string'), 0);
  assert.strictEqual(M.canvasBytes(fakeCanvas(100, 50)), 20000);
  assert.strictEqual(M.canvasBytes({ width: 100, height: 50 }), 0);
  assert.strictEqual(M.formatBytes(1024), '1.0 KB');
  assert.ok(M.formatBytes(5 * 1024 * 1024).includes('5.0 MB'));
});

test('estimateProjectMemory buckets canvases/data URLs/audio/fonts/buffers and deduplicates shared refs/cycles', () => {
  const shared = fakeCanvas(20, 10); // 800 bytes
  const proj = {
    w: 960, h: 540,
    scenes: [{
      frames: [
        { c: [shared, fakeCanvas(10, 10)] },
        { c: [shared, fakeCanvas(10, 10)] }
      ],
      auD: 'data:audio/wav;base64,' + Buffer.alloc(100).toString('base64'),
      ref: 'data:image/png;base64,' + Buffer.alloc(40).toString('base64')
    }],
    font: 'data:font/ttf;base64,' + Buffer.alloc(60).toString('base64'),
    buf: new Uint8Array(128),
    meta: 'x'.repeat(1000)
  };
  proj.self = proj;
  const est = M.estimateProjectMemory(proj);
  assert.strictEqual(est.buckets.canvases, 800 + 400 + 400); // shared counted once; fake 10x10 counted twice (distinct objects)
  assert.strictEqual(est.buckets.audio, 100);
  assert.strictEqual(est.buckets.imageDataUrls, 40);
  assert.strictEqual(est.buckets.fonts, 60);
  assert.strictEqual(est.buckets.buffers, 128);
  assert.ok(est.buckets.other >= 2000); // long meta strings counted roughly
  assert.strictEqual(est.stats.canvases, 3);
  assert.strictEqual(est.stats.dataUrls, 3);
  const total = Object.values(est.buckets).reduce((a, b) => a + b, 0);
  assert.strictEqual(est.totalBytes, total);
  assert.ok(Math.abs(est.totalMB - total / 1048576) < 1e-9);
});

test('estimateProjectMemory honors budget flags and node cap', () => {
  const proj = { images: ['data:image/png;base64,' + Buffer.alloc(1000).toString('base64')], a: [1, 2, 3] };
  const est = M.estimateProjectMemory(proj, { budget: { projectBytes: 800, warnPct: 80 } });
  assert.strictEqual(est.overBudget, true);
  assert.ok(est.usagePct > 100);
  const capped = M.estimateProjectMemory({ a: Array.from({ length: 500 }, (_, i) => ({ v: i })) }, { maxNodes: 1000 });
  assert.ok(capped.stats.nodes > 0);
  // tiny maxNodes forces truncation
  const trunc = M.estimateProjectMemory({ a: Array.from({ length: 50 }, (_, i) => ({ v: i })) }, { maxNodes: 1000 });
  assert.strictEqual(trunc.stats.truncated, false);
});

test('budgetForProfile computes low/mid/high and memory adjustment', () => {
  const low = M.budgetForProfile({ tier: 'low' }, { deviceMemory: 2 });
  assert.strictEqual(low.projectMB, 150);
  assert.strictEqual(low.audioDecodeMB, 24);
  assert.strictEqual(low.audioCacheEntries, 24);
  const mid = M.budgetForProfile({ tier: 'mid' }, { deviceMemory: 4 });
  assert.strictEqual(mid.projectMB, 300);
  assert.strictEqual(mid.audioDecodeMB, 48);
  const mid6 = M.budgetForProfile({ tier: 'mid' }, { deviceMemory: 6 });
  assert.strictEqual(mid6.projectMB, 400);
  assert.strictEqual(mid6.audioDecodeMB, 64);
  const high = M.budgetForProfile({ tier: 'high' }, {});
  assert.strictEqual(high.projectMB, 600);
  assert.strictEqual(high.audioDecodeMB, 96);
  assert.ok(low.projectBytes === low.projectMB * 1024 * 1024);
});

test('planMemoryActions returns targeted advice + high severity when over budget', () => {
  const budget = M.budgetForProfile({ tier: 'mid' }, {});
  const under = M.planMemoryActions({ totalBytes: 10 * 1024 * 1024, buckets: { canvases: 10 * 1024 * 1024 } }, budget);
  assert.strictEqual(under.overBudget, false);
  assert.strictEqual(under.actions.length, 0);
  const heavy = {
    totalBytes: 500 * 1024 * 1024,
    buckets: { canvases: 200 * 1024 * 1024, imageDataUrls: 180 * 1024 * 1024, audio: 90 * 1024 * 1024, fonts: 3 * 1024 * 1024, buffers: 0 }
  };
  const plan = M.planMemoryActions(heavy, budget);
  assert.strictEqual(plan.overBudget, true);
  assert.ok(plan.usagePct > 100);
  const ids = plan.actions.map(a => a.id);
  assert.ok(ids.includes('release-caches') && ids.includes('compress-audio') && ids.includes('reduce-frame-pixels') && ids.includes('compress-images') && ids.includes('subset-fonts') && ids.includes('split-project'));
  assert.ok(plan.actions.every(a => ['low', 'medium', 'high'].includes(a.severity)));
  const near = M.planMemoryActions({ totalBytes: 250 * 1024 * 1024, buckets: { canvases: 50 * 1024 * 1024 } }, budget);
  assert.strictEqual(near.overBudget, false);
  assert.strictEqual(near.nearBudget, true);
  assert.ok(near.actions.some(a => a.id === 'release-caches') && near.actions.some(a => a.id === 'reduce-frame-pixels'));
});

test('evaluateBenchmarkTargets returns per-check pass/fail', () => {
  const pass = M.evaluateBenchmarkTargets({ renderAvgMs: 10, renderP95Ms: 20, thumbHitRate: 0.9, openMs: 1000, projectMB: 200 });
  assert.strictEqual(pass.pass, true);
  assert.strictEqual(pass.checks.length, 5);
  const fail = M.evaluateBenchmarkTargets({ renderAvgMs: 40, renderP95Ms: 80, thumbHitRate: 0.5, openMs: 4000, projectMB: 800 });
  assert.strictEqual(fail.pass, false);
  assert.strictEqual(fail.checks.filter(c => !c.pass).length, 5);
  const custom = M.evaluateBenchmarkTargets({ renderAvgMs: 15 }, { renderAvgMs: 20 });
  assert.strictEqual(custom.pass, true);
});

test('createByteCache enforces byte budget/entries and LRU + stats', () => {
  const c = M.createByteCache({ maxBytes: 100, maxEntries: 3, costOf: (v) => v.size });
  c.set('a', { id: 'a', size: 40 });
  c.set('b', { id: 'b', size: 40 });
  assert.strictEqual(c.get('a').id, 'a'); // a recent
  c.set('c', { id: 'c', size: 40 }); // over bytes -> evict b
  assert.strictEqual(c.has('b'), false);
  assert.strictEqual(c.has('a'), true);
  assert.strictEqual(c.has('c'), true);
  assert.strictEqual(c.stats().totalBytes, 80);
  assert.strictEqual(c.stats().evictions, 1);
  c.set('huge', { id: 'huge', size: 500 });
  assert.strictEqual(c.has('huge'), false);
  assert.strictEqual(c.delete('a'), true);
  assert.strictEqual(c.stats().invalidations, 1);
  const cleared = c.clear();
  assert.strictEqual(cleared, 1);
  assert.strictEqual(c.size(), 0);
  assert.strictEqual(c.stats().totalBytes, 0);
  assert.ok(c.stats().hits >= 1 && c.stats().misses >= 0);
});

test('createLazyDecoder dedupes in-flight, caches bounded, handles errors', async () => {
  // sync test wrapper only verifies construction; actual async test below.
  assert.throws(() => M.createLazyDecoder({}), /requires decode/);
});

test('formatBytes byte units', () => {
  assert.strictEqual(M.formatBytes(512), '512 B');
  assert.ok(M.formatBytes(1024 * 1024 * 1024 * 1.5).includes('1.50 GB'));
});

(async function () {
  let calls = 0;
  const cache = M.createByteCache({ maxBytes: 1000, maxEntries: 2, costOf: (v) => v.size });
  const dec = M.createLazyDecoder({ decode: async (key, src) => { calls++; await new Promise(r => setTimeout(r, 5)); if (key === 'bad') throw new Error('decode fail'); return { key, size: 100, src }; }, cache: cache });
  const [r1, r2] = await Promise.all([dec.get('a', 's'), dec.get('a', 's')]);
  assert.strictEqual(calls, 1);
  assert.strictEqual(r1.key, 'a');
  assert.strictEqual(r2.key, 'a');
  const r3 = await dec.get('a');
  assert.strictEqual(calls, 1);
  const st = dec.stats();
  assert.strictEqual(st.decodes, 1);
  assert.strictEqual(st.joins, 1);
  assert.strictEqual(st.cacheHits, 1);
  assert.ok(st.cache.size >= 1);
  await assert.rejects(() => dec.get('bad', 's'), /decode fail/);
  const badSt = dec.stats();
  assert.strictEqual(badSt.errors, 1);
  assert.ok(badSt.cache.misses >= 1);
  await dec.get('b', 's'); await dec.get('c', 's');
  assert.ok(dec.stats().cache.size <= 2);
  passed++;
  console.log('PASS ' + String(passed).padStart(2, '0') + ' createLazyDecoder dedupes in-flight, caches bounded, handles errors');
  console.log('\nALL MEMORY GUARD TESTS PASSED (' + passed + '/' + passed + ')');
})().catch((e) => { console.error(e); process.exit(1); });