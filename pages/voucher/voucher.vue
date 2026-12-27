<template>
	<view :class="pageThemeClass">
		<!-- 节日轻量顶栏挂饰（非节日自动隐藏） -->
		<festival-decor :theme="siteTheme" variant="header" />
		<view class="header">
			<view class="header-copy">
				<view class="header-title-row">
					<text class="header-title">福利社</text>
					<text class="header-festival-pill" v-if="isNewYearTheme">🐑 2027 羊年礼</text>
				</view>
				<text class="header-sub">领券 · 省钱卡 · 积分换好物</text>
			</view>
			<view class="header-actions">
				<view class="header-chip" @tap="goMyCards">卡包</view>
				<view class="header-chip" @tap="goCoupons">券包</view>
			</view>
		</view>

		<view class="checkout-context" v-if="checkoutContextVisible">
			<text>正在为刚才的订单挑一张更省的卡</text>
			<view class="checkout-back" @tap="returnToCheckout">返回结算 ›</view>
		</view>

		<scroll-view class="scroll-area" scroll-y>
			<!-- 1. 领券中心直出：每次来玩顺手一键领券 -->
			<view class="welfare-block coupon-block">
				<view class="block-head">
					<view class="block-title-wrap">
						<text class="block-title">到店先领券</text>
						<text class="block-badge" v-if="claimableCoupons.length">{{ claimableCoupons.length }}张可领</text>
					</view>
					<text class="block-more" @tap="goClaim">领券中心 ›</text>
				</view>
				<view class="coupon-inline-state" v-if="couponsLoading">正在刷出可领优惠券…</view>
				<scroll-view class="coupon-scroll" scroll-x v-else-if="claimableCoupons.length">
					<view class="coupon-row">
						<view class="mini-coupon" v-for="item in claimableCoupons" :key="item.campaign_id">
							<view class="mini-coupon-left">
								<view class="mini-coupon-val">
									<text class="val-prefix" v-if="item.displayPrefix">{{ item.displayPrefix }}</text>
									<text class="val-num">{{ item.displayValue }}</text>
								</view>
								<text class="mini-coupon-cond">{{ item.displayCondition }}</text>
							</view>
							<view class="mini-coupon-right">
								<text class="mini-coupon-name">{{ item.name }}</text>
								<view :class="item.buttonClass" @tap.stop="receiveCoupon(item)">{{ item.buttonText }}</view>
							</view>
						</view>
					</view>
				</scroll-view>
				<view class="coupon-empty-strip" v-else @tap="goCoupons">
					<text class="coupon-empty-text">当前可领券已领完 · 下单时会自动匹配券包里可用的券</text>
					<text class="coupon-empty-link">看券包 ›</text>
				</view>
			</view>

			<!-- 2. 积分冒险进度卡 -->
			<view class="loyalty-summary" @tap="goPoints">
				<view class="loyalty-top">
					<view class="loyalty-mark" aria-hidden="true">⚡</view>
					<view class="loyalty-copy">
						<view class="loyalty-title-row">
							<text class="loyalty-title">积分福利</text>
							<text class="loyalty-balance" v-if="hasLogin">{{ pointsSummary.points }} 积分</text>
							<text class="loyalty-level" v-if="hasLogin && memberLevelName">{{ memberLevelName }}</text>
						</view>
						<text class="loyalty-note">{{ pointsProgress.statusText }}</text>
					</view>
					<text class="loyalty-link">去兑换 ›</text>
				</view>
				<view class="loyalty-progress-wrap" v-if="pointsProgress.showBar">
					<view class="loyalty-progress-track">
						<view :class="pointsProgress.barClass" :style="pointsProgress.percentStyle"></view>
					</view>
					<text class="loyalty-progress-pct">{{ pointsProgress.badgeText }}</text>
				</view>
			</view>

			<!-- 3. 精选常客卡包 -->
			<view class="card-section-title">
				<view class="card-title-left">
					<text>常客省钱卡</text>
					<text class="card-section-sub">{{ targetScenarioHint }}</text>
				</view>
				<text class="card-section-count">{{ displaySubscriptionCards.length }}款</text>
			</view>
			<view class="subscription-tabs" v-if="subscriptionTargetTabs.length > 1">
				<view v-for="tab in subscriptionTargetTabs" :key="tab.value" :class="subscriptionTargetType === tab.value ? 'subscription-tab active' : 'subscription-tab'" @tap="switchSubscriptionTarget(tab.value)">{{ tab.name }}</view>
			</view>
			<view class="mall-state" v-if="subscriptionsLoading">正在加载卡包…</view>
			<view class="mall-state" v-else-if="subscriptionsError"><text>{{ subscriptionsError }}</text><view class="mall-retry" @tap="loadSubscriptionCards">重新加载</view></view>
			<view class="subscription-list" v-else-if="displaySubscriptionCards.length">
				<view v-for="card in displaySubscriptionCards" :key="card.object_id" :class="card.itemClass" @tap="buyCard(card)">
					<view class="sub-card-name-row">
						<text class="sub-card-name">{{ card.name }}</text>
						<text :class="card.badgeClass">{{ card.scenarioBadge }}</text>
					</view>
					<view class="sub-card-overview">
						<view>
							<text class="sub-card-limit">{{ card.limitText }}</text>
							<text class="sub-card-validity">{{ card.validityText }}</text>
						</view>
						<view class="sub-card-price-wrap">
							<view class="sub-card-price"><text class="symbol">¥</text><text class="price">{{ card.priceText }}</text></view>
							<text class="sub-card-orig" v-if="card.originalPriceText">原价 ¥{{ card.originalPriceText }}</text>
						</view>
					</view>
					<view class="sub-card-chips">
						<text class="sub-chip unit" v-if="card.unitPriceText">{{ card.unitPriceText }}</text>
						<text class="sub-chip save" v-if="card.saveText">{{ card.saveText }}</text>
					</view>
					<view class="sub-card-footnote">
						<text class="sub-card-policy">{{ card.shortPolicy }}</text>
						<text class="sub-card-policy" v-if="card.roomPolicy">{{ card.roomPolicy }}</text>
						<text class="sub-card-purchase" v-if="card.purchaseRuleText">{{ card.purchaseRuleText }}</text>
					</view>
					<view class="sub-card-footer">
						<text class="sub-card-validity">支付成功起算 · 详情页可看完整规则</text>
						<view :class="card.buyClass" @tap.stop="buyCard(card)">{{ card.buyText }} ›</view>
					</view>
				</view>
			</view>
			<view class="empty-box" v-else>暂无可购买的卡包</view>

			<!-- 4. 积分好物预览 + 到店补给站 -->
			<view class="welfare-block preview-block" v-if="previewPointsGoods.length">
				<view class="block-head">
					<text class="block-title">积分换好物</text>
					<text class="block-more" @tap="goPoints">全部好物 ›</text>
				</view>
				<view class="points-preview-grid">
					<view class="preview-card" v-for="item in previewPointsGoods" :key="item.object_id" @tap="openPreviewGoods(item)">
						<image v-if="item.imageUrl" :src="item.imageUrl" mode="aspectFill" class="preview-photo" />
						<view v-else :class="item.iconClass"><text>{{ item.iconEmoji }}</text></view>
						<text class="preview-name">{{ item.name }}</text>
						<view class="preview-foot">
							<text class="preview-price">{{ item.priceText }}</text>
							<text class="preview-ready" v-if="item.canExchange">可兑</text>
						</view>
					</view>
				</view>
			</view>

			<view class="supply-card" @tap="goSupply">
				<view class="supply-icon">🍜</view>
				<view class="supply-copy">
					<text class="supply-title">到店补给站</text>
					<text class="supply-note">{{ supplyPreviewText }}</text>
				</view>
				<text class="supply-cta">去看看 ›</text>
			</view>
			<view class="scroll-end"></view>
		</scroll-view>
	</view>
</template>

<script>
import { mapState, mapActions } from 'vuex';
import AUTH from '../../utils/auth.js';
import COUPON from '../../utils/coupon.js';
import SUBSCRIPTION from '../../utils/subscription.js';
import PRESENTATION from '../../utils/subscriptionPresentation.js';
import MALL_NAV from '../../utils/mallNavigation.js';
import LOYALTY from '../../utils/loyaltyPresentation.js';
import THEME from '../../utils/theme.js';
import FestivalDecor from '../../components/festival-decor/festival-decor.vue';

export default {
	components: { FestivalDecor },
	computed: {
		...mapState(['hasLogin', 'token', 'userInfo', 'siteTheme']),
		pageThemeClass() {
			const cls = this.siteTheme && this.siteTheme.rootClass;
			return cls ? ('page ' + cls) : 'page';
		},
		isNewYearTheme() {
			return !!(this.siteTheme && this.siteTheme.key === 'new_year');
		},
		safeUserInfo() {
			return this.userInfo || { points: 0, member_level: 0 };
		},
		memberLevelName() {
			return (this.userInfo && this.userInfo.member_level_name) || '';
		},
		checkoutContextVisible() {
			return !!(this.mallIntent && this.mallIntent.returnToCheckout);
		},
		pointsSummary() {
			return LOYALTY.pointsView(this.safeUserInfo, this.hasLogin);
		},
		pointsProgress() {
			const pts = this.hasLogin ? (Number(this.safeUserInfo.points) || 0) : 0;
			const benefits = LOYALTY.benefits(this.welfareGoodsList, this.safeUserInfo, !!this.hasLogin);
			const pure = benefits.filter(item => Number(item.exchange_type) === 2 && !item.soldOut);
			if (!this.hasLogin) {
				return {
					showBar: false,
					statusText: '签到/开黑攒积分 · 换消费券、周边与到店礼',
					percentStyle: 'width:0%;',
					barClass: 'loyalty-progress-fill',
					badgeText: '',
				};
			}
			const ready = pure.filter(item => item.canExchange);
			if (ready.length > 0) {
				return {
					showBar: true,
					statusText: '可直接兑换「' + ready[0].name + '」等 ' + ready.length + ' 件福利',
					percentStyle: 'width:100%;',
					barClass: 'loyalty-progress-fill ready',
					badgeText: '可兑换',
				};
			}
			const nextTarget = pure.find(item => Number(item.points_price) > pts);
			if (nextTarget) {
				const need = Math.max(1, Number(nextTarget.points_price) || 1);
				const shortfall = Math.max(0, need - pts);
				const pct = Math.min(96, Math.max(8, Math.round((pts / need) * 100)));
				return {
					showBar: true,
					statusText: '再攒 ' + shortfall + ' 积分就能换「' + nextTarget.name + '」',
					percentStyle: 'width:' + pct + '%;',
					barClass: 'loyalty-progress-fill',
					badgeText: pct + '%',
				};
			}
			return {
				showBar: false,
				statusText: '兑换到店礼，也可在结算页抵扣消费',
				percentStyle: 'width:0%;',
				barClass: 'loyalty-progress-fill',
				badgeText: '',
			};
		},
		claimableCoupons() {
			return (this.couponList || []).filter(item => this.isCouponClaimable(item)).slice(0, 6).map(item => {
				const display = COUPON.normalizeCoupon(item);
				const busy = this.receivingCouponId === item.campaign_id;
				return Object.assign({}, item, {
					displayPrefix: display.displayPrefix,
					displayValue: display.displayValue,
					displayCondition: item.coupon_type === 'gift' ? '领取送积分' : (display.limitText || '无门槛'),
					buttonText: busy ? '领取中' : '立即领',
					buttonClass: busy ? 'mini-claim-btn disabled' : 'mini-claim-btn',
				});
			});
		},
		previewPointsGoods() {
			const benefits = LOYALTY.benefits(this.welfareGoodsList, this.safeUserInfo, !!this.hasLogin);
			return benefits.filter(item => !item.soldOut).slice(0, 3).map(item => {
				const isCoupon = !!item.coupon_template_id;
				const gType = Number(item.goods_type);
				const iconEmoji = isCoupon ? '🎟️' : gType === 5 ? '🎁' : gType === 4 ? '🎮' : gType === 3 ? '✨' : '🍜';
				const iconClass = 'preview-icon ' + (isCoupon ? 'coupon' : 'type-' + (gType || 2));
				const imageUrl = item.image || item.cover_image || item.pic || '';
				return Object.assign({}, item, { iconEmoji, iconClass, imageUrl });
			});
		},
		supplyPreviewText() {
			const cashCount = (this.welfareGoodsList || []).filter(item =>
				item && Number(item.exchange_type) === 1 && [2, 3, 4, 5].includes(Number(item.goods_type))
				&& !item.coupon_template_id && item.enabled !== false && item.enabled !== 0 && Number(item.stock) !== 0
			).length;
			if (cashCount > 0) return '共 ' + cashCount + ' 款精选小食/周边/盲盒 · 店内现点现取';
			return '热食饮品 · 周边盲盒 · 店内自取或送桌位';
		},
		subscriptionTargetTabs() {
			const tabs = [
				{ name: '大厅人次卡', value: 1 },
				{ name: '包厢小时卡', value: 2 },
			];
			return tabs.filter(tab => this.subscriptionCards.some(card => this.getSubscriptionTargetType(card) === tab.value));
		},
		targetScenarioHint() {
			if (this.subscriptionTargetType === 2) return '周末/高峰约房抵房费，开黑更划算';
			return '多人同行可一次刷完，比单买立省';
		},
		displaySubscriptionCards() {
			const cards = this.subscriptionTargetType
				? this.subscriptionCards.filter(card => this.getSubscriptionTargetType(card) === this.subscriptionTargetType)
				: this.subscriptionCards;
			return cards.map(card => this.buildSubscriptionCardView(card, cards));
		},
	},
	data() {
		return {
			mainTab: 2,
			subscriptionTargetType: 0,
			subscriptionCards: [],
			subscriptionsLoading: true,
			subscriptionsError: '',
			couponList: [],
			couponsLoading: false,
			receivingCouponId: '',
			welfareGoodsList: [],
			hasAutoSelectedTab: false,
			mallIntent: null,
			subscriptionViewLastTrackedAt: 0,
		};
	},
	watch: {
		siteTheme() {
			this.syncThemeChrome();
		},
	},
	onShow() {
		this.syncThemeChrome();
		this.applyInitialTab();
		this.refreshMall();
	},
	onUnload() {
		this._subscriptionRequest = (this._subscriptionRequest || 0) + 1;
		this._couponRequest = (this._couponRequest || 0) + 1;
		this._goodsRequest = (this._goodsRequest || 0) + 1;
	},
	methods: {
		...mapActions(['loginAndRegister', 'getUserInfo']),
		syncThemeChrome() {
			if (typeof THEME !== 'undefined' && THEME && typeof THEME.applyChromeTheme === 'function') {
				THEME.applyChromeTheme(this.siteTheme, {
					setNavBar: true,
					defaultNavBar: { frontColor: '#000000', backgroundColor: '#F8F6F2' },
				});
			}
		},
		async refreshMall() {
			if (this.token) {
				await this.getUserInfo(true).catch(() => {});
			}
			await this.loadAll();
		},
		applyInitialTab() {
			const intent = MALL_NAV.takeCardIntent();
			var initialTab = uni.getStorageSync('voucherInitialTab');
			if (initialTab) uni.removeStorageSync('voucherInitialTab');
			if (intent) {
				this.mallIntent = intent;
				this.mainTab = 2;
				this.subscriptionTargetType = intent.targetType;
				this.hasAutoSelectedTab = true;
			} else if (initialTab) {
				this.mallIntent = null;
				this.hasAutoSelectedTab = true;
				if (initialTab === 'points') this.goPoints();
				else if (initialTab === 'shop') this.goSupply();
				else {
					this.mainTab = 2;
					if (initialTab === 'coupon') this.goClaim();
				}
			} else if (this.mallIntent && Date.now() - this.mallIntent.createdAt > 30 * 60 * 1000) this.mallIntent = null;
		},
		async loadAll() {
			await Promise.all([
				this.loadSubscriptionCards(),
				this.loadCoupons(),
				this.loadWelfareGoods(),
			]);
			this.selectInitialTab();
		},
		async loadCoupons() {
			if (typeof AUTH.getCouponList !== 'function') return;
			const request = (this._couponRequest || 0) + 1;
			this._couponRequest = request;
			this.couponsLoading = true;
			try {
				const res = await AUTH.getCouponList(this.token || undefined);
				if (request !== this._couponRequest) return;
				if (res && res._status === 0 && Array.isArray(res.data)) {
					this.couponList = res.data;
				}
			} catch (e) {
				// 领券区非阻塞，失败时静默降级
			} finally {
				if (request === this._couponRequest) this.couponsLoading = false;
			}
		},
		async loadWelfareGoods() {
			if (typeof AUTH.getGoodsList !== 'function') return;
			const request = (this._goodsRequest || 0) + 1;
			this._goodsRequest = request;
			try {
				const res = await AUTH.getGoodsList(this.token || undefined);
				if (request !== this._goodsRequest) return;
				if (res && res._status === 0 && res.data && Array.isArray(res.data.goods)) {
					this.welfareGoodsList = res.data.goods;
				}
			} catch (e) {}
		},
		isCouponClaimable(item) {
			if (!item || !item.campaign_id || item.can_receive === false || item.user_received) return false;
			if (item.remaining_user_count != null && Number(item.remaining_user_count) <= 0) return false;
			return item.remaining_count == null || Number(item.remaining_count) !== 0;
		},
		async receiveCoupon(item) {
			if (!item || !item.campaign_id || this.receivingCouponId) return;
			if (!this.hasLogin || !this.token) {
				this.promptLogin('请先登录再领取优惠券', () => {
					this.loadCoupons();
				});
				return;
			}
			if (typeof AUTH.receiveCoupon !== 'function') {
				this.goClaim();
				return;
			}
			this.receivingCouponId = item.campaign_id;
			try {
				AUTH.trackEvent({
					event: 'coupon_receive_click',
					page_path: 'pages/voucher/voucher',
					source: 'welfare_home',
					campaign_id: item.campaign_id,
					coupon_id: item.object_id,
				}, this.token).catch(function() {});
				const res = await AUTH.receiveCoupon(this.token, item.campaign_id);
				if (!res || res._status !== 0) {
					uni.showToast({ title: (res && res._reason) || '领取失败，请重试', icon: 'none' });
					return;
				}
				uni.showToast({ title: item.coupon_type === 'gift' ? '积分已到账' : '已放入我的券包', icon: 'success' });
				await this.loadCoupons();
				if (item.coupon_type === 'gift') this.getUserInfo(true).catch(() => {});
			} catch (e) {
				uni.showToast({ title: '领取失败，请重试', icon: 'none' });
			} finally {
				this.receivingCouponId = '';
			}
		},
		openPreviewGoods(item) {
			if (!item || !item.object_id) return;
			const raw = this.welfareGoodsList.find(g => g && g.object_id === item.object_id);
			if (!raw) return;
			uni.navigateTo({ url: '/pages/voucher/detail?data=' + encodeURIComponent(JSON.stringify(raw)) });
		},
		async loadSubscriptionCards() {
			const request = (this._subscriptionRequest || 0) + 1;
			this._subscriptionRequest = request;
			this.subscriptionsLoading = true;
			this.subscriptionsError = '';
			try {
				const res = await AUTH.getSubscriptionCards(this.token);
				if (request !== this._subscriptionRequest) return;
				if (!res || res._status !== 0 || !Array.isArray(res.data)) throw new Error('invalid response');
				this.subscriptionCards = res.data;
				if (!(this.mallIntent && this.mallIntent.targetType) && !this.subscriptionCards.some(card => this.getSubscriptionTargetType(card) === this.subscriptionTargetType)) {
					this.subscriptionTargetType = this.subscriptionCards.length ? this.getSubscriptionTargetType(this.subscriptionCards[0]) : 0;
				}
				this.trackSubscriptionMallView();
			} catch (e) {
				if (request === this._subscriptionRequest) this.subscriptionsError = '卡包加载失败，请重试';
			} finally {
				if (request === this._subscriptionRequest) this.subscriptionsLoading = false;
			}
		},
		goPoints() {
			AUTH.trackEvent({ event: 'loyalty_summary_click', page_path: 'pages/voucher/voucher', source: 'mall', has_login: !!this.hasLogin }, this.token).catch(function() {});
			uni.navigateTo({ url: '/pages/voucher/points' });
		},
		goSupply() {
			uni.navigateTo({ url: '/pages/voucher/supply?source=mall_secondary' });
		},
		goCoupons() {
			if (!this.hasLogin) {
				this.promptLogin('请先登录查看我的优惠券', () => {
					uni.navigateTo({ url: '/pages/my/coupons/coupons' });
				});
				return;
			}
			uni.navigateTo({ url: '/pages/my/coupons/coupons' });
		},
		goMyCards() {
			if (!this.hasLogin) {
				this.promptLogin('请先登录查看卡包', () => {
					uni.navigateTo({ url: '/pages/user/subscription/my' });
				});
				return;
			}
			uni.navigateTo({ url: '/pages/user/subscription/my' });
		},
		goClaim() {
			uni.navigateTo({ url: '/pages/voucher/claim' });
		},
		returnToCheckout() {
			if (this.mallIntent) MALL_NAV.resumeCheckout(this.mallIntent);
		},
		buyCard(card) {
			if (this.subscriptionsLoading || this.subscriptionsError || !card) return;
			const current = this.subscriptionCards.find(item => item.object_id === card.object_id);
			if (!current) return;
			AUTH.trackEvent({
				event: 'subscription_card_click', page_path: 'pages/voucher/voucher',
				source: this.mallIntent && this.mallIntent.source || 'voucher_mall',
				card_id: current.object_id, item_key: this.getSubscriptionAnalyticsKey(current),
				target_type: this.getSubscriptionTargetType(current)
			}, this.token).catch(function() {});
			const intent = this.mallIntent && Date.now() - this.mallIntent.createdAt <= 30 * 60 * 1000
				? this.mallIntent : { source: 'voucher_mall', targetType: this.subscriptionTargetType };
			uni.navigateTo({ url: MALL_NAV.confirmationUrl(current.object_id, intent) });
		},
		switchSubscriptionTarget(targetType) {
			this.subscriptionTargetType = targetType;
			AUTH.trackEvent({
				event: 'subscription_target_switch',
				page_path: 'pages/voucher/voucher',
				source: 'voucher_mall',
				target_type: targetType
			}, this.token).catch(function() {});
		},
		trackSubscriptionMallView() {
			if (this.mainTab !== 2 || this.subscriptionCards.length === 0) return;
			const now = Date.now();
			if (now - this.subscriptionViewLastTrackedAt < 30000) return;
			this.subscriptionViewLastTrackedAt = now;
			AUTH.trackEvent({
				event: 'subscription_mall_view',
				page_path: 'pages/voucher/voucher',
				source: 'voucher_mall',
				card_count: this.subscriptionCards.length,
				target_type: this.subscriptionTargetType || 0
			}, this.token).catch(function() {});
		},
		getSubscriptionTargetType(card) {
			return SUBSCRIPTION.getCardTargetType(card);
		},
		getSubscriptionAnalyticsKey(card) {
			const prefix = this.getSubscriptionTargetType(card) === 2 ? 'room' : 'hall';
			return prefix + '_' + (Number(card && card.total_limit) || 0);
		},
		buildSubscriptionCardView(card) {
			const canPurchase = card.can_purchase !== false;
			const view = PRESENTATION.buildCardView(card);
			const ticket = PRESENTATION.presentationRule(card, SUBSCRIPTION.SLOT_TICKET);
			const hours = PRESENTATION.presentationRule(card, SUBSCRIPTION.SLOT_ROOM_HOURS);
			const entry = PRESENTATION.presentationRule(card, SUBSCRIPTION.SLOT_SELF_ENTRY_FEE);
			const total = Number(card && card.total_limit) || 0;
			let scenarioBadge = hours ? '包厢小时' : '大厅人次';
			if (!hours && ticket) {
				scenarioBadge = total <= 3 ? '同行立省' : (total >= 8 ? '高频回血' : '常客优选');
			} else if (hours) {
				scenarioBadge = total <= 4 ? '体验开黑' : '周末划算';
			}
			return Object.assign({}, card, view, {
				shortBadge: hours ? '小时' : '人次',
				scenarioBadge,
				shortPolicy: hours ? (entry || ticket ? '本卡多项权益，每单选一项' : '仅抵房费，入场费另计') : ticket ? '每抵1张票扣1次，持卡人统一下单' : '抵适用入场费',
				roomPolicy: hours ? '闲时默认不可抵，允许用卡时段见详情' : '',
				itemClass: 'sub-card-item ' + view.visualClass + (canPurchase ? '' : ' unavailable'),
				badgeClass: 'sub-card-type ' + view.visualClass,
				buyClass: canPurchase ? 'buy-btn' : 'buy-btn unavailable',
				buyText: canPurchase ? '查看详情' : '查看限购',
				analyticsKey: this.getSubscriptionAnalyticsKey(card),
			});
		},
		selectInitialTab() {
			this.hasAutoSelectedTab = true;
		},

		promptLogin(content, onSuccess) {
			uni.showModal({
				title: '提示',
				content: content,
				confirmText: '去登录',
				success: (res) => {
					if (!res.confirm) return;
					this.loginAndRegister().then(() => {
						if (onSuccess) onSuccess();
					});
				}
			});
		},
	},
};
</script>

<style lang="scss" scoped>
.page { height: 100vh; background: #F8F6F2; display: flex; flex-direction: column; color: #221F1D; }
.header { padding: 24rpx 28rpx 14rpx; display: flex; align-items: center; justify-content: space-between; gap: 16rpx; flex-shrink: 0; }
.header-copy { display: flex; flex-direction: column; gap: 4rpx; }
.header-title { font-size: 40rpx; font-weight: 800; color: #221F1D; }
.header-sub { font-size: 23rpx; color: #7D746D; }
.header-actions { display: flex; gap: 12rpx; flex-shrink: 0; }
.header-chip { min-height: 60rpx; padding: 0 20rpx; border-radius: 999rpx; background: #FFFCF7; border: 2rpx solid #221F1D; box-shadow: 2rpx 2rpx 0 rgba(34, 31, 29, 0.08); display: flex; align-items: center; justify-content: center; font-size: 23rpx; font-weight: 700; color: #221F1D; }
.scroll-area { flex: 1; min-height: 0; }
.checkout-context { margin: 0 24rpx 16rpx; padding: 16rpx 20rpx; border-radius: 16rpx; background: #FFF2EC; border: 2rpx solid #E05A36; display: flex; justify-content: space-between; align-items: center; gap: 12rpx; font-size: 24rpx; color: #A63C1E; font-weight: 600; flex-shrink: 0; }
.checkout-back { color: #E05A36; font-weight: 800; }

.welfare-block { margin: 0 24rpx 24rpx; }
.block-head { display: flex; align-items: center; justify-content: space-between; margin-bottom: 14rpx; }
.block-title-wrap { display: flex; align-items: center; gap: 10rpx; }
.block-title { font-size: 30rpx; font-weight: 800; color: #221F1D; }
.block-badge { padding: 3rpx 12rpx; border-radius: 999rpx; background: #E05A36; color: #FFF; font-size: 20rpx; font-weight: 700; }
.block-more { font-size: 24rpx; color: #E05A36; font-weight: 700; }
.coupon-inline-state { padding: 20rpx; border-radius: 16rpx; background: #FFFCF7; border: 1rpx solid #EAE4DB; font-size: 23rpx; color: #7D746D; text-align: center; }
.coupon-scroll { white-space: nowrap; }
.coupon-row { display: inline-flex; gap: 16rpx; padding-bottom: 6rpx; }
.mini-coupon { width: 420rpx; display: inline-flex; border-radius: 18rpx; background: #FFFCF7; border: 2rpx solid #221F1D; box-shadow: 4rpx 4rpx 0 rgba(34, 31, 29, 0.08); overflow: hidden; flex-shrink: 0; }
.mini-coupon-left { width: 152rpx; padding: 18rpx 10rpx; background: #FFF2EC; border-right: 2rpx dashed #EAB6A3; display: flex; flex-direction: column; align-items: center; justify-content: center; flex-shrink: 0; }
.mini-coupon-val { display: flex; align-items: baseline; color: #E05A36; }
.val-prefix { font-size: 22rpx; font-weight: 700; margin-right: 2rpx; }
.val-num { font-size: 38rpx; font-weight: 800; }
.mini-coupon-cond { margin-top: 4rpx; font-size: 20rpx; color: #8A5440; white-space: normal; text-align: center; }
.mini-coupon-right { flex: 1; min-width: 0; padding: 16rpx 18rpx; display: flex; flex-direction: column; justify-content: space-between; gap: 12rpx; }
.mini-coupon-name { font-size: 25rpx; font-weight: 700; color: #221F1D; white-space: normal; line-height: 1.35; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
.mini-claim-btn { align-self: flex-start; padding: 8rpx 22rpx; border-radius: 10rpx; background: #E05A36; color: #FFF; font-size: 22rpx; font-weight: 700; }
.mini-claim-btn.disabled { background: #DCD6CE; color: #7D746D; }
.coupon-empty-strip { padding: 18rpx 22rpx; border-radius: 16rpx; background: #FFFCF7; border: 2rpx solid #EAE4DB; display: flex; align-items: center; justify-content: space-between; gap: 12rpx; }
.coupon-empty-text { flex: 1; font-size: 23rpx; color: #7D746D; }
.coupon-empty-link { flex-shrink: 0; font-size: 23rpx; color: #E05A36; font-weight: 700; }

.loyalty-summary { margin: 0 24rpx 28rpx; padding: 24rpx; border-radius: 22rpx; background: #EBF7F4; border: 2rpx solid #221F1D; box-shadow: 4rpx 4rpx 0 rgba(34, 31, 29, 0.08); box-sizing: border-box; }
.loyalty-top { display: flex; align-items: center; gap: 16rpx; }
.loyalty-mark { display: flex; align-items: center; justify-content: center; width: 68rpx; height: 68rpx; border-radius: 18rpx; background: #2D8A74; color: #FFF; font-size: 32rpx; flex-shrink: 0; }
.loyalty-copy { flex: 1; min-width: 0; }
.loyalty-title-row { display: flex; align-items: center; flex-wrap: wrap; gap: 10rpx; }
.loyalty-title { font-size: 28rpx; font-weight: 800; color: #1B4D41; }
.loyalty-balance { font-size: 25rpx; font-weight: 800; color: #E05A36; }
.loyalty-level { padding: 2rpx 10rpx; border-radius: 8rpx; background: #EEF0FB; color: #5663B8; font-size: 20rpx; font-weight: 700; }
.loyalty-note { display: block; margin-top: 6rpx; font-size: 23rpx; color: #3D6B5F; line-height: 1.5; }
.loyalty-link { color: #2D8A74; font-size: 24rpx; font-weight: 700; flex-shrink: 0; }
.loyalty-progress-wrap { margin-top: 16rpx; display: flex; align-items: center; gap: 12rpx; }
.loyalty-progress-track { flex: 1; height: 14rpx; border-radius: 999rpx; background: rgba(45, 138, 116, 0.18); overflow: hidden; }
.loyalty-progress-fill { height: 100%; border-radius: 999rpx; background: #2D8A74; }
.loyalty-progress-fill.ready { background: #E05A36; }
.loyalty-progress-pct { font-size: 21rpx; font-weight: 700; color: #1B4D41; flex-shrink: 0; }

.card-section-title { display: flex; align-items: flex-end; justify-content: space-between; margin: 0 28rpx 16rpx; }
.card-title-left { display: flex; flex-direction: column; gap: 4rpx; font-size: 32rpx; font-weight: 800; color: #221F1D; }
.card-section-sub { font-size: 22rpx; font-weight: 500; color: #7D746D; }
.card-section-count { font-size: 23rpx; font-weight: 600; color: #7D746D; }
.subscription-tabs { display: flex; gap: 10rpx; margin: 0 24rpx 20rpx; padding: 6rpx; border-radius: 18rpx; background: #EDE8E0; }
.subscription-tab { flex: 1; min-width: 0; min-height: 76rpx; display: flex; align-items: center; justify-content: center; font-size: 26rpx; color: #6E655E; border-radius: 14rpx; font-weight: 600; }
.subscription-tab.active { background: #FFFCF7; color: #E05A36; font-weight: 800; border: 2rpx solid #221F1D; box-shadow: 2rpx 2rpx 0 rgba(34, 31, 29, 0.08); }
.subscription-list { padding: 0 24rpx; display: flex; flex-direction: column; gap: 20rpx; }
.sub-card-item { padding: 26rpx; background: #FFFCF7; border: 2rpx solid #221F1D; box-shadow: 4rpx 4rpx 0 rgba(34, 31, 29, 0.08); border-radius: 22rpx; box-sizing: border-box; }
.sub-card-item.room { background: #F7F8FD; }
.sub-card-item.unavailable { background: #F1EEEA; border-color: #C7BFB7; box-shadow: none; }
.sub-card-name-row { display: flex; align-items: flex-start; justify-content: space-between; gap: 12rpx; }
.sub-card-name { flex: 1; min-width: 0; font-size: 30rpx; font-weight: 800; line-height: 1.4; color: #221F1D; }
.sub-card-type { font-size: 21rpx; font-weight: 700; padding: 6rpx 14rpx; border-radius: 10rpx; flex-shrink: 0; }
.sub-card-type.hall { background: #FFF0EA; color: #E05A36; }
.sub-card-type.room { background: #EEF0FB; color: #5663B8; }
.sub-card-overview { display: flex; justify-content: space-between; align-items: center; flex-wrap: wrap; gap: 12rpx; margin-top: 20rpx; }
.sub-card-limit { display: block; font-size: 36rpx; font-weight: 800; color: #221F1D; }
.sub-card-validity { display: block; margin-top: 4rpx; font-size: 23rpx; color: #7D746D; line-height: 1.5; }
.sub-card-price-wrap { text-align: right; }
.sub-card-price { display: flex; align-items: baseline; justify-content: flex-end; gap: 4rpx; color: #E05A36; }
.sub-card-price .symbol { font-size: 26rpx; font-weight: 700; }
.sub-card-price .price { font-size: 48rpx; font-weight: 800; }
.sub-card-orig { display: block; font-size: 22rpx; color: #9A9087; text-decoration: line-through; }
.sub-card-chips { display: flex; flex-wrap: wrap; gap: 10rpx; margin-top: 14rpx; }
.sub-chip { padding: 5rpx 14rpx; border-radius: 8rpx; font-size: 22rpx; font-weight: 700; }
.sub-chip.unit { background: #FFF2EC; color: #C24524; }
.sub-chip.save { background: #EBF7F4; color: #2D8A74; }
.sub-card-footnote { margin-top: 14rpx; }
.sub-card-policy, .sub-card-purchase { display: block; font-size: 23rpx; line-height: 1.6; color: #7D746D; }
.sub-card-purchase { color: #E05A36; font-weight: 600; }
.sub-card-footer { display: flex; align-items: center; justify-content: space-between; gap: 14rpx; margin-top: 16rpx; border-top: 1rpx dashed #E5DDD2; padding-top: 14rpx; }
.buy-btn { min-height: 76rpx; padding: 0 24rpx; display: flex; align-items: center; border-radius: 14rpx; background: #E05A36; color: #FFF; font-size: 25rpx; font-weight: 700; flex-shrink: 0; }
.buy-btn.unavailable { background: #E5DED6; color: #72665B; }
.mall-state, .empty-box { padding: 56rpx 32rpx; text-align: center; font-size: 25rpx; line-height: 1.6; color: #7D746D; }
.mall-retry { display: inline-block; margin-top: 20rpx; padding: 18rpx 28rpx; border-radius: 14rpx; background: #E05A36; color: #FFF; font-weight: 700; }

.preview-block { margin-top: 28rpx; }
.points-preview-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 14rpx; }
.preview-card { padding: 18rpx 14rpx; border-radius: 18rpx; background: #FFFCF7; border: 2rpx solid #EAE4DB; display: flex; flex-direction: column; align-items: center; text-align: center; gap: 10rpx; }
.preview-photo { width: 88rpx; height: 88rpx; border-radius: 14rpx; }
.preview-icon { width: 84rpx; height: 84rpx; border-radius: 16rpx; display: flex; align-items: center; justify-content: center; font-size: 40rpx; background: #FFF2EC; }
.preview-icon.coupon { background: #FFF2EC; }
.preview-icon.type-4 { background: #EEF0FB; }
.preview-icon.type-5 { background: #FFF7E0; }
.preview-icon.type-2 { background: #EBF7F4; }
.preview-name { font-size: 23rpx; font-weight: 700; color: #221F1D; line-height: 1.35; display: -webkit-box; -webkit-line-clamp: 2; -webkit-box-orient: vertical; overflow: hidden; }
.preview-foot { display: flex; align-items: center; justify-content: center; flex-wrap: wrap; gap: 6rpx; }
.preview-price { font-size: 22rpx; font-weight: 800; color: #E05A36; }
.preview-ready { padding: 2rpx 8rpx; border-radius: 6rpx; background: #EBF7F4; color: #2D8A74; font-size: 19rpx; font-weight: 700; }

.supply-card { margin: 24rpx 24rpx 0; padding: 24rpx; border-radius: 22rpx; background: #FFFCF7; border: 2rpx solid #EAE4DB; display: flex; align-items: center; gap: 16rpx; min-height: 76rpx; }
.supply-icon { width: 72rpx; height: 72rpx; border-radius: 18rpx; background: #FFF7E0; display: flex; align-items: center; justify-content: center; font-size: 36rpx; flex-shrink: 0; }
.supply-copy { flex: 1; min-width: 0; }
.supply-title { display: block; font-size: 28rpx; font-weight: 800; color: #221F1D; }
.supply-note { display: block; margin-top: 4rpx; font-size: 23rpx; color: #7D746D; line-height: 1.45; }
.supply-cta { flex-shrink: 0; font-size: 24rpx; font-weight: 700; color: #E05A36; }
.scroll-end { height: 36rpx; }

/* ===== 2027 元旦新年红金皮肤 ===== */
.header-title-row { display: flex; align-items: center; gap: 10rpx; }
.header-festival-pill { padding: 3rpx 12rpx; border-radius: 999rpx; background: #C82829; border: 2rpx solid #F4C457; color: #FFF4CF; font-size: 19rpx; font-weight: 800; line-height: 1.3; }
.page.theme-new-year { background: #FFF8F3; }
.page.theme-new-year .header-chip { background: #FFFDF8; border-color: #C82829; color: #9E1B20; }
.page.theme-new-year .block-badge,
.page.theme-new-year .mini-claim-btn,
.page.theme-new-year .buy-btn,
.page.theme-new-year .mall-retry { background: #C82829; }
.page.theme-new-year .mini-claim-btn.disabled { background: #DCD6CE; color: #7D746D; }
.page.theme-new-year .buy-btn.unavailable { background: #E5DED6; color: #72665B; }
.page.theme-new-year .block-more,
.page.theme-new-year .mini-coupon-val,
.page.theme-new-year .coupon-empty-link,
.page.theme-new-year .loyalty-balance,
.page.theme-new-year .subscription-tab.active,
.page.theme-new-year .sub-card-price,
.page.theme-new-year .preview-price,
.page.theme-new-year .supply-cta { color: #C82829; }
.page.theme-new-year .mini-coupon-left { background: #FFF0EC; border-right-color: #E7A79E; }
.page.theme-new-year .subscription-tabs { background: #F4E6DF; }
.page.theme-new-year .sub-card-item { box-shadow: 4rpx 4rpx 0 rgba(184, 26, 34, 0.12); }
.page.theme-new-year .sub-card-type.hall { background: #FFF0EC; color: #C82829; }
</style>
