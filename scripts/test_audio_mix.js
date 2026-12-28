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

console.log('Audio mix engine tests OK.');
