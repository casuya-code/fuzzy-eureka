const assert = require('assert');
const R = require('../js/app/53-rig-export-parity.js');

let passed = 0;
function test(name, fn) {
  fn();
  passed++;
  console.log('PASS ' + String(passed).padStart(2, '0') + ' ' + name);
}
function near(a, b, eps) { assert.ok(Math.abs(a - b) <= (eps == null ? 1e-6 : eps), a + ' != ' + b); }

test('layerEffects mirrors legacy layer fields and explicit fxStack precedence', () => {
  const legacy = R.layerEffects({ blur: 5, sat: 150, hue: 30, bri: 120, con: 80, inv: true, glow: 12, glowOn: true, glowC: '#ff0000', shadow: 0.5, sx: 4, sy: 7, tintAmt: 40, tintC: '#00ff00', chroma: 3 });
  const types = legacy.map(e => e.type);
  assert.deepStrictEqual(types, ['blur', 'adjust', 'chroma', 'glow', 'shadow', 'tint']);
  assert.strictEqual(legacy[0].r, 5);
  assert.deepStrictEqual({ sat: legacy[1].sat, hue: legacy[1].hue, bri: legacy[1].bri, con: legacy[1].con, inv: legacy[1].inv }, { sat: 150, hue: 30, bri: 120, con: 80, inv: true });
  assert.strictEqual(legacy[3].color, '#ff0000');
  assert.strictEqual(legacy[3].passes, 1);
  assert.strictEqual(legacy[4].blur, 1);
  assert.strictEqual(legacy[4].dx, 4); assert.strictEqual(legacy[4].dy, 7);
  assert.strictEqual(legacy[5].amt, 40);
  const glOff = R.layerEffects({ glow: 20, glowOn: false, glowC: '#fff' });
  assert.strictEqual(glOff.some(e => e.type === 'glow'), false);
  const explicit = R.layerEffects({ blur: 9, glow: 20, glowOn: true, fxStack: [{ type: 'blur', r: 2 }, { type: 'bevel', size: 3, on: false }, { type: 'shadow', dx: 1, dy: 2, blur: 3, color: '#112233', alpha: 0.4 }] });
  assert.strictEqual(explicit.length, 3);
  assert.strictEqual(explicit[0].r, 2);
  assert.strictEqual(explicit[1].on, false);
  assert.strictEqual(explicit[2].alpha, 0.4);
  assert.deepStrictEqual(R.layerEffects({}), []);
  assert.deepStrictEqual(R.layerEffects(null), []);
});

test('buildRigLayerFilter emits blur, glow, shadow, adjust filters and reports unsupported effects', () => {
  const res = R.buildRigLayerFilter({
    fxStack: [
      { type: 'blur', r: 4 },
      { type: 'adjust', sat: 80, hue: 45, bri: 110, con: 90, inv: true },
      { type: 'glow', r: 10, color: '#7df9ff', passes: 2 },
      { type: 'shadow', dx: 6, dy: 5, blur: 3, color: '#112233', alpha: 0.5 },
      { type: 'chroma', shift: 3 },
      { type: 'bevel', size: 2 },
      { type: 'gglow', r: 12, c1: '#fff', c2: '#000' }
    ]
  }, 'rigfx7');
  assert.strictEqual(res.id, 'rigfx7');
  assert.strictEqual(res.hasFilter, true);
  assert.deepStrictEqual(res.supported, ['blur', 'adjust', 'glow', 'shadow']);
  assert.deepStrictEqual(res.unsupported, ['chroma', 'bevel', 'gglow']);
  assert.ok(res.xml.startsWith('<filter id="rigfx7"'));
  assert.ok(res.xml.includes('feGaussianBlur in="SourceGraphic" stdDeviation="4"'));
  assert.ok(res.xml.includes('type="saturate" values="0.8"'));
  assert.ok(res.xml.includes('type="hueRotate" values="45"'));
  assert.ok(res.xml.includes('tableValues="1 0"'));
  assert.ok(res.xml.includes('flood-color="#7df9ff"'));
  assert.ok(res.xml.includes('<feMerge '));
  assert.ok(/<feMergeNode in="r\d+"\/>/.test(res.xml)); // glow preserves the prior filter chain
  assert.ok(res.xml.includes('feDropShadow'));
  assert.ok(res.xml.includes('dx="6" dy="5" stdDeviation="3"'));
  assert.ok(res.xml.includes('flood-opacity="0.5"'));
  assert.strictEqual((res.xml.match(/<feGaussianBlur /g) || []).length, 3); // blur + 2 glow passes
});

test('unsupported-only effects produce no filter; tint/advcolor/alpha colors build safely', () => {
  const no = R.buildRigLayerFilter({ fxStack: [{ type: 'chroma', shift: 4 }, { type: 'gglow', r: 8 }] }, 'fxbad');
  assert.strictEqual(no.hasFilter, false);
  assert.strictEqual(no.id, null);
  assert.deepStrictEqual(no.unsupported, ['chroma', 'gglow']);
  const tint = R.buildRigLayerFilter({ fxStack: [{ type: 'tint', color: '#ff6600', amt: 50 }] }, 'tint1');
  assert.ok(tint.xml.includes('flood-color="#ff6600"'));
  assert.ok(tint.xml.includes('slope="0.5"'));
  assert.ok(tint.xml.includes('feMerge'));
  const adv = R.buildRigLayerFilter({ fxStack: [{ type: 'advcolor', rm: 1.2, gm: 0.8, bm: 1, am: 0.5, ro: 12, go: -10, bo: 0, ao: 20 }] }, 'adv1');
  assert.ok(adv.xml.includes('<feComponentTransfer'));
  assert.ok(adv.xml.includes('slope="1.2" intercept="0.05"'));
  assert.ok(adv.xml.includes('slope="0.5" intercept="0.08"'));
  const ca = R._colorAlpha('rgba(255, 0, 128, 0.25)');
  assert.strictEqual(ca.color, 'rgb(255,0,128)'); near(ca.alpha, 0.25);
  const ca2 = R._colorAlpha('#11223380'); assert.strictEqual(ca2.color, '#112233'); near(ca2.alpha, 128 / 255, 0.001);
  const glowAlpha = R.buildFilterXml('g1', [{ type: 'glow', on: true, r: 5, color: 'rgba(1,2,3,0.5)', passes: 1 }]);
  assert.ok(glowAlpha.xml.includes('flood-opacity="0.5"'));
});

test('smearTrails matches auto smear + velocity trail geometry and gating', () => {
  const pose = { stroke: '#203040', width: 6, j: {
    hip: { x: 120, y: 100 }, lKn: { x: 110, y: 140 }, lFo: { x: 100, y: 180 },
    rKn: { x: 130, y: 140 }, rFo: { x: 140, y: 180 },
    lSh: { x: 115, y: 80 }, lEl: { x: 108, y: 60 }, lHa: { x: 100, y: 40 },
    rSh: { x: 125, y: 80 }, rEl: { x: 135, y: 60 }, rHa: { x: 145, y: 40 },
    neck: { x: 120, y: 70 }
  } };
  const prev = { j: {
    hip: { x: 100, y: 100 }, lKn: { x: 90, y: 140 }, lFo: { x: 80, y: 180 },
    rKn: { x: 110, y: 140 }, rFo: { x: 120, y: 180 },
    lSh: { x: 95, y: 80 }, lEl: { x: 88, y: 60 }, lHa: { x: 80, y: 40 },
    rSh: { x: 105, y: 80 }, rEl: { x: 115, y: 60 }, rHa: { x: 125, y: 40 },
    neck: { x: 100, y: 70 }
  } };
  const trails = R.smearTrails(pose, prev, { width: 6, color: '#203040' });
  assert.strictEqual(trails.every(t => t.kind === 'auto'), true);
  assert.strictEqual(trails.length, 9 * 2); // 2 steps per movement because speed 20 -> round(20/18)=1 -> max 2
  const t0 = trails[0];
  const t = 1 / 3;
  near(t0.x1, 120 - 20 * t); near(t0.y1, 100); near(t0.x2, 110 - 20 * t); near(t0.y2, 140);
  near(t0.width, Math.max(2, 6 * (1 + 20 / 120) * (1 - t * 0.35)));
  near(t0.opacity, Math.min(0.28, 20 / 220) * (1 - t * 0.5));
  assert.strictEqual(R.smearTrails(pose, null, {}).length, 0);
  assert.strictEqual(R.smearTrails(pose, pose, {}).length, 0);
  assert.strictEqual(R.smearTrails(pose, prev, { enabled: false }).length, 0);
  assert.strictEqual(R.smearTrails(pose, prev, { autoSmear: false }).length, 0);
  const slowPrev = JSON.parse(JSON.stringify(prev));
  slowPrev.j.hip.x = 119; // small movement on torso, other joints still move though
  const onlyVel = R.smearTrails(pose, prev, { autoSmear: false, limB: 12, limbOnly: true });
  assert.ok(onlyVel.length > 0);
  assert.strictEqual(onlyVel.every(x => x.kind === 'vel'), true);
  // torso segment (neck->hip) skipped by limbOnly; find vel trails per segment count
  const allVel = R.smearTrails(pose, prev, { autoSmear: false, limB: 12 });
  assert.ok(allVel.length > onlyVel.length);
  assert.ok(allVel.every(x => x.opacity >= 0.03 && x.width >= 1));
});

test('trailsToSVG emits escaped vector line group', () => {
  assert.strictEqual(R.trailsToSVG([]), '');
  assert.strictEqual(R.trailsToSVG(null), '');
  const svg = R.trailsToSVG([{ kind: 'auto', x1: 1.234, y1: 2, x2: 3, y2: 4, width: 2.5, opacity: 0.12345, color: '#abcdef' }]);
  assert.ok(svg.startsWith('<g data-rig-smear="1">'));
  assert.ok(svg.includes('<line data-kind="auto"'));
  assert.ok(svg.includes('x1="1.23"'));
  assert.ok(svg.includes('stroke="#abcdef"'));
  assert.ok(svg.includes('stroke-opacity="0.123"'));
  const esc = R.trailsToSVG([{ kind: 'vel', x1: 0, y1: 0, x2: 1, y2: 1, width: 1, opacity: 0.1, color: '"<&' }]);
  assert.ok(esc.includes('stroke="&quot;&lt;&amp;"'));
});

console.log('\nRIG EXPORT PARITY: ' + passed + '/' + passed + ' passed');
