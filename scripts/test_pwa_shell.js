/* Node unit tests for PWA/desktop packaging + shell helpers (Queue 56). */
const assert = require('assert');
const fs = require('fs');
const path = require('path');
const S = require('../js/app/48-pwa-shell.js');
const P = require('../js/shell-cache-policy.js');

const ROOT = path.join(__dirname, '..');
let passed = 0;
function ok(name) { passed++; console.log('  ok ' + passed + ' - ' + name); }
function test(name, fn) { fn(); ok(name); }
function pngSize(file) {
  const b = fs.readFileSync(path.join(ROOT, file));
  assert.strictEqual(b.slice(1, 4).toString('ascii'), 'PNG', file + ' is PNG');
  return { w: b.readUInt32BE(16), h: b.readUInt32BE(20) };
}

(async function () {
  test('module exports pure shell helpers + version', () => {
    assert.strictEqual(S.VERSION, 1);
    assert.strictEqual(P.VERSION, 1);
    for (const fn of ['detectDisplayMode', 'isStandalone', 'validateManifest', 'normalizeDocName', 'summarizePacked', 'normalizeDocRecord', 'normalizeWorkspace', 'buildWorkspaceExport', 'isCrashSession', 'sessionSummary']) {
      assert.strictEqual(typeof S[fn], 'function', fn);
    }
    for (const fn of ['parseAssetUrls', 'classifyRequest', 'isCacheableResponse', 'isShellCacheName', 'uniqueName', 'pruneBackups', 'sortDocs', 'formatBytes']) {
      assert.strictEqual(typeof P[fn], 'function', fn);
    }
  });

  test('display mode detection covers installed/standalone envs', () => {
    assert.strictEqual(S.detectDisplayMode({ displayMode: 'window-controls-overlay' }), 'window-controls-overlay');
    assert.strictEqual(S.detectDisplayMode({ standaloneMedia: '(display-mode: standalone)' }), 'standalone');
    assert.strictEqual(S.detectDisplayMode({ standaloneFlag: true }), 'standalone');
    assert.strictEqual(S.detectDisplayMode({}), 'browser');
    assert.strictEqual(S.isStandalone({ standaloneMedia: '(display-mode: standalone)' }), true);
    assert.strictEqual(S.isStandalone({ displayMode: 'minimal-ui' }), true);
    assert.strictEqual(S.isStandalone({ displayMode: 'browser' }), false);
  });

  test('manifest.webmanifest validates, has icons on disk, shortcuts and file handlers', () => {
    const m = JSON.parse(fs.readFileSync(path.join(ROOT, 'manifest.webmanifest'), 'utf8'));
    const v = S.validateManifest(m);
    assert.deepStrictEqual(v.errors, []);
    assert.strictEqual(v.ok, true);
    assert.strictEqual(m.display, 'standalone');
    assert.strictEqual(m.start_url, './index.html');
    assert.ok(Array.isArray(m.icons) && m.icons.length >= 3);
    for (const ic of m.icons) {
      const sz = pngSize(ic.src.replace(/^\.\//, ''));
      assert.strictEqual(sz.w + 'x' + sz.h, ic.sizes, ic.src);
    }
    assert.ok(m.shortcuts.length >= 2);
    assert.ok(Array.isArray(m.file_handlers) && m.file_handlers[0].action.includes('open=project'));
    assert.ok(m.file_handlers[0].accept['application/json'].includes('.flipbook.json'));
  });

  test('validateManifest rejects missing/invalid fields', () => {
    assert.strictEqual(S.validateManifest(null).ok, false);
    const bad = S.validateManifest({ name: 'x', short_name: 'x', start_url: './', display: 'weird', icons: [{ src: 'a.png', sizes: 'bad' }] });
    assert.strictEqual(bad.ok, false);
    assert.ok(bad.errors.some(e => /display/.test(e)));
    assert.ok(bad.errors.some(e => /192x192/.test(e)));
    assert.ok(S.validateManifest({ name: 'x', short_name: 'x', start_url: './', display: 'standalone', icons: [{ src: 'a', sizes: '192x192' }, { src: 'b', sizes: '512x512' }] }).ok);
  });

  test('entry HTML links manifest, icons, service-worker script and shell script', () => {
    const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
    assert.ok(html.includes('rel="manifest"'));
    assert.ok(html.includes('manifest.webmanifest'));
    assert.ok(html.includes('apple-touch-icon.png'));
    assert.ok(html.includes('js/app/48-pwa-shell.js?v=shell1'));
    assert.strictEqual(fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8'), fs.readFileSync(path.join(ROOT, 'Flipbook Studio.html'), 'utf8'));
  });

  test('service worker precaches discovered shell assets + core files', () => {
    const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
    const urls = P.parseAssetUrls(html, 'https://example.test/app/index.html', P.CORE_FILES.map(r => new URL(r, 'https://example.test/app/index.html').href));
    assert.ok(urls.includes('https://example.test/app/index.html'));
    assert.ok(urls.includes('https://example.test/app/js/app/48-pwa-shell.js?v=shell1'));
    assert.ok(urls.includes('https://example.test/app/css/app.css?v=perf13'));
    assert.ok(urls.includes('https://example.test/app/manifest.webmanifest'));
    assert.ok(urls.includes('https://example.test/app/sw.js') === false, 'sw.js must not be precached as an asset');
    assert.ok(urls.every(u => u.startsWith('https://example.test/app/')));
    const sw = fs.readFileSync(path.join(ROOT, 'sw.js'), 'utf8');
    for (const needle of ["importScripts('./js/shell-cache-policy.js')", "addEventListener('install'", "addEventListener('activate'", "addEventListener('fetch'", "addEventListener('message'", 'SKIP_WAITING', 'CACHE_URLS', 'CACHE_STATUS', 'networkFirst', 'staleWhileRevalidate']) {
      assert.ok(sw.includes(needle), 'sw.js includes ' + needle);
    }
    assert.ok(P.parseAssetUrls('<script src="https://cdn.example/x.js"></script><script src="//cdn.example/y.js"></script><img src="data:image/png;base64,xx"><script src="./js/a.js"></script>', 'https://example.test/index.html').length === 1);
  });

  test('cache request classification: navigation network-first, assets SWR, API/cross-origin/range network-only', () => {
    assert.strictEqual(P.classifyRequest({ url: 'https://e.test/index.html', mode: 'navigate', sameOrigin: true }).strategy, 'network-first');
    assert.strictEqual(P.classifyRequest({ url: 'https://e.test/js/a.js?v=1', mode: 'no-cors', sameOrigin: true }).strategy, 'stale-while-revalidate');
    assert.strictEqual(P.classifyRequest({ url: 'https://e.test/api/chat', mode: 'cors', sameOrigin: true }).strategy, 'network-only');
    assert.strictEqual(P.classifyRequest({ url: 'https://e.test/sw.js', sameOrigin: true }).strategy, 'network-only');
    assert.strictEqual(P.classifyRequest({ url: 'https://e.test/a', method: 'POST', sameOrigin: true }).strategy, 'network-only');
    assert.strictEqual(P.classifyRequest({ url: 'https://e.test/a', sameOrigin: false }).strategy, 'network-only');
    assert.strictEqual(P.classifyRequest({ url: 'https://e.test/a', sameOrigin: true, hasRange: true }).strategy, 'network-only');
    assert.strictEqual(P.isCacheableResponse({ status: 200, type: 'basic' }), true);
    assert.strictEqual(P.isCacheableResponse({ status: 404, type: 'basic' }), false);
    assert.strictEqual(P.isCacheableResponse({ status: 200, type: 'opaque' }), false);
    assert.ok(P.isShellCacheName('flipbook-shell-v1.0.0'));
    assert.strictEqual(P.isShellCacheName('other'), false);
  });

  test('document/backup naming + summaries', () => {
    assert.strictEqual(S.normalizeDocName('  My: "Scene"/1?  '), 'My Scene 1');
    assert.strictEqual(S.normalizeDocName(''), 'Untitled');
    assert.strictEqual(P.uniqueName('Scene', ['Scene', 'scene (2)']), 'Scene (3)');
    assert.strictEqual(P.uniqueName('A/B', []), 'A B');
    const json = JSON.stringify({ w: 960, h: 540, si: 1, scenes: [{ n: 'One', frames: [1, 2] }, { n: 'Two', frames: [1, 2, 3] }] });
    const sum = S.summarizePacked(json);
    assert.strictEqual(sum.scenes, 2);
    assert.strictEqual(sum.frames, 5);
    assert.strictEqual(sum.sceneName, 'Two');
    assert.strictEqual(sum.bytes, json.length);
    assert.strictEqual(sum.width, 960);
    assert.strictEqual(P.formatBytes(1536), '1.5 KB');
    assert.ok(P.formatBytes(2 * 1024 * 1024).includes('2.00 MB'));
  });

  test('doc + backup record normalization, workspace export/import validation', () => {
    const json = JSON.stringify({ w: 320, h: 240, scenes: [{ n: 'S', frames: [1] }] });
    const d = S.normalizeDocRecord({ id: 'd1', name: 'Doc: One', createdAt: 5, updatedAt: 10, json });
    assert.strictEqual(d.name, 'Doc One');
    assert.strictEqual(d.scenes, 1);
    assert.strictEqual(d.frames, 1);
    assert.strictEqual(S.normalizeDocRecord({ id: 'bad', json: '{nope' }).scenes, 0);
    assert.strictEqual(S.normalizeDocRecord({ id: 'nojson' }), null);
    assert.strictEqual(S.normalizeDocRecord(null), null);
    const b = S.normalizeBackupRecord({ id: 'b1', ts: 100, note: 'x', json });
    assert.strictEqual(b.ts, 100);
    assert.strictEqual(S.normalizeBackupRecord({ id: 'b2' }), null);

    const ws = S.buildWorkspaceExport([d], [b], 'd1', 1234);
    assert.strictEqual(ws.format, P ? 'flipbook-workspace' : '');
    assert.strictEqual(ws.formatVersion, 1);
    assert.strictEqual(ws.exportedAt, 1234);
    assert.strictEqual(ws.currentId, 'd1');
    assert.strictEqual(ws.docs.length, 1);
    assert.strictEqual(ws.backups.length, 1);
    const parsed = S.normalizeWorkspace(JSON.stringify(ws));
    assert.strictEqual(parsed.ok, true);
    assert.strictEqual(parsed.docs[0].name, 'Doc One');
    assert.strictEqual(S.normalizeWorkspace('{bad').ok, false);
    assert.strictEqual(S.normalizeWorkspace({ format: 'other', formatVersion: 1, docs: [] }).ok, false);
    const skipped = S.normalizeWorkspace({ format: 'flipbook-workspace', formatVersion: 1, docs: [d, { id: 'x' }] });
    assert.strictEqual(skipped.ok, false);
    assert.strictEqual(skipped.docs.length, 1);
    assert.ok(skipped.errors.some(e => /invalid/.test(e)));
  });

  test('backup pruning keeps newest N, doc sorting newest first', () => {
    const bs = [1, 5, 3, 4, 2].map(n => ({ id: 'b' + n, ts: n }));
    const pr = P.pruneBackups(bs, 3);
    assert.deepStrictEqual(pr.keep.map(x => x.id), ['b5', 'b4', 'b3']);
    assert.deepStrictEqual(pr.remove.map(x => x.id), ['b2', 'b1']);
    const docs = [{ id: 'a', updatedAt: 1 }, { id: 'b', updatedAt: 5 }, { id: 'c', updatedAt: 3 }];
    assert.deepStrictEqual(P.sortDocs(docs).map(x => x.id), ['b', 'c', 'a']);
  });

  test('crash/session marker detection', () => {
    assert.strictEqual(S.isCrashSession(null), false);
    assert.strictEqual(S.isCrashSession({ bootId: 'b1', clean: true }), false);
    assert.strictEqual(S.isCrashSession({ bootId: 'b1', clean: false }), true);
    assert.strictEqual(S.isCrashSession({ clean: false }), false);
    const sum = S.sessionSummary({ bootId: 'old', clean: false, startedAt: 10, lastActiveAt: 20, dirty: true, docId: 'd1' }, { bootId: 'new', startedAt: 30 });
    assert.strictEqual(sum.crashed, true);
    assert.strictEqual(sum.prevDocId, 'd1');
    assert.strictEqual(sum.prevDirty, true);
    assert.strictEqual(sum.prevStartedAt, 10);
  });

  test('optional Electron shell files + file association config exist', () => {
    const pkg = JSON.parse(fs.readFileSync(path.join(ROOT, 'desktop/electron/package.json'), 'utf8'));
    assert.strictEqual(pkg.main, 'main.cjs');
    assert.ok(pkg.scripts.start.includes('stage') && pkg.scripts.dist.includes('electron-builder'));
    assert.ok(Array.isArray(pkg.build.fileAssociations) && pkg.build.fileAssociations.some(f => f.ext === 'flipbook.json'));
    assert.ok(pkg.build.files.includes('web/**/*'));
    const main = fs.readFileSync(path.join(ROOT, 'desktop/electron/main.cjs'), 'utf8');
    for (const needle of ['requestSingleInstanceLock', "second-instance", "'open-file'", 'shell:open-project', 'contextIsolation: true', 'nodeIntegration: false', 'sandbox: true', 'New Window', 'showOpenDialogSync']) {
      assert.ok(main.includes(needle), 'main.cjs includes ' + needle);
    }
    const preload = fs.readFileSync(path.join(ROOT, 'desktop/electron/preload.cjs'), 'utf8');
    assert.ok(preload.includes('contextBridge.exposeInMainWorld(\'__desktopShell\''));
    assert.ok(preload.includes('onOpenProject'));
    assert.ok(fs.existsSync(path.join(ROOT, 'scripts/stage_desktop.js')));
    assert.ok(fs.existsSync(path.join(ROOT, 'docs/DESKTOP_SHELL_DECISION.md')));
    const stage = fs.readFileSync(path.join(ROOT, 'scripts/stage_desktop.js'), 'utf8');
    for (const item of ["'index.html'", "'manifest.webmanifest'", "'sw.js'", "'js'", "'css'", "'assets'"]) assert.ok(stage.includes(item), 'stage_desktop includes ' + item);
  });

  test('shell source has expected browser hooks, desktop bridge integration and no eval/new Function', () => {
    const src = fs.readFileSync(path.join(ROOT, 'js/app/48-pwa-shell.js'), 'utf8');
    assert.ok(!/\beval\s*\(/.test(src));
    assert.ok(!/new\s+Function\s*\(/.test(src));
    for (const h of ['__shellStatus', '__shellInstall', '__shellPrepareOffline', '__shellWorkspace', '__shellSaveDoc', '__shellNewDoc', '__shellSwitchDoc', '__shellBackupNow', '__shellRestoreBackup', '__shellRecoveryInfo', '__shellOpenText', '__shellExportWorkspace', '__shellImportWorkspace', 'shellPanel', 'shellAction', 'launchQueue', 'beforeinstallprompt', 'flipbook-shell', '__desktopShell', 'setupDesktopShell']) {
      assert.ok(src.includes(h), '48-pwa-shell includes ' + h);
    }
    assert.ok(src.includes('serviceWorker.register(\'./sw.js\''));
  });

  passed && console.log('\n' + passed + ' pwa shell assertions passed.');
})().catch(e => { console.error(e); process.exit(1); });
