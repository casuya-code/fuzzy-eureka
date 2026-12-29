/* Node unit tests for Performance pass (Queue 53). */
const assert = require('assert');
const P = require('../js/app/45-performance.js');

let passed = 0;
function test(name, fn) { fn(); passed++; console.log('PASS ' + String(passed).padStart(2, '0') + ' ' + name); }

test('module exports API', () => {
  assert.strictEqual(P.VERSION, 1);
  for (const fn of ['normalizeRect', 'unionRect', 'intersectRect', 'rectsOverlap', 'createDirtyTracker', 'createThumbCache', 'profileDevice', 'createMetrics', 'benchmark']) {
    assert.strictEqual(typeof P[fn], 'function', fn);
  }
});

test('rect helpers normalize negative sizes and compute union/intersection/overlap', () => {
  const n = P.normalizeRect({ x: 10, y: 20, w: -5, h: -4 });
  assert.deepStrictEqual(n, { x: 5, y: 16, w: 5, h: 4 });
  const u = P.unionRect({ x: 0, y: 0, w: 10, h: 10 }, { x: 8, y: 8, w: 10, h: 10 });
  assert.deepStrictEqual(u, { x: 0, y: 0, w: 18, h: 18 });
  const i = P.intersectRect({ x: 0, y: 0, w: 10, h: 10 }, { x: 8, y: 8, w: 10, h: 10 });
  assert.deepStrictEqual(i, { x: 8, y: 8, w: 2, h: 2 });
  assert.strictEqual(P.intersectRect({ x: 0, y: 0, w: 5, h: 5 }, { x: 10, y: 10, w: 5, h: 5 }), null);
  assert.strictEqual(P.rectsOverlap({ x: 0, y: 0, w: 5, h: 5 }, { x: 4, y: 4, w: 5, h: 5 }), true);
  assert.strictEqual(P.rectsOverlap({ x: 0, y: 0, w: 5, h: 5 }, { x: 6, y: 6, w: 5, h: 5 }), false);
});

test('dirty tracker coalesces overlapping/adjacent rects', () => {
  const d = P.createDirtyTracker(100, 100, { maxRects: 8 });
  d.mark({ x: 10, y: 10, w: 20, h: 20 });
  d.mark({ x: 25, y: 15, w: 10, h: 10 });
  d.mark({ x: 60, y: 60, w: 5, h: 5 });
  const rects = d.consume();
  assert.strictEqual(rects.length, 2);
  assert.deepStrictEqual(rects[0], { x: 10, y: 10, w: 25, h: 20 });
  assert.deepStrictEqual(rects[1], { x: 60, y: 60, w: 5, h: 5 });
  assert.deepStrictEqual(d.consume(), []);
  assert.strictEqual(d.stats().lastRects, 0);
});

test('dirty tracker clamps out-of-bounds and promotes to full when max rects exceeded/coverage high', () => {
  const d = P.createDirtyTracker(100, 100, { maxRects: 2 });
  d.mark({ x: -20, y: -10, w: 50, h: 40 });
  assert.deepStrictEqual(d.consume(), [{ x: 0, y: 0, w: 30, h: 30 }]);
  d.mark({ x: 0, y: 0, w: 10, h: 10 });
  d.mark({ x: 50, y: 50, w: 10, h: 10 });
  d.mark({ x: 80, y: 80, w: 10, h: 10 });
  assert.strictEqual(d.isFull(), true);
  assert.strictEqual(d.stats().fullMarks, 1);
  assert.deepStrictEqual(d.consume(), [{ x: 0, y: 0, w: 100, h: 100 }]);
  d.mark({ x: 0, y: 0, w: 95, h: 95 });
  assert.strictEqual(d.isFull(), true);
  assert.strictEqual(d.stats().fullMarks, 2);
});

test('thumb cache stores/looks up with signature check and LRU touch', () => {
  const c = P.createThumbCache({ maxEntries: 3, maxPixels: 100000 });
  c.put('a', 's1', { id: 'A', width: 10, height: 10 });
  c.put('b', 's1', { id: 'B', width: 10, height: 10 });
  c.put('c', 's1', { id: 'C', width: 10, height: 10 });
  assert.strictEqual(c.get('a', 's1').id, 'A'); // a becomes most recent
  c.put('d', 's1', { id: 'D', width: 10, height: 10 }); // evicts b
  assert.strictEqual(c.get('b', 's1'), null);
  assert.strictEqual(c.get('a', 's1').id, 'A');
  assert.strictEqual(c.get('c', 's1').id, 'C');
  assert.strictEqual(c.get('d', 's1').id, 'D');
  const st = c.stats();
  assert.strictEqual(st.size, 3);
  assert.strictEqual(st.evictions, 1);
  assert.strictEqual(st.hits, 4);
  assert.strictEqual(st.misses, 1);
});

test('thumb cache signature mismatch invalidates and invalidation APIs work', () => {
  const c = P.createThumbCache({ maxEntries: 5, maxPixels: 100000 });
  c.put(1, 'old', { width: 10, height: 10 });
  assert.strictEqual(c.get(1, 'new'), null);
  assert.strictEqual(c.stats().invalidations, 1);
  assert.strictEqual(c.size(), 0);
  c.put(1, 's', { width: 10, height: 10 });
  assert.strictEqual(c.invalidate(1), true);
  assert.strictEqual(c.invalidate(2), false);
  c.put(3, 's', { width: 10, height: 10 });
  c.put(4, 's', { width: 10, height: 10 });
  assert.strictEqual(c.invalidateAll(), 2);
  assert.strictEqual(c.size(), 0);
  assert.strictEqual(c.stats().allInvalidations, 1);
});

test('thumb cache respects pixel budget and evicts oldest entries', () => {
  const c = P.createThumbCache({ maxEntries: 10, maxPixels: 250 });
  c.put('a', 's', { width: 10, height: 10 }, 100);
  c.put('b', 's', { width: 10, height: 10 }, 100);
  assert.strictEqual(c.stats().totalPixels, 200);
  c.put('c', 's', { width: 10, height: 10 }, 100);
  assert.strictEqual(c.stats().totalPixels, 200);
  assert.strictEqual(c.get('a', 's'), null);
  assert.strictEqual(c.get('b', 's') !== null, true);
  assert.strictEqual(c.get('c', 's') !== null, true);
});

test('device profile tiers for low/mid/high and touch/reduced-motion', () => {
  const low = P.profileDevice({ hardwareConcurrency: 2, deviceMemory: 2, width: 1400 });
  assert.strictEqual(low.tier, 'low');
  assert.strictEqual(low.thumbBudgetMs, 3);
  assert.strictEqual(low.maxDirtyRects, 4);
  const mid = P.profileDevice({ hardwareConcurrency: 4, deviceMemory: 4, width: 1400 });
  assert.strictEqual(mid.tier, 'mid');
  assert.strictEqual(mid.thumbBudgetMs, 7);
  const high = P.profileDevice({ hardwareConcurrency: 8, deviceMemory: 8, width: 1400 });
  assert.strictEqual(high.tier, 'high');
  assert.strictEqual(high.thumbMaxEntries, 120);
  assert.strictEqual(high.thumbBudgetMs, 10);
  const touch = P.profileDevice({ hardwareConcurrency: 8, deviceMemory: 8, touch: true, width: 900 });
  assert.strictEqual(touch.tier, 'mid');
  assert.strictEqual(touch.compact, true);
  const save = P.profileDevice({ hardwareConcurrency: 8, deviceMemory: 8, saveData: true });
  assert.strictEqual(save.tier, 'low');
  const rm = P.profileDevice({ hardwareConcurrency: 4, deviceMemory: 4, reducedMotion: true });
  assert.strictEqual(rm.reducedMotion, true);
  assert.ok(rm.notes.includes('reducedMotion=true'));
});

test('metrics track rends/thumb hit rate and percentile', () => {
  const m = P.createMetrics();
  m.recordRender(10); m.recordRender(20); m.recordRender(30);
  m.recordThumb(2, false); m.recordThumb(0.5, true); m.recordThumb(0.4, true); m.recordThumb(0.3, true);
  const s = m.stats();
  assert.strictEqual(s.renders, 3);
  assert.strictEqual(s.avgRenderMs, 20);
  assert.strictEqual(s.p95RenderMs, 30);
  assert.strictEqual(s.thumbs, 4);
  assert.strictEqual(s.thumbHits, 3);
  assert.strictEqual(s.thumbMisses, 1);
  assert.strictEqual(s.thumbHitRate, 0.75);
  assert.ok(s.avgThumbMs < 1);
  m.reset();
  assert.strictEqual(m.stats().renders, 0);
  assert.strictEqual(m.stats().thumbs, 0);
});

test('benchmark helper measures iterations and reports timing fields', () => {
  let count = 0;
  const r = P.benchmark(function () { count++; }, 5);
  assert.strictEqual(count, 5);
  assert.strictEqual(r.iterations, 5);
  assert.ok(r.totalMs >= 0 && r.avgMs >= 0 && r.minMs >= 0 && r.maxMs >= r.minMs && r.p95Ms >= 0);
});

console.log('\nALL PERFORMANCE TESTS PASSED (' + passed + '/' + passed + ')');