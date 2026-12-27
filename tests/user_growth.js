const assert = require('assert');
const fs = require('fs');
const path = require('path');

const root = path.join(__dirname, '..');
const userSrc = fs.readFileSync(path.join(root, 'pages/user/user.vue'), 'utf8');
const userTemplate = userSrc.match(/<template>([\s\S]*?)<\/template>/)[1];
const userScript = userSrc.match(/<script>([\s\S]*?)<\/script>/)[1]
  .replace(/^\s*import[\s\S]*?from\s+['"][^'"]+['"];?[ \t]*(?:\r?\n|$)/gm, '')
  .replace('export default', 'return');

const toasts = [];
const clipboard = [];
const applyCalls = [];
const trackEvents = [];
const uni = {
  showToast: opts => toasts.push(opts),
  showModal: () => {},
  navigateTo: () => {},
  switchTab: () => {},
  setClipboardData: opts => { clipboard.push(opts.data); if (opts.success) opts.success(); },
};
let applyResult = { _status: 0, data: { invitee_points: 50, inviter_points: 100 } };
const AUTH = {
  parseAvatarUrl: v => v || '',
  trackEvent: ev => { trackEvents.push(ev); return Promise.resolve(); },
  applyInviteCode: (token, code) => { applyCalls.push({ token, code }); return Promise.resolve(applyResult); },
  checkIn: () => Promise.resolve({ _status: 0, data: { points_earned: 14 } }),
  checkInInfo: () => Promise.resolve({ _status: 0, data: {} }),
  inviteInfo: () => Promise.resolve({ _status: 0, data: {} }),
};

const comp = new Function(
  'uni', 'AUTH', 'MALL_NAV', 'PLATFORM', 'THEME', 'FestivalDecor', 'mapState', 'mapActions', 'mapMutations',
  userScript
)(uni, AUTH, { openCardMall: () => {} }, { getSystemInfo: () => ({ pixelRatio: 2 }) },
  { applyChromeTheme: () => {} }, {}, () => ({}), () => ({}), () => ({}));

function makeVm(overrides = {}) {
  const vm = Object.assign(comp.data(), comp.methods, {
    hasLogin: true,
    token: 'tok-1',
    userInfo: { object_id: 'abcdef12-3456-7890-abcd-ef1234567890', nickname: '小王', points: 240, account_balance: 5000 },
    getUserInfo: () => Promise.resolve(),
    loadInviteInfo: () => Promise.resolve(),
    loadCheckInInfo: () => Promise.resolve(),
    handleLogin: () => { vm._loginTriggered = true; },
  }, overrides);
  for (const [k, fn] of Object.entries(comp.computed)) {
    Object.defineProperty(vm, k, { configurable: true, get: () => fn.call(vm) });
  }
  return vm;
}

async function run() {
  // 1. 7-day check-in board shows exact points and milestone countdown (server week_preview & fallback)
  const vm = makeVm({
    checkInInfo: {
      checked_in_today: false,
      can_check_in: true,
      current_streak: 2,
      next_points: 64,
      next_milestone_bonus: 50,
      next_milestone: { days: 3, bonus_points: 50, days_left: 1 },
      week_preview: [
        { day: 1, points: 10, bonus_points: 0 },
        { day: 2, points: 12, bonus_points: 0 },
        { day: 3, points: 64, bonus_points: 50 },
        { day: 4, points: 16, bonus_points: 0 },
        { day: 5, points: 18, bonus_points: 0 },
        { day: 6, points: 20, bonus_points: 0 },
        { day: 7, points: 122, bonus_points: 100 },
      ],
    },
  });
  assert.strictEqual(vm.checkInMilestoneHint, '再签1天领 +50宝箱');
  assert.strictEqual(vm.checkInBoardSteps.length, 7);
  assert.strictEqual(vm.checkInBoardSteps[0].className.includes('done'), true);
  assert.strictEqual(vm.checkInBoardSteps[1].className.includes('done'), true);
  assert.strictEqual(vm.checkInBoardSteps[2].className.includes('current'), true);
  assert.strictEqual(vm.checkInBoardSteps[2].pointsText, '+64');
  assert.strictEqual(vm.checkInBoardSteps[6].pointsText, '+122');
  assert.strictEqual(vm.checkInBoardSteps[6].icon, '👑');
  assert(vm.checkInActionSub.includes('+50'));

  // 2. Invite rewards show concrete numbers, active coupon bonus, recent invitees & total earned
  vm.inviteInfo = {
    invite_code: 'MY8888',
    total_invites: 3,
    total_points_earned: 300,
    has_used_invite_code: false,
    invite_coupon_name: '满50减10元券',
    config: { inviter_points: 120, invitee_points: 60 },
    invites: [{ nickname: '小明', avatar: 'https://cdn.test/a.jpg' }],
  };
  assert.strictEqual(vm.inviterPoints, 120);
  assert.strictEqual(vm.inviteePoints, 60);
  assert.strictEqual(vm.inviteCouponName, '满50减10元券');
  assert.strictEqual(vm.inviteTotalCount, 3);
  assert.strictEqual(vm.inviteTotalPoints, 300);
  assert.strictEqual(vm.recentInvitees.length, 1);
  assert.strictEqual(vm.canBindInviteCode, true);

  // Share message includes concrete friend points
  const shareMsg = comp.onShareAppMessage.call(vm);
  assert(shareMsg.title.includes('+60 积分'));
  assert.strictEqual(shareMsg.path, '/pages/index/index?invite_code=MY8888');

  // 3. Bind-invite-code modal validation (rejects empty & own code, submits valid friend code)
  vm.openBindInviteModal();
  assert.strictEqual(vm.bindInviteVisible, true);
  vm.bindInviteCodeInput = 'my8888';
  await vm.submitBindInviteCode();
  assert.strictEqual(applyCalls.length, 0, 'must reject binding own invite code');

  vm.bindInviteCodeInput = 'fr9999';
  await vm.submitBindInviteCode();
  assert.strictEqual(applyCalls.length, 1);
  assert.strictEqual(applyCalls[0].code, 'FR9999');
  assert.strictEqual(vm.bindInviteVisible, false);

  // Already bound hides bind entry
  vm.inviteInfo.has_used_invite_code = true;
  assert.strictEqual(vm.canBindInviteCode, false);

  // Copy memberNo
  vm.copyMemberNo();
  assert.strictEqual(clipboard.pop(), 'ABCDEF12');

  // 4. Guest sees check-in & invite previews without auto-login
  const guest = makeVm({ hasLogin: false });
  assert.strictEqual(guest.checkInHeaderPillText, '天天白领积分');
  assert.strictEqual(guest.canBindInviteCode, false);
  assert.strictEqual(guest.checkInBoardSteps.length, 7);

  // 5. Layout hierarchy: check-in promoted above orders/rights; invite promoted above services
  assert(userTemplate.indexOf('checkin-section') < userTemplate.indexOf('rights-section'), 'check-in must appear above rights');
  assert(userTemplate.indexOf('invite-section') < userTemplate.indexOf('service-section'), 'invite must appear above services');
  assert(userTemplate.includes('checkin-week-track'), '7-day check-in board must render by default');
  assert(userTemplate.includes('invite-reward-pair'), 'invite must highlight concrete inviter/invitee rewards');
  assert(userTemplate.includes('invite-bind-entry'), 'invite must expose bind-code entry');
  assert(!userSrc.includes('\r'), 'user.vue must stay pure LF');
  assert(!/{{[^\n]*\{\s*\}/.test(userTemplate), 'user.vue WXML object literal check');
  assert(!/:(?:class|style)="[^"\n]*\w+\([^"\n]*\)/.test(userTemplate), 'user.vue WXML function call check');

  console.log('User growth (check-in board, invite conversion, bind-code modal & layout hierarchy) passed');
}

run().catch(err => { console.error(err); process.exitCode = 1; });
