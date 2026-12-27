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

  console.log('order_list_ui: ALL tab badges, unpaid banner, type filter, pull-refresh, semantic cards & theme checks passed');
})();
