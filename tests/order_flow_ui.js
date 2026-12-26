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

// Shared mocks
const logs = {
  toasts: [], modals: [], redirects: [], navigates: [], clipboard: [],
  userRefreshes: 0, accountPayCalls: 0, platformPayCalls: 0,
};
let nextModalConfirm = true;
let authHandlers = {};
const uni = {
  getStorageSync: () => 'tok-1',
  setStorageSync: () => {},
  removeStorageSync: () => {},
  showLoading: () => {},
  hideLoading: () => {},
  showToast: opts => logs.toasts.push(opts),
  showModal: opts => {
    logs.modals.push(opts);
    if (opts && typeof opts.success === 'function') {
      opts.success({ confirm: nextModalConfirm, cancel: !nextModalConfirm });
    }
  },
  redirectTo: opts => logs.redirects.push(opts),
  navigateTo: opts => logs.navigates.push(opts),
  switchTab: opts => logs.navigates.push(opts),
  setClipboardData: opts => {
    logs.clipboard.push(opts && opts.data);
    if (opts && typeof opts.success === 'function') opts.success();
  },
  $emit: () => {},
};
const AUTH = {
  accountPay: (...args) => { logs.accountPayCalls++; return authHandlers.accountPay(...args); },
  platformPay: (...args) => { logs.platformPayCalls++; return authHandlers.platformPay(...args); },
  checkout: (...args) => authHandlers.checkout(...args),
  getOrderList: (...args) => authHandlers.getOrderList(...args),
  getRoomList: (...args) => authHandlers.getRoomList(...args),
  getRoomDataList: (...args) => authHandlers.getRoomList(...args),
  cancelOrder: (...args) => authHandlers.cancelOrder(...args),
  deleteOrder: (...args) => authHandlers.deleteOrder(...args),
  refundOrder: (...args) => authHandlers.refundOrder(...args),
  getMyCoupons: () => Promise.resolve({ _status: 0, data: [] }),
  getCouponList: () => Promise.resolve({ _status: 0, data: [] }),
  getConstance: () => Promise.resolve({ _status: 0, data: {} }),
  trackEvent: () => Promise.resolve(),
};
const PLATFORM = {
  getPlatform: () => 'weixin',
  requestPayment: () => Promise.resolve(),
};

const couponCode = fs.readFileSync(path.join(root, 'utils/coupon.js'), 'utf8')
  .replace(/^\s*import .*$/mg, '').replace('export default', 'return');
const COUPON = new Function(couponCode)();
const subCode = fs.readFileSync(path.join(root, 'utils/subscription.js'), 'utf8')
  .replace(/^\s*import .*$/mg, '').replace('export default', 'return');
const SUBSCRIPTION = new Function('formatDate', subCode)(() => '2026-12-31');
const fulfillCode = fs.readFileSync(path.join(root, 'utils/goodsFulfillment.js'), 'utf8')
  .replace(/^export function /gm, 'function ').replace('export default', 'return');
const GOODS_FULFILLMENT = new Function(fulfillCode)();
const OFFPEAK = require(path.join(__dirname, 'offpeak_cjs.js'));

const commonBindings = {
  uni, AUTH, PLATFORM, COUPON, SUBSCRIPTION, GOODS_FULFILLMENT, OFFPEAK,
  MALL_NAV: { resumeCheckout: () => false, openCardMall: () => ({}), takeCheckoutDraft: () => null },
  formatDate: () => '2026-12-31',
  formatDateTime: () => '2026-12-26 14:00',
  mapState: () => ({}), mapActions: () => ({}), mapMutations: () => ({}),
};

const paymentSfc = loadSfc('pages/order/payment.vue', commonBindings);
const createOrderSfc = loadSfc('pages/order/createOrder.vue', commonBindings);
const ticketBuySfc = loadSfc('pages/ticket/buy.vue', commonBindings);
const orderSfc = loadSfc('pages/order/order.vue', commonBindings);

function makeVm(comp, overrides = {}) {
  const vm = Object.assign(comp.data(), comp.methods, {
    hasLogin: true,
    token: 'tok-1',
    userInfo: { points: 500, account_balance: 10000, nickname: 'Tester', member_level: 3 },
    getUserInfo: () => { logs.userRefreshes++; return Promise.resolve(); },
    loginAndRegister: () => Promise.resolve(),
    $nextTick: cb => cb(),
    $forceUpdate: () => {},
    $store: { commit: () => {}, dispatch: () => Promise.resolve() },
  }, overrides);
  if (comp.computed) {
    Object.entries(comp.computed).forEach(([k, fn]) => {
      Object.defineProperty(vm, k, { configurable: true, get: () => fn.call(vm) });
    });
  }
  return vm;
}

function resetLogs() {
  logs.toasts.length = 0;
  logs.modals.length = 0;
  logs.redirects.length = 0;
  logs.navigates.length = 0;
  logs.clipboard.length = 0;
  logs.userRefreshes = 0;
  logs.accountPayCalls = 0;
  logs.platformPayCalls = 0;
  nextModalConfirm = true;
  authHandlers = {};
}

(async () => {
  // ---- 1. pages.json unified light native nav bars ----
  const pagesJson = JSON.parse(fs.readFileSync(path.join(root, 'pages.json'), 'utf8'));
  const findPage = p => pagesJson.pages.find(x => x.path === p);
  assert.strictEqual(findPage('pages/order/payment').style.navigationBarBackgroundColor, '#FFFFFF');
  assert.strictEqual(findPage('pages/order/payment').style.navigationBarTextStyle, 'black');
  assert.strictEqual(findPage('pages/order/payment').style.navigationBarTitleText, '订单支付');
  assert.strictEqual(findPage('pages/pay/success/success').style.navigationBarBackgroundColor, '#FAF7F0');
  assert.strictEqual(findPage('pages/pay/success/success').style.navigationBarTextStyle, 'black');
  assert.strictEqual(findPage('pages/ticket/buy').style.navigationBarBackgroundColor, '#FFFFFF');
  assert.strictEqual(findPage('pages/ticket/buy').style.navigationBarTextStyle, 'black');

  // ---- 2. payment.vue error handling, overtime block, points blur & clean layout ----
  assert(!paymentSfc.template.includes('status-bar-placeholder'), 'payment.vue must not render duplicate status-bar-placeholder');
  assert(!paymentSfc.template.includes('class="nav-bar"'), 'payment.vue must not render duplicate custom nav-bar');
  assert(paymentSfc.style.includes('env(safe-area-inset-bottom)'), 'payment.vue bottom bar must include safe-area-inset-bottom');
  assert(paymentSfc.template.includes('duration_label'), 'payment.vue offline detail must support duration_label');

  // accountPay HTTP 200 with _status=500 must NOT succeed
  resetLogs();
  authHandlers.accountPay = () => Promise.resolve({ _status: 500, _reason: '余额不足，请先充值' });
  let pvm = makeVm(paymentSfc.component, {
    order: { object_id: 'oid1', order_number: 'ORD_ACC_FAIL', order_type: 1, pay_amount: 5000, goods_info: '{}' },
    useBalance: true,
    userInfo: { account_balance: 10000 },
  });
  pvm.doPay();
  await flush();
  assert.strictEqual(logs.accountPayCalls, 1, 'full-balance payment must call AUTH.accountPay');
  assert.strictEqual(logs.redirects.length, 0, 'accountPay _status=500 must not redirect to success');
  assert(logs.toasts.some(t => t.title.includes('余额不足')), 'accountPay must show backend _reason');

  // platformPay HTTP 200 with _status=500 must NOT succeed
  resetLogs();
  authHandlers.platformPay = () => Promise.resolve({ _status: 500, _reason: '渠道下单失败' });
  pvm = makeVm(paymentSfc.component, {
    order: { object_id: 'oid2', order_number: 'ORD_PLAT_FAIL', order_type: 1, pay_amount: 5000, goods_info: '{}' },
    useBalance: false,
    userInfo: { account_balance: 0 },
  });
  pvm.platformPay();
  await flush();
  assert.strictEqual(logs.redirects.length, 0, 'platformPay _status=500 must not redirect');
  assert(logs.toasts.some(t => t.title.includes('渠道下单失败')), 'platformPay must show backend _reason');

  // overtime=true blocks doPay
  resetLogs();
  pvm = makeVm(paymentSfc.component, {
    order: { object_id: 'oid3', order_number: 'ORD_TIMEOUT', order_type: 1, pay_amount: 5000, goods_info: '{}' },
    overtime: true,
  });
  pvm.doPay();
  await flush();
  assert.strictEqual(logs.accountPayCalls, 0);
  assert.strictEqual(logs.platformPayCalls, 0);
  assert(logs.toasts.some(t => t.title.includes('超时')));

  // onPointsInputBlur auto-applies changed integer points on pending offline order
  let applyCalls = [];
  pvm = makeVm(paymentSfc.component, {
    order: { object_id: 'oid4', order_number: 'ORD_PTS', order_type: 4, order_status: 0, pay_amount: 5000, goods_info: '{}' },
    userInfo: { points: 500, points_config: { points_step: 100, points_min_use: 100, points_max_use: 10000, points_to_fen: 1 } },
    pointsInput: '200',
    appliedPoints: 0,
    applyPoints: src => applyCalls.push(src),
  });
  pvm.onPointsInputBlur();
  assert.deepStrictEqual(applyCalls, ['offline_payment_blur']);
  // Does not fire when already applied
  applyCalls = [];
  pvm.order = {
    object_id: 'oid4', order_number: 'ORD_PTS', order_type: 4, order_status: 0,
    pay_amount: 4800, goods_info: JSON.stringify({ use_points: 200 }),
  };
  pvm.normalizeOrderGoodsInfo(pvm.order);
  pvm.onPointsInputBlur();
  assert.deepStrictEqual(applyCalls, []);

  // ---- 3. createOrder.vue _status check, _amount_mismatch modal, CRLF ----
  assert(createOrderSfc.raw.includes('\r\n'), 'createOrder.vue must keep CRLF line endings');
  resetLogs();
  authHandlers.checkout = () => Promise.resolve({ _status: 500, _reason: '时段已被预约' });
  let cvm = makeVm(createOrderSfc.component, {
    currentProduct: {
      object_id: 'room-1', name: '包厢A', seats_count: 6,
      price_per_hour: 5000, price_per_person: 1000,
      selects: [['2026-12-27 14:00:00', '2026-12-27 15:00:00']],
    },
    currentSelectDate: '2026-12-27',
    numOfPeople: 2,
  });
  await cvm.submitOrder();
  assert.strictEqual(logs.redirects.length, 0, 'createOrder _status=500 must not redirect');
  assert(logs.toasts.some(t => t.title.includes('时段已被预约')));

  resetLogs();
  authHandlers.checkout = () => Promise.resolve({
    _status: 0,
    data: {
      order_number: 'ORD_MISMATCH_1',
      pay_amount: 8800,
      _amount_mismatch: true,
      _expected_amount: 7000,
      _actual_amount: 8800,
    },
  });
  await cvm.submitOrder();
  assert.strictEqual(logs.modals.length, 1, 'createOrder _amount_mismatch must open confirmation modal');
  assert(logs.modals[0].content.includes('88.00'));
  assert.strictEqual(logs.redirects.length, 1);

  // ---- 4. ticket/buy.vue _status check, no status-bar-placeholder, LF ----
  assert(!ticketBuySfc.raw.includes('\r\n'), 'ticket/buy.vue must keep LF line endings');
  assert(!ticketBuySfc.template.includes('status-bar-placeholder'), 'ticket/buy.vue must not render status-bar-placeholder');
  resetLogs();
  authHandlers.checkout = () => Promise.resolve({ _status: 500, _reason: '门票已售罄' });
  let tvm = makeVm(ticketBuySfc.component, { ticketCount: 1, ticketMode: 'hall' });
  await tvm.submitOrder();
  assert.strictEqual(logs.redirects.length, 0);
  assert(logs.toasts.some(t => t.title.includes('门票已售罄')));

  // ---- 5. order.vue deep link, snapshot pricing, pay methods, cancel/delete/refund, verify code ----
  assert(!orderSfc.raw.includes('\r\n'), 'order.vue must keep LF line endings');
  resetLogs();
  const futureDate = '2099-12-31';
  const mockOrders = [
    {
      object_id: 'oid-appt',
      order_number: 'ORD_APPT_1',
      order_type: 1,
      order_status: 1,
      pay_method: 3, // Toutiao
      pay_amount: 8000,
      goods_info: JSON.stringify({
        room_id: 'room-1',
        date: futureDate,
        time_list: [[14, 16]],
        user_count: 2,
        _original_amount: 10000,
        _member_discount: 2000,
        use_balance: 3000,
      }),
    },
    {
      object_id: 'oid-offline',
      order_number: 'ORD_OFF_1',
      order_type: 4,
      order_status: 1,
      pay_method: 9, // OFFLINE_MAKEUP
      pay_amount: 5000,
      goods_info: JSON.stringify({
        duration: 30,
        duration_label: '30分钟',
        user_count: 2,
        use_balance: 2000,
      }),
    },
    {
      object_id: 'oid-recharge',
      order_number: 'ORD_REC_1',
      order_type: 2,
      order_status: 1,
      pay_method: 3, // Toutiao recharge
      pay_amount: 20000,
      goods_info: JSON.stringify({ amount: 20000, present_money: 2000 }),
    },
    {
      object_id: 'oid-unpaid',
      order_number: 'ORD_UNPAID_1',
      order_type: 6,
      order_status: 0,
      pay_method: 0,
      pay_amount: 3900,
      end_time: Math.floor(Date.now() / 1000) + 600,
      goods_info: JSON.stringify({ ticket_count: 1, ticket_variant: 'hall' }),
    },
    {
      object_id: 'oid-ticket',
      order_number: 'ORD_TICKET_1',
      order_type: 6,
      order_status: 1,
      pay_method: 4, // Subscription
      pay_amount: 0,
      verify_code: '886644',
      expire_at: Math.floor(Date.now() / 1000) + 86400,
      goods_info: JSON.stringify({ ticket_count: 1, ticket_variant: 'hall' }),
    },
  ];
  authHandlers.getOrderList = () => Promise.resolve({ _status: 0, data: { orders: mockOrders } });
  authHandlers.getRoomList = () => Promise.resolve({
    _status: 0,
    data: [{ object_id: 'room-1', name: '豪华包厢', price_per_hour: 99900, price_per_person: 99900 }],
  });

  const ovm = makeVm(orderSfc.component);
  orderSfc.component.onLoad.call(ovm, { order_number: 'ORD_APPT_1' });
  await ovm.loadData();

  const allOrders = ovm.navList[0].orderList;
  const apptOrder = allOrders.find(o => o.order_number === 'ORD_APPT_1');
  const offOrder = allOrders.find(o => o.order_number === 'ORD_OFF_1');
  const recOrder = allOrders.find(o => o.order_number === 'ORD_REC_1');
  const unpaidOrder = allOrders.find(o => o.order_number === 'ORD_UNPAID_1');
  const ticketOrder = allOrders.find(o => o.order_number === 'ORD_TICKET_1');

  // Deep link auto-expanded & highlighted
  assert.strictEqual(apptOrder.expanded, true);
  assert.strictEqual(apptOrder.isHighlighted, true);
  assert.strictEqual(ovm.tabCurrentIndex, 0);

  // Snapshot pricing used instead of live inflated room rate (99900)
  assert.strictEqual(apptOrder.roomPrice, '100.00');
  assert.strictEqual(apptOrder.memberDiscount, '20.00');

  // Pay methods (Toutiao, Subscription, Offline Makeup, Recharge via Toutiao)
  assert.strictEqual(apptOrder.payMethodText, '余额+抖音');
  assert.strictEqual(offOrder.payMethodText, '余额+线下补差');
  assert.strictEqual(offOrder.durationText, '30分钟');
  assert.strictEqual(recOrder.payMethodText, '抖音支付');
  assert.strictEqual(ticketOrder.payMethodText, '次卡抵扣');
  assert.strictEqual(ticketOrder.canShowVerifyCode, true);

  // Verify code modal & clipboard & review link
  ovm.copyOrderNumber('ORD_APPT_1');
  assert.deepStrictEqual(logs.clipboard, ['ORD_APPT_1']);
  ovm.openVerifyCodeModal(ticketOrder);
  assert.strictEqual(ovm.codeModalVisible, true);
  assert.strictEqual(ovm.codeModalOrder.verify_code, '886644');
  ovm.closeVerifyCodeModal();
  assert.strictEqual(ovm.codeModalVisible, false);
  ovm.goQuickReview(offOrder);
  assert.strictEqual(logs.navigates[logs.navigates.length - 1].url, '/pages/my/reviews?order_id=oid-offline');

  // Expired unpaid goPay refreshes instead of redirecting
  let refreshed = false;
  ovm.refreshData = () => { refreshed = true; };
  unpaidOrder.isExpiredUnpaid = true;
  ovm.goPay(unpaidOrder);
  assert.strictEqual(refreshed, true);
  assert.strictEqual(logs.redirects.length, 0);

  // cancelOrder rejects _status=500 without mutating state
  authHandlers.cancelOrder = () => Promise.resolve({ _status: 500, _reason: '订单已支付无法取消' });
  ovm.cancelOrder(unpaidOrder);
  await flush();
  assert.strictEqual(unpaidOrder.order_status, 0);
  assert.strictEqual(ovm.navList[1].orderList.length, 1);

  // cancelOrder succeeds -> updates status, deletable, moves from unpaid to invalid, syncs counts & refreshes user
  authHandlers.cancelOrder = () => Promise.resolve({ _status: 0 });
  ovm.cancelOrder(unpaidOrder);
  await flush();
  assert.strictEqual(unpaidOrder.order_status, 8);
  assert.strictEqual(unpaidOrder.deletable, true);
  assert.strictEqual(ovm.navList[1].orderList.length, 0);
  assert.strictEqual(ovm.navList[1].count, 0);
  assert(ovm.navList[4].orderList.some(o => o.order_number === 'ORD_UNPAID_1'));
  assert(logs.userRefreshes >= 1);

  // deleteOrder rejects _status=500 without deleting
  authHandlers.deleteOrder = () => Promise.resolve({ _status: 500, _reason: '状态不允许删除' });
  ovm.deleteOrder(unpaidOrder);
  await flush();
  assert(ovm.navList[0].orderList.some(o => o.order_number === 'ORD_UNPAID_1'));

  // deleteOrder succeeds -> removes from ALL tabs and syncs counts
  authHandlers.deleteOrder = () => Promise.resolve({ _status: 0 });
  ovm.deleteOrder(unpaidOrder);
  await flush();
  assert(!ovm.navList[0].orderList.some(o => o.order_number === 'ORD_UNPAID_1'));
  assert(!ovm.navList[4].orderList.some(o => o.order_number === 'ORD_UNPAID_1'));
  assert.strictEqual(ovm.navList[0].count, ovm.navList[0].orderList.length);

  // refundOrder succeeds -> clears refundable/canShowVerifyCode, moves out of pendingUse to invalid, refreshes user
  const prevRefreshes = logs.userRefreshes;
  authHandlers.refundOrder = () => Promise.resolve({
    _status: 0,
    data: { refund_status: 'PROCESSING', message: '退款申请已提交' },
  });
  ovm.refundOrder(ticketOrder);
  await flush();
  assert.strictEqual(ticketOrder.order_status, 10);
  assert.strictEqual(ticketOrder.refundable, false);
  assert.strictEqual(ticketOrder.canShowVerifyCode, false);
  assert(!ovm.navList[2].orderList.some(o => o.order_number === 'ORD_TICKET_1'));
  assert(ovm.navList[4].orderList.some(o => o.order_number === 'ORD_TICKET_1'));
  assert.strictEqual(ovm.navList[2].count, ovm.navList[2].orderList.length);
  assert.strictEqual(logs.userRefreshes, prevRefreshes + 1);
  ovm.clearCountdown();

  console.log('order_flow_ui: ALL order creation, payment, list & visual regression checks passed');
})().catch(err => {
  console.error(err);
  process.exitCode = 1;
});
