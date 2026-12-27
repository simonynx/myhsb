'use strict';
const assert = require('assert');
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const OFFPEAK = require(path.join(__dirname, 'offpeak_cjs.js'));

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
      token: 'tok-nye',
      userInfo: { object_id: 'u-1', points: 0, account_balance: 50000, nickname: '跨年玩家', member_level: 2, discount: 80 },
      constance: {},
      $set: (obj, k, v) => { obj[k] = v; },
      $nextTick: cb => cb(),
      $forceUpdate: () => {},
      $store: { state: { token: 'tok-nye', currentRoom: {}, currentSelectItem: {} }, commit: () => {}, dispatch: () => Promise.resolve() },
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

(async () => {
  const nyeSchedule = {
    date: '2026-12-31',
    is_special: true,
    special_name: '跨年夜延长营业',
    opening_hours_start: 10,
    opening_hours_end: 25,
    overnight_start_hour: 24,
    overnight_fee_per_person: 1500,
    overnight_fee_label: '跨夜费',
    note: '',
  };
  const nyeRoom = {
    object_id: 'room-nye-1',
    name: '电竞大包间',
    seats_count: 6,
    price_per_hour: 5000,
    price_per_person: 1000,
    opening_hours_start: 10,
    opening_hours_end: 25,
    offpeak_rules: [],
    day_schedule: nyeSchedule,
  };

  // 1. date.js generates 10:00~25:00 slots cleanly
  const dateUtil = loadNamedExports('components/utils/date.js', ['initTime']);
  const slots = dateUtil.initTime('10:00:00', '25:00:00', 1, true);
  assert.strictEqual(slots.length, 15);
  assert.deepStrictEqual(slots[13], { begin: '23:00', end: '24:00', disable: false });
  assert.deepStrictEqual(slots[14], { begin: '24:00', end: '25:00', disable: false });

  // 2. OFFPEAK formatting & overnight trigger boundaries
  assert.strictEqual(OFFPEAK.formatBusinessHour(24, true), '24:00');
  assert.strictEqual(OFFPEAK.formatBusinessHour(24, false), '次日00:00');
  assert.strictEqual(OFFPEAK.formatBusinessHour(25, true), '次日01:00');
  assert.strictEqual(OFFPEAK.formatCompactHour(24), '次00');
  assert.strictEqual(OFFPEAK.formatHourRange(22, 25), '22:00–次日01:00');

  const view21_23 = OFFPEAK.selectionView(nyeRoom, '2026-12-31', [
    ['2026-12-31 21:00:00', '2026-12-31 22:00:00'],
    ['2026-12-31 22:00:00', '2026-12-31 23:00:00'],
  ]);
  assert.strictEqual(view21_23.valid, true);
  assert.strictEqual(view21_23.overnight.slotTriggered, false);

  const view22_24 = OFFPEAK.selectionView(nyeRoom, '2026-12-31', [
    ['2026-12-31 22:00:00', '2026-12-31 23:00:00'],
    ['2026-12-31 23:00:00', '2026-12-31 24:00:00'],
  ]);
  assert.strictEqual(view22_24.valid, true);
  assert.strictEqual(view22_24.overnight.slotTriggered, true, 'Ending exactly at 00:00 must trigger overnight fee');

  const view22_25 = OFFPEAK.selectionView(nyeRoom, '2026-12-31', [
    ['2026-12-31 22:00:00', '2026-12-31 23:00:00'],
    ['2026-12-31 23:00:00', '2026-12-31 24:00:00'],
    ['2026-12-31 24:00:00', '2026-12-31 25:00:00'],
  ]);
  assert.strictEqual(view22_25.valid, true);
  assert.strictEqual(view22_25.hours, 3);
  assert.strictEqual(view22_25.label, '22:00–次日01:00 · 3小时');
  assert.strictEqual(view22_25.overnight.slotTriggered, true);

  // 3. createOrder.vue penny-exact parity with backend PricingEngine
  const COUPON = loadModule('utils/coupon.js');
  const SUBSCRIPTION = loadModule('utils/subscription.js', { formatDate: () => '2026-12-31' });
  const MALL_NAV = loadModule('utils/mallNavigation.js', { uni: { getStorageSync: () => null, removeStorageSync: () => {} } });
  let submittedParam = null;
  const uniStub = {
    showToast: () => {},
    showModal: () => {},
    navigateTo: () => {},
    redirectTo: () => {},
    showLoading: () => {},
    hideLoading: () => {},
    $on: () => {},
    $off: () => {},
  };
  const createOrderComp = loadModule('pages/order/createOrder.vue', {
    uni: uniStub,
    AUTH: {
      checkout: (tok, param) => {
        submittedParam = param;
        return Promise.resolve({ _status: 0, data: { order_number: 'NYE001', pay_amount: param.expected_amount } });
      },
      getMyCoupons: () => Promise.resolve({ _status: 0, data: [] }),
      getUserSubscriptions: () => Promise.resolve({ _status: 0, data: [] }),
      getRoomAddons: () => Promise.resolve({ _status: 0, data: [] }),
      getSubscriptionCards: () => Promise.resolve({ _status: 0, data: [] }),
    },
    COUPON, OFFPEAK, SUBSCRIPTION, MALL_NAV,
    mapState: () => ({}), mapActions: () => ({}),
  });
  const roomWithSelects = Object.assign({}, nyeRoom, {
    selects: [
      ['2026-12-31 22:00:00', '2026-12-31 23:00:00'],
      ['2026-12-31 23:00:00', '2026-12-31 24:00:00'],
      ['2026-12-31 24:00:00', '2026-12-31 25:00:00'],
    ],
  });
  const cvm = makeVm(createOrderComp, {
    $store: {
      state: { token: 'tok-nye', currentRoom: roomWithSelects, currentSelectItem: roomWithSelects },
      commit: () => {},
      dispatch: () => Promise.resolve(),
    },
  });
  createOrderComp.onLoad.call(cvm, {});
  cvm.numOfPeople = 3;
  cvm.selectedAddons = [{ object_id: 'add-1', name: '饮品', price: 2000 }];
  // Room 15000 + Entry 3000 = 18000 -> member 8折 saves 3600 -> 14400; + Addon 2000 + Overnight 4500 = 20900
  assert.strictEqual(cvm.selectedTimeSummary, '22:00-次日01:00 · 3小时');
  assert.strictEqual(cvm.overnightFeeFen, 4500);
  assert.strictEqual(cvm.memberDiscountAmountFen, 3600, 'Member discount must NOT discount overnight fee or addons');
  assert.strictEqual(cvm.finalPriceFen, 20900);
  await cvm.submitOrder();
  assert(submittedParam, 'submitOrder must post checkout payload');
  assert.deepStrictEqual(submittedParam.time_list, [[22, 23], [23, 24], [24, 25]]);
  assert.strictEqual(submittedParam.expected_amount, 20900);

  // 4. group/create.vue penny-exact parity with backend compute_group_cost & compute_group_initiator_discount
  const groupCreateComp = loadModule('pages/group/create.vue', {
    uni: uniStub,
    AUTH: {
      getRoomDetail: (tok, roomId, dateStr) => {
        assert.strictEqual(dateStr, '2026-12-31');
        return Promise.resolve({ _status: 0, data: nyeRoom });
      },
      getConstance: () => Promise.resolve({ _status: 0, data: { group_discount_percent: 90 } }),
      trackEvent: () => Promise.resolve(),
    },
    OFFPEAK,
    mapState: () => ({}),
  });
  const gvm = makeVm(groupCreateComp);
  gvm.roomId = nyeRoom.object_id;
  gvm.date = '2026-12-31';
  gvm.beginTime = '22:00';
  gvm.endTime = '25:00';
  gvm.maxMembers = 4;
  await gvm.loadCurrentPricing();
  assert.strictEqual(gvm.pricingReady, true);
  assert.strictEqual(gvm.displayTimeRange, '22:00 ~ 次日01:00');
  assert.strictEqual(gvm.baseCostFen, 23100);
  assert.strictEqual(gvm.memberPriceFen, 5775);
  assert.strictEqual(gvm.memberDiscountAmount, 854, 'Initiator member discount must exclude overnight fee');
  assert.strictEqual(gvm.actualInitiatorPaidFen, 4921);
  assert.strictEqual(gvm.pricingBill.overnightFen, 6000);

  // Post-midnight start 24:00~25:00 parses without NaN
  gvm.date = '2099-12-31';
  gvm.beginTime = '24:00';
  gvm.endTime = '25:00';
  assert.deepStrictEqual(gvm.selectedHours, [24, 25]);
  assert.strictEqual(gvm.displayTimeRange, '次日00:00 ~ 次日01:00');
  assert(gvm.maxExpireMs > 0, '24:00 beginTime must yield valid positive maxExpireMs for future date');

  // 5. payment.vue & order.vue overnight fee display & extended slot formatting
  const paymentComp = loadModule('pages/order/payment.vue', {
    uni: uniStub,
    AUTH: {}, COUPON, SUBSCRIPTION, MALL_NAV,
    PLATFORM: { getPlatform: () => 'weixin' },
    mapState: () => ({}), mapActions: () => ({}),
  });
  const pvm = makeVm(paymentComp, {
    order: {
      order_number: 'NYE001',
      order_type: 1,
      order_status: 0,
      pay_amount: 20900,
      goods_info: {
        goods_type: 1,
        snapshot: { name: '电竞大包间', price: 18000, overnight_fee: 4500, overnight_fee_label: '跨夜费', overnight_fee_people: 3 },
        context: { date: '2026-12-31', time_list: [[22, 25]], user_count: 3, overnight_fee: 4500, overnight_fee_people: 3, addons: [{ name: '饮品', price: 2000 }] },
        pricing: { base_amount: 18000, addons_total: 2000, overnight_fee: 4500, member_discount: 3600, final_amount: 20900 },
      },
    },
  });
  assert.strictEqual(pvm.orderOvernightFee, 4500);
  assert.strictEqual(pvm.orderOvernightFeeLabel, '跨夜费（3人）');
  assert.strictEqual(pvm.orderOvernightFeeText, '45.00');

  const GOODS_FULFILLMENT = loadModule('utils/goodsFulfillment.js');
  const orderComp = loadModule('pages/order/order.vue', {
    uni: uniStub,
    AUTH: {
      getRoomDataList: () => Promise.resolve({ _status: 0, data: { rooms: [nyeRoom] } }),
      getOrderList: () => Promise.resolve({
        _status: 0,
        data: {
          orders: [{
            object_id: 'o-nye-1', order_number: 'NYE001', order_type: 1, order_status: 1, pay_method: 2, pay_amount: 20900,
            goods_info: JSON.stringify({
              room_id: nyeRoom.object_id, date: '2026-12-31', time_list: [[22, 25]], user_count: 3,
              snapshot: { name: '电竞大包间', price: 18000, overnight_fee: 4500, overnight_fee_label: '跨夜费', overnight_fee_people: 3 },
              pricing: { base_amount: 18000, addons_total: 2000, overnight_fee: 4500, member_discount: 3600, final_amount: 20900 },
              addons: [{ name: '饮品', price: 2000 }],
            }),
          }],
        },
      }),
      trackEvent: () => Promise.resolve(),
    },
    OFFPEAK, SUBSCRIPTION, GOODS_FULFILLMENT,
    formatDate: () => '2026-12-31',
    formatDateTime: () => '2026-12-31 12:00',
    mapState: () => ({}), mapActions: () => ({}),
  });
  const ovm = makeVm(orderComp);
  await ovm.loadData();
  const nyeOrder = ovm.navList[0].orderList[0];
  assert.strictEqual(nyeOrder.formattedTimeSlots, '22:00 - 次日01:00');
  assert.strictEqual(nyeOrder.overnightFee, '45.00');
  assert.strictEqual(nyeOrder.overnightFeeLabel, '跨夜费（3人）');

  // 6. product.vue dynamically updates schedule when switching to Dec 31
  const ROOM_DESC = { parseContent: () => ({ sections: [], legacyHtml: '' }) };
  const productComp = loadModule('pages/product/product.vue', {
    uni: uniStub,
    AUTH: {
      getRoomAppointments: () => Promise.resolve({
        _status: 0,
        data: {
          time_list: { '[22,23]': true, '[23,24]': true, '[24,25]': true },
          day_schedule: nyeSchedule,
        },
      }),
      getRoomAddons: () => Promise.resolve({ _status: 0, data: [] }),
    },
    OFFPEAK, ROOM_DESC, times: {}, BookingPrice: {},
    mapState: () => ({}), mapActions: () => ({}),
  });
  const prvm = makeVm(productComp, {
    room: Object.assign({}, nyeRoom, { opening_hours_end: 24, day_schedule: null }),
    currentSelectDate: '2026-12-31',
  });
  await prvm._fetchDisableTimeSlot('2026-12-31');
  assert.strictEqual(prvm.room.opening_hours_end, 25);
  assert.strictEqual(prvm.currentEndTime, '25:00:00');
  assert.strictEqual(prvm.openHoursText, '10:00-次日01:00');
  assert.strictEqual(prvm.specialDayNotice.visible, true);

  // 7. Static WXML safety check across all modified .vue files
  const vueFiles = [
    'components/pretty-times/pretty-times.vue',
    'components/booking-price/booking-price.vue',
    'pages/tabBar/appoint/appoint.vue',
    'pages/product/product.vue',
    'pages/order/createOrder.vue',
    'pages/order/payment.vue',
    'pages/order/order.vue',
    'pages/group/create.vue',
    'pages/group/detail.vue',
    'pages/group/group.vue',
  ];
  for (const rel of vueFiles) {
    const src = fs.readFileSync(path.join(root, rel), 'utf8');
    const tplMatch = src.match(/<template>([\s\S]*?)<\/template>/);
    assert(tplMatch, 'Missing <template> in ' + rel);
    const tpl = tplMatch[1];
    assert(!/:\b(class|style)="[^"]*\([^)]*\)/.test(tpl), 'Function call in :class/:style in ' + rel);
    assert(!/\{\{[^}]*\{\s*\}[^}]*\}\}/.test(tpl), 'Object literal {} in interpolation in ' + rel);
  }

  console.log('special_business_days: ALL frontend overnight, extended-hour & WXML checks passed');
})().catch(err => {
  console.error(err);
  process.exit(1);
});
