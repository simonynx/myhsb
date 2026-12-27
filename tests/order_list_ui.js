const assert = require('assert');
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');

function loadSfc(relPath, bindings) {
  const raw = fs.readFileSync(path.join(root, relPath), 'utf8');
  const scriptMatch = raw.match(/<script>([\s\S]*?)<\/script>/);
  assert(scriptMatch, 'Missing <script> in ' + relPath);
  const code = scriptMatch[1]
    .replace(/^\s*import[\s\S]*?from\s+['"][^'"]+['"];?[ \t]*(?:\r?\n|$)/gm, '')
    .replace('export default', 'return');
  return {
    raw,
    template: (raw.match(/<template>([\s\S]*?)<\/template>/) || ['', ''])[1],
    style: (raw.match(/<style[\s\S]*?>([\s\S]*?)<\/style>/) || ['', ''])[1],
    component: new Function(...Object.keys(bindings), code)(...Object.values(bindings)),
  };
}

const flush = () => new Promise(resolve => setImmediate(resolve));

let loadingCalls = 0;
let hideLoadingCalls = 0;
let orderListCalls = 0;
let mockOrdersResponse = [];
let cancelHandler = () => Promise.resolve({ _status: 0 });
let modalConfirm = true;

const uni = {
  showLoading: () => { loadingCalls++; },
  hideLoading: () => { hideLoadingCalls++; },
  showToast: () => {},
  showModal: opts => {
    if (opts && typeof opts.success === 'function') {
      opts.success({ confirm: modalConfirm, cancel: !modalConfirm });
    }
  },
  navigateTo: () => {},
  switchTab: () => {},
  setClipboardData: opts => {
    if (opts && typeof opts.success === 'function') opts.success();
  },
};

const AUTH = {
  getRoomDataList: () => Promise.resolve({
    data: { rooms: [{ object_id: 'room-1', name: '任天堂大包厢', price_per_hour: 5000, price_per_person: 1000 }] },
  }),
  getOrderList: () => {
    orderListCalls++;
    return Promise.resolve({ data: { orders: mockOrdersResponse.map(o => Object.assign({}, o)) } });
  },
  cancelOrder: (...args) => cancelHandler(...args),
  deleteOrder: () => Promise.resolve({ _status: 0 }),
  refundOrder: () => Promise.resolve({ _status: 0, data: { refund_status: 'SUCCESS' } }),
  trackEvent: () => Promise.resolve(),
};

const subCode = fs.readFileSync(path.join(root, 'utils/subscription.js'), 'utf8')
  .replace(/^\s*import .*$/mg, '').replace('export default', 'return');
const SUBSCRIPTION = new Function('formatDate', subCode)(() => '2026-12-31');
const fulfillCode = fs.readFileSync(path.join(root, 'utils/goodsFulfillment.js'), 'utf8')
  .replace(/^export function /gm, 'function ').replace('export default', 'return');
const GOODS_FULFILLMENT = new Function(fulfillCode)();
const OFFPEAK = require(path.join(__dirname, 'offpeak_cjs.js'));

const orderSfc = loadSfc('pages/order/order.vue', {
  uni,
  AUTH,
  OFFPEAK,
  SUBSCRIPTION,
  GOODS_FULFILLMENT,
  formatDate: () => '2026-12-31',
  formatDateTime: () => '2026-12-28 15:00',
  mapState: () => ({}),
  mapActions: () => ({}),
});

function makeVm(overrides = {}) {
  const vm = Object.assign(orderSfc.component.data(), orderSfc.component.methods, {
    hasLogin: true,
    token: 'tok-1',
    userInfo: { nickname: 'Tester' },
    constance: { perler_upgrade_price: 3100 },
    siteTheme: null,
    getUserInfo: () => Promise.resolve(),
    loginAndRegister: () => Promise.resolve(),
    $forceUpdate: () => {},
  }, overrides);
  Object.entries(orderSfc.component.computed).forEach(([k, fn]) => {
    Object.defineProperty(vm, k, { configurable: true, get: () => fn.call(vm) });
  });
  return vm;
}

(async () => {
  // 1. Line endings, WXML safety, template structure & clean CSS invariants
  assert(!orderSfc.raw.includes('\r\n'), 'pages/order/order.vue must use pure LF');
  assert(!/:(?:class|style)="[^"\n]*\w+\([^"\n]*\)/.test(orderSfc.template), 'Template must not call functions inside :class/:style');
  assert(!/\{\{[^\n}]*\{\s*\}/.test(orderSfc.template), 'Template must not use {} object literals in WXML interpolation');
  assert(orderSfc.template.includes('class="unpaid-banner"'), 'Template must render unpaid quick banner');
  assert(orderSfc.template.includes('class="type-filter-bar"'), 'Template must render order type filter bar');
  assert(orderSfc.template.includes('class="verify-quick-pill"'), 'Template must render quick ticket verify-code strip');
  assert(orderSfc.template.includes('class="order-scan-footer"'), 'Template must render compact merged scan footer');
  assert(orderSfc.template.includes('class="order-list-inner"'), 'Scroll-view should wrap content in order-list-inner for iOS Mini Program safety');
  assert(orderSfc.template.includes(':refresher-enabled="hasLogin"'), 'Order list must support pull-to-refresh when logged in');
  assert(orderSfc.style.includes('height: 0;'), '.order-list must declare height: 0 inside flex column for Mini Program scroll-view');
  assert(orderSfc.style.includes('.page-wrapper.theme-new-year'), 'Order list must support festival New Year theme');
  assert(!orderSfc.style.includes('#E8784A') && !orderSfc.style.includes('#C96B3F'), 'Legacy overridden orange CSS must be removed');

  // 2. Smart tab badges, unpaid banner, semantic card classes & type badges
  const nowSec = Math.floor(Date.now() / 1000);
  mockOrdersResponse = [
    {
      object_id: 'o-unpaid-room',
      order_number: 'ORD_UNPAID_ROOM',
      order_type: 1,
      order_status: 0,
      pay_method: 0,
      pay_amount: 8000,
      end_time: nowSec + 600,
      goods_info: JSON.stringify({ room_id: 'room-1', date: '2099-12-31', time_list: [[14, 16]], user_count: 2 }),
    },
    {
      object_id: 'o-unpaid-ticket',
      order_number: 'ORD_UNPAID_TKT',
      order_type: 6,
      order_status: 0,
      pay_method: 0,
      pay_amount: 3900,
      end_time: nowSec - 60, // already expired
      goods_info: JSON.stringify({ ticket_count: 1, ticket_variant: 'perler', ticket_name: '拼豆体验票' }),
    },
    {
      object_id: 'o-ready-ticket',
      order_number: 'ORD_READY_TKT',
      order_type: 6,
      order_status: 1,
      pay_method: 2,
      pay_amount: 2900,
      verify_code: '654321',
      expire_at: nowSec + 86400,
      goods_info: JSON.stringify({ ticket_count: 1, ticket_variant: 'hall', ticket_name: '大厅入场券' }),
    },
    {
      object_id: 'o-done-card',
      order_number: 'ORD_DONE_CARD',
      order_type: 7,
      order_status: 1,
      pay_method: 2,
      pay_amount: 19900,
      goods_info: JSON.stringify({ card_name: '大厅5次卡', total_limit: 5, validity_days: 60 }),
    },
    {
      object_id: 'o-cancelled',
      order_number: 'ORD_CANCELLED',
      order_type: 2,
      order_status: 8,
      pay_method: 0,
      pay_amount: 10000,
      goods_info: JSON.stringify({ amount: 10000 }),
    },
  ];

  const vm = makeVm();
  await vm.refreshData();
  vm.clearCountdown();

  // Tab badges: unpaid -> warn dot, pending-use -> ready dot, others -> muted count
  assert.strictEqual(vm.navList[0].badgeClass, 'tab-count-muted');
  assert.strictEqual(vm.navList[0].badgeText, '5');
  assert.strictEqual(vm.navList[1].badgeClass, 'tab-dot warn');
  assert.strictEqual(vm.navList[1].badgeText, '2');
  assert.strictEqual(vm.navList[2].badgeClass, 'tab-dot ready');
  assert.strictEqual(vm.navList[2].badgeText, '1');
  assert.strictEqual(vm.navList[3].badgeClass, 'tab-count-muted');
  assert.strictEqual(vm.navList[3].badgeText, '1');
  assert.strictEqual(vm.navList[4].badgeClass, 'tab-count-muted');
  assert.strictEqual(vm.navList[4].badgeText, '1');

  // Unpaid banner only on 全部 tab when unpaidCount > 0
  assert.strictEqual(vm.unpaidCount, 2);
  assert.strictEqual(vm.showUnpaidBanner, true);
  vm.tabClick(1);
  assert.strictEqual(vm.showUnpaidBanner, false);
  vm.tabClick(0);
  assert.strictEqual(vm.showUnpaidBanner, true);

  // Card semantic classes & type badge classes
  const byNo = no => vm.navList[0].orderList.find(o => o.order_number === no);
  assert(byNo('ORD_UNPAID_ROOM').cardClass.includes('card-pending'));
  assert.strictEqual(byNo('ORD_UNPAID_ROOM').typeBadgeClass, 'order-icon type-room');
  assert.strictEqual(byNo('ORD_UNPAID_ROOM').isExpiredUnpaid, false);
  assert.strictEqual(byNo('ORD_UNPAID_TKT').isExpiredUnpaid, true);
  assert.strictEqual(byNo('ORD_UNPAID_TKT').countdownText, '已超时');
  assert.strictEqual(byNo('ORD_UNPAID_TKT').typeBadgeClass, 'order-icon type-perler');
  assert(byNo('ORD_READY_TKT').cardClass.includes('card-ready'));
  assert.strictEqual(byNo('ORD_READY_TKT').typeBadgeClass, 'order-icon type-ticket');
  assert.strictEqual(byNo('ORD_READY_TKT').canShowVerifyCode, true);
  assert.strictEqual(byNo('ORD_DONE_CARD').cardClass, 'order-card');
  assert.strictEqual(byNo('ORD_DONE_CARD').typeBadgeClass, 'order-icon type-card');
  assert(byNo('ORD_CANCELLED').cardClass.includes('card-muted'));
  assert.strictEqual(byNo('ORD_CANCELLED').typeBadgeClass, 'order-icon type-recharge');

  // 3. Type filter bar: shown for >=2 types, filters accurately, resets on tab switch
  assert(vm.typeFilterOptions.length > 2, 'All tab with multiple types must expose filter pills');
  vm.selectTypeFilter('ticket');
  assert.strictEqual(vm.currentOrders.length, 2);
  assert(vm.currentOrders.every(o => o.order_type === 6));
  assert(vm.typeFilterOptions.find(o => o.key === 'ticket').className.includes('active'));

  // Switch to 待使用 (only 1 type -> filter bar hidden and filter reset to all)
  vm.tabClick(2);
  assert.strictEqual(vm.activeTypeFilter, 'all');
  assert.strictEqual(vm.typeFilterOptions.length, 2, 'Single-type tab must hide filter bar (length <= 2)');
  assert.strictEqual(vm.currentOrders.length, 1);

  // 4. Cancelling the last order of a filtered type auto-resets filter instead of stranding user
  vm.tabClick(1); // 待付款 has 1 room + 1 ticket
  assert.strictEqual(vm.typeFilterOptions.length, 3);
  vm.selectTypeFilter('room');
  assert.strictEqual(vm.currentOrders.length, 1);
  const unpaidRoom = vm.currentOrders[0];
  vm.cancelOrder(unpaidRoom);
  await flush();
  assert.strictEqual(vm.activeTypeFilter, 'all', 'Cancelling last item in filtered type must reset filter to all');
  assert.strictEqual(vm.currentOrders.length, 1, 'Remaining unpaid ticket order must stay visible');
  assert.strictEqual(vm.currentOrders[0].order_number, 'ORD_UNPAID_TKT');

  // 5. Pull-to-refresh uses silent mode (no blocking loading toast) and resets refreshing flag
  loadingCalls = 0;
  hideLoadingCalls = 0;
  orderListCalls = 0;
  await vm.onPullRefresh();
  vm.clearCountdown();
  assert.strictEqual(orderListCalls, 1, 'onPullRefresh must reload orders');
  assert.strictEqual(loadingCalls, 0, 'onPullRefresh must not show blocking uni.showLoading');
  assert.strictEqual(vm.refreshing, false, 'onPullRefresh must reset refreshing=false');

  // Guest pull-to-refresh is a no-op
  orderListCalls = 0;
  const guestVm = makeVm({ hasLogin: false });
  await guestVm.onPullRefresh();
  assert.strictEqual(orderListCalls, 0);
  assert.strictEqual(guestVm.refreshing, false);
  assert.strictEqual(guestVm.showUnpaidBanner, false);

  // 6. Theme class binding
  assert.strictEqual(vm.pageThemeClass, 'page-wrapper');
  vm.siteTheme = { rootClass: 'theme-new-year' };
  assert.strictEqual(vm.pageThemeClass, 'page-wrapper theme-new-year');

  // 7. 99+ badge cap
  vm.navList[1].count = 120;
  vm.syncTabVisuals();
  assert.strictEqual(vm.navList[1].badgeText, '99+');

  // 8. utils/auth.js forwards tab / type_group / summary_only / include_counts / offset / limit
  const authRequests = [];
  const authCode = fs.readFileSync(path.join(root, 'utils/auth.js'), 'utf8')
    .replace(/^\s*import[\s\S]*?from\s+['"][^'"]+['"];?[ \t]*(?:\r?\n|$)/gm, '')
    .replace('export default', 'return');
  const AUTH_REAL = new Function('uni', 'require', authCode)(
    {
      request: opts => {
        authRequests.push(opts.url);
        opts.success({ statusCode: 200, data: { _status: 0, data: {} } });
      },
      getStorageSync: () => '',
      setStorageSync: () => {},
      removeStorageSync: () => {},
    },
    () => ({ getPlatform: () => 'weixin' })
  );
  await AUTH_REAL.getOrderList(-1, 'tok-1', { summary_only: 1 });
  assert(authRequests[0].endsWith('/users/orders/?summary_only=1'), 'summary_only query must be serialized');
  await AUTH_REAL.getOrderList(-1, 'tok-1', {
    tab: 'pending_use', type_group: 'ticket', offset: 20, limit: 20, include_counts: 0,
  });
  assert(authRequests[1].includes('tab=pending_use'));
  assert(authRequests[1].includes('type_group=ticket'));
  assert(authRequests[1].includes('offset=20'));
  assert(authRequests[1].includes('limit=20'));
  assert(authRequests[1].includes('include_counts=0'));

  // 9. pages/user/user.vue loadOrderCounts uses summary_only=1 and falls back cleanly on legacy payload
  const userSrc = fs.readFileSync(path.join(root, 'pages/user/user.vue'), 'utf8');
  const userScript = userSrc.match(/<script>([\s\S]*?)<\/script>/)[1]
    .replace(/^\s*import[\s\S]*?from\s+['"][^'"]+['"];?[ \t]*(?:\r?\n|$)/gm, '')
    .replace('export default', 'return');
  const userOrderCalls = [];
  let userOrderResponse = { _status: 0, data: { tab_counts: { all: 12, unpaid: 3, pending_use: 4, finished: 5, invalid: 0 } } };
  const userComp = new Function(
    'uni', 'AUTH', 'MALL_NAV', 'PLATFORM', 'THEME', 'FestivalDecor', 'mapState', 'mapActions', 'mapMutations',
    userScript
  )(
    uni,
    {
      getOrderList: (status, token, extra) => {
        userOrderCalls.push({ status, token, extra });
        return Promise.resolve(userOrderResponse);
      },
      parseAvatarUrl: v => v || '',
      trackEvent: () => Promise.resolve(),
    },
    { openCardMall: () => {} },
    { getSystemInfo: () => ({ pixelRatio: 2 }) },
    { applyChromeTheme: () => {} },
    {}, () => ({}), () => ({}), () => ({})
  );
  const uvm = Object.assign(userComp.data(), userComp.methods, { hasLogin: true, token: 'tok-1' });
  await uvm.loadOrderCounts();
  assert.deepStrictEqual(userOrderCalls[0].extra, { summary_only: 1 });
  assert.strictEqual(uvm.orderCounts.waitPay, 3);
  assert.strictEqual(uvm.orderCounts.waitUse, 4);

  // Legacy backend fallback (no tab_counts, returns orders array)
  userOrderResponse = {
    _status: 0,
    data: {
      orders: [
        { order_status: 0, order_type: 1 },
        { order_status: 1, order_type: 6, expire_at: nowSec + 3600 },
      ],
    },
  };
  await uvm.loadOrderCounts();
  assert.strictEqual(uvm.orderCounts.waitPay, 1);
  assert.strictEqual(uvm.orderCounts.waitUse, 1);

  // 10. Server-paginated mode in pages/order/order.vue: pagination, loadMore, server type filter,
  //     deep-link direct fetch, zero redundant room list calls, server perler eligibility & countdown on 全部 tab
  const pagCalls = [];
  let roomListCalls = 0;
  let pagHandler = () => Promise.resolve({ data: { orders: [], has_more: false } });
  const pagSfc = loadSfc('pages/order/order.vue', {
    uni,
    AUTH: {
      getRoomDataList: () => { roomListCalls++; return Promise.resolve({ data: { rooms: [] } }); },
      getOrderList: (status, token, extra) => {
        pagCalls.push(Object.assign({ status }, extra || {}));
        return pagHandler(extra || {});
      },
      cancelOrder: () => Promise.resolve({ _status: 0 }),
      deleteOrder: () => Promise.resolve({ _status: 0 }),
      refundOrder: () => Promise.resolve({ _status: 0, data: { refund_status: 'SUCCESS' } }),
      trackEvent: () => Promise.resolve(),
    },
    OFFPEAK, SUBSCRIPTION, GOODS_FULFILLMENT,
    formatDate: () => '2026-12-31',
    formatDateTime: () => '2026-12-28 15:00',
    mapState: () => ({}),
    mapActions: () => ({}),
  });
  const pvm = Object.assign(pagSfc.component.data(), pagSfc.component.methods, {
    hasLogin: true, token: 'tok-1', userInfo: { nickname: 'Tester' }, constance: { perler_upgrade_price: 3100 },
    siteTheme: null, getUserInfo: () => Promise.resolve(), loginAndRegister: () => Promise.resolve(), $forceUpdate: () => {},
  });
  Object.entries(pagSfc.component.computed).forEach(([k, fn]) => {
    Object.defineProperty(pvm, k, { configurable: true, get: () => fn.call(pvm) });
  });

  const makePagOrder = (no, type, status, extra = {}) => Object.assign({
    object_id: 'id-' + no,
    order_number: no,
    order_type: type,
    order_status: status,
    pay_method: status === 0 ? 0 : 2,
    pay_amount: 5000,
    room_image: type === 1 ? '/media/rooms/r1.jpg' : undefined,
    room_name: type === 1 ? '任天堂大包厢' : undefined,
    perler_upgrade_remaining: 0,
    goods_info: JSON.stringify(type === 1
      ? { room_id: 'r1', date: '2099-12-31', time_list: [[14, 16]], user_count: 2 }
      : { ticket_count: 1, ticket_variant: 'hall' }),
  }, extra);

  pagHandler = params => {
    if (params.order_number === 'ORD_OLD_999') {
      return Promise.resolve({
        _status: 0,
        data: { orders: [makePagOrder('ORD_OLD_999', 2, 1)], total: 1, has_more: false, next_offset: 1 },
      });
    }
    if (params.tab === 'all' && params.type_group === 'ticket') {
      return Promise.resolve({
        _status: 0,
        data: {
          orders: [makePagOrder('ORD_TKT_ONLY', 6, 1, { verify_code: '998877', expire_at: nowSec + 3600 })],
          total: 1, has_more: false, next_offset: 1,
        },
      });
    }
    if (params.tab === 'all' && params.offset === 0) {
      return Promise.resolve({
        _status: 0,
        data: {
          orders: [
            makePagOrder('ORD_P1_UNPAID', 1, 0, { end_time: nowSec + 300 }),
            makePagOrder('ORD_P1_ROOM', 1, 1, { perler_upgrade_remaining: 2 }),
          ],
          total: 3, has_more: true, next_offset: 2,
          tab_counts: { all: 3, unpaid: 1, pending_use: 2, finished: 0, invalid: 0 },
          type_counts: { room: 2, ticket: 1 },
        },
      });
    }
    if (params.tab === 'all' && params.offset === 2) {
      return Promise.resolve({
        _status: 0,
        data: {
          orders: [
            makePagOrder('ORD_P1_ROOM', 1, 1, { perler_upgrade_remaining: 2 }), // duplicate skipped
            makePagOrder('ORD_P2_TKT', 6, 1, { verify_code: '112233', expire_at: nowSec + 3600 }),
          ],
          total: 3, has_more: false, next_offset: 3,
        },
      });
    }
    if (params.tab === 'pending_use') {
      return Promise.resolve({
        _status: 0,
        data: {
          orders: [makePagOrder('ORD_P1_ROOM', 1, 1, { perler_upgrade_remaining: 2 })],
          total: 1, has_more: false, next_offset: 1,
          tab_counts: { all: 3, unpaid: 1, pending_use: 1, finished: 0, invalid: 0 },
          type_counts: { room: 1 },
        },
      });
    }
    return Promise.resolve({ _status: 0, data: { orders: [], total: 0, has_more: false, next_offset: 0 } });
  };

  pagSfc.component.onLoad.call(pvm, { order_number: 'ORD_OLD_999' });
  await pvm.loadData();
  pvm.clearCountdown();

  assert.strictEqual(pvm.serverPaginated, true);
  assert.strictEqual(roomListCalls, 0, 'Must NOT call getRoomDataList when backend supplies room_image');
  assert.strictEqual(pagCalls[0].tab, 'all');
  assert.strictEqual(pagCalls[0].limit, 20);
  assert.strictEqual(pagCalls[0].include_counts, 1);
  // Deep-link order not in page 1 was fetched directly and highlighted at top
  assert.strictEqual(pagCalls[1].order_number, 'ORD_OLD_999');
  assert.strictEqual(pvm.navList[0].orderList[0].order_number, 'ORD_OLD_999');
  assert.strictEqual(pvm.navList[0].orderList[0].isHighlighted, true);
  assert.strictEqual(pvm.navList[0].orderList[0].expanded, true);
  // Server-authoritative perler eligibility + room_image + unpaid countdown on 全部 tab
  const p1Room = pvm.navList[0].orderList.find(o => o.order_number === 'ORD_P1_ROOM');
  assert.strictEqual(p1Room.canPerlerUpgrade, true);
  assert.strictEqual(p1Room.perlerUpgradeRemaining, 2);
  assert.strictEqual(p1Room.room.image1, '/media/rooms/r1.jpg');
  const p1Unpaid = pvm.navList[0].orderList.find(o => o.order_number === 'ORD_P1_UNPAID');
  assert(p1Unpaid.countdownText && p1Unpaid.countdownText.includes('剩余'), 'Unpaid countdown must run on 全部 tab');
  // Tab counts & full-tab type counts populated from server
  assert.strictEqual(pvm.navList[0].count, 3);
  assert.strictEqual(pvm.navList[1].count, 1);
  assert.strictEqual(pvm.navList[2].count, 2);
  assert.strictEqual(pvm.typeFilterOptions.length, 3); // 全部 3, 包厢 2, 门票 1
  assert.strictEqual(pvm.hasMore, true);

  // Server-side type filtering triggers when hasMore=true
  pvm.selectTypeFilter('ticket');
  await flush();
  assert.strictEqual(pagCalls[2].type_group, 'ticket');
  assert.strictEqual(pagCalls[2].include_counts, 0);
  assert.strictEqual(pvm.currentOrders.length, 1);
  assert.strictEqual(pvm.currentOrders[0].order_number, 'ORD_TKT_ONLY');

  // Switch back to all, then loadMore fetches offset=2 and deduplicates
  pvm.selectTypeFilter('all');
  await flush();
  assert.strictEqual(pvm.hasMore, true);
  pvm.loadMore();
  await flush();
  pvm.clearCountdown();
  assert.strictEqual(pvm.hasMore, false);
  assert.strictEqual(pvm.navList[0].orderList.length, 3); // deduplicated!

  // Now hasMore===false && loadedTypeGroup==='all' -> switching filter is 0-request instant local filter
  const callsBeforeLocalFilter = pagCalls.length;
  pvm.selectTypeFilter('ticket');
  assert.strictEqual(pagCalls.length, callsBeforeLocalFilter, 'Fully-loaded tab should filter locally without extra API calls');
  assert.strictEqual(pvm.currentOrders.length, 1);
  assert.strictEqual(pvm.currentOrders[0].order_number, 'ORD_P2_TKT');

  // Switching to unloaded tab lazy-loads pending_use from server
  pvm.tabClick(2);
  await flush();
  pvm.clearCountdown();
  assert.strictEqual(pagCalls[pagCalls.length - 1].tab, 'pending_use');
  assert.strictEqual(pvm.navList[2].loaded, true);

  // Cancel unpaid order in serverPaginated mode updates unpaid/invalid counts immediately
  pvm.tabClick(0);
  const unpaidItem = pvm.navList[0].orderList.find(o => o.order_number === 'ORD_P1_UNPAID');
  pvm.cancelOrder(unpaidItem);
  await flush();
  assert.strictEqual(pvm.navList[1].count, 0);
  assert.strictEqual(pvm.navList[4].count, 1);

  console.log('order_list_ui: ALL tab badges, unpaid banner, type filter, pagination, summary_only, pull-refresh, semantic cards & theme checks passed');
})();
