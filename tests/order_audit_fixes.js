const assert = require('assert');
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');

function loadModule(relPath, bindings = {}) {
  let code = fs.readFileSync(path.join(root, relPath), 'utf8');
  if (relPath.endsWith('.vue')) {
    const match = code.match(/<script>([\s\S]*?)<\/script>/);
    assert(match, 'Missing <script> in ' + relPath);
    code = match[1];
  }
  code = code
    .replace(/^\s*import[\s\S]*?from\s+['"][^'"]+['"];?[ \t]*(?:\r?\n|$)/gm, '')
    .replace(/export\s+function\s+/g, 'function ')
    .replace('export default', 'return');
  return new Function(...Object.keys(bindings), code)(...Object.values(bindings));
}

function loadNamedExports(relPath, exportNames, bindings = {}) {
  let code = fs.readFileSync(path.join(root, relPath), 'utf8')
    .replace(/^\s*import[\s\S]*?from\s+['"][^'"]+['"];?[ \t]*(?:\r?\n|$)/gm, '')
    .replace(/export\s+function\s+/g, 'function ');
  code += '\nreturn { ' + exportNames.join(', ') + ' };';
  return new Function(...Object.keys(bindings), code)(...Object.values(bindings));
}

function makeVm(comp, overrides = {}) {
  const vm = Object.assign(
    typeof comp.data === 'function' ? comp.data() : {},
    comp.methods || {},
    {
      hasLogin: true,
      token: 'tok-audit',
      userInfo: { object_id: 'u-1', points: 500, account_balance: 10000, nickname: 'Tester', member_level: 3, discount: 90 },
      constance: {},
      getUserInfo: () => Promise.resolve(),
      loginAndRegister: () => Promise.resolve(),
      $nextTick: cb => cb(),
      $forceUpdate: () => {},
      $store: { state: { token: 'tok-audit', currentRoom: {}, currentSelectItem: {} }, commit: () => {}, dispatch: () => Promise.resolve() },
    },
    overrides
  );
  if (comp.computed) {
    Object.entries(comp.computed).forEach(([k, fn]) => {
      Object.defineProperty(vm, k, { configurable: true, get: () => fn.call(vm) });
    });
  }
  return vm;
}

const flush = () => new Promise(resolve => setImmediate(resolve));

(async () => {
  // 1. utils/coupon.js floor parity with backend PricingEngine._calc_coupon_discount
  const COUPON = loadModule('utils/coupon.js');
  assert.strictEqual(COUPON.calcCouponDiscount({ coupon_type: 'discount', discount_rate: 0.85, rules: { discount_rate: 85 } }, 3950), 592);
  assert.strictEqual(COUPON.calcCouponDiscount({ coupon_type: 'discount', rules: { discount_rate: 80 } }, 3999), 799);
  assert.strictEqual(COUPON.calcCouponDiscount({ coupon_type: 'rebate', discount: 1000 }, 600), 600);

  // 2. components/utils/date.js 24:00 slot + utils/offpeak.js + createOrder.vue
  const dateUtil = loadNamedExports('components/utils/date.js', ['initTime']);
  const slots = dateUtil.initTime('10:00:00', '24:00:00', 1, true);
  assert.strictEqual(slots.length, 14, '10:00~24:00 must generate 14 1-hour slots');
  assert.deepStrictEqual(slots[slots.length - 1], { begin: '23:00', end: '24:00', disable: false });

  const OFFPEAK = require(path.join(__dirname, 'offpeak_cjs.js'));
  const sampleRoom = { object_id: 'r1', name: 'A房', price_per_hour: 6000, price_per_person: 1000, seats_count: 6, offpeak_rules: [] };
  const lateView24 = OFFPEAK.selectionView(sampleRoom, '2026-12-28', [
    ['2026-12-28 22:00:00', '2026-12-28 23:00:00'],
    ['2026-12-28 23:00:00', '2026-12-28 24:00:00'],
  ]);
  assert.strictEqual(lateView24.valid, true);
  assert.strictEqual(lateView24.hours, 2);
  const lateView00 = OFFPEAK.selectionView(sampleRoom, '2026-12-28', [
    ['2026-12-28 23:00:00', '2026-12-28 00:00:00'],
  ]);
  assert.strictEqual(lateView00.valid, true);
  assert.strictEqual(lateView00.hours, 1);

  const SUBSCRIPTION = loadModule('utils/subscription.js', { formatDate: () => '2026-12-31' });
  const GOODS_FULFILLMENT = loadModule('utils/goodsFulfillment.js');
  const sharedLogs = { toasts: [], modals: [], redirects: [], navigates: [], commits: [], storage: new Map() };
  const resetLogs = () => {
    sharedLogs.toasts.length = 0;
    sharedLogs.modals.length = 0;
    sharedLogs.redirects.length = 0;
    sharedLogs.navigates.length = 0;
    sharedLogs.commits.length = 0;
    sharedLogs.storage.clear();
  };
  const uniMock = {
    getStorageSync: k => sharedLogs.storage.get(k),
    setStorageSync: (k, v) => sharedLogs.storage.set(k, v),
    removeStorageSync: k => sharedLogs.storage.delete(k),
    clearStorageSync: () => sharedLogs.storage.clear(),
    showLoading: () => {},
    hideLoading: () => {},
    showToast: opts => sharedLogs.toasts.push(opts),
    showModal: opts => {
      sharedLogs.modals.push(opts);
      if (opts && typeof opts.success === 'function') opts.success({ confirm: true, cancel: false });
    },
    redirectTo: opts => sharedLogs.redirects.push(opts),
    navigateTo: opts => sharedLogs.navigates.push(opts),
    reLaunch: opts => sharedLogs.redirects.push(opts),
    switchTab: opts => sharedLogs.navigates.push(opts),
    $on: () => {},
    $off: () => {},
    $emit: () => {},
  };

  // 3. utils/auth.js getOrderList query params, extractErrorMessage & 401 handler
  let lastRequest = null;
  let nextStatusCode = 200;
  let nextResponseData = { _status: 0, data: { orders: [] } };
  const authUni = Object.assign({}, uniMock, {
    request: opts => {
      lastRequest = opts;
      opts.success({ statusCode: nextStatusCode, data: nextResponseData });
    },
  });
  const AUTH = loadModule('utils/auth.js', {
    uni: authUni,
    require: () => ({ getPlatform: () => 'weixin' }),
  });
  await AUTH.getOrderList(-1, 'tok-1', { order_number: 'ORD123', limit: 20 });
  assert(lastRequest.url.includes('order_number=ORD123') && lastRequest.url.includes('limit=20'));
  assert.strictEqual(lastRequest.data, null, 'GET request should not duplicate query in body');
  assert.strictEqual(AUTH.extractErrorMessage({ data: { _reason: '余额不足' } }, '失败'), '余额不足');
  assert.strictEqual(AUTH.extractErrorMessage({ data: { detail: '认证失败' } }, '失败'), '认证失败');
  assert.strictEqual(AUTH.extractErrorMessage({ errMsg: 'request:fail timeout' }, '失败'), '请求超时，请检查网络后重试');
  let unauthorizedCalled = null;
  AUTH.setUnauthorizedHandler(info => { unauthorizedCalled = info; });
  nextStatusCode = 401;
  nextResponseData = { detail: 'Invalid token.' };
  await AUTH.getOrderList(-1, 'stale-tok').catch(() => {});
  assert.deepStrictEqual(unauthorizedCalled, { url: '/users/orders/', token: 'stale-tok', statusCode: 401 });
  AUTH.setUnauthorizedHandler(null);

  // 4. createOrder.vue chronological sort & 24:00 time_list
  resetLogs();
  let checkoutPayload = null;
  const createOrderComp = loadModule('pages/order/createOrder.vue', {
    uni: uniMock,
    AUTH: {
      getMyCoupons: () => Promise.resolve({ _status: 0, data: [] }),
      getUserSubscriptions: () => Promise.resolve({ _status: 0, data: [] }),
      getRoomAddons: () => Promise.resolve({ _status: 0, data: [] }),
      checkout: (tok, param) => { checkoutPayload = param; return Promise.resolve({ _status: 0, data: { order_number: 'ORD24', pay_amount: 14000 } }); },
      trackEvent: () => Promise.resolve(),
    },
    COUPON, OFFPEAK, SUBSCRIPTION,
    MALL_NAV: { takeCheckoutDraft: () => null, openCardMall: () => ({}) },
    mapState: () => ({}), mapActions: () => ({}),
  });
  const cvm = makeVm(createOrderComp, {
    $store: {
      state: {
        currentRoom: {},
        currentSelectItem: Object.assign({}, sampleRoom, {
          selects: [
            ['2026-12-28 23:00:00', '2026-12-28 00:00:00'],
            ['2026-12-28 22:00:00', '2026-12-28 23:00:00'],
          ],
        }),
      },
      dispatch: () => Promise.resolve(),
    },
  });
  createOrderComp.onLoad.call(cvm, {});
  assert.deepStrictEqual(cvm.selectTimes, ['22:00~23:00', '23:00~24:00']);
  assert.strictEqual(cvm.selectedTimeSummary, '22:00-24:00 · 2小时');
  await cvm.submitOrder();
  assert.deepStrictEqual(checkoutPayload.time_list, [[22, 23], [23, 24]]);

  // 5. ticket/buy.vue exact fen member discount parity + _amount_mismatch redirect + guest browse
  resetLogs();
  let ticketCheckoutResp = { _status: 0, data: { order_number: 'TKT1', pay_amount: 3420, _amount_mismatch: true, _expected_amount: 3421, _actual_amount: 3420 } };
  const ticketBuyComp = loadModule('pages/ticket/buy.vue', {
    uni: uniMock,
    AUTH: {
      getConstance: () => Promise.resolve({ _status: 0, data: { ticket_price_per_person: 3800, perler_day_price: 6900 } }),
      getMyCoupons: () => Promise.resolve({ _status: 0, data: [] }),
      getUserSubscriptions: () => Promise.resolve({ _status: 0, data: [] }),
      checkout: () => Promise.resolve(ticketCheckoutResp),
      trackEvent: () => Promise.resolve(),
    },
    COUPON, SUBSCRIPTION,
    MALL_NAV: { takeCheckoutDraft: () => null, openCardMall: () => ({}) },
    formatDate: () => '2026-12-31',
    mapState: () => ({}), mapActions: () => ({}),
  });
  const guestTicket = makeVm(ticketBuyComp, { hasLogin: false, token: '' });
  await ticketBuyComp.onLoad.call(guestTicket, {});
  assert.strictEqual(sharedLogs.modals.length, 0, 'guest browsing ticket/buy must not pop blocking login modal');

  const tvm = makeVm(ticketBuyComp, { hallPriceFen: 3800, perlerDayPriceFen: 6900, ticketCount: 1, ticketMode: 'hall', userInfo: { discount: 90, points: 0, account_balance: 0 } });
  assert.strictEqual(tvm.memberDiscountAmountFen, 380, '9折 on 3800 fen must be 380 fen (not 379)');
  tvm.ticketMode = 'perler_day';
  assert.strictEqual(tvm.memberDiscountAmountFen, 690, '9折 on 6900 fen must be 690 fen (not 689)');
  tvm.ticketMode = 'hall';
  tvm.userInfo = { discount: 80, points: 0, account_balance: 0 };
  assert.strictEqual(tvm.memberDiscountAmountFen, 760, '8折 on 3800 fen must be 760 fen (not 759)');
  tvm.couponManuallySelected = true;
  tvm.setTicketMode('perler_day');
  assert.strictEqual(tvm.couponManuallySelected, false, 'switching ticket mode resets manual coupon flag');

  resetLogs();
  await tvm.submitOrder();
  assert.strictEqual(sharedLogs.modals.length, 1);
  assert(sharedLogs.modals[0].content.includes('34.20'));
  assert.strictEqual(sharedLogs.redirects.length, 1, '_amount_mismatch must redirect to payment page instead of abandoning order');
  assert(sharedLogs.redirects[0].url.includes('parent_sn=TKT1'));

  // 6. payment.vue 0-yuan, partial locked balance, non-zero status guard, offline coupon lock, paying lock, goSuccess types
  resetLogs();
  let resolveReqPay;
  let payOrderRes = { _status: 0, data: { payment: { nonceStr: 'x' } } };
  const paymentComp = loadModule('pages/order/payment.vue', {
    uni: uniMock,
    AUTH: {
      getOrderList: () => Promise.resolve({ _status: 0, data: { orders: [] } }),
      getMyCoupons: () => Promise.resolve({ _status: 0, data: [] }),
      getCouponList: () => Promise.resolve({ _status: 0, data: [] }),
      platformPay: () => Promise.resolve(payOrderRes),
      accountPay: () => Promise.resolve({ _status: 0 }),
      updateOrderCoupon: () => Promise.resolve({ _status: 0, data: { pay_amount: 1000 } }),
    },
    COUPON, SUBSCRIPTION,
    PLATFORM: {
      getPlatform: () => 'weixin',
      requestPayment: () => new Promise(r => { resolveReqPay = r; }),
    },
    MALL_NAV: { resumeCheckout: () => false },
    mapState: () => ({}), mapActions: () => ({}),
  });
  const zeroVm = makeVm(paymentComp, {
    order: { object_id: 'z1', order_number: 'ORDZ', order_type: 1, order_status: 0, pay_amount: 0, goodsInfo: { pricing: { final_amount: 0 } } },
  });
  assert.strictEqual(zeroVm.orderTotalAmount, 0);
  assert.strictEqual(zeroVm.isZeroOrder, true);
  assert.strictEqual(zeroVm.bottomPaymentLabel, '0元确认');
  assert.strictEqual(zeroVm.payButtonText, '确认订单 ¥0.00');

  const lockedVm = makeVm(paymentComp, {
    order: {
      object_id: 'l1', order_number: 'ORDL', order_type: 4, order_status: 0, pay_amount: 8000, payment_started: true,
      goodsInfo: { use_balance: 3000, context: { balance_reserved: true, room_offpeak_blocks_coupon: true } },
    },
  });
  assert.strictEqual(lockedVm.channelPayAmount, 5000);
  assert.strictEqual(lockedVm.offlineBlocksCoupon, true);
  assert.strictEqual(lockedVm.offlinePricingLocked, true);
  assert.strictEqual(lockedVm.canEditOfflineCoupon, false);
  assert.strictEqual(lockedVm.canEditOfflinePoints, false);

  // Non-zero order_status guard onLoad
  resetLogs();
  const paidVm = makeVm(paymentComp);
  paymentComp.onLoad.call(paidVm, { data: encodeURIComponent(JSON.stringify({ object_id: 'p1', order_number: 'ORDP', order_type: 1, order_status: 1, pay_amount: 5000 })) });
  assert.strictEqual(sharedLogs.redirects.length, 1);
  assert(sharedLogs.redirects[0].url.includes('order_number=ORDP'));

  resetLogs();
  const timeoutVm = makeVm(paymentComp);
  paymentComp.onLoad.call(timeoutVm, { data: encodeURIComponent(JSON.stringify({ object_id: 't1', order_number: 'ORDT', order_type: 1, order_status: 9, pay_amount: 5000 })) });
  assert.strictEqual(timeoutVm.overtime, true);
  assert.strictEqual(sharedLogs.redirects.length, 0);

  // paying stays true while requestPayment is pending
  resetLogs();
  const payingVm = makeVm(paymentComp, {
    order: { object_id: 'pay1', order_number: 'ORDPAY', order_type: 2, order_status: 0, pay_amount: 20000, goodsInfo: { present_money: 2000, bonus_points: 100 } },
    useBalance: false,
  });
  payingVm.platformPay();
  await flush();
  assert.strictEqual(payingVm.paying, true, 'paying must stay true while PLATFORM.requestPayment is open');
  resolveReqPay();
  await flush();
  assert.strictEqual(payingVm.paying, false, 'paying must reset to false after requestPayment settles');
  assert.strictEqual(sharedLogs.redirects[0].url, '/pages/pay/success/success?amount=20000&id=pay1&type=recharge&present=2000&bonus=100');

  // 7. voucher/detail.vue _status check, object catch toast, balance pay_amount, local validity date, no voucherInitialTab leak
  resetLogs();
  let detailCheckoutFn = () => Promise.resolve({ _status: 500, _reason: '商品已下架' });
  const detailComp = loadModule('pages/voucher/detail.vue', {
    uni: uniMock,
    AUTH: {
      getGoodsList: () => Promise.resolve({ _status: 0, data: { goods: [] } }),
      checkout: (...args) => detailCheckoutFn(...args),
      trackEvent: () => Promise.resolve(),
    },
    GOODS_FULFILLMENT,
    mapState: () => ({}), mapActions: () => ({}),
  });
  const dvm = makeVm(detailComp, {
    goodsVerified: true,
    currentGoods: { object_id: 'g1', name: '奶茶', exchange_type: 1, price: 2000, stock: 5, can_use_balance: true },
    useBalance: true,
  });
  dvm.handleSubmit();
  await flush();
  assert.strictEqual(sharedLogs.redirects.length, 0);
  assert.strictEqual(sharedLogs.toasts[0].title, '商品已下架');

  resetLogs();
  detailCheckoutFn = () => Promise.reject({ statusCode: 400, data: { _reason: '库存不足' } });
  dvm.handleSubmit();
  await flush();
  assert.strictEqual(sharedLogs.toasts[0].title, '库存不足');

  resetLogs();
  detailCheckoutFn = () => Promise.resolve({ _status: 0, data: { object_id: 'ord-g1', order_status: 1, pay_amount: 1800 } });
  dvm.handleSubmit();
  await flush();
  assert.strictEqual(sharedLogs.redirects[0].url, '/pages/pay/success/success?amount=1800&id=ord-g1&type=voucher');

  const startLocal = dvm.parseValidityDate('2026-12-27', false);
  const endLocal = dvm.parseValidityDate('2026-12-27', true);
  assert.strictEqual(startLocal.getHours(), 0);
  assert.strictEqual(endLocal.getHours(), 23);
  assert.strictEqual(endLocal.getMinutes(), 59);
  dvm.goEarnPoints();
  assert.strictEqual(sharedLogs.storage.has('voucherInitialTab'), false, 'goEarnPoints must not set voucherInitialTab');

  // 8. order.vue group_shadow_order non-refundable, 24:00 slot parsing, decoupled room failure, price rows, goPay navigateTo
  resetLogs();
  const orderComp = loadModule('pages/order/order.vue', {
    uni: uniMock,
    AUTH: {
      getRoomDataList: () => Promise.reject(new Error('rooms down')),
      getOrderList: () => Promise.resolve({
        _status: 0,
        data: {
          orders: [
            {
              object_id: 'sh1', order_number: 'ORD_SHADOW', order_type: 1, order_status: 1, pay_method: 2, pay_amount: 8000,
              goods_info: JSON.stringify({ room_id: 'r-missing', room_name: 'A房', date: '2099-12-31', time_list: [[22, 24]], user_count: 2, _original_amount: 10000, _member_discount: 2000, use_balance: 3000, context: { group_shadow_order: true } }),
            },
            {
              object_id: 'off1', order_number: 'ORD_OFF_MAN', order_type: 4, order_status: 1, pay_method: 2, pay_amount: 7000,
              goods_info: JSON.stringify({ _original_amount: 10000, _manual_discount: 1000, _member_discount: 2000, use_balance: 2000 }),
            },
            {
              object_id: 'tkt1', order_number: 'ORD_TKT_MEM', order_type: 6, order_status: 0, pay_method: 0, pay_amount: 3420, end_time: Math.floor(Date.now() / 1000) + 300,
              goods_info: JSON.stringify({ ticket_count: 1, ticket_price: 3800, _member_discount: 380 }),
            },
          ],
        },
      }),
      trackEvent: () => Promise.resolve(),
    },
    OFFPEAK, SUBSCRIPTION, GOODS_FULFILLMENT,
    formatDate: () => '2099-12-31',
    formatDateTime: () => '2026-12-27 12:00',
    mapState: () => ({}), mapActions: () => ({}),
  });
  const ovm = makeVm(orderComp);
  await ovm.loadData();
  const shadowOrder = ovm.navList[0].orderList.find(o => o.order_number === 'ORD_SHADOW');
  const offManOrder = ovm.navList[0].orderList.find(o => o.order_number === 'ORD_OFF_MAN');
  const tktMemOrder = ovm.navList[0].orderList.find(o => o.order_number === 'ORD_TKT_MEM');
  assert(shadowOrder, 'orders must still load when getRoomDataList rejects');
  assert.strictEqual(shadowOrder.refundable, false, 'group_shadow_order must not be refundable');
  assert.strictEqual(shadowOrder.summaryTitle, 'A房');
  assert.strictEqual(shadowOrder.balanceDeductText, '30.00');
  assert.strictEqual(shadowOrder.channelPayText, '50.00');
  assert.strictEqual(ovm.isPastAppointment(shadowOrder), false, '2099-12-31 24:00 must not be parsed as past/Invalid Date');
  assert.strictEqual(ovm.canShowSupplyEntry(shadowOrder), true);
  assert.strictEqual(offManOrder.manualDiscount, '10.00');
  assert.strictEqual(tktMemOrder.memberDiscount, '3.80');
  ovm.goPay(tktMemOrder);
  assert.strictEqual(sharedLogs.navigates[0].url, '/pages/order/payment?parent_sn=ORD_TKT_MEM&entry=2');
  ovm.clearCountdown();

  // 9. group/detail.vue payGroupOrder _status !== 0 guard
  resetLogs();
  let groupReqPayCalls = 0;
  const groupDetailComp = loadModule('pages/group/detail.vue', {
    uni: uniMock,
    AUTH: Object.assign({}, AUTH, {
      platformPay: () => Promise.resolve({ _status: 500, _reason: '订单已过期' }),
      trackEvent: () => Promise.resolve(),
    }),
    PLATFORM: { requestPayment: () => { groupReqPayCalls++; return Promise.resolve(); } },
    toTimestamp: () => Date.now() + 60000,
    mapState: () => ({}),
  });
  const gvm = makeVm(groupDetailComp, { actionLoading: true, groupId: 'grp-1' });
  gvm.payGroupOrder({ order_number: 'ORDG1' });
  await flush();
  assert.strictEqual(groupReqPayCalls, 0, 'payGroupOrder must not call requestPayment on _status !== 0');
  assert.strictEqual(gvm.actionLoading, false);
  assert.strictEqual(sharedLogs.toasts[0].title, '订单已过期');

  // 10. ticket/upgrade.vue _status !== 0 error toast & ticket/receive.vue onShow success preservation
  resetLogs();
  const upgradeComp = loadModule('pages/ticket/upgrade.vue', {
    uni: uniMock,
    AUTH: Object.assign({}, AUTH, {
      claimPerlerChannelUpgrade: () => Promise.resolve({ _status: 400, _reason: '升级码已被使用' }),
    }),
    PLATFORM: { getLaunchQuery: o => o },
    mapState: () => ({}), mapActions: () => ({}),
  });
  const uvm = makeVm(upgradeComp, { channelAuthorization: { session_number: 'S1' }, channelToken: 'ct-1' });
  await uvm.claimChannelUpgrade();
  assert.strictEqual(sharedLogs.toasts[0].title, '升级码已被使用');

  resetLogs();
  let previewCalls = 0;
  const receiveComp = loadModule('pages/ticket/receive.vue', {
    uni: uniMock,
    AUTH: {
      getTransferInfo: () => { previewCalls++; return Promise.resolve({ _status: 0, data: { status: 0 } }); },
      acceptTicketTransfer: () => Promise.resolve({ _status: 0 }),
      trackEvent: () => Promise.resolve(),
      parseAvatarUrl: a => a || '',
    },
    PLATFORM: { getLaunchQuery: o => o, getStatusBarHeight: () => 20 },
    mapState: () => ({}),
  });
  const rvm = makeVm(receiveComp);
  receiveComp.onLoad.call(rvm, { transfer_token: 'tr-1' });
  receiveComp.onShow.call(rvm);
  await flush();
  assert.strictEqual(rvm.claimStatus, 'success');
  assert.strictEqual(previewCalls, 1);
  receiveComp.onShow.call(rvm);
  await flush();
  assert.strictEqual(previewCalls, 1, 'onShow must not re-fetch and overwrite success state');
  assert.strictEqual(rvm.claimStatus, 'success');

  // 11. App.vue warm-start order_sn QR handling + dedupe, setting.vue logout store commit
  resetLogs();
  const appTimers = [];
  let appUnauthorizedCb = null;
  const appComp = loadModule('App.vue', {
    uni: uniMock,
    AUTH: {
      setUnauthorizedHandler: cb => { appUnauthorizedCb = cb; },
      trackEvent: () => Promise.resolve(),
    },
    THEME: { applyChromeTheme: () => {} },
    require: () => ({ getLaunchQuery: opts => (opts && opts.query) || {}, getPlatform: () => 'weixin' }),
    setTimeout: fn => appTimers.push(fn),
    mapActions: () => ({}), mapState: () => ({}),
  });
  const avm = makeVm(appComp, {
    getConstanceInfo: () => Promise.resolve(),
    $store: { state: { token: 'tok-live' }, commit: (...args) => sharedLogs.commits.push(args) },
  });
  appComp.onLaunch.call(avm, { query: {} });
  assert.strictEqual(typeof appUnauthorizedCb, 'function');
  appUnauthorizedCb({ token: 'tok-other', statusCode: 401 });
  assert.strictEqual(sharedLogs.commits.length, 0, '401 from stale token must not log out newer session');
  appUnauthorizedCb({ token: 'tok-live', statusCode: 401 });
  assert.deepStrictEqual(sharedLogs.commits[0], ['logout']);

  appTimers.length = 0;
  appComp.onShow.call(avm, { path: 'pages/index/index', query: { order_sn: 'ORD_QR_1' } });
  appComp.onShow.call(avm, { path: 'pages/index/index', query: { order_sn: 'ORD_QR_1' } });
  assert.strictEqual(appTimers.length, 1, 'duplicate warm-start QR within 1500ms must dedupe');
  appTimers[0]();
  assert.strictEqual(sharedLogs.navigates[0].url, '/pages/order/payment?parent_sn=ORD_QR_1');

  resetLogs();
  const settingComp = loadModule('pages/user/setting/setting.vue', {
    uni: uniMock, AUTH,
    mapState: () => ({}), mapActions: () => ({}), mapMutations: () => ({}),
  });
  const svm = makeVm(settingComp, {
    $store: { commit: (...args) => sharedLogs.commits.push(args) },
    setSubscribeAuthorized: () => {},
  });
  svm.syncFromUserInfo({ object_id: 'u-1', invite_code: 'MYCODE' });
  assert.strictEqual(svm.inviteCodeBound, false, 'own invite_code must not hide invite-code entry');
  svm.logout();
  assert.deepStrictEqual(sharedLogs.commits[0], ['logout']);

  // 12. appoint.vue & product.vue handleCreateGroup continuity + 24:00 handling
  for (const rel of ['pages/tabBar/appoint/appoint.vue', 'pages/product/product.vue']) {
    resetLogs();
    const comp = loadModule(rel, {
      uni: uniMock,
      AUTH: { trackEvent: () => Promise.resolve() },
      OFFPEAK,
      ROOM_DESC: { parseContent: () => ({ sections: [], legacyHtml: '' }) },
      times: {}, BookingPrice: {}, THEME: { applyChromeTheme: () => {} }, FestivalDecor: {},
      mapState: () => ({}), mapActions: () => ({}),
    });
    const roomObj = Object.assign({}, sampleRoom);
    let selection = [
      { item: ['2026-12-28 20:00:00', '2026-12-28 21:00:00'] },
      { item: ['2026-12-28 22:00:00', '2026-12-28 23:00:00'] },
    ];
    const bvm = makeVm(comp, {
      currentSelectItem: roomObj,
      room: roomObj,
      currentSelectDate: '2026-12-28',
      appointmentEntrySource: 'appoint_tab',
      $refs: { timesComponent: { getSelection: () => selection } },
    });
    bvm.handleCreateGroup();
    assert.strictEqual(sharedLogs.navigates.length, 0, rel + ': non-continuous group slots must be rejected');

    selection = [
      { item: ['2026-12-28 23:00:00', '2026-12-28 00:00:00'] },
      { item: ['2026-12-28 22:00:00', '2026-12-28 23:00:00'] },
    ];
    bvm.handleCreateGroup();
    assert.strictEqual(sharedLogs.navigates.length, 1, rel + ': sorted continuous slots up to 24:00 must proceed');
    assert(sharedLogs.navigates[0].url.includes('begin_time=22:00&end_time=24:00&duration=2'), rel + ': wrong URL ' + sharedLogs.navigates[0].url);
  }

  // 13. UI & Booking funnel enhancements: status bars, offpeak picker badges, appoint filter/promo pin, guest product preview, checkout steps
  const pagesJson = JSON.parse(fs.readFileSync(path.join(root, 'pages.json'), 'utf8'));
  for (const p of pagesJson.pages) {
    assert(fs.existsSync(path.join(root, p.path + '.vue')), 'registered page missing: ' + p.path);
  }
  const pageStyle = rel => pagesJson.pages.find(x => x.path === rel).style;
  assert.strictEqual(pageStyle('pages/tabBar/appoint/appoint').navigationBarTextStyle, 'black', 'appoint white header must use black status bar text');
  assert.strictEqual(pageStyle('pages/user/user').navigationBarTextStyle, 'black', 'user white header must use black status bar text');
  assert.strictEqual(pageStyle('pages/group/group').navigationBarBackgroundColor, '#2D8A74', 'group nav bg must match gaming mint header');
  assert.deepStrictEqual(pagesJson.tabBar.list.map(t => t.text), ['首页', '预约', '组局', '福利', '我的']);
  assert.strictEqual(pagesJson.tabBar.selectedColor, '#E05A36');
  const manifestRaw = fs.readFileSync(path.join(root, 'manifest.json'), 'utf8');
  assert(!manifestRaw.includes('演示定位能力'), 'manifest.json must not retain demo permission description');

  // pretty-times offpeakHours badge rendering
  const prettyComp = loadModule('components/pretty-times/pretty-times.vue', {
    initData: () => [], initTime: () => [], currentTime: () => ({ date: '2026-12-28', time: '09:00:00' }),
  });
  const ptVm = makeVm(prettyComp, {
    isQuantum: true, isMultiple: true, isSection: false, disableText: '已约满',
    offpeakHours: [14, 15],
    timeArr: [
      { begin: '14:00', end: '15:00', disable: false, isActive: false },
      { begin: '18:00', end: '19:00', disable: false, isActive: false },
      { begin: '15:00', end: '16:00', disable: true, isActive: false },
    ],
  });
  assert.strictEqual(ptVm.timeViews[0].isOffpeak, true);
  assert.strictEqual(ptVm.timeViews[0].statusLabel, '特惠可约');
  assert.strictEqual(ptVm.timeViews[1].isOffpeak, false);
  assert.strictEqual(ptVm.timeViews[1].statusLabel, '可约');
  assert.strictEqual(ptVm.timeViews[2].isOffpeak, false, 'disabled offpeak slot must not show offpeak promo');

  // appoint.vue filter tabs + device/scene filters + preferredRoomId promo pin
  const appointComp = loadModule('pages/tabBar/appoint/appoint.vue', {
    uni: uniMock, AUTH: {}, OFFPEAK, times: {}, BookingPrice: {}, THEME: { applyChromeTheme: () => {} }, FestivalDecor: {},
    mapState: () => ({}), mapActions: () => ({}),
  });
  const apVm = makeVm(appointComp, {
    preferredRoomId: 'r2',
    roomList: [
      { object_id: 'r1', name: 'PS5小窝', seats_count: 4, tags: 'PS5$安静', tagsArr: ['PS5', '安静'], isFullyBooked: true, offpeakDayText: false },
      { object_id: 'r2', name: 'Switch开黑房', seats_count: 6, tags: 'Switch$投影', tagsArr: ['Switch', '投影'], isFullyBooked: false, offpeakDayText: true },
      { object_id: 'r3', name: '漫咖包厢', seats_count: 4, tags: '漫画$空调', tagsArr: ['漫画', '空调'], isFullyBooked: false, offpeakDayText: false },
    ],
  });
  assert.strictEqual(apVm.visibleRoomList[0].object_id, 'r2', 'preferredRoomId must pin promo room first');
  assert.strictEqual(apVm.visibleRoomList[0].isPreferredPromo, true);
  assert.strictEqual(apVm.visibleRoomList[0].decoratedTags[0].className, 'tag gaming', 'console tags get RPG indigo accent');
  apVm.roomFilter = 'available';
  assert.strictEqual(apVm.visibleRoomList.length, 2);
  apVm.roomFilter = 'offpeak';
  assert.strictEqual(apVm.visibleRoomList.length, 1);
  apVm.roomFilter = 'console';
  assert.strictEqual(apVm.visibleRoomList.length, 2);
  apVm.roomFilter = 'party';
  assert.strictEqual(apVm.visibleRoomList.length, 1);
  assert.strictEqual(apVm.visibleRoomList[0].object_id, 'r2');

  // 14. Conversion funnel upgrades: ticket instant-save card offer, room hour card offer, payment deposit nudge & return
  const ticketComp = loadModule('pages/ticket/buy.vue', {
    uni: uniMock, AUTH, COUPON, SUBSCRIPTION,
    MALL_NAV: { openCardConfirm: (id, intent) => sharedLogs.navigates.push({ id, intent }), openCardMall: () => ({}), takeCheckoutDraft: () => null },
    mapState: () => ({}), mapActions: () => ({}),
  });
  const tvInstant = makeVm(ticketComp, {
    ticketMode: 'hall', ticketCount: 3, hallPriceFen: 3800,
    usableSubscriptions: [], selectedSubscription: null,
    recommendedHallCards: [{ object_id: 'hall-3', name: '3次同行卡', target_type: 1, total_limit: 3, price: 9900, can_purchase: true, usage_rules: [{ slot: 'ticket', max_per_order: 3 }] }],
  });
  assert(tvInstant.recommendedCardOffer && tvInstant.recommendedCardOffer.instant === true, '3 hall tickets (114) vs 99 card must trigger instant-save offer');
  assert(tvInstant.recommendedCardOffer.badgeText.includes('15'));
  resetLogs();
  tvInstant.goBuyRecommendedCard();
  assert.strictEqual(sharedLogs.navigates.length, 1);
  assert.strictEqual(sharedLogs.navigates[0].id, 'hall-3');

  // createOrder room card upsell + post-order recharge remaining balance
  const cvmUpsell = makeVm(createOrderComp, {
    currentProduct: { object_id: 'r-peak', name: '主机房', seats_count: 6, price_per_hour: 6000, price_per_person: 1000, selects: [['2026-12-27 14:00:00', '2026-12-27 16:00:00']] },
    currentSelectDate: '2026-12-27',
    selectTimes: ['14:00~16:00'],
    numOfPeople: 2, singlePersonPrice: 1000,
    userInfo: { account_balance: 0, points: 0, discount: 100 },
    rechargeTiers: [{ amount: 200, present: 20, bonus: 0 }],
    recommendedRoomCards: [{ object_id: 'rm-4', name: '4小时体验卡', target_type: 2, total_limit: 4, price: 12800, can_purchase: true, usage_rules: [{ slot: 'room_hours', max_per_order: 4 }] }],
  });
  assert(cvmUpsell.recommendedRoomCardOffer && cvmUpsell.recommendedRoomCardOffer.badgeText.includes('56'), 'room card cheaper than hourly rate must trigger upsell');
  assert(cvmUpsell.rechargeRecommendText.includes('充¥200送¥20'), 'createOrder recharge hint shows exact bonus and remaining balance');

  // payment.vue deposit conversion strip + deposit.vue fromPayment auto-return
  const payNudgeVm = makeVm(paymentComp, {
    order: { object_id: 'ord-nudge', order_number: 'ORD_NUDGE', order_type: 1, order_status: 0, pay_amount: 9000, goods_info: '{}' },
    userInfo: { account_balance: 0 },
    useBalance: false,
    rechargeTiers: [{ amount: 200, present: 20, bonus: 0 }],
  });
  assert(payNudgeVm.paymentDepositOffer, 'payment with >=50 yuan shortfall must render deposit nudge');
  assert.strictEqual(payNudgeVm.paymentDepositOffer.amount, 200);
  assert(payNudgeVm.paymentDepositOffer.subText.includes('130.00'), 'nudge computes exact remaining balance after order');

  const depositComp = loadModule('pages/user/deposit/deposit.vue', {
    uni: Object.assign({}, uniMock, { navigateBack: opts => sharedLogs.navigates.push({ back: true, opts }) }),
    AUTH: {}, PLATFORM: { getPlatform: () => 'weixin' },
    mapState: () => ({}), mapActions: () => ({}),
  });
  const depVm = makeVm(depositComp, { userInfo: { account_balance: 0 }, selectedAmount: 200, selectedTierPresent: 20, selectedTierBonus: 0 });
  depositComp.onLoad.call(depVm, { amount: '200', from: 'payment', order_amount: '9000' });
  assert.strictEqual(depVm.fromPayment, true);
  assert(depVm.paymentReturnTip.includes('130.00'));

  // product.vue allows guest time preview without blocking login modal
  resetLogs();
  const prodComp = loadModule('pages/product/product.vue', {
    uni: uniMock,
    AUTH: { getRoomAppointments: () => Promise.resolve({ data: { time_list: {} } }) },
    OFFPEAK, ROOM_DESC: {}, times: {}, BookingPrice: {},
    mapState: () => ({}), mapActions: () => ({}),
  });
  const prVm = makeVm(prodComp, {
    hasLogin: false,
    room: Object.assign({}, sampleRoom, { tagsArr: ['PS5', '空调'], opening_hours_start: 10, opening_hours_end: 12 }),
    availabilityByDate: { '2026-12-28': [] },
    currentSelectDate: '2026-12-28',
    $refs: {},
  });
  assert.strictEqual(prVm.decoratedTags[0].className, 'tag gaming', 'product detail highlights gaming tags in indigo');
  assert.strictEqual(prVm.decoratedTags[1].className, 'tag', 'product detail keeps regular tags neutral');
  assert.strictEqual(prVm.displaySlots[0].shortHour, '10', 'product detail slots expose unified 2-digit hour label');
  assert.strictEqual(prVm.policyExpanded, false, 'product detail policy starts collapsed');
  prVm.goToAppoint();
  assert.strictEqual(prVm.specClass, 'show', 'guest can preview time slots and pricing in product detail');
  assert.strictEqual(sharedLogs.modals.length, 0);

  // createOrder & payment step progress indicators
  assert.strictEqual(cvm.decPeopleBtnClass, 'stepper-btn');
  cvm.numOfPeople = 1;
  assert.strictEqual(cvm.decPeopleBtnClass, 'stepper-btn disabled');
  assert.strictEqual(zeroVm.showCheckoutSteps, true);
  assert.strictEqual(zeroVm.checkoutFirstStepLabel, '选时段');

  console.log('order_audit_fixes: ALL P0/P1/P2 audit regression checks passed');
})().catch(err => {
  console.error(err);
  process.exitCode = 1;
});
