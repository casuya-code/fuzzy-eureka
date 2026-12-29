"""Playwright smoke: audio asset library, microphone recording, mouth-shape persistence
and viseme lip-sync (queue 37 pass 2).

Covers:
- Audio library import via the Assets panel Audio tab (file picker) + metadata.
- Library use for Dialogue / Music / Fx track / FX clip, rename and replace sync.
- Persistence of audioAssets, scene audio ids/names/durations and 8 mouth shapes
  through packAsync()/unpack() and pack()/unpack().
- Lip-sync apply saves 8-slot mouth shapes and lipSync metadata; shapes survive reload.
- Microphone recording flow with mocked MediaRecorder (unavailable fallback + record/stop).
"""
import base64
import json
import math
import os
import struct

from playwright.sync_api import sync_playwright

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
HTML = 'file:///' + os.path.join(ROOT, 'index.html').replace('\\', '/')
CHECKS = []
errors = []


def ok(name, cond, detail=''):
    CHECKS.append((name, bool(cond), detail))
    print(('PASS ' if cond else 'FAIL ') + name + ((' :: ' + str(detail)) if detail and not cond else ''))


def sine_wav_bytes(seconds, amp, freq, rate=16000):
    n = int(round(seconds * rate))
    peak = int(round(amp * 32767))
    data = b''.join(struct.pack('<h', int(round(peak * math.sin(2 * math.pi * freq * i / rate)))) for i in range(n))
    return (b'RIFF' + struct.pack('<I', 36 + len(data)) + b'WAVEfmt '
            + struct.pack('<IHHIIHH', 16, 1, 1, rate, rate * 2, 2, 16)
            + b'data' + struct.pack('<I', len(data)) + data)


def main():
    wav = sine_wav_bytes(0.4, 0.5, 330)
    wav2 = sine_wav_bytes(0.25, 0.4, 550)
    wav_b64 = base64.b64encode(wav).decode('ascii')
    wav2_b64 = base64.b64encode(wav2).decode('ascii')
    with sync_playwright() as p:
        browser = p.chromium.launch(
            executable_path=r'C:\Program Files\Google\Chrome\Application\chrome.exe',
            headless=True,
        )
        ctx = browser.new_context(viewport={'width': 1400, 'height': 900})
        page = ctx.new_page()
        page.on('pageerror', lambda exc: errors.append(getattr(exc, 'stack', str(exc))))
        page.goto(HTML, wait_until='load')
        page.wait_for_function('() => !!window.__flipbookBooted')

        api = page.evaluate("""() => ({
          lib: !!(window.AvaAudioLib && window.AvaAudioLib.importFile && window.__audioLibUse && window.__audioLibPack && window.__audioLibLoad),
          rec: !!(window.__audioRecorder && window.__audioRecorder.start && window.__audioRecorder.stop),
          lip: !!(window.AvaAudioMix && window.AvaAudioMix.lipSync && window.AvaAudioMix.lipSync.analyze),
          slots: (typeof MN !== 'undefined' && MN.length) || 0
        })""")
        ok('audio library, recorder and lip-sync APIs are available', api['lib'] and api['rec'] and api['lip'], api)
        ok('8 mouth/viseme slots exist', api['slots'] == 8, api)

        # ---- Assets panel: Audio tab has target selector and lists library items ----
        page.evaluate("""() => {
          const t = document.getElementById('assetTabAudio'); if (t) t.click();
        }""")
        ui = page.evaluate("""() => {
          const wrap = document.getElementById('assetAudioTargetWrap');
          const tsel = document.getElementById('assetAudioTarget');
          return { wrap: wrap ? getComputedStyle(wrap).display : '', opts: tsel ? [...tsel.options].map(o => o.value) : [] };
        }""")
        ok('Audio tab exposes target selector (dialogue/music/fxtrack/fxclip)',
           ui['opts'] == ['dialogue', 'music', 'fxtrack', 'fxclip'] and ui['wrap'] != 'none', ui)

        # UI import through #assetImport -> #assetFile change handler
        page.evaluate("document.getElementById('assetImport').click()")
        page.set_input_files('#assetFile', {'name': 'voice_take.wav', 'mimeType': 'audio/wav', 'buffer': wav})
        page.wait_for_function("() => window.AvaAudioLib.list().length === 1", timeout=10000)
        imp = page.evaluate("""() => {
          const list = window.AvaAudioLib.list();
          const a = list[0];
          const txt = (document.getElementById('assetList') || {}).innerText || '';
          return { id: a.id, n: a.n, dur: a.dur, size: a.size, kind: a.kind, mime: a.mime, isData: /^data:audio\\//.test(a.d),
                   used: window.__audioLibUsage(a.id), listed: txt.includes('voice_take.wav') };
        }""")
        ok('Audio tab file import adds a library asset with metadata',
           bool(imp['id']) and imp['n'] == 'voice_take.wav' and abs(imp['dur'] - 0.4) < 0.03
           and imp['size'] == len(wav) and imp['kind'] == 'import' and imp['isData'] and imp['used'] == 0, imp)
        ok('Audio tab list shows the imported asset', imp['listed'])
        asset_id = imp['id']

        # Second import via API for replace/remove tests
        second = page.evaluate("""async ({b64}) => {
          const bin = atob(b64); const u8 = new Uint8Array(bin.length);
          for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
          const f = new File([u8], 'music_loop.wav', { type: 'audio/wav' });
          const a = await window.AvaAudioLib.importFile(f);
          return a ? { id: a.id, n: a.n, dur: a.dur, kind: a.kind } : null;
        }""", {'b64': wav2_b64})
        ok('API import adds second asset', bool(second) and second['n'] == 'music_loop.wav' and abs(second['dur'] - 0.25) < 0.03, second)
        second_id = second['id']

        # ---- Use library asset for each target ----
        use = page.evaluate("""async ({id, id2}) => {
          SC[si].n = 'AudioLibScene';
          const r = {};
          r.dialogue = await window.__audioLibUse(id, 'dialogue');
          const s = SC[si];
          r.au = { id: s.auId, name: s.auName, dur: s.auDur, data: /^data:audio\\//.test(s.auD || ''), blob: /^blob:/.test(s.au || ''), lipNull: s.lipSync === null };
          r.music = await window.__audioLibUse(id, 'music');
          r.au2 = { id: s.au2Id, name: s.au2Name, dur: s.au2Dur, data: /^data:audio\\//.test(s.au2D || ''), blob: /^blob:/.test(s.au2 || '') };
          r.fxtrack = await window.__audioLibUse(id, 'fxtrack');
          r.au3 = { id: s.au3Id, name: s.au3Name, dur: s.au3Dur, data: /^data:audio\\//.test(s.au3D || ''), blob: /^blob:/.test(s.au3 || '') };
          cur.f = 2;
          r.fxclip = await window.__audioLibUse(id2, 'fxclip');
          r.fx = (s.fx || []).map(c => ({ n: c.n, f: c.f, aId: c.aId, dur: c.dur, hasBuf: !!c.b }));
          r.usage1 = window.__audioLibUsage(id);
          r.usage2 = window.__audioLibUsage(id2);
          return r;
        }""", {'id': asset_id, 'id2': second_id})
        ok('Use -> Dialogue sets data, blob URL, name, id, duration and clears lipSync',
           use['dialogue'] and use['au']['id'] == asset_id and use['au']['name'] == 'voice_take.wav'
           and abs(use['au']['dur'] - 0.4) < 0.03 and use['au']['data'] and use['au']['blob'] and use['au']['lipNull'], use['au'])
        ok('Use -> Music sets music fields', use['music'] and use['au2']['id'] == asset_id and use['au2']['data'] and use['au2']['blob'], use['au2'])
        ok('Use -> Fx track sets fx-track fields', use['fxtrack'] and use['au3']['id'] == asset_id and use['au3']['data'] and use['au3']['blob'], use['au3'])
        fxclip = use['fx'][0] if use['fx'] else {}
        ok('Use -> Effect clip appends a clip at the current frame with aId',
           use['fxclip'] and fxclip.get('aId') == second_id and fxclip.get('f') == 2
           and fxclip.get('n') == 'music_loop.wav' and fxclip.get('hasBuf'), fxclip)
        ok('Usage counter counts library references', use['usage1'] == 3 and use['usage2'] == 1, {'u1': use['usage1'], 'u2': use['usage2']})

        # ---- Rename + Replace sync into scenes and FX clips ----
        ren = page.evaluate("""({id}) => {
          const okr = window.__audioLibRename(id, 'Renamed Voice');
          const s = SC[si];
          return { ok: okr, n: window.AvaAudioLib.find(id).n, auName: s.auName, au2Name: s.au2Name, au3Name: s.au3Name };
        }""", {'id': asset_id})
        ok('Rename updates asset and scene track names', ren['ok'] and ren['auName'] == 'Renamed Voice' and ren['au2Name'] == 'Renamed Voice' and ren['au3Name'] == 'Renamed Voice', ren)

        rep = page.evaluate("""async ({id, b64}) => {
          const bin = atob(b64); const u8 = new Uint8Array(bin.length);
          for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
          const f = new File([u8], 'replacement.wav', { type: 'audio/wav' });
          const a = await window.__audioLibReplaceFile(id, f);
          const s = SC[si];
          return a ? { n: a.n, dur: a.dur, auSame: s.auD === a.d, au2Same: s.au2D === a.d, au3Same: s.au3D === a.d,
                       auDur: s.auDur, fxSame: ((s.fx || [])[0] && (s.fx || [])[0].d === (window.AvaAudioLib.find(id) || {}).d) } : null;
        }""", {'id': second_id, 'b64': wav_b64})
        ok('Replace updates asset and every scene copy (dialogue/music/fxtrack/FX)',
           rep and abs(rep['dur'] - 0.4) < 0.03 and rep['auSame'] and rep['au2Same'] and rep['au3Same'] and rep['fxSame'], rep)

        # ---- Card selection stays stable for scene copies; remove keeps scene copies ----
        # Also verify stale/dangling remove does not alter scene fields
        rem = page.evaluate("""({id}) => {
          const before = { auD: SC[si].auD, au2D: SC[si].au2D, au3D: SC[si].au3D, fx: (SC[si].fx || []).length };
          const okr = window.__audioLibRemove(id);
          const after = { auD: SC[si].auD, au2D: SC[si].au2D, au3D: SC[si].au3D, fx: (SC[si].fx || []).length };
          return { ok: okr, n: window.AvaAudioLib.list().length, kept: before.auD === after.auD && before.au2D === after.au2D && before.au3D === after.au3D && before.fx === after.fx };
        }""", {'id': asset_id})
        ok('Remove deletes library asset but leaves scene audio copies intact', rem['ok'] and rem['n'] == 1 and rem['kept'], rem)

        # ---- Mouth shapes + lip-sync apply persists through packAsync/unpack and pack/unpack ----
        lip = page.evaluate("""async () => {
          // Build 8 distinct mouth slot canvases
          MS = Array.from({ length: 8 }, (_, i) => {
            const c = document.createElement('canvas'); c.width = 32; c.height = 32;
            const x = c.getContext('2d'); x.fillStyle = ['#111','#222','#333','#444','#555','#666','#777','#888'][i]; x.fillRect(0, 0, 32, 32);
            return c;
          });
          // Give the scene a 6-frame hold-aware dialogue scene
          while (frames.length < 6) frames.push(newFrame());
          frames.length = 6;
          frames.forEach((f, i) => { f.h = (i === 0 ? 2 : 1); delete f.beat; delete f.label; });
          const s = SC[si]; s.frames = frames; s.fps = 10; s.auD = s.au2D; s.d1 = 0;
          s.lipSync = null; cur.f = 0; cur.l = 0; LM[cur.l].s = false;
          if (typeof drawFrame === 'function') drawFrame();
          $('fps').value = 10;
          // Apply viseme lip-sync via UI button two-step confirm
          const b = $('ma');
          b.dataset.a = ''; b.onclick();
          // confirm step
          await new Promise(r => setTimeout(r, 30));
          b.onclick();
          for (let i = 0; i < 80 && !(s.lipSync && s.lipSync.engine === 'viseme-v2'); i++) await new Promise(r => setTimeout(r, 50));
          const ls = s.lipSync || null;
          return {
            applied: !!(ls && ls.engine === 'viseme-v2' && ls.visemes && ls.visemes.length === 6),
            slots: ls ? ls.slots : null,
            savedSlots: (s.mouth || []).filter(Boolean).length,
            msCount: MS.filter(Boolean).length,
            fps: ls && ls.fps, from: ls && ls.from, to: ls && ls.to
          };
        }""")
        ok('Lip-sync apply (viseme-v2) writes 6 hold-aware frames using all 8 saved slots',
           lip['applied'] and lip['slots'] is not None and len(lip['slots']) == 6
           and lip['savedSlots'] == 8 and lip['msCount'] == 8 and lip['fps'] == 10
           and lip['from'] == 0 and lip['to'] == 5, lip)

        pack = page.evaluate("""async () => {
          const p = await packAsync();
          const p2 = pack();
          const s = p.scenes[0];
          return {
            audioAssets: Array.isArray(p.audioAssets) ? p.audioAssets.length : -1,
            assetData: Array.isArray(p.audioAssets) && p.audioAssets[0] ? /^data:audio\\//.test(p.audioAssets[0].d || '') : false,
            assetId: Array.isArray(p.audioAssets) && p.audioAssets[0] ? p.audioAssets[0].id : '',
            mouth: Array.isArray(s.mouth) ? s.mouth.length : -1,
            mouthFilled: Array.isArray(s.mouth) ? s.mouth.filter(m => /^data:image\\//.test(m || '')).length : -1,
            auName: s.auName, auId: s.auId, auDur: s.auDur, au2Name: s.au2Name, au2Id: s.au2Id,
            fxAid: (s.fx || [])[0] ? (s.fx || [])[0].aId : '',
            lip: s.lipSync && s.lipSync.engine,
            lip2: p2.scenes[0].lipSync && p2.scenes[0].lipSync.engine,
            packAudioAssets: Array.isArray(p2.audioAssets) ? p2.audioAssets.length : -1,
            packMouthFilled: p2.scenes[0].mouth.filter(m => /^data:image\\//.test(m || '')).length
          };
        }""")
        ok('packAsync includes audio assets, scene audio metadata, FX asset id, lipSync and 8 mouth images',
           pack['audioAssets'] == 1 and pack['assetData'] and pack['assetId'] == second_id
           and pack['mouth'] == 8 and pack['mouthFilled'] == 8
           and pack['auName'] == 'Renamed Voice' and pack['auId'] == asset_id and abs(pack['auDur'] - 0.4) < 0.03
           and pack['au2Name'] == 'Renamed Voice' and pack['au2Id'] == asset_id
           and pack['fxAid'] == second_id and pack['lip'] == 'viseme-v2', pack)
        ok('pack() includes audio assets, lipSync and 8 mouth images',
           pack['packAudioAssets'] == 1 and pack['lip2'] == 'viseme-v2' and pack['packMouthFilled'] == 8, pack)

        rt = page.evaluate("""async () => {
          const p = await packAsync();
          const copy = JSON.parse(JSON.stringify(p));
          // mutate state to prove unpack restores it
          window.__audioLibReset();
          SC[si].mouth = []; MS = Array(8).fill(null); SC[si].auName = ''; SC[si].lipSync = null;
          await unpack(copy);
          const s = SC[si];
          const a = window.AvaAudioLib.list()[0];
          const slot2 = MS[2]; let px = null;
          if (slot2) { try { px = slot2.getContext('2d').getImageData(0, 0, 1, 1).data[0]; } catch (e) {} }
          return {
            libCount: window.AvaAudioLib.list().length, assetId: a && a.id, assetDur: a && a.dur,
            msFilled: MS.filter(Boolean).length, msLen: MS.length, px2: px,
            auName: s.auName, auId: s.auId, auData: /^data:audio\\//.test(s.auD || ''),
            au2Name: s.au2Name, au3Name: s.au3Name,
            lip: s.lipSync && s.lipSync.engine, lipSlots: s.lipSync ? s.lipSync.slots.length : 0
          };
        }""")
        ok('unpack restores audio library, scene audio fields, lipSync and 8 mouth canvases',
           rt['libCount'] == 1 and rt['assetId'] == second_id and abs(rt['assetDur'] - 0.4) < 0.03
           and rt['msLen'] == 8 and rt['msFilled'] == 8 and rt['px2'] == 0x33
           and rt['auName'] == 'Renamed Voice' and rt['auId'] == asset_id and rt['auData']
           and rt['au2Name'] == 'Renamed Voice' and rt['au3Name'] == 'Renamed Voice'
           and rt['lip'] == 'viseme-v2' and rt['lipSlots'] == 6, rt)

        # ---- Recording: unavailable fallback then mocked MediaRecorder flow ----
        page.evaluate("""() => {
          window.__savedMR = window.MediaRecorder;
          try { Object.defineProperty(window, 'MediaRecorder', { value: undefined, configurable: true, writable: true }); } catch (e) { window.MediaRecorder = undefined; }
          window.__savedGUM = navigator.mediaDevices && navigator.mediaDevices.getUserMedia;
          try { Object.defineProperty(navigator, 'mediaDevices', { value: undefined, configurable: true }); } catch (e) {}
          document.getElementById('recStatus').textContent = '';
          document.getElementById('recBtn').click();
        }""")
        page.wait_for_timeout(80)
        unav = page.evaluate("() => ({ text: document.getElementById('recStatus').textContent, state: document.getElementById('recStatus').dataset.state })")
        ok('Recording shows a clear message when MediaRecorder/getUserMedia are unavailable',
           'not available' in unav['text'].lower() and unav['state'] == 'error', unav)

        # Mock recorder emitting a WAV chunk
        page.evaluate("""({b64}) => {
          const bin = atob(b64); const u8 = new Uint8Array(bin.length);
          for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
          const wavBlob = new Blob([u8], { type: 'audio/wav' });
          window.__fakeTrackStopped = 0;
          const stream = { getTracks: () => [{ stop: () => { window.__fakeTrackStopped++; } }] };
          Object.defineProperty(navigator, 'mediaDevices', { value: { getUserMedia: async () => stream }, configurable: true });
          class FakeMR {
            static isTypeSupported(t) { return t === 'audio/webm;codecs=opus'; }
            constructor(st, opts) { this.stream = st; this.mimeType = 'audio/webm;codecs=opus'; this.state = 'inactive'; window.__fakeMR = this; }
            start() { this.state = 'recording'; }
            stop() {
              this.state = 'inactive';
              if (this.ondataavailable) this.ondataavailable({ data: wavBlob });
              setTimeout(() => { if (this.onstop) this.onstop(); }, 5);
            }
          }
          window.MediaRecorder = FakeMR;
          const sel = document.getElementById('recTarget'); sel.value = 'music';
          const before = window.AvaAudioLib.list().length;
          window.__libBeforeRec = before;
          document.getElementById('recBtn').click();
        }""", {'b64': wav2_b64})
        page.wait_for_function("() => window.__audioRecorder.state().active === true", timeout=5000)
        active = page.evaluate("() => ({ btn: document.getElementById('recBtn').textContent, status: document.getElementById('recStatus').textContent, state: window.__audioRecorder.state() })")
        ok('Recording starts with Stop button and live timer status',
           'Stop' in active['btn'] and active['state']['active'] and active['state']['target'] == 'music'
           and 'Recording' in active['status'], active)
        page.evaluate("document.getElementById('recBtn').click()")
        page.wait_for_function("() => window.AvaAudioLib.list().length > window.__libBeforeRec && document.getElementById('recStatus').dataset.state === 'ok'", timeout=10000)
        recres = page.evaluate("""() => {
          const list = window.AvaAudioLib.list();
          const a = list[list.length - 1];
          const s = SC[si];
          return {
            n: a.n, kind: a.kind, dur: a.dur, isWav: /^data:audio\\/wav/.test(a.d), size: a.size,
            status: document.getElementById('recStatus').textContent, state: document.getElementById('recStatus').dataset.state,
            btn: document.getElementById('recBtn').textContent,
            placed: s.au2Id === a.id && s.au2D === a.d && s.au2Name === a.n && /^blob:/.test(s.au2 || ''),
            active: window.__audioRecorder.state().active, stopped: window.__fakeTrackStopped,
            libCount: list.length
          };
        }""")
        ok('Stopping recording decodes/normalises to WAV, adds recording asset and places it in selected target',
           recres['kind'] == 'recording' and abs(recres['dur'] - 0.25) < 0.03 and recres['isWav']
           and recres['placed'] and not recres['active'] and recres['stopped'] >= 1, recres)
        ok('Recording UI returns to Record with OK status',
           'Record' in recres['btn'] and recres['state'] == 'ok' and 'Saved' in recres['status'], recres)

        ok('no page errors', not errors, errors[:5])
        browser.close()

    passed = sum(1 for _, cond, _ in CHECKS if cond)
    print('%d/%d checks passed' % (passed, len(CHECKS)))
    if any(not cond for _, cond, _ in CHECKS):
        raise SystemExit(1)


if __name__ == '__main__':
    main()
