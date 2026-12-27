/**
 * 小程序节日皮肤（Theme）管理 —— 与后端 user/services/site_theme.py 同源
 *
 * 特性：
 * - 后端 Constance 按北京时间窗口计算 active_theme，到点自动恢复默认皮肤
 * - 本地缓存上次生效主题（附带 endAt 过期校验），避免二次打开首屏闪烁
 * - 统一驱动根容器主题类名、底部 TabBar 样式与原生导航栏配色
 */

const CACHE_KEY = 'site_theme_cache_v1';

const THEMES = {
  default: {
    key: 'default',
    name: '默认暖橙',
    rootClass: '',
    isFestival: false,
    badge: '',
    greeting: '',
    ctaText: '',
    ctaPath: '',
    tabBar: {
      color: '#7D746D',
      selectedColor: '#E05A36',
      backgroundColor: '#FFFFFF',
      borderStyle: 'white',
    },
    navBar: {
      frontColor: '#000000',
      backgroundColor: '#F8F6F2',
    },
  },
  new_year: {
    key: 'new_year',
    name: '2027 羊年红金',
    rootClass: 'theme-new-year',
    isFestival: true,
    badge: '2027 羊年限定',
    greeting: '2027 羊年大吉 · 喜气洋洋来开黑',
    ctaText: '约羊年局 ›',
    ctaPath: '/pages/tabBar/appoint/appoint',
    tabBar: {
      color: '#8D6E68',
      selectedColor: '#C82829',
      backgroundColor: '#FFFBF5',
      borderStyle: 'white',
    },
    navBar: {
      frontColor: '#ffffff',
      backgroundColor: '#C82829',
    },
  },
};

function parseDateTimeMs(value, isEnd) {
  if (!value) return null;
  if (typeof value === 'number' && isFinite(value)) return value;
  const raw = String(value).trim();
  if (!raw) return null;
  // ISO string with timezone or Z
  if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(raw)) {
    const parsed = Date.parse(raw);
    if (isFinite(parsed)) return parsed;
  }
  const normalized = raw.replace(/\//g, '-').replace('T', ' ');
  const dateOnly = normalized.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (dateOnly) {
    const y = Number(dateOnly[1]);
    const m = Number(dateOnly[2]) - 1;
    const d = Number(dateOnly[3]);
    const dt = isEnd ? new Date(y, m, d, 23, 59, 59, 999) : new Date(y, m, d, 0, 0, 0, 0);
    return isFinite(dt.getTime()) ? dt.getTime() : null;
  }
  const dateTime = normalized.match(/^(\d{4})-(\d{2})-(\d{2})\s+(\d{2}):(\d{2})(?::(\d{2}))?/);
  if (dateTime) {
    const dt = new Date(
      Number(dateTime[1]),
      Number(dateTime[2]) - 1,
      Number(dateTime[3]),
      Number(dateTime[4]),
      Number(dateTime[5]),
      Number(dateTime[6] || 0),
      0
    );
    return isFinite(dt.getTime()) ? dt.getTime() : null;
  }
  return null;
}

function buildThemeState(themeKey, overrides) {
  const safeKey = THEMES[themeKey] ? themeKey : 'default';
  const preset = THEMES[safeKey];
  const extra = overrides || {};
  const isFestival = preset.isFestival;
  return {
    key: preset.key,
    name: preset.name,
    rootClass: preset.rootClass,
    isFestival: isFestival,
    badge: isFestival ? (String(extra.badge || '').trim() || preset.badge) : '',
    greeting: isFestival ? (String(extra.greeting || '').trim() || preset.greeting) : '',
    ctaText: isFestival ? (String(extra.ctaText || '').trim() || preset.ctaText) : '',
    ctaPath: isFestival ? (String(extra.ctaPath || '').trim() || preset.ctaPath) : '',
    startAt: String(extra.startAt || ''),
    endAt: String(extra.endAt || ''),
    tabBar: Object.assign({}, preset.tabBar),
    navBar: Object.assign({}, preset.navBar),
  };
}

function getDefaultTheme() {
  return buildThemeState('default');
}

/**
 * 从 /constance/ 响应解析当前生效主题：
 * 优先信任后端按北京时间计算好的 active_theme；若旧接口未下发 active_theme，则前端兜底按窗口判定。
 */
function resolveThemeFromConstance(constance, nowMs) {
  const cfg = constance && typeof constance === 'object' ? constance : null;
  if (!cfg) return getDefaultTheme();
  const now = typeof nowMs === 'number' && isFinite(nowMs) ? nowMs : Date.now();

  let activeKey = 'default';
  if (cfg.active_theme !== undefined && cfg.active_theme !== null && cfg.active_theme !== '') {
    const serverKey = String(cfg.active_theme).trim().toLowerCase();
    activeKey = THEMES[serverKey] ? serverKey : 'default';
  } else if (cfg.site_theme_mode) {
    const mode = String(cfg.site_theme_mode).trim().toLowerCase();
    if (THEMES[mode] && mode !== 'default') {
      const startMs = parseDateTimeMs(cfg.site_theme_start_at, false);
      const endMs = parseDateTimeMs(cfg.site_theme_end_at, true);
      let inWindow = true;
      if (startMs !== null && endMs !== null && startMs > endMs) inWindow = false;
      if (inWindow && startMs !== null && now < startMs) inWindow = false;
      if (inWindow && endMs !== null && now > endMs) inWindow = false;
      if (inWindow) activeKey = mode;
    }
  }

  return buildThemeState(activeKey, {
    badge: cfg.theme_badge,
    greeting: cfg.theme_greeting || cfg.site_theme_greeting,
    ctaText: cfg.theme_cta_text || cfg.site_theme_cta_text,
    ctaPath: cfg.theme_cta_path,
    startAt: cfg.theme_start_at || cfg.site_theme_start_at || '',
    endAt: cfg.theme_end_at || cfg.site_theme_end_at || '',
  });
}

function loadCachedTheme(nowMs) {
  const now = typeof nowMs === 'number' && isFinite(nowMs) ? nowMs : Date.now();
  try {
    if (typeof uni === 'undefined' || typeof uni.getStorageSync !== 'function') {
      return getDefaultTheme();
    }
    const raw = uni.getStorageSync(CACHE_KEY);
    if (!raw || typeof raw !== 'object' || !THEMES[raw.key]) {
      return getDefaultTheme();
    }
    if (raw.key !== 'default') {
      const startMs = parseDateTimeMs(raw.startAt, false);
      const endMs = parseDateTimeMs(raw.endAt, true);
      if (startMs !== null && now < startMs) return getDefaultTheme();
      if (endMs !== null && now > endMs) return getDefaultTheme();
    }
    return buildThemeState(raw.key, raw);
  } catch (e) {
    return getDefaultTheme();
  }
}

function saveCachedTheme(theme) {
  try {
    if (typeof uni === 'undefined' || typeof uni.setStorageSync !== 'function') return;
    const safe = theme && THEMES[theme.key] ? theme : getDefaultTheme();
    uni.setStorageSync(CACHE_KEY, {
      key: safe.key,
      badge: safe.badge || '',
      greeting: safe.greeting || '',
      ctaText: safe.ctaText || '',
      ctaPath: safe.ctaPath || '',
      startAt: safe.startAt || '',
      endAt: safe.endAt || '',
    });
  } catch (e) {}
}

/**
 * 同步 TabBar 与原生导航栏配色（在非 TabBar 页或不支持平台上静默降级）。
 */
function applyChromeTheme(theme, options) {
  const opts = options || {};
  const safe = theme && THEMES[theme.key] ? theme : getDefaultTheme();
  try {
    if (typeof uni !== 'undefined' && typeof uni.setTabBarStyle === 'function') {
      uni.setTabBarStyle(Object.assign({}, safe.tabBar, { fail: function() {} }));
    }
  } catch (e) {}
  if (opts.setNavBar) {
    try {
      if (typeof uni !== 'undefined' && typeof uni.setNavigationBarColor === 'function') {
        const nav = opts.defaultNavBar && !safe.isFestival ? opts.defaultNavBar : safe.navBar;
        uni.setNavigationBarColor({
          frontColor: nav.frontColor,
          backgroundColor: nav.backgroundColor,
          animation: { duration: 180, timingFunc: 'easeIn' },
          fail: function() {},
        });
      }
    } catch (e) {}
  }
}

function buildRootClass(baseClass, theme) {
  const cls = theme && theme.rootClass ? String(theme.rootClass).trim() : '';
  return cls ? (baseClass + ' ' + cls) : baseClass;
}

export default {
  CACHE_KEY: CACHE_KEY,
  THEMES: THEMES,
  parseDateTimeMs: parseDateTimeMs,
  getDefaultTheme: getDefaultTheme,
  resolveThemeFromConstance: resolveThemeFromConstance,
  loadCachedTheme: loadCachedTheme,
  saveCachedTheme: saveCachedTheme,
  applyChromeTheme: applyChromeTheme,
  buildRootClass: buildRootClass,
};
