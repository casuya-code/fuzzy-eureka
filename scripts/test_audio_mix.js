const assert = require('assert');
const AM = require('../js/app/17-audio-mix.js');

function approx(a, b, eps = 1e-6) { assert(Math.abs(a - b) <= eps, `${a} != ${b}`); }

// normalizeTrack / normAmix defaults and sanitisation
assert.deepStrictEqual(AM.normTrack(null), { solo: false, fi: 0, fo: 0, ti: 0, to: 0 });
assert.deepStrictEqual(AM.normTrack({ solo: 1, fi: 2, fo: -1, ti: '3', to: null }), { solo: true, fi: 2, fo: 0, ti: 3, to: 0 });
assert.deepStrictEqual(AM.normTrack({ fadeIn: 1.5, fadeOut: 2.5, trimIn: 0.5, trimOut: 0.25 }), { solo: false, fi: 1.5, fo: 2.5, ti: 0.5, to: 0.25 });
const empty = AM.normAmix(null);
assert.deepStrictEqual(Object.keys(empty), ['d', 'm', 'f']);
assert.deepStrictEqual(empty.d, { solo: false, fi: 0, fo: 0, ti: 0, to: 0 });
assert.deepStrictEqual(AM.normAmix(undefined), empty);

// solo logic: any solo limits audibility to soloed tracks; mute always wins
const amix = AM.normAmix({
  d: { solo: true, fi: 1, fo: 2, ti: 0.5, to: 0.25 },
  m: { solo: false },
  f: { solo: true, ti: 1 }
});
assert.strictEqual(AM.anySolo(amix), true);
assert.strictEqual(AM.audible(amix, 'd', false), true);
assert.strictEqual(AM.audible(amix, 'm', false), false);
assert.strictEqual(AM.audible(amix, 'f', false), true);
assert.strictEqual(AM.audible(amix, 'd', true), false); // mute beats solo
assert.strictEqual(AM.audible(empty, 'm', false), true);
assert.strictEqual(AM.audible(empty, 'm', true), false);
assert.strictEqual(AM.anySolo(empty), false);

// plan: standard track with trim in/out, delay, fades, scene clipping
const p = AM.plan({
  key: 'd', amix, muted: false, vol: 0.8, delay: 1,
  sourceDur: 5, sceneDur: 10, afIn: 0.5, afOut: 1
});
assert.strictEqual(p.key, 'd');
assert.strictEqual(p.audible, true);
assert.strictEqual(p.empty, false);
approx(p.start, 1.5);       // delay + trimIn
approx(p.end, 5.75);        // delay + (sourceDur 5 - trimOut 0.25)
approx(p.vol, 0.8);
approx(p.fi, 1); approx(p.fo, 2); approx(p.ti, 0.5); approx(p.to, 0.25);
approx(p.sceneDur, 10); approx(p.afIn, 0.5); approx(p.afOut, 1);

// plan clips end to scene duration
const pClip = AM.plan({ key: 'm', amix: empty, vol: 1, delay: 0, sourceDur: 20, sceneDur: 4 });
approx(pClip.end, 4);
assert.strictEqual(pClip.audible, true);

// plan empty / silent cases
const pMuted = AM.plan({ key: 'm', amix, muted: false, vol: 1, delay: 0, sourceDur: 4, sceneDur: 4 });
assert.strictEqual(pMuted.audible, false); // music not soloed
const pMuteD = AM.plan({ key: 'd', amix, muted: true, vol: 1, delay: 0, sourceDur: 4, sceneDur: 4 });
assert.strictEqual(pMuteD.audible, false);
const pNoSrc = AM.plan({ key: 'd', amix: empty, vol: 1, delay: 0, sourceDur: 0, sceneDur: 4 });
assert.strictEqual(pNoSrc.audible, false);
assert.strictEqual(pNoSrc.empty, true);
const pTrimAll = AM.plan({ key: 'd', amix: AM.normAmix({ d: { ti: 3, to: 2 } }), vol: 1, delay: 0, sourceDur: 5, sceneDur: 10 });
assert.strictEqual(pTrimAll.empty, true);
assert.strictEqual(pTrimAll.audible, false);
const pLate = AM.plan({ key: 'd', amix: empty, vol: 1, delay: 6, sourceDur: 2, sceneDur: 5 });
assert.strictEqual(pLate.audible, false); // starts after scene end

// gainAt: fades and scene fades combine multiplicatively
approx(AM.gainAt(p, 0.5), 0); // before clip start
approx(AM.gainAt(p, 1.5), 0); // clip start: fi fade from 0
approx(AM.gainAt(p, 2.0), 0.8 * 0.5 * 1); // 1s into 1s fade-in => half
// t=2: fi ramp = (2-1.5)/1=0.5; afIn 0.5 done -> 1; 0.8*0.5
approx(AM.gainAt(p, 2.5), 0.8); // full gain
// t=5.5: fo fade 2s starts at 3.75; (5.75-5.5)/2=0.125 ; scene near end afOut only after 9
approx(AM.gainAt(p, 5.5), 0.8 * (5.75 - 5.5) / 2);
approx(AM.gainAt(p, 5.75), 0); // clip end
assert.strictEqual(AM.gainAt(null, 1), 0);
assert.strictEqual(AM.gainAt(p, 99), 0);

// scene fades
const pScene = AM.plan({ key: 'd', amix: empty, vol: 1, delay: 0, sourceDur: 10, sceneDur: 10, afIn: 2, afOut: 2 });
approx(AM.gainAt(pScene, 0), 0);
approx(AM.gainAt(pScene, 1), 0.5);
approx(AM.gainAt(pScene, 5), 1);
approx(AM.gainAt(pScene, 9), 0.5);
approx(AM.gainAt(pScene, 10), 0);

// breakpoints: sorted, deduped, multiplies by base
const bp = AM.breakpoints(p, 0, 10);
assert.deepStrictEqual(bp.map(x => x[0]), [1.5, 2.5, 3.75, 5.75]);
approx(bp[0][1], 0);
approx(bp[1][1], 0.8);
approx(bp[2][1], 0.8);
approx(bp[3][1], 0);
const bpHalf = AM.breakpoints(p, 0, 10, 0.5);
approx(bpHalf[2][1], 0.4);
assert.deepStrictEqual(AM.breakpoints(null, 0, 10), []);
assert.deepStrictEqual(AM.breakpoints(p, 8, 10), []);
// partial window starts mid-clip at current gain and includes interior breakpoints
const bpPart = AM.breakpoints(p, 2.5, 5);
assert.deepStrictEqual(bpPart.map(x => x[0]), [2.5, 3.75, 5]);
approx(bpPart[0][1], 0.8);
approx(bpPart[1][1], 0.8);
approx(bpPart[2][1], 0.8 * (5.75 - 5) / 2);

// slice: times relative to sceneFrom; offset is source offset from track delay
const sl = AM.slice(p, 0, 10);
assert.strictEqual(sl.silent, false);
approx(sl.at, 1.5);
approx(sl.dur, 4.25);
approx(sl.offset, 0.5); // starts at trimmed source position (start - delay)
assert.deepStrictEqual(sl.points.map(x => x[0]), [1.5, 2.5, 3.75, 5.75]);
const slPart = AM.slice(p, 2.5, 5);
assert.strictEqual(slPart.silent, false);
approx(slPart.at, 0);
approx(slPart.dur, 2.5);
approx(slPart.offset, 1.5); // delay 1, scene time 2.5
assert.deepStrictEqual(slPart.points.map(x => x[0]), [0, 1.25, 2.5]);
const slSilent = AM.slice(p, 8, 10);
assert.strictEqual(slSilent.silent, true);
assert.deepStrictEqual(slSilent.points, []);
const slSilentEmpty = AM.slice(pMuteD, 0, 10);
assert.strictEqual(slSilentEmpty.silent, true);

// no trim/fade: simple placement
const pPlain = AM.plan({ key: 'f', amix: empty, vol: 0.7, delay: 0, sourceDur: 3, sceneDur: 5 });
const slPlain = AM.slice(pPlain, 0, 5);
approx(slPlain.at, 0); approx(slPlain.dur, 3); approx(slPlain.offset, 0);
assert.strictEqual(slPlain.points.length, 2);
approx(slPlain.points[0][1], 0.7); approx(slPlain.points[1][1], 0.7);

// slice of subrange clips source stop exactly at trimmed end
const slTail = AM.slice(p, 5, 10);
assert.strictEqual(slTail.silent, false);
approx(slTail.at, 0);
approx(slTail.offset, 4); // scene 5 - delay 1
approx(slTail.dur, 0.75); // until end 5.75
approx(AM.gainAt(p, 5.75), 0);

// ---- clipPlan: FX clip trim, clip gain, clip fades, track fader/solo/mute ----
const cEmpty = AM.clipPlan({ clip: { dur: 1, v: 1 }, start: 0, sourceDur: 2, sceneDur: 5 });
assert.strictEqual(cEmpty.audible, true);
approx(cEmpty.end, 1);
approx(cEmpty.vol, 1);
const cTrim = AM.clipPlan({
  clip: { dur: 1.5, v: 0.5, fadeIn: 0.5, fadeOut: 0.5 },
  start: 2, sourceDur: 4, sceneDur: 10, trackVol: 0.8,
  amix: {}, afIn: 0, afOut: 0
});
assert.strictEqual(cTrim.audible, true);
approx(cTrim.start, 2); approx(cTrim.end, 3.5); approx(cTrim.vol, 0.4);
approx(AM.gainAt(cTrim, 1.9), 0);
approx(AM.gainAt(cTrim, 2), 0);
approx(AM.gainAt(cTrim, 2.25), 0.2);
approx(AM.gainAt(cTrim, 3), 0.4);
approx(AM.gainAt(cTrim, 3.5), 0);
const cbp = AM.breakpoints(cTrim, 0, 10, 1);
assert.deepStrictEqual(cbp.map(x => x[0]), [2, 2.5, 3, 3.5]);
approx(cbp[1][1], 0.4); approx(cbp[2][1], 0.4); approx(cbp[3][1], 0);
const csl = AM.slice(cTrim, 2.5, 10);
assert.strictEqual(csl.silent, false);
approx(csl.at, 0); approx(csl.dur, 1); approx(csl.offset, 0.5);
assert.deepStrictEqual(csl.points.map(x => x[0]), [0, 0.5, 1]);
// clip longer than source is clamped; absent dur uses full source
const cFull = AM.clipPlan({ clip: { dur: 9, v: 1 }, start: 0, sourceDur: 3, sceneDur: 10 });
approx(cFull.end, 3);
const cNoDur = AM.clipPlan({ clip: {}, start: 1, sourceDur: 3, sceneDur: 10 });
approx(cNoDur.end, 4); approx(cNoDur.vol, 1);
// scene end clips the clip window
const cSceneEnd = AM.clipPlan({ clip: { dur: 5, v: 1 }, start: 4, sourceDur: 10, sceneDur: 6 });
approx(cSceneEnd.end, 6);
// overlapping fades are clamped to be non-overlapping
const cFade = AM.clipPlan({ clip: { dur: 1.2, fadeIn: 1, fadeOut: 1, v: 1 }, start: 0, sourceDur: 2, sceneDur: 5 });
approx(cFade.fi, 1); approx(cFade.fo, 0.2);
// legacy 0..100 clip gain normalized; mute/solo respected on FX track
const cLegacy = AM.clipPlan({ clip: { v: 50 }, start: 0, sourceDur: 2, sceneDur: 5 });
approx(cLegacy.vol, 0.5);
assert.strictEqual(AM.clipPlan({ clip: { v: 1, muted: true }, start: 0, sourceDur: 2, sceneDur: 5 }).audible, false);
const soloD = AM.normAmix({ d: { solo: true } });
assert.strictEqual(AM.clipPlan({ clip: { v: 1 }, start: 0, sourceDur: 2, sceneDur: 5, amix: soloD }).audible, false);
const soloF = AM.normAmix({ f: { solo: true } });
assert.strictEqual(AM.clipPlan({ clip: { v: 1 }, start: 0, sourceDur: 2, sceneDur: 5, amix: soloF }).audible, true);
// scene fade in/out envelope applies to clip gain too
const cAf = AM.clipPlan({ clip: { dur: 4, v: 1 }, start: 1, sourceDur: 4, sceneDur: 5, afIn: 2, afOut: 1 });
approx(AM.gainAt(cAf, 1), 0.5); // half-way through scene fade-in at t=1
approx(AM.gainAt(cAf, 2), 1);
approx(AM.gainAt(cAf, 4.5), 0.5);

// ---- hold-aware frame timing helpers ----
const scene = { fps: 10, frames: [{ h: 2 }, { h: 1 }, { h: 1 }, { h: 1 }, { h: 2 }, { h: 1 }] };
approx(AM.frameTime(scene, 0), 0);
approx(AM.frameTime(scene, 1), 0.2);
approx(AM.frameTime(scene, 4), 0.5);
approx(AM.frameTime(scene, 5), 0.7);
approx(AM.frameTime(scene, 99), 0.8);
approx(AM.frameTime(null, 2), 0);
const fr = AM.frameRange(scene, 2, 4);
assert.deepStrictEqual({ a: fr.a, b: fr.b, fps: fr.fps }, { a: 2, b: 4, fps: 10 });
approx(fr.from, 0.3); approx(fr.dur, 0.4); approx(fr.sceneDur, 0.8);
const frClamp = AM.frameRange(scene, -3, 99);
assert.deepStrictEqual({ a: frClamp.a, b: frClamp.b }, { a: 0, b: 5 });
approx(frClamp.from, 0); approx(frClamp.dur, 0.8);
const frEmpty = AM.frameRange({ fps: 12, frames: [] }, 0, 0);
approx(frEmpty.dur, 0); approx(frEmpty.sceneDur, 0);


// ---- viseme / phoneme-style lip-sync analysis (queue 37 pass 2) ----
const LS = AM.lipSync;
assert.ok(LS && typeof LS.classify === 'function' && typeof LS.analyze === 'function');
assert.deepStrictEqual(LS.VISEMES, ['Shut', 'Small', 'Mid', 'Wide', 'Round', 'Teeth', 'Frown', 'Smile']);
const lipCases = [
  ['Shut', { amp: 0.01, lowRatio: .3, highRatio: .2, midRatio: .5, zcr: .01, slope: 0 }],
  ['Small', { amp: 0.16, lowRatio: .3, highRatio: .25, midRatio: .45, zcr: .04, slope: 0 }],
  ['Mid', { amp: 0.44, lowRatio: .25, highRatio: .20, midRatio: .55, zcr: .05, slope: 0 }],
  ['Wide', { amp: 0.85, lowRatio: .22, highRatio: .20, midRatio: .58, zcr: .05, slope: 0 }],
  ['Round', { amp: 0.5, lowRatio: .85, highRatio: .05, midRatio: .10, zcr: .02, slope: 0 }],
  ['Teeth', { amp: 0.4, lowRatio: .08, highRatio: .72, midRatio: .20, zcr: .15, slope: 0 }],
  ['Frown', { amp: 0.35, lowRatio: .52, highRatio: .12, midRatio: .36, zcr: .03, slope: -.25 }],
  ['Smile', { amp: 0.5, lowRatio: .18, highRatio: .35, midRatio: .47, zcr: .07, slope: .25 }]
];
for (const [want, f] of lipCases) {
  const r = LS.classify(f, null, 1);
  assert.strictEqual(r.name, want, 'classify ' + want);
  assert.strictEqual(r.viseme, LS.VISEMES.indexOf(want));
  assert.ok(r.scores.length === 8 && r.confidence >= 0);
}
// previous-viseme hysteresis bonus keeps a tie on the prior shape
const tie = { amp: 0.2, lowRatio: .3, highRatio: .2, midRatio: .5, zcr: .04, slope: 0 };
const first = LS.classify(tie, null, 1).viseme;
const held = LS.classify(tie, first, 1).viseme;
assert.strictEqual(held, first);
// fallback slot selection prefers the requested viseme then its map order
assert.strictEqual(LS.fallbackSlot(3, [1, 1, 1, 1, 0, 0, 0, 0]), 3);
assert.strictEqual(LS.fallbackSlot(3, [1, 1, 1, 0, 0, 0, 0, 0]), 2);
assert.strictEqual(LS.fallbackSlot(4, [1, 0, 0, 0, 0, 0, 0, 0]), 0);
assert.strictEqual(LS.fallbackSlot(4, [0, 0, 0, 0, 0, 0, 0, 0]), -1);
// synthetic signal analysis: silence closes the mouth, low tone rounds, bright tone widens
const lipSr = 8000, lipN = lipSr;
function lipTone(freq, amp) { const a = new Float32Array(lipN); for (let i = 0; i < lipN; i++) a[i] = amp * Math.sin(2 * Math.PI * freq * i / lipSr); return a; }
const silent = LS.analyze(new Float32Array(lipN), lipSr, { fps: 12 });
assert.strictEqual(silent.count, 12);
assert.ok(silent.visemes.every(v => v === 0), 'silence -> Shut');
const low = LS.analyze(lipTone(150, 0.8), lipSr, { fps: 12 });
assert.ok(low.visemes.some(v => v === 4), 'low tone -> Round');
const bright = LS.analyze(lipTone(3000, 0.8), lipSr, { fps: 12 });
assert.ok(bright.visemes.every(v => v === 3 || v === 5 || v === 7), 'bright tone -> wide/teeth/smile');
assert.ok(low.frames[0].lowRatio > 0.8 && low.frames[0].highRatio < 0.05);
assert.ok(bright.frames[0].highRatio > low.frames[0].highRatio);
// range/start/end slicing and sensitivity clamp
const part = LS.analyze(lipTone(150, 0.8), lipSr, { fps: 10, start: 0.2, end: 0.6, sensitivity: 2 });
assert.strictEqual(part.count, 4);
assert.ok(part.frames.every(f => f.amp >= 0));
const featA = LS.extractFeatures(lipTone(150, 0.8), lipSr, 0, 0.5);
const featB = LS.extractFeatures(lipTone(150, 0.8), lipSr, 0.5, 0.5);
assert.ok(featA.rms > 0.5 && featB.rms === 0 && featB.zcr === 0);

// ---- queue 14 pass 2: sync-mode windows (event/start/stop/stream) ----
assert.deepStrictEqual(AM.SYNC_MODES, ['event', 'start', 'stop', 'stream']);
assert.strictEqual(AM.normSync('stream'), 'stream');
assert.strictEqual(AM.normSync('START'), 'start');
assert.strictEqual(AM.normSync('stop'), 'stop');
assert.strictEqual(AM.normSync('event'), 'event');
assert.strictEqual(AM.normSync('bogus'), 'event');
assert.strictEqual(AM.normSync(null), 'event');
const pSync = AM.plan({ key: 'd', amix: empty, vol: 1, delay: 1, sourceDur: 3, sceneDur: 5, afIn: 0, afOut: 0 });
// stream (also legacy default when mode omitted): picks up mid-clip at matching source offset
const syStream = AM.slice(pSync, 2.5, 5, 'stream');
assert.strictEqual(syStream.silent, false);
assert.strictEqual(syStream.mode, 'stream');
approx(syStream.at, 0); approx(syStream.dur, 1.5); approx(syStream.offset, 1.5);
const syLegacy = AM.slice(pSync, 2.5, 5);
assert.strictEqual(syLegacy.silent, false);
assert.strictEqual(syLegacy.mode, 'stream');
approx(syLegacy.offset, 1.5);
// event/start: trigger-only; no pickup when the play/export window starts after the clip start
for (const mode of ['event', 'start']) {
  const mid = AM.slice(pSync, 2.5, 5, mode);
  assert.strictEqual(mid.silent, true, mode + ' must not pick up mid-clip');
  assert.strictEqual(mid.mode, mode);
  const full = AM.slice(pSync, 0, 5, mode);
  assert.strictEqual(full.silent, false, mode + ' triggers from scene start');
  approx(full.at, 1); approx(full.dur, 3); approx(full.offset, 0);
  const atStart = AM.slice(pSync, 1, 5, mode);
  assert.strictEqual(atStart.silent, false, mode + ' triggers exactly at clip start');
  approx(atStart.at, 0); approx(atStart.dur, 3); approx(atStart.offset, 0);
  const early = AM.slice(pSync, 0, 2, mode);
  assert.strictEqual(early.silent, false);
  approx(early.at, 1); approx(early.dur, 1); approx(early.offset, 0);
  const before = AM.slice(pSync, 0, 0.5, mode);
  assert.strictEqual(before.silent, true, mode + ' is silent before trigger');
}
// stop: stop marker emits no audio in the single-clip-per-track model
const syStop = AM.slice(pSync, 0, 5, 'stop');
assert.strictEqual(syStop.silent, true);
assert.strictEqual(syStop.mode, 'stop');
assert.deepStrictEqual(syStop.points, []);
// FX clip plans use the same trigger/no-pickup rules
const cSync = AM.clipPlan({ clip: { dur: 0.4, v: 1 }, start: 1, sourceDur: 2, sceneDur: 5 });
assert.strictEqual(AM.slice(cSync, 1.2, 5, 'stream').silent, false);
assert.strictEqual(AM.slice(cSync, 1.2, 5, 'event').silent, true);
assert.strictEqual(AM.slice(cSync, 1.2, 5, 'start').silent, true);
assert.strictEqual(AM.slice(cSync, 1.2, 5, 'stop').silent, true);
assert.strictEqual(AM.slice(cSync, 0.2, 5, 'event').silent, false);
approx(AM.slice(cSync, 0.2, 5, 'event').at, 0.8);
approx(AM.slice(cSync, 0, 5, 'event').at, 1);

// ---------------- Multi-clip cues + keyed gain/pan + Stop targets (post-57 C3) ----------------
// normCue: sanitises fields, tolerates legacy 0..100 gain, normalises key lists.
{
  const c = AM.normCue({
    name: 'A', srcKey: 'auD', start: 2, trimIn: 1, dur: 4, gain: 50,
    fadeIn: 0.5, fadeOut: 1, pan: 0.25, keys: [{ t: 2, v: 1 }, { t: 0, v: 0 }, { t: 2, v: 0.5 }, { t: -1, v: 9 }, null],
    panKeys: [{ t: 1, v: 2 }, { t: 0, v: -2 }], sync: 'STREAM', stopTarget: 7
  }, 'd', 0);
  approx(c.gain, 0.5); approx(c.offset, 1); approx(c.dur, 4);
  assert.deepStrictEqual(c.keys, [{ t: 0, v: 0 }, { t: 2, v: 0.5 }]);
  assert.deepStrictEqual(c.panKeys, [{ t: 0, v: -1 }, { t: 1, v: 1 }]);
  assert.strictEqual(c.sync, 'stream');
  assert.strictEqual(c.stopTarget, '7');
  assert.strictEqual(c.id, 'd-0-2000');
  assert.strictEqual(AM.normCue(null, 'd', 0), null);
  // duplicate ids get a suffix
  const list = AM.normCueList([{ id: 'x', start: 0 }, { id: 'x', start: 1 }, { id: 'x', start: 2 }], 'd');
  assert.deepStrictEqual(list.map(c => c.id), ['x', 'x-2', 'x-3']);
  assert.deepStrictEqual(AM.normCueBank({ m: [{ id: 'm1', start: 0 }], z: [{ id: 'z' }] }), { m: [{ id: 'm1', name: '', start: 0, offset: 0, dur: 0, gain: 1, fadeIn: 0, fadeOut: 0, pan: 0, muted: false, loop: false }] });
}

// Legacy single-clip scene migrates to one cue; explicit audioCues bank wins.
{
  const scene = {
    auD: 'data:audio/wav;base64,AA==', auDur: 10, auName: 'Voice', d1: 1, dSync: 'stream',
    amix: { d: { ti: 2, to: 1, fi: 0.5, fo: 0.25 } }
  };
  const cues = AM.sceneCues(scene, 'd');
  assert.strictEqual(cues.length, 1);
  assert.strictEqual(cues[0].id, 'legacy-d');
  assert.strictEqual(cues[0].srcKey, 'auD');
  assert.strictEqual(cues[0].sync, 'stream');
  approx(cues[0].offset, 2);
  approx(cues[0].dur, 7);
  approx(cues[0].fadeIn, 0.5);
  approx(cues[0].fadeOut, 0.25);
  assert.strictEqual(AM.sceneCues(scene, 'm').length, 0);
  const explicit = Object.assign({}, scene, { audioCues: { d: [{ id: 'c1', start: 3 }] } });
  const ex = AM.sceneCues(explicit, 'd');
  assert.strictEqual(ex.length, 1);
  assert.strictEqual(ex[0].id, 'c1');
}

// cuePlan + gainAt with fades, keyed gain, pan automation and slice offset.
{
  const cue = AM.normCue({
    id: 'a', start: 2, offset: 1, dur: 4, gain: 0.5, fadeIn: 0.5, fadeOut: 1, pan: 0.25,
    keys: [{ t: 0, v: 0 }, { t: 2, v: 1 }, { t: 4, v: 0.5 }],
    panKeys: [{ t: 0, v: -1 }, { t: 2, v: 1 }]
  }, 'd', 0);
  const p = AM.cuePlan(cue, { key: 'd', amix: AM.normAmix(null), vol: 0.8, delay: 1, sourceDur: 10, sceneDur: 20 });
  assert.strictEqual(p.isCue, true);
  approx(p.start, 3); approx(p.end, 7); approx(p.vol, 0.4);
  approx(p.fi, 0.5); approx(p.fo, 1);
  approx(p.delay, 2); // a - delay = source offset
  approx(AM.gainAt(p, 3), 0);
  approx(AM.gainAt(p, 4), 0.4 * 0.5); // fade-in done at 3.5, key at t-start=1 -> 0.5
  approx(AM.gainAt(p, 5), 0.4); // key peak 1
  approx(AM.gainAt(p, 6.5), 0.4 * 0.5 * 0.625); // fadeOut 0.5 remaining; key at 3.5s = 0.625
  approx(AM.gainAt(p, 7), 0);
  assert.deepStrictEqual(AM.breakpoints(p, 0, 20).map(x => x[0]), [3, 3.5, 5, 6, 7]);
  const sl = AM.slice(p, 0, 20);
  assert.strictEqual(sl.silent, false);
  approx(sl.at, 3); approx(sl.dur, 4); approx(sl.offset, 1);
  const sl2 = AM.slice(p, 4, 20);
  approx(sl2.at, 0); approx(sl2.offset, 2);
  approx(AM.panAt(p, 3), -1);
  approx(AM.panAt(p, 4), 0);
  approx(AM.panAt(p, 5), 1);
  assert.deepStrictEqual(AM.panPoints(p, 3.5, 5.5), [[3.5, -0.5], [5, 1], [5.5, 1]]);
}

// Stop targets: stopTarget ends only the named earlier cue; bare stop ends all earlier cues.
{
  const cues = [
    { id: 'a', start: 0, dur: 5, offset: 0, gain: 1 },
    { id: 'b', start: 1, dur: 5, offset: 0, gain: 1 },
    { id: 's1', start: 3, sync: 'stop', stopTarget: 'a' },
    { id: 's2', start: 4.5, sync: 'stop' }
  ];
  const plans = AM.planCues({ key: 'd', cues, amix: null, vol: 1, delay: 0, sourceDur: 10, sceneDur: 20 });
  assert.deepStrictEqual(plans.map(x => x.id), ['a', 'b']);
  approx(plans[0].plan.start, 0); approx(plans[0].plan.end, 3); // ended by s1
  approx(plans[1].plan.start, 1); approx(plans[1].plan.end, 4.5); // ended by bare s2
  assert.strictEqual(plans[0].stoppedBy, 's1');
  assert.strictEqual(plans[1].stoppedBy, 's2');
  // stop targeting a missing/unknown cue leaves cues alone for that marker
  const plans2 = AM.planCues({ key: 'd', cues: [{ id: 'a', start: 0, dur: 2 }, { id: 's', start: 1, sync: 'stop', stopTarget: 'nope' }], sourceDur: 10 });
  approx(plans2[0].plan.end, 2);
  // per-cue sync overrides the track mode; track mode applies when cue has none
  const plans3 = AM.planCues({ key: 'd', mode: 'event', cues: [
    { id: 'a', start: 2, dur: 2, sync: 'stream' },
    { id: 'b', start: 0, dur: 2 }
  ], sourceDur: 10, sceneDur: 10 });
  const byId = Object.fromEntries(plans3.map(x => [x.id, x]));
  assert.strictEqual(byId.a.mode, 'stream');
  assert.strictEqual(byId.b.mode, 'event');
  assert.strictEqual(AM.slice(byId.b.plan, 1, 10, byId.b.mode).silent, true);
  assert.strictEqual(AM.slice(byId.a.plan, 3, 10, byId.a.mode).silent, false);
  approx(AM.slice(byId.a.plan, 3, 10, byId.a.mode).offset, 1);
  // sourceDurFor lets each cue carry its own decoded duration
  const plans4 = AM.planCues({ key: 'd', cues: [{ id: 'x', start: 0, dur: 0 }, { id: 'y', start: 5, dur: 0 }], sourceDurFor: c => c.id === 'x' ? 2 : 4, sceneDur: 20 });
  assert.deepStrictEqual(plans4.map(x => [x.id, x.plan.end]), [['x', 2], ['y', 9]]);
}

// ---------------- C4: per-clip loop/color, cue patching/removal ----------------
{
  const c = AM.normCue({ id: 'c1', start: 1, loop: true, color: '#ff00aa', name: 'Loop', gain: 0.8 }, 'm', 0);
  assert.strictEqual(c.loop, true);
  assert.strictEqual(c.color, '#ff00aa');
  const bad = AM.normCue({ id: 'c2', color: 'red;alert(1)' }, 'm', 0);
  assert.strictEqual(bad.color, undefined);
  assert.strictEqual(bad.loop, false);
  // looping cue repeats source window until scene end or Stop target
  const plans = AM.planCues({
    key: 'd', cues: [{ id: 'lp', start: 0.5, offset: 0.25, dur: 0, loop: true, gain: 1 }],
    sourceDur: 2.25, sceneDur: 5, delay: 0
  });
  assert.strictEqual(plans.length, 3);
  assert.deepStrictEqual(plans.map(x => x.loopIndex), [0, 1, 2]);
  assert.ok(plans.every(x => x.id === 'lp'));
  approx(plans[0].plan.start, 0.5); approx(plans[0].plan.end, 2.5);
  approx(plans[1].plan.start, 2.5); approx(plans[1].plan.end, 4.5);
  approx(plans[2].plan.start, 4.5); approx(plans[2].plan.end, 5);
  // looped cue is cut by a Stop marker and by clip dur
  const stopped = AM.planCues({
    key: 'd', cues: [
      { id: 'lp', start: 0, loop: true },
      { id: 's', start: 3.25, sync: 'stop' }
    ], sourceDur: 2, sceneDur: 10
  });
  assert.strictEqual(stopped.length, 2);
  approx(stopped[0].plan.end, 2); approx(stopped[1].plan.start, 2); approx(stopped[1].plan.end, 3.25);
  const limited = AM.planCues({ key: 'd', cues: [{ id: 'lp', start: 0, loop: true, dur: 3 }], sourceDur: 2, sceneDur: 10 });
  assert.strictEqual(limited.length, 2);
  approx(limited[0].plan.end, 2); approx(limited[1].plan.end, 3);
  // patchCueList updates one cue without mutating input, removes nil fields, and removeCueFromList drops it
  const base = [{ id: 'a', start: 0, gain: 1, sync: 'stream' }, { id: 'b', start: 1 }];
  const patched = AM.patchCueList(base, 'a', { gain: 0.25, start: 2, sync: null, color: '#00ff00', loop: true }, 'd');
  assert.strictEqual(patched.cue.gain, 0.25);
  approx(patched.cue.start, 2);
  assert.strictEqual(patched.cue.sync, undefined);
  assert.strictEqual(patched.cue.color, '#00ff00');
  assert.strictEqual(patched.cue.loop, true);
  assert.strictEqual(patched.list.length, 2);
  assert.strictEqual(base[0].gain, 1); // input untouched
  assert.strictEqual(AM.patchCueList(base, 'nope', { gain: 0.5 }, 'd'), null);
  const removed = AM.removeCueFromList(base, 'a', 'd');
  assert.deepStrictEqual(removed.map(x => x.id), ['b']);
  // stop marker target can be cleared with patch stopTarget: null
  const stop = AM.patchCueList([{ id: 's', start: 1, sync: 'stop', stopTarget: 'a' }], 's', { stopTarget: null }, 'd');
  assert.strictEqual(stop.cue.stopTarget, undefined);
  // panAt/gainAt remain stable on looping synthetic cue plans
  assert.ok(plans.every(x => AM.slice(x.plan, 0, 5, 'stream').dur > 0.2));
}

// ---------------- C5: compact HTML audio payload + size warnings ----------------
{
  const fake = (len, rate, chans) => ({
    length: len, sampleRate: rate, numberOfChannels: chans.length, duration: len / rate, getChannelData: i => chans[i]
  });
  const c0 = new Float32Array(4800).fill(0.5);
  const c1 = new Float32Array(4800).fill(-0.5);
  // Default: 16 kHz mono 8-bit unsigned PCM, stereo downmixed to mono.
  const silent = AM.encodeCompactWav(fake(4800, 48000, [c0, c1]), {});
  assert.strictEqual(String.fromCharCode(silent[0], silent[1], silent[2], silent[3]), 'RIFF');
  assert.strictEqual(String.fromCharCode(silent[8], silent[9], silent[10], silent[11]), 'WAVE');
  const dv = new DataView(silent.buffer);
  assert.strictEqual(dv.getUint16(20, true), 1); // PCM
  assert.strictEqual(dv.getUint16(22, true), 1); // mono
  assert.strictEqual(dv.getUint32(24, true), 16000);
  assert.strictEqual(dv.getUint16(34, true), 8);
  assert.strictEqual(dv.getUint32(40, true), 1600); // 0.1s * 16000 * 1 byte
  assert.strictEqual(silent.length, 44 + 1600);
  assert.strictEqual(silent[44], 128); // opposite channels cancel -> midpoint
  const mono = AM.encodeCompactWav(fake(4800, 48000, [c0]), {});
  assert.ok(Math.abs(mono[44] - 192) <= 1, 'expected ~0.5 quantised to 8-bit unsigned ~192, got ' + mono[44]);
  assert.ok(Math.abs(mono[44 + 1599] - 192) <= 1);
  // 16-bit stereo at 24 kHz retains two channels and halves the length.
  const hq = AM.encodeCompactWav(fake(4800, 48000, [c0, c1]), { sampleRate: 24000, bits: 16, channels: 2 });
  const dv2 = new DataView(hq.buffer);
  assert.strictEqual(dv2.getUint16(22, true), 2);
  assert.strictEqual(dv2.getUint32(24, true), 24000);
  assert.strictEqual(dv2.getUint16(34, true), 16);
  assert.strictEqual(dv2.getUint32(40, true), 2400 * 4);
  assert.strictEqual(hq.length, 44 + 2400 * 4);
  assert.ok(dv2.getInt16(44, true) > 15000 && dv2.getInt16(46, true) < -15000);
  // Empty / invalid buffers are safe.
  assert.strictEqual(AM.encodeCompactWav(null, {}).length, 0);
  assert.strictEqual(AM.formatAudioBytes(1536 * 1024), '1.5 MB');
  assert.strictEqual(AM.formatAudioBytes(2048), '2 KB');
  assert.strictEqual(AM.audioPayloadWarning(100 * 1024, 0, false), '');
  const warn = AM.audioPayloadWarning(600 * 1024, 0, false);
  assert.ok(warn.includes('Uncompressed audio payload') && warn.includes('Compact audio') && warn.includes('512 KB') === false, warn);
  assert.ok(warn.includes('about 50 KB'), warn);
  assert.strictEqual(AM.audioPayloadWarning(600 * 1024, 50 * 1024, true), '');
  assert.ok(AM.audioPayloadWarning(60 * 1024 * 1024, 5 * 1024 * 1024, true).includes('still 5.0 MB'));
  // Single-cue parity: the plan used by preview and offline render quantises to exact scene positions.
  const gap = AM.planCues({
    key: 'd', cues: [
      { id: 'a', start: 0.25, offset: 0.1, dur: 0.4, gain: 0.8, fadeIn: 0.1, fadeOut: 0.1, keys: [{ t: 0.2, v: 1.2 }] },
      { id: 'stop', start: 0.5, sync: 'stop', stopTarget: 'a' }
    ], sourceDur: 2, sceneDur: 2, delay: 0.1
  });
  assert.strictEqual(gap.length, 1);
  assert.ok(Math.abs(gap[0].plan.start - 0.35) < 1e-6);
  assert.ok(Math.abs(gap[0].plan.end - 0.6) < 1e-6); // clipped by stop at delay 0.1 + start 0.5
  const seg = AM.slice(gap[0].plan, 0.4, 0.5, 'stream');
  assert.ok(Math.abs(seg.at - 0) < 1e-6 && Math.abs(seg.offset - 0.15) < 1e-6 && Math.abs(seg.dur - 0.1) < 1e-6, JSON.stringify(seg));
}

console.log('Audio mix engine tests OK.');
