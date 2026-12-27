const assert = require('assert');
const fs = require('fs');
const path = require('path');
const vm = require('vm');
function load(file, globals) {
  const context = Object.assign({ module: { exports: {} }, Date, Number }, globals);
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '../' + file), 'utf8')
    .replace(/^import .*$/mg, '').replace('export default', 'module.exports ='), context);
  return context.module.exports;
}
const COUPON = load('utils/coupon.js');
const SUBSCRIPTION = load('utils/subscription.js', { formatDate: () => '' });
const PRESENTATION = load('utils/subscriptionPresentation.js', { SUBSCRIPTION });
const LOYALTY = load('utils/loyaltyPresentation.js');
const actions = [];
const storage = {};
const uni = { navigateTo: value => actions.push(value.url), redirectTo: value => actions.push(value.url),
  switchTab: value => actions.push(value.url), showModal: value => actions.push(value), showToast: value => actions.push(value),
  getStorageSync: key => storage[key], setStorageSync: (key, value) => { storage[key] = value; },
  removeStorageSync: key => { delete storage[key]; } };
const MALL_NAV = load('utils/mallNavigation.js', { uni });
let subscriptions = () => Promise.resolve({ _status: 0, data: [] });
let goods = () => Promise.resolve({ _status: 0, data: { goods: [] } });
let coupons = () => Promise.resolve({ _status: 0, data: [] });
const AUTH = { getSubscriptionCards: () => subscriptions(), getGoodsList: () => goods(), getCouponList: () => coupons(), receiveCoupon: () => Promise.resolve({ _status: 0, data: {} }), trackEvent: () => Promise.resolve({}) };
const source = fs.readFileSync(path.join(__dirname, '../pages/voucher/voucher.vue'), 'utf8');
const context = { module: { exports: {} }, Date, Number, COUPON, SUBSCRIPTION, PRESENTATION, LOYALTY, MALL_NAV, AUTH, uni,
  THEME: { applyChromeTheme: () => {} }, FestivalDecor: {},
  mapState: () => ({}), mapActions: () => ({}) };
vm.runInNewContext(source.match(/<script>([\s\S]*?)<\/script>/)[1]
  .replace(/^import .*$/mg, '').replace('export default', 'module.exports ='), context);
const page = context.module.exports;
function instance() {
  const data = Object.assign(page.data(), { hasLogin: true, token: 'test-only', userInfo: { points: 0 } });
  Object.entries(page.methods).forEach(([name, method]) => { data[name] = method.bind(data); });
  Object.entries(page.computed).forEach(([name, getter]) => Object.defineProperty(data, name, { get: () => getter.call(data) }));
  return data;
}
const room = { object_id: 'r', name: '体验小时卡', target_type: 2, total_limit: 4, price: 12800, validity_days: 30,
  usage_rules: [{ slot: 'room_hours', max_per_order: 4 }] };
async function run() {
  const app = instance();
  assert.strictEqual(app.mainTabs, undefined);
  app.userInfo = { points: 200, member_level: 0 };
  assert.strictEqual(app.pointsSummary.valueText, '');
  // Welfare hub exposes direct claimable coupons + points progress + preview goods cleanly
  coupons = () => Promise.resolve({ _status: 0, data: [{ campaign_id: 'c1', object_id: 't1', name: '学生满减券', coupon_type: 'rebate', rules: { discount: 1000, min_amount: 5000 }, can_receive: true }] });
  goods = () => Promise.resolve({ _status: 0, data: { goods: [
    { object_id: 'g1', name: '加时1小时券', exchange_type: 2, goods_type: 4, points_price: 500, stock: 10, enabled: true, coupon_template_id: 'ct1' },
    { object_id: 'g2', name: '特调冰饮', exchange_type: 1, goods_type: 2, price: 1200, stock: 5, enabled: true },
  ] } });
  await app.loadAll();
  assert.strictEqual(app.claimableCoupons.length, 1);
  assert.strictEqual(app.previewPointsGoods.length, 1);
  assert.strictEqual(app.pointsProgress.showBar, true);
  assert(app.pointsProgress.statusText.includes('300'));
  assert(app.supplyPreviewText.includes('1 款'));
  goods = () => Promise.resolve({ _status: 0, data: { goods: [] } });
  coupons = () => Promise.resolve({ _status: 0, data: [] });
  app.goPoints(); assert.strictEqual(actions.pop(), '/pages/voucher/points');
  app.goSupply(); assert.strictEqual(actions.pop(), '/pages/voucher/supply?source=mall_secondary');
  assert.strictEqual(app.mainTab, 2);
  app.goClaim();
  assert.strictEqual(actions.pop(), '/pages/voucher/claim');
  const view = app.buildSubscriptionCardView(room);
  assert.strictEqual(view.limitText, '共4小时');
  assert(!view.sellingPoint.includes('3次'));
  assert.strictEqual(view.buyText, '查看详情');
  assert.strictEqual(view.detailsOpen, undefined);
  const combination = app.buildSubscriptionCardView(Object.assign({},room,{usage_rules:[{slot:'room_hours'},{slot:'self_entry_fee',max_per_order:1}]}));
  assert(combination.shortPolicy.includes('每单选一项'));
  assert(!combination.shortPolicy.includes('入场费另计'));
  subscriptions = () => Promise.reject(new Error('network'));
  await app.loadSubscriptionCards();
  assert.strictEqual(app.subscriptionsLoading, false);
  assert(app.subscriptionsError.includes('加载失败'));
  app.buyCard(view);
  assert.strictEqual(actions.length, 0);
  app.selectInitialTab();
  assert.strictEqual(app.mainTab, 2);
  subscriptions = () => Promise.resolve({ _status: 0, data: [room] });
  await app.loadSubscriptionCards();
  assert.strictEqual(app.subscriptionsError, '');
  assert.strictEqual(app.subscriptionTargetType, 2);
  assert.strictEqual(app.displaySubscriptionCards.length, 1);
  app.buyCard(view);
  assert.strictEqual(actions.pop(), '/pages/user/subscription/buy?card_id=r&source=voucher_mall&target_type=2');
  app.subscriptionTargetType = 1;
  await app.loadSubscriptionCards();
  assert.strictEqual(app.subscriptionTargetType, 2);
  MALL_NAV.openCardMall({ source: 'room_checkout', targetType: 2, amount: 60, returnToCheckout: true,
    returnUrl: '/pages/order/createOrder', returnDraft: { numOfPeople: 3 } });
  actions.pop();
  app.applyInitialTab();
  assert.strictEqual(app.checkoutContextVisible, true);
  assert.strictEqual(app.subscriptionTargetType, 2);
  app.buyCard(view);
  const checkoutUrl = actions.pop();
  assert(checkoutUrl.includes('card_id=r&source=room_checkout'));
  assert(checkoutUrl.includes('return_to_checkout=1'));
  assert(checkoutUrl.includes('return_url=%2Fpages%2Forder%2FcreateOrder'));
  app.returnToCheckout();
  assert.strictEqual(actions.pop(), app.mallIntent.returnUrl);
  assert(app.mallIntent.returnUrl.includes('mall_return_id='));
  assert.strictEqual(MALL_NAV.takeCheckoutDraft('room_checkout', app.mallIntent.returnId).numOfPeople, 3);
  subscriptions = () => Promise.resolve({ _status: 0, data: [] });
  await app.loadSubscriptionCards();
  assert.strictEqual(app.subscriptionTargetType, 2);
  assert.strictEqual(app.displaySubscriptionCards.length, 0);
  assert.strictEqual(app.subscriptionsError, '');
  app.mallIntent = null;
  storage.voucherInitialTab = 'coupon';
  app.applyInitialTab();
  assert.strictEqual(app.mainTab, 2);
  assert.strictEqual(actions.pop(), '/pages/voucher/claim');
  assert.strictEqual(storage.voucherInitialTab, undefined);
  storage.voucherInitialTab = 'points';
  app.applyInitialTab();
  assert.strictEqual(actions.pop(), '/pages/voucher/points');
  storage.voucherInitialTab = 'shop';
  app.applyInitialTab();
  assert.strictEqual(actions.pop(), '/pages/voucher/supply?source=mall_secondary');
  app.selectInitialTab();
  assert.strictEqual(app.mainTab, 2);
  // Welfare goods/coupon failure must not break loadAll or cards
  goods = () => Promise.reject(new Error('non-blocking goods error'));
  coupons = () => Promise.reject(new Error('non-blocking coupon error'));
  await app.loadAll();
  assert.strictEqual(app.subscriptionsError, '');
  const resolvers = [];
  subscriptions = () => new Promise(resolve => resolvers.push(resolve));
  const first = app.loadSubscriptionCards();
  const second = app.loadSubscriptionCards();
  resolvers[1]({ _status: 0, data: [room] });
  await second;
  resolvers[0]({ _status: 0, data: [] });
  await first;
  assert.strictEqual(app.subscriptionCards.length, 1);
  const template = source.match(/<template>([\s\S]*?)<\/template>/)[1];
  assert(!/:(?:class|style)="[^"]*\w+\(/.test(template));
  assert(!/:class="[^"]*\{/.test(template));
  assert(!template.includes('mainTab === 0'));
  assert(!template.includes('sub-card-details'));
  assert(template.includes('v-if="subscriptionsLoading"'));
  assert(template.includes('v-else-if="subscriptionsError"'));
  assert(!template.includes('main-tabs'));
  assert(!template.includes('goods-grid'));
  assert(template.includes('loyalty-summary'));
  assert(!template.includes('loyalty-previews'));
  assert(!template.includes('pointsSummary.usageText'));
  assert(!template.includes('card.usageExample'));
  assert(!template.includes('card.restrictionText'));
  assert(view.shortPolicy.includes('房费'));
  assert(view.roomPolicy.includes('闲时默认不可抵'));
  console.log('Mall: card-focused layout, compact loyalty summary, separated supply/points and checkout return passed');
}
run().catch(error => { console.error(error); process.exitCode = 1; });
