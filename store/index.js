import Vue from 'vue';
import Vuex from 'vuex';
import AUTH from '../utils/auth.js';
import PLATFORM from '../common/platform.js';
import THEME from '../utils/theme.js';

Vue.use(Vuex);

let constanceRequest = null;
const CONSTANCE_CACHE_MAX_AGE = 30 * 1000;

const store = new Vuex.Store({
  state: {
    hasLogin: false,
    userInfo: null,
    constance: null,
    constanceLoadedAt: 0,
    siteTheme: THEME.loadCachedTheme(),
    isUniverifyLogin: false,
    loginProvider: '',
    token: null,
    openid: null,
    // 订阅消息授权状态
    subscribeAuthorized: false,
    // 测试相关
    testvuex: false,
    colorIndex: 0,
    colorList: ['#FF0000', '#00FF00', '#0000FF'],
    noMatchLeftWindow: true,
    active: 'componentPage',
    leftWinActive: '/pages/component/view/view',
    activeOpen: '',
    menu: [],
    rechargeTiers: [],
    currentRoom: null,
    currentSelectItem: null,
    currentRoomAddons: [],

    univerifyErrorMsg: '',
    pending_invite_code: null,
  },

  mutations: {
    login(state, provider) {
      state.hasLogin = true;
      state.loginProvider = provider;
    },
    logout(state) {
      state.hasLogin = false;
      state.loginProvider = '';
      state.isUniverifyLogin = false;
      state.openid = null;
      state.token = null;
      state.userInfo = null;
      state.subscribeAuthorized = false;
      try { uni.removeStorageSync('token'); } catch(e) {}
    },
    setUserInfo(state, payload) {
      state.userInfo = payload;
      if (payload && payload.subscribe_authorized !== undefined) {
        state.subscribeAuthorized = !!payload.subscribe_authorized;
      }
    },
    setConstanceInfo(state, payload) {
      state.constance = payload;
      state.constanceLoadedAt = Date.now();
      const nextTheme = THEME.resolveThemeFromConstance(payload);
      state.siteTheme = nextTheme;
      THEME.saveCachedTheme(nextTheme);
      THEME.applyChromeTheme(nextTheme);
    },
    updateUserInfo(state, userInfo) {
      if (!state.userInfo) state.userInfo = {};
      if (userInfo.gender !== undefined) state.userInfo.gender = userInfo.gender;
      if (userInfo.birthday) state.userInfo.birthday = userInfo.birthday;
      if (userInfo.avatar) state.userInfo.avatar = userInfo.avatar;
      if (userInfo.nickname) state.userInfo.nickname = userInfo.nickname;
      if (userInfo.phone) state.userInfo.phone = userInfo.phone;
      if (userInfo.points !== undefined) state.userInfo.points = userInfo.points;
      if (userInfo.member_level !== undefined) state.userInfo.member_level = userInfo.member_level;
      if (userInfo.member_level_name) state.userInfo.member_level_name = userInfo.member_level_name;
      if (userInfo.discount !== undefined) state.userInfo.discount = userInfo.discount;
      if (userInfo.account_balance !== undefined) state.userInfo.account_balance = userInfo.account_balance;
      if (userInfo.total_consume !== undefined) state.userInfo.total_consume = userInfo.total_consume;
      if (userInfo.tags !== undefined) state.userInfo.tags = userInfo.tags;
      if (userInfo.subscribe_authorized !== undefined) state.userInfo.subscribe_authorized = userInfo.subscribe_authorized;
    },
    setOpenid(state, openid) {
      state.openid = openid;
    },
    setToken(state, token) {
      state.token = token;
      try { uni.setStorageSync('token', token); } catch(e) {}
    },
    setSubscribeAuthorized(state, authorized) {
      state.subscribeAuthorized = authorized;
    },
    setTestTrue(state) {
      state.testvuex = true;
    },
    setTestFalse(state) {
      state.testvuex = false;
    },
    setColorIndex(state, index) {
      state.colorIndex = index;
    },
    setMatchLeftWindow(state, matchLeftWindow) {
      state.noMatchLeftWindow = !matchLeftWindow;
    },
    setActive(state, tabPage) {
      state.active = tabPage;
    },
    setLeftWinActive(state, leftWinActive) {
      state.leftWinActive = leftWinActive;
    },
    setActiveOpen(state, activeOpen) {
      state.activeOpen = activeOpen;
    },
    setMenu(state, menu) {
      state.menu = menu;
    },
    setCurrentRoom(state, room) { state.currentRoom = room || null; },
    setCurrentSelectItem(state, item) { state.currentSelectItem = item || null; },
    setCurrentRoomAddons(state, list) { state.currentRoomAddons = list || []; },
    clearCurrentRoomAddons(state) { state.currentRoomAddons = []; },

    setRechargeTiers(state, list) { state.rechargeTiers = list; },
    setUniverifyLogin(state, payload) {
      typeof payload !== 'boolean' ? payload = !!payload : '';
      state.isUniverifyLogin = payload;
    },
    setUniverifyErrorMsg(state, payload = '') {
      state.univerifyErrorMsg = payload;
    },
    setPendingInviteCode(state, code) {
      state.pending_invite_code = code;
      try {
        if (code) {
          uni.setStorageSync('pending_invite_code', code);
        } else {
          uni.removeStorageSync('pending_invite_code');
        }
      } catch(e) {}
    }
  },

  getters: {
    currentColor(state) {
      return state.colorList[state.colorIndex];
    }
  },

  actions: {
    /**
     * 微信小程序登录（修复版）
     * 使用微信原生登录 + 后端验证
     */
    getRechargeTiers({ commit }) { return AUTH.getRechargeTiers().then(res => { if (res._status === 0) { commit('setRechargeTiers', res.data || []); return Promise.resolve(res.data || []); } return Promise.reject(res._reason); }); },
    loginAndRegister: async function({ commit, state, dispatch }) {
      try {
        // Step 1: 平台登录获取 code
        const loginRes = await AUTH.platformLogin();
        const code = loginRes.code;
        const anonymous_code = loginRes.anonymous_code;
        const platform = loginRes.platform || 'weixin';
        console.log('平台登录 code:', code, 'platform:', platform);

        // Step 2: 发送给后端验证，获取 token 和 openid
        if (!state.pending_invite_code) {
          try {
            const storedInviteCode = uni.getStorageSync('pending_invite_code');
            if (storedInviteCode) commit('setPendingInviteCode', storedInviteCode);
          } catch(e) {}
        }
        const res = await AUTH.univerifyLoginPlatform(code, state.pending_invite_code || null, platform);
        console.log('后端登录响应:', res);

        if (res._status === 10000) {
          uni.showModal({
            title: '提示',
            content: res._reason || '需要注册',
            showCancel: false
          });
          return Promise.reject(res._reason);
        }

        if (res._status !== 0) {
          uni.showModal({
            title: '无法登录',
            content: res._reason || '登录失败',
            showCancel: false
          });
          return Promise.reject(res._reason);
        }

        // Step 3: 检测是否新用户，保存 token 和邀请码
        commit('login', platform);
        commit('setUniverifyLogin', true);
        commit('setToken', res.data.token);
        // 兼容微信和抖音的 openid 字段
        var openid = res.data.user && (res.data.user.weixin_openid || res.data.user.toutiao_openid || '');
        commit('setOpenid', openid);

        // Step 4: 获取用户信息和配置
        await Promise.all([
          dispatch('getUserInfo'),
          dispatch('getConstanceInfo')
        ]);

        // Step 5: 如果是新用户，跳转到欢迎页
        if (res.data.is_new_user) {
          commit('setPendingInviteCode', state.pending_invite_code || res.data.invite_code || null);
          uni.navigateTo({ url: '/pages/user/welcome/welcome' });
          return state.openid;
        }

        return state.openid;

      } catch (error) {
        console.error('登录失败:', error);
        uni.showModal({
          title: '登录失败',
          content: error || '请检查网络后重试',
          showCancel: false
        });
        return Promise.reject(error);
      }
    },

    /**
     * 请求订阅消息权限（预约成功通知）
     */
    requestSubscribeMessage: async function({ commit, state, dispatch }, options) {
      options = options || {};
      try {
        const authorized = await AUTH.requestSubscribeMessage();
        var canPersist = !!(state.token && state.userInfo && state.userInfo.object_id);
        if (authorized) {
          commit('setSubscribeAuthorized', true);
          commit('updateUserInfo', { subscribe_authorized: true });
        } else if (!state.subscribeAuthorized) {
          commit('setSubscribeAuthorized', false);
          commit('updateUserInfo', { subscribe_authorized: false });
        }
        if (authorized && options.persist !== false && canPersist) {
          dispatch('requestUpdateUserInfo').catch(function(err) {
            console.log('保存订阅消息授权状态失败:', err);
          });
        }
        console.log('订阅消息授权状态:', authorized);
        return authorized;
      } catch (error) {
        if (!state.subscribeAuthorized) {
          commit('setSubscribeAuthorized', false);
          commit('updateUserInfo', { subscribe_authorized: false });
        }
        return false;
      }
    },

    /**
     * 在预约前调用，强制请求订阅权限
     */
    ensureSubscribeMessage: async function({ state, dispatch }) {
      if (state.subscribeAuthorized) {
        return true;
      }
      try {
        await dispatch('requestSubscribeMessage');
        return state.subscribeAuthorized;
      } catch (error) {
        return false;
      }
    },

    getUserInfo: function({ commit, state }, silent = false) {
      if (!state.token) {
        return Promise.reject('token is null');
      }
      return AUTH.getUserProfile(state.token).then((res) => {
        if (!res || res._status !== 0) {
          if (silent) return Promise.reject('invalid token');
          return;
        }
        commit('setUserInfo', res.data);
        if (res.data && res.data.subscribe_authorized !== undefined) {
          commit('setSubscribeAuthorized', !!res.data.subscribe_authorized);
        }
        return res;
      }).catch((err) => {
        console.error('获取用户信息失败:', err);
        if (!silent) {
          uni.showModal({
            title: '更新远程用户信息失败',
            content: err,
            showCancel: false
          });
        }
        return Promise.reject(err);
      });
    },

    requestUpdateUserInfo: function({ state, commit }) {
      return AUTH.setUserProflie(
        state.token,
        state.userInfo.phone,
        state.userInfo.nickname,
        state.userInfo.avatar,
        state.userInfo.gender,
        state.userInfo.birthday,
        state.userInfo.tags,
        state.userInfo.subscribe_authorized
      ).then((res) => {
        if (res._status !== 0) {
          return Promise.reject(res._reason || '更新远程用户信息失败');
        }
        commit('setUserInfo', res.data);
        if (res.data && res.data.subscribe_authorized !== undefined) {
          commit('setSubscribeAuthorized', !!res.data.subscribe_authorized);
        }
        return res;
      }).catch((err) => {
        var reason = (err && err._reason) || err || '更新远程用户信息失败';
        if (typeof reason !== 'string') reason = '更新远程用户信息失败';
        if (reason.indexOf('违规信息') >= 0) reason = '你发布的内容含违规信息，请修改后再提交';
        return Promise.reject(reason);
      });
    },

    /**
     * 获取配置信息
     */
    getConstanceInfo: function({ state, commit }, options) {
      options = options || {};
      var now = Date.now();
      var maxAge = options.maxAge === undefined ? CONSTANCE_CACHE_MAX_AGE : Number(options.maxAge || 0);
      if (!options.force && state.constance && state.constanceLoadedAt && now - state.constanceLoadedAt < maxAge) {
        return Promise.resolve({ _status: 0, data: state.constance });
      }
      if (!options.force && constanceRequest) {
        return constanceRequest;
      }
      constanceRequest = AUTH.getConstance(null).then((res) => {
        if (!res || res._status !== 0) return;
        commit('setConstanceInfo', res.data);
        AUTH.setSubscribeTemplateConfig(res.data);
        return res;
      }).catch((err) => {
        console.error('获取配置信息失败:', err);
        return null;
      });
      constanceRequest.then(function() {
        constanceRequest = null;
      });
      return constanceRequest;
    },

    /**
     * 获取评价列表
     */
    getReviewList: function({ state, commit }) {
      // 评价列表公开，无需登录
      return AUTH.getReviewList(state.token || null).then((res) => {
        if (!res || res._status !== 0) return null;
        if (Array.isArray(res.data)) {
          return {
            summary: { total_count: res.data.length, average_rating: 0, top_tags: [] },
            reviews: res.data,
            homepage_reviews: res.data.slice(0, 2),
            my_reviews: [],
            reviewable_orders: [],
            reviewable_count: 0,
            available_tags: [],
          };
        }
        return res.data || null;
      }).catch(() => null);
    },

    /**
     * 提交评价
     */
    submitReview: function({ state }, payload) {
      if (!state.token) return Promise.reject('未登录');
      var rating = payload && payload.rating;
      var content = payload && payload.content;
      var orderId = payload && payload.order_id;
      var tags = payload && payload.tags;
      return AUTH.submitReview(state.token, rating, content, orderId, tags).then((res) => {
        if (!res || res._status !== 0) return Promise.reject(res._reason || '提交失败');
        return res;
      }).catch((err) => {
        var reason = (err && err._reason) || (err && err.data && (err.data.detail || err.data._reason)) || err || '提交失败';
        if (typeof reason !== 'string') reason = '提交失败';
        if (reason.indexOf('违规信息') >= 0) reason = '你发布的内容含违规信息，请修改后再提交';
        return Promise.reject(reason);
      });
    },

    /**
     * 完成欢迎页初始化（新用户填写资料）
     */
    completeOnboarding: async function({ state, commit, dispatch }, { nickname, avatar, phone, gender, birthday, invite_code, subscribe_authorized }) {
      try {
        if (subscribe_authorized !== undefined) {
          commit('setSubscribeAuthorized', !!subscribe_authorized);
          commit('updateUserInfo', { subscribe_authorized: !!subscribe_authorized });
        }
        // 更新用户资料
        if (nickname || avatar || phone || gender !== undefined || birthday !== undefined || subscribe_authorized !== undefined) {
          await AUTH.setUserProflie(
            state.token,
            phone || state.userInfo.phone || '',
            nickname || state.userInfo.nickname || '',
            avatar || state.userInfo.avatar || '',
            gender !== undefined ? gender : state.userInfo.gender,
            birthday || state.userInfo.birthday || '',
            (state.userInfo.tags || ''),
            subscribe_authorized !== undefined ? !!subscribe_authorized : state.userInfo.subscribe_authorized
          ).then(function(res) {
            if (!res || res._status !== 0) {
              return Promise.reject((res && res._reason) || '更新远程用户信息失败');
            }
            return res;
          });
          // 同步更新本地 userInfo
          commit('updateUserInfo', { nickname, avatar, phone, gender, birthday, subscribe_authorized });
        }
        // 如果有邀请码且注册时未填写（后端已处理则跳过），在此补填
        if (invite_code) {
          const inviteRes = await AUTH.applyInviteCode(state.token, invite_code);
          const inviteData = inviteRes && inviteRes.data || {};
          if ((inviteRes && inviteRes._status === 0 && inviteData._status !== 1) || (inviteData.message || '').indexOf('已经使用过') >= 0) {
            commit('setPendingInviteCode', null);
          }
        }
        return true;
      } catch (error) {
        console.error('完成初始化失败:', error);
        return Promise.reject(error);
      }
    },

    /**
     * 获取余额变动记录
     */
    getBalanceRecords: function({ state }) {
      if (!state.token) return Promise.reject('未登录');
      return AUTH.getBalanceRecords(state.token);
    }
  }
});

export default store;
