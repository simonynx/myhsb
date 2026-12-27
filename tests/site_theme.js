const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');

const root = path.join(__dirname, '..');

function loadModule(relPath, globals) {
  let code = fs.readFileSync(path.join(root, relPath), 'utf8');
  if (relPath.endsWith('.vue')) {
    code = code.match(/<script>([\s\S]*?)<\/script>/)[1];
  }
  code = code
    .replace(/^\s*import[\s\S]*?from\s+['"][^'"]+['"];?[ \t]*(?:\r?\n|$)/gm, '')
    .replace('export default', 'module.exports =');
  const ctx = Object.assign({ module: { exports: {} }, Date, Number, String, Object, Math, isFinite }, globals);
  vm.runInNewContext(code, ctx);
  return ctx.module.exports;
}

const storage = new Map();
const tabBarCalls = [];
const navBarCalls = [];
const uni = {
  getStorageSync: key => storage.get(key),
  setStorageSync: (key, val) => storage.set(key, val),
  removeStorageSync: key => storage.delete(key),
  setTabBarStyle: opts => tabBarCalls.push(opts),
  setNavigationBarColor: opts => navBarCalls.push(opts),
};

const THEME = loadModule('utils/theme.js', { uni });

// 1. Default theme & server-computed active_theme resolution
const def = THEME.resolveThemeFromConstance(null);
assert.strictEqual(def.key, 'default');
assert.strictEqual(def.isFestival, false);
assert.strictEqual(def.rootClass, '');
assert.strictEqual(def.tabBar.selectedColor, '#E05A36');

const serverNewYear = THEME.resolveThemeFromConstance({
  active_theme: 'new_year',
  theme_badge: '2027 跨年限定',
  theme_greeting: '2027 元旦快乐 · 跨年开黑不打烊',
  theme_cta_text: '冲新年局 ›',
  theme_cta_path: '/pages/tabBar/appoint/appoint',
  theme_start_at: '2026-12-30T00:00:00+08:00',
  theme_end_at: '2027-01-03T23:59:59+08:00',
});
assert.strictEqual(serverNewYear.key, 'new_year');
assert.strictEqual(serverNewYear.isFestival, true);
assert.strictEqual(serverNewYear.rootClass, 'theme-new-year');
assert.strictEqual(serverNewYear.badge, '2027 跨年限定');
assert.strictEqual(serverNewYear.ctaText, '冲新年局 ›');
assert.strictEqual(serverNewYear.tabBar.selectedColor, '#C82829');

// Server explicitly says default (e.g. expired window) -> must revert to default even if mode is new_year
const serverExpired = THEME.resolveThemeFromConstance({
  active_theme: 'default',
  site_theme_mode: 'new_year',
  theme_greeting: '不应展示',
});
assert.strictEqual(serverExpired.key, 'default');
assert.strictEqual(serverExpired.isFestival, false);
assert.strictEqual(serverExpired.greeting, '');

// Unknown active_theme safely degrades to default
assert.strictEqual(THEME.resolveThemeFromConstance({ active_theme: 'nonexistent_theme' }).key, 'default');

// 2. Client fallback window evaluation when active_theme is absent
const fallbackCfg = {
  site_theme_mode: 'new_year',
  site_theme_start_at: '2026-12-30',
  site_theme_end_at: '2027-01-03',
  site_theme_greeting: '自定义元旦语',
};
assert.strictEqual(
  THEME.resolveThemeFromConstance(fallbackCfg, new Date(2026, 11, 29, 23, 59, 59).getTime()).key,
  'default',
  'before start date must remain default'
);
const insideFallback = THEME.resolveThemeFromConstance(fallbackCfg, new Date(2026, 11, 31, 22, 0, 0).getTime());
assert.strictEqual(insideFallback.key, 'new_year');
assert.strictEqual(insideFallback.greeting, '自定义元旦语');
assert.strictEqual(
  THEME.resolveThemeFromConstance(fallbackCfg, new Date(2027, 0, 3, 23, 59, 0).getTime()).key,
  'new_year',
  'end date without time must cover through 23:59:59'
);
assert.strictEqual(
  THEME.resolveThemeFromConstance(fallbackCfg, new Date(2027, 0, 4, 0, 0, 1).getTime()).key,
  'default',
  'after end date must auto-revert to default'
);

// Inverted window never activates
assert.strictEqual(
  THEME.resolveThemeFromConstance({
    site_theme_mode: 'new_year',
    site_theme_start_at: '2027-01-05',
    site_theme_end_at: '2027-01-01',
  }, new Date(2027, 0, 2, 12, 0, 0).getTime()).key,
  'default'
);

// 3. Cache persistence & expiry protection (never flash expired festival skin on launch)
THEME.saveCachedTheme(serverNewYear);
assert.strictEqual(
  THEME.loadCachedTheme(Date.parse('2026-12-31T20:00:00+08:00')).key,
  'new_year',
  'valid cached theme loads immediately inside window'
);
assert.strictEqual(
  THEME.loadCachedTheme(Date.parse('2027-01-04T00:01:00+08:00')).key,
  'default',
  'expired cached theme auto-reverts to default before network finishes'
);
assert.strictEqual(
  THEME.loadCachedTheme(Date.parse('2026-12-29T12:00:00+08:00')).key,
  'default',
  'future cached theme does not activate early'
);

// 4. Chrome application (TabBar + optional native/custom status bar navBarColor)
tabBarCalls.length = navBarCalls.length = 0;
THEME.applyChromeTheme(serverNewYear, {
  setNavBar: true,
  defaultNavBar: { frontColor: '#000000', backgroundColor: '#F8F6F2' },
});
assert.strictEqual(tabBarCalls.length, 1);
assert.strictEqual(tabBarCalls[0].selectedColor, '#C82829');
assert.strictEqual(tabBarCalls[0].backgroundColor, '#FFFBF5');
assert.strictEqual(navBarCalls.length, 1);
assert.strictEqual(navBarCalls[0].frontColor, '#ffffff');
assert.strictEqual(navBarCalls[0].backgroundColor, '#C82829');

tabBarCalls.length = navBarCalls.length = 0;
THEME.applyChromeTheme(def, {
  setNavBar: true,
  defaultNavBar: { frontColor: '#000000', backgroundColor: '#FFFFFF' },
});
assert.strictEqual(tabBarCalls[0].selectedColor, '#E05A36');
assert.strictEqual(navBarCalls[0].frontColor, '#000000');
assert.strictEqual(navBarCalls[0].backgroundColor, '#FFFFFF');

// 5. Vuex store integration: setConstanceInfo updates siteTheme + persists cache + applies chrome
let createdStoreConfig = null;
const storeMod = loadModule('store/index.js', {
  Vue: { use: () => {} },
  Vuex: { Store: function(cfg) { createdStoreConfig = cfg; return cfg; } },
  AUTH: {},
  PLATFORM: {},
  THEME,
  uni,
});
assert(createdStoreConfig && createdStoreConfig.mutations && typeof createdStoreConfig.mutations.setConstanceInfo === 'function');
const mockState = Object.assign({}, createdStoreConfig.state);
tabBarCalls.length = 0;
createdStoreConfig.mutations.setConstanceInfo(mockState, {
  active_theme: 'new_year',
  theme_greeting: '跨年快乐',
  theme_start_at: '2026-12-30T00:00:00+08:00',
  theme_end_at: '2027-01-03T23:59:59+08:00',
});
assert.strictEqual(mockState.siteTheme.key, 'new_year');
assert.strictEqual(storage.get(THEME.CACHE_KEY).key, 'new_year');
assert.strictEqual(tabBarCalls[tabBarCalls.length - 1].selectedColor, '#C82829');

createdStoreConfig.mutations.setConstanceInfo(mockState, { active_theme: 'default' });
assert.strictEqual(mockState.siteTheme.key, 'default');
assert.strictEqual(storage.get(THEME.CACHE_KEY).key, 'default');
assert.strictEqual(tabBarCalls[tabBarCalls.length - 1].selectedColor, '#E05A36');

// 6. FestivalDecor component computed logic & action emit
const decorComp = loadModule('components/festival-decor/festival-decor.vue', {});
let emitted = [];
const decorVm = {
  theme: serverNewYear,
  variant: 'banner',
  $emit: (ev) => emitted.push(ev),
};
assert.strictEqual(decorComp.computed.isNewYear.call(decorVm), true);
assert.strictEqual(decorComp.computed.badgeText.call(decorVm), '2027 跨年限定');
decorComp.methods.onActionTap.call(decorVm);
assert.deepStrictEqual(emitted, ['action']);
assert.strictEqual(decorComp.computed.isNewYear.call({ theme: def }), false);

// 7. Static & WXML-safety audit across festival-decor + all 5 main TabBar pages + line ending preservation
const tabPages = [
  { file: 'pages/index/index.vue', variant: 'banner', rootBase: 'page-wrapper', eol: 'LF' },
  { file: 'pages/tabBar/appoint/appoint.vue', variant: 'header', rootBase: 'page', eol: 'CRLF' },
  { file: 'pages/group/group.vue', variant: 'header', rootBase: 'container', eol: 'LF' },
  { file: 'pages/voucher/voucher.vue', variant: 'header', rootBase: 'page', eol: 'LF' },
  { file: 'pages/user/user.vue', variant: 'header', rootBase: 'page-wrapper', eol: 'LF' },
];

for (const item of tabPages) {
  const src = fs.readFileSync(path.join(root, item.file), 'utf8');
  const template = src.match(/<template>([\s\S]*?)<\/template>/)[1];
  assert(template.includes(':class="pageThemeClass"'), item.file + ': missing :class="pageThemeClass"');
  assert(template.includes('<festival-decor :theme="siteTheme" variant="' + item.variant + '"'), item.file + ': missing festival-decor');
  assert(src.includes('.' + item.rootBase + '.theme-new-year'), item.file + ': missing .theme-new-year CSS scope');
  assert(src.includes('syncThemeChrome'), item.file + ': missing syncThemeChrome');
  assert(!/{{[^\n]*\{\s*\}/.test(template), item.file + ': WXML-unsafe object literal in interpolation');
  assert(!/:(?:class|style)="[^"\n]*\w+\([^"\n]*\)/.test(template), item.file + ': WXML-unsafe function call in :class/:style');
  assert(!/:class="[^"\n]*\{/.test(template), item.file + ': WXML-unsafe object literal in :class');
  if (item.eol === 'LF') {
    assert(!src.includes('\r'), item.file + ': expected pure LF');
  } else {
    assert(src.includes('\r\n') && !src.replace(/\r\n/g, '').includes('\n'), item.file + ': expected pure CRLF');
  }
}

// Verify FestivalDecor template has 2027 Year of the Sheep mascot, non-blocking confetti ribbons, WXML-safety & pure LF
const decorSrc = fs.readFileSync(path.join(root, 'components/festival-decor/festival-decor.vue'), 'utf8');
const decorTpl = decorSrc.match(/<template>([\s\S]*?)<\/template>/)[1];
assert(!decorSrc.includes('\r'), 'festival-decor.vue must use pure LF');
assert(decorTpl.includes('ny-confetti-layer'), 'festival-decor.vue must include homepage floating confetti/ribbons');
assert(decorSrc.includes('pointer-events: none'), 'confetti layer must never block clicks or scrolling');
assert(decorTpl.includes('/static/festival-sheep-2027.jpg'), 'festival-decor.vue must display 2027 sheep mascot');
assert(decorTpl.includes('羊'), 'festival-decor.vue must include Year of the Sheep motif');
const sheepAssetPath = path.join(root, 'static/festival-sheep-2027.jpg');
assert(fs.existsSync(sheepAssetPath), 'static/festival-sheep-2027.jpg must exist');
assert(fs.statSync(sheepAssetPath).size < 32 * 1024, 'sheep mascot image must stay lightweight (<32KB)');
assert(!/{{[^\n]*\{\s*\}/.test(decorTpl), 'festival-decor.vue WXML object literal');
assert(!/:(?:class|style)="[^"\n]*\w+\([^"\n]*\)/.test(decorTpl), 'festival-decor.vue WXML function call');

// Verify utils/theme.js and store/index.js are pure LF
assert(!fs.readFileSync(path.join(root, 'utils/theme.js'), 'utf8').includes('\r'), 'utils/theme.js must use pure LF');
assert(!fs.readFileSync(path.join(root, 'store/index.js'), 'utf8').includes('\r'), 'store/index.js must use pure LF');

console.log('Site theme: server/client resolution, cache expiry, TabBar/NavBar chrome, Vuex store, FestivalDecor, 5 TabBar pages & WXML/EOL checks passed');
