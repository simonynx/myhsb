<template>
	<view :class="pageThemeClass">
		<!-- 只有大图活动才使用强曝光弹窗 -->
		<view class="marketing-popup" v-if="activeBanner" @tap="closeBanner">
			<view class="marketing-panel" @tap.stop>
				<view class="marketing-media" @tap="goBannerLink">
					<image class="marketing-image" :src="activeBanner.image_url" mode="aspectFill" />
					<view class="marketing-close" @tap.stop="closeBanner">✕</view>
				</view>
				<view class="marketing-copy">
					<text class="marketing-kicker">{{ activeBanner.tag || '店内活动' }}</text>
					<text class="marketing-title">{{ activeBanner.title }}</text>
					<text class="marketing-sub" v-if="activeBanner.subtitle">{{ activeBanner.subtitle }}</text>
				</view>
				<view :class="bannerActionsClass">
					<view class="marketing-secondary" v-if="bannerHasTarget" @tap.stop="closeBanner">稍后</view>
					<view class="marketing-primary" @tap.stop="goBannerLink">{{ bannerPrimaryText }}</view>
				</view>
			</view>
		</view>

		<!-- 入店须知 -->
		<view class="notice-popup" v-if="storeNoticeVisible" @tap="closeStoreNotice">
			<view class="notice-panel" @tap.stop>
				<view class="notice-head">
					<view>
						<text class="notice-kicker">到店前看一眼</text>
						<text class="notice-title">入店须知</text>
					</view>
					<view class="notice-close" @tap="closeStoreNotice">✕</view>
				</view>
				<view class="notice-list">
					<view class="notice-line">
						<text class="notice-dot">🎫</text>
						<text class="notice-copy">大厅票按人数购买，含大厅桌游、漫画小说、零食茶水自助。</text>
					</view>
					<view class="notice-line">
						<text class="notice-dot">🎮</text>
						<text class="notice-copy">包厢、主机等升级项目按小时另计，周末或多人局建议提前预约。</text>
					</view>
					<view class="notice-line" v-if="perlerEnabled">
						<text class="notice-dot">🧩</text>
						<text class="notice-copy">拼豆一日票{{ perlerDayPriceText }}，含大厅入场和1份标准材料。会员或当天有效的小程序订单按{{ perlerUpgradePriceText }}升级，外部团购由店员核验后按{{ perlerChannelUpgradePriceText }}办理。</text>
					</view>
					<view class="notice-line">
						<text class="notice-dot">↩️</text>
						<text class="notice-copy">门票未核销且未过期可退；预约订单按预约开始时间判断退款规则。</text>
					</view>
					<view class="notice-line">
						<text class="notice-dot">🍵</text>
						<text class="notice-copy">零食茶水按需取用，桌游和漫画用完请归位，方便下一位玩家。</text>
					</view>
					<view class="notice-line">
						<text class="notice-dot">📍</text>
						<text class="notice-copy">到店出示核销码或订单信息，店员会帮你安排入场。</text>
					</view>
				</view>
				<view class="notice-confirm" @tap="closeStoreNotice">知道了</view>
			</view>
		</view>

		<view class="home-navbar" :style="homeNavbarStyle">
			<text class="home-navbar-name">{{ storeNameText }}</text>
			<text class="home-navbar-festival" v-if="isNewYearTheme">🐑 2027 羊年</text>
		</view>

		<!-- 节日限定挂饰与新年横幅（非节日窗口自动隐藏） -->
		<festival-decor :theme="siteTheme" variant="banner" @action="goFestivalAction" />

		<!-- 真实门店首屏 -->
		<view :class="heroClass">
			<swiper class="hero-media" v-if="carouselList.length > 0" circular autoplay interval="5000" @change="swiperChange">
				<swiper-item v-for="(img, idx) in carouselList" :key="idx">
					<image class="hero-image" :src="img" mode="aspectFill" />
				</swiper-item>
			</swiper>
			<view class="hero-fallback" v-else>
				<image class="hero-logo" src="/static/logo_small.jpg" mode="aspectFit" />
			</view>
			<view class="hero-scrim"></view>
			<view class="hero-topbar">
				<view :class="storeStatusClass">
					<text class="store-status-dot"></text>
					<text>{{ storeStatusText }}</text>
				</view>
				<text class="hero-hours">{{ businessHoursText }}</text>
			</view>
			<view class="hero-content">
				<text class="hero-kicker">福州 · 你的线下秘密基地</text>
				<text class="hero-title">下课放空，周末开黑</text>
				<text class="hero-subtitle">{{ heroPlayText }}</text>
				<view class="hero-value-line">
					<text class="hero-value-main">大厅 {{ ticketPriceText }}</text>
					<text class="hero-value-separator">·</text>
					<text class="hero-value-sub">营业时间内不限时</text>
				</view>
				<view class="hero-actions">
					<view class="hero-book" hover-class="home-action-pressed" @tap="goToReserve">约个包厢 <text>↗</text></view>
					<view class="hero-location" hover-class="home-action-pressed" @tap="openLocation">怎么去门店 ›</view>
				</view>
			</view>
			<view class="hero-dots" v-if="heroDots.length > 1">
				<view v-for="dot in heroDots" :key="dot.key" :class="dot.className"></view>
			</view>
		</view>

		<view class="weekday-banner" hover-class="home-action-pressed" v-if="weekdayDiscount.enabled" @tap="goPromoReserve">
			<view class="weekday-banner-top">
				<text class="weekday-banner-badge">闲时轻松玩</text>
				<text class="weekday-banner-status">{{ weekdayDiscount.isToday ? '今日可享' : '可提前预约' }}</text>
			</view>
			<view class="weekday-banner-body">
				<view class="weekday-banner-left">
					<view class="weekday-banner-offer">
						<text class="weekday-banner-title">双人 · 2小时</text>
						<view class="weekday-banner-price"><text class="weekday-price-currency">¥</text><text class="weekday-price-value">{{ promoPriceText }}</text><text class="weekday-price-unit">起</text></view>
					</view>
					<text class="weekday-banner-sub">{{ weekdayDiscount.conditionText }}</text>
				</view>
				<text class="weekday-banner-cta">查看时段 ›</text>
			</view>
			<text class="weekday-banner-note">含两人入场费 · 不含可选加购</text>
		</view>

		<!-- 三个核心消费场景 -->
		<view class="play-section">
			<view class="section-heading">
				<view>
					<text class="section-kicker">一个人放空 · 和朋友小聚</text>
					<text class="section-title">今天想怎么玩？</text>
				</view>
				<text class="section-heading-note">选好玩法就出发</text>
			</view>
			<view class="play-grid">
				<view v-for="option in playOptions" :key="option.key" :class="option.className" hover-class="home-action-pressed" @tap="handleSceneTap(option)">
					<view class="play-option-head">
						<view :class="option.iconClass" aria-hidden="true">
							<view class="play-icon-detail a"></view><view class="play-icon-detail b"></view>
							<view class="play-icon-detail c"></view><view class="play-icon-detail d"></view>
						</view>
						<text class="play-option-badge">{{ option.badge }}</text>
					</view>
					<text class="play-option-name">{{ option.name }}</text>
					<text class="play-option-desc">{{ option.desc }}</text>
					<view class="play-inclusions" v-if="option.key === 'hall'">
						<text>桌游畅玩</text><text>漫画随便翻</text><text>零食茶水</text><text>社恐友好</text>
					</view>
					<view class="play-option-foot">
						<text class="play-option-price">{{ option.price }}</text>
						<text class="play-option-action">{{ option.actionText }} ›</text>
					</view>
				</view>
			</view>
		</view>

		<!-- 首页只保留一个动态提醒 -->
		<view :class="homePromptClass" v-if="homePromptType" @tap="handleHomePromptTap">
			<text class="home-prompt-icon">{{ homePromptIcon }}</text>
			<view class="home-prompt-copy">
				<text class="home-prompt-kicker">{{ homePromptKicker }}</text>
				<text class="home-prompt-title">{{ homePromptTitle }}</text>
				<text class="home-prompt-sub" v-if="homePromptSub">{{ homePromptSub }}</text>
			</view>
			<view class="home-prompt-side">
				<text class="home-prompt-action">{{ homePromptAction }}</text>
				<text class="home-prompt-close" v-if="homePromptClosable" @tap.stop="closeHomePrompt">✕</text>
			</view>
		</view>

		<view class="social-section" @tap="goToGroupSquare">
			<view class="social-mark">🎮</view>
			<view class="social-copy">
				<text class="social-kicker">缺队友开黑？来凑一桌</text>
				<text class="social-title">好玩的局，一起组</text>
				<text class="social-desc">一个人也能秒拼搭子，或发起自己的包厢局</text>
			</view>
			<text class="social-action">去组局 ›</text>
		</view>

		<!-- 到店后的次级服务 -->
		<view class="service-section">
			<view class="section-heading compact">
				<view>
					<text class="section-kicker">玩得尽兴，也花得明白</text>
					<text class="section-title">基地小便利</text>
				</view>
			</view>
			<view class="service-list">
				<view class="service-row perler" v-if="perlerEnabled" @tap="openPerlerUpgradeEntry">
					<text class="service-mark">🧩</text>
					<view class="service-copy">
						<text class="service-title">临时想玩拼豆</text>
						<text class="service-sub">会员或小程序订单{{ perlerUpgradePriceText }}，外部团购核验{{ perlerChannelUpgradePriceText }}</text>
					</view>
					<text class="service-action">查资格 ›</text>
				</view>
				<view class="service-row saver" @tap="goToSubscriptionMall">
					<text class="service-mark">🎟️</text>
					<view class="service-copy">
						<text class="service-title">领券省钱 · 常客卡包与积分好物</text>
						<text class="service-sub">先领券再下单，多人同行换次卡当场立省</text>
					</view>
					<text class="service-action">逛福利社 ›</text>
				</view>
			</view>
		</view>

		<view class="review-section" v-if="reviews.length > 0">
			<view class="section-heading compact">
				<view>
					<text class="section-kicker">来自真实消费</text>
					<text class="section-title">到店玩家评价</text>
					<text class="section-summary">{{ reviewSummaryText }}</text>
				</view>
				<text class="section-link" @tap="goToMyReviews">查看全部 ›</text>
			</view>
			<view class="home-review-list">
				<view class="review-card" v-for="rev in reviews" :key="rev.key">
					<view class="review-header">
						<view class="review-avatar">{{ rev.avatarText }}</view>
						<view class="review-meta">
							<text class="review-name">{{ rev.displayName }}</text>
							<view class="review-stars">
								<text v-for="s in 5" :key="s" :class="s <= rev.ratingNumber ? 'star filled' : 'star'">★</text>
							</view>
						</view>
						<text class="review-badge">{{ rev.badgeText }}</text>
					</view>
					<text class="review-tag-line" v-if="rev.tagText">{{ rev.tagText }}</text>
					<text class="review-text">{{ rev.contentText }}</text>
					<text class="review-time">{{ rev.shortTime }}</text>
				</view>
			</view>
		</view>

		<view class="store-section">
			<view class="section-heading compact">
				<view>
					<text class="section-kicker">第一次来先认准位置</text>
					<text class="section-title">到店信息</text>
				</view>
			</view>
			<view class="store-panel">
				<view class="store-primary-row" @tap="openLocation">
					<text class="store-row-mark">📍</text>
					<view class="store-row-copy">
						<text class="store-row-label">门店地址</text>
						<text class="store-row-value">{{ storeAddressText }}</text>
					</view>
					<text class="store-row-action">导航 ›</text>
				</view>
				<view class="store-detail-grid">
					<view class="store-detail" @tap="callStore">
						<text class="store-detail-label">联系电话</text>
						<text class="store-detail-value accent">{{ storePhoneText }}</text>
						<text class="store-detail-action">点击拨打</text>
					</view>
					<view class="store-detail" @tap="openStoreNotice">
						<text class="store-detail-label">到店前须知</text>
						<text class="store-detail-value">票券、升级、退款</text>
						<text class="store-detail-action">查看规则</text>
					</view>
				</view>
			</view>
		</view>


	</view>
</template>

<script>
	import AUTH from '../../utils/auth.js'
	import OFFPEAK from '../../utils/offpeak.js'
	import MALL_NAV from '../../utils/mallNavigation.js'
	import THEME from '../../utils/theme.js'
	import FestivalDecor from '../../components/festival-decor/festival-decor.vue'
	import { mapState, mapActions, mapMutations } from 'vuex';
	export default {
		components: { FestivalDecor },
		computed: {
			...mapState(['hasLogin', 'constance', 'token', 'pending_invite_code', 'siteTheme']),
			pageThemeClass() {
				const cls = this.siteTheme && this.siteTheme.rootClass;
				return cls ? ('page-wrapper ' + cls) : 'page-wrapper';
			},
			isNewYearTheme() {
				return !!(this.siteTheme && this.siteTheme.key === 'new_year');
			},
			ticketPriceFen() {
				const price = this.constance && this.constance.ticket_price_per_person;
				return price ? parseInt(price) : 3800;
			},
			ticketPriceText() {
				return '¥' + OFFPEAK.formatYuan(this.ticketPriceFen) + '/人';
			},
			perlerDayPriceFen() {
				const price = this.constance && this.constance.perler_day_price;
				return price ? parseInt(price) : 6900;
			},
			perlerDayPriceText() {
				return '¥' + OFFPEAK.formatYuan(this.perlerDayPriceFen) + '/人';
			},
			perlerUpgradePriceText() {
				const price = this.constance && this.constance.perler_upgrade_price;
				return '¥' + OFFPEAK.formatYuan(parseInt(price) || 3100) + '/人';
			},
			perlerChannelUpgradePriceText() {
				const price = this.constance && this.constance.perler_channel_upgrade_price;
				return '¥' + OFFPEAK.formatYuan(parseInt(price) || 3900) + '/人';
			},
			perlerEnabled() {
				const value = this.constance && this.constance.perler_enabled;
				return value !== false && value !== 0 && value !== '0' && value !== 'false';
			},
			weekdayDiscount() {
				return OFFPEAK.promoSummary(this.promoRooms, this.constance, { now: new Date(this.nowTimestamp) });
			},
			heroClass() {
				return this.carouselList.length ? 'home-hero' : 'home-hero no-photo';
			},
			heroPlayText() {
				return this.perlerEnabled ? '桌游 · 漫画 · 主机 · 拼豆' : '桌游 · 漫画 · 主机 · 朋友小聚';
			},
			promoPriceText() {
				const deal = this.weekdayDiscount.cheapest;
				return deal ? deal.totalText : '';
			},
			roomStartingPriceText() {
				if (!Array.isArray(this.promoRooms) || !this.promoRooms.length) return '按时段计费';
				const todayKey = this.formatDateKey(new Date(this.nowTimestamp || Date.now()));
				let minFen = Infinity;
				this.promoRooms.forEach(room => {
					const view = OFFPEAK.dayPriceView(room, todayKey);
					const price = view && view.price > 0 ? Number(view.price) : Number(room && room.price_per_hour);
					if (isFinite(price) && price > 0 && price < minFen) minFen = price;
				});
				return isFinite(minFen) ? '¥' + OFFPEAK.formatYuan(minFen) + '/时起' : '按时段计费';
			},
			playOptions() {
				const items = [
					{
						key: 'hall',
						iconClass: 'play-icon dice',
						badge: '全天不限时',
						name: '大厅自由畅玩',
						desc: '一个人看漫放空不催场，也能和朋友开桌游',
						price: this.ticketPriceText,
						actionText: '买票入场',
						action: 'ticket',
						count: 1,
						className: 'play-option hall',
					},
					{
						key: 'room',
						iconClass: 'play-icon controller',
						badge: 'PS5 / Switch',
						name: '预约包厢',
						desc: '主机开黑、观影聚会，独立空间不打扰',
						price: this.roomStartingPriceText,
						actionText: '选房间',
						action: 'reserve',
						className: this.perlerEnabled ? 'play-option room' : 'play-option room full',
					},
				];
				if (this.perlerEnabled) {
					items.push({
						key: 'perler',
						iconClass: 'play-icon pixels',
						badge: '含大厅入场',
						name: '拼豆慢慢玩',
						desc: '沉浸创作一整天，含标准材料可带走成品',
						price: this.perlerDayPriceText,
						actionText: '买拼豆票',
						action: 'perler',
						className: 'play-option perler',
					});
				}
				return items;
			},
			heroDots() {
				return this.carouselList.map(function(img, index) {
					return {
						key: 'hero-dot-' + index,
						className: index === this.swiperCurrent ? 'hero-dot active' : 'hero-dot'
					};
				}.bind(this));
			},
			businessHoursText() {
				return String(this.constance && this.constance.business_hours || '10:00 - 22:00').trim();
			},
			storeNameText() {
				return this.constance && this.constance.store_name || '摸鱼划水吧';
			},
			storeBusinessState() {
				var text = this.businessHoursText.replace(/[~～—–至]/g, '-');
				var match = text.match(/(\d{1,2}):(\d{2})\s*-\s*(\d{1,2}):(\d{2})/);
				if (!match) return { text: '营业时间见详情', className: 'store-status neutral' };
				var start = parseInt(match[1]) * 60 + parseInt(match[2]);
				var end = parseInt(match[3]) * 60 + parseInt(match[4]);
				var now = new Date(this.nowTimestamp || Date.now());
				var minutes = now.getHours() * 60 + now.getMinutes();
				var overnight = end <= start;
				var isOpen = overnight ? (minutes >= start || minutes < end) : (minutes >= start && minutes < end);
				if (!isOpen) return { text: '当前未营业', className: 'store-status closed' };
				var remaining = overnight
					? (minutes >= start ? 24 * 60 - minutes + end : end - minutes)
					: end - minutes;
				if (remaining <= 60) return { text: '即将打烊', className: 'store-status closing' };
				return { text: '营业中', className: 'store-status open' };
			},
			storeStatusText() {
				return this.storeBusinessState.text;
			},
			storeStatusClass() {
				return this.storeBusinessState.className;
			},
			storeAddressText() {
				return (this.constance && this.constance.store_address || this.addressData.address) + (this.constance && this.constance.store_area || this.addressData.area);
			},
			storePhoneText() {
				return String(this.constance && this.constance.phone_number || '83596103');
			},
			showCouponHint() {
				return this.hasLogin && !this.showInviteLanding && !this.couponHintClosed && this.claimableCouponCount > 0;
			},
			claimableCouponTitle() {
				if (this.claimableCouponName) {
					return this.claimableCouponName;
				}
				return this.claimableCouponCount + '张优惠券待领取';
			},
			showInviteLanding() {
				return !!this.pending_invite_code && !this.inviteLandingClosed;
			},
			inviteLandingTitle() {
				return this.hasLogin ? '好友邀请奖励待领取' : '好友送你一份新人礼';
			},
			inviteLandingSub() {
				return this.hasLogin ? '点一下绑定邀请码，双方都能拿到奖励' : '登录后领取新人积分，后续下单也更方便';
			},
			inviteLandingAction() {
				return this.hasLogin ? '领取' : '登录领';
			},
			homePromptType() {
				if (this.showInviteLanding) return 'invite';
				if (this.showCouponHint) return 'coupon';
				if (this.hasLogin && this.checkInInfo.can_check_in) return 'checkin';
				if (this.activityCard) return 'activity';
				return '';
			},
			bannerPrimaryText() {
				if (!this.bannerHasTarget) return '知道了';
				return this.activeBanner.cta_text || '去看看';
			},
			bannerHasTarget() {
				return !!(this.activeBanner && this.activeBanner.link_type !== 'none' && this.activeBanner.link_value);
			},
			bannerActionsClass() {
				return this.bannerHasTarget ? 'marketing-actions' : 'marketing-actions single';
			},
			homePromptClass() {
				return this.homePromptType ? 'home-prompt ' + this.homePromptType : 'home-prompt';
			},
			homePromptIcon() {
				if (this.homePromptType === 'invite') return '礼';
				if (this.homePromptType === 'activity') return this.activityCard && this.activityCard.icon || '活';
				if (this.homePromptType === 'coupon') return '券';
				return '骰';
			},
			homePromptKicker() {
				if (this.homePromptType === 'invite') return '好友邀请';
				if (this.homePromptType === 'activity') return this.activityCard && this.activityCard.tag || '店内活动';
				if (this.homePromptType === 'coupon') return '下单前先领';
				return '今日签到';
			},
			homePromptTitle() {
				if (this.homePromptType === 'invite') return this.inviteLandingTitle;
				if (this.homePromptType === 'activity') return this.activityCard && this.activityCard.title || '';
				if (this.homePromptType === 'coupon') return this.claimableCouponTitle;
				return '投骰领' + this.homeCheckInPointsText;
			},
			homePromptSub() {
				if (this.homePromptType === 'invite') return this.inviteLandingSub;
				if (this.homePromptType === 'activity') return this.activityCard && this.activityCard.subtitle || '';
				if (this.homePromptType === 'coupon') return '领取后会在结算时展示可用抵扣';
				var streak = Number(this.checkInInfo.current_streak || 0);
				return streak > 0 ? '已连续' + streak + '天，今天继续累积' : '积分福利：可兑换到店礼或按规则抵扣消费';
			},
			homePromptAction() {
				if (this.homePromptType === 'invite') return this.inviteLandingAction;
				if (this.homePromptType === 'activity') return this.activityCard && this.activityCard.cta_text || '去看看';
				if (this.homePromptType === 'coupon') return '去领取';
				return this.checkInRolling ? '领取中' : '去签到';
			},
			homePromptClosable() {
				return this.homePromptType === 'invite' || this.homePromptType === 'activity' || this.homePromptType === 'coupon';
			},
			homeCheckInPointsText() {
				var points = this.checkInInfo.next_points || (this.checkInInfo.config && this.checkInInfo.config.daily_points) || 10;
				return '+' + points + '积分';
			},
			reviewSummaryText() {
				if (this.reviewAverageText) {
					return this.reviewAverageText + ' · ' + this.reviewTotalCount + '条已到店评价';
				}
				return this.reviewTotalCount + '条已到店评价';
			},
		},
		watch: {
			siteTheme() {
				this.syncThemeChrome();
			},
			constance(value) {
				if (value) {

					this.loadData();
				}
			},
			hasLogin(value) {
				if (value) {
					this.loadCheckInInfo({ force: true });
					this.scheduleDeferredRefresh(true);
					this.trackHomeBenefitView();
				} else {
					this.claimableCouponCount = 0;
					this.claimableCouponName = '';
					this.claimableCouponKey = '';
					this.checkInInfo = { checked_in_today: false, current_streak: 0, can_check_in: true, points_earned_today: 0 };
				}
			},
			pending_invite_code(value) {
				if (value) {
					this.inviteLandingClosed = false;
					this.trackInviteLandingView();
				}
			},
			homePromptType(value) {
				if (value === 'activity') this.trackActivityCardView();
			},
			activityCard(value) {
				if (value && this.homePromptType === 'activity') this.trackActivityCardView();
			},
		},
		data() {
			return {
					homeNavbarStyle: '',
					swiperCurrent: 0,
				nowTimestamp: Date.now(),
				activeBanner: null,
				activityCard: null,
				carouselList: [],
				addressData: {
					name: '摸鱼划水吧',
					address: '福州市鼓楼区吉庇路',
					area: '61号综合办公楼三层A区',
				},
				reviews: [],
				reviewTotalCount: 0,
				reviewAverageText: '',
				reviewsLoaded: false,
				couponHintClosed: false,
				couponHintClosedKey: '',
				claimableCouponCount: 0,
				claimableCouponName: '',
				claimableCouponKey: '',
				storeNoticeVisible: false,

				// 起价以房间开放时间、日期及连续两小时的计价结果为准
				promoRooms: [],
				promoRoomsLoadedAt: 0,
				homeDataLoaded: false,
				homeDataKey: '',
				reviewsLoading: false,
				reviewsLastLoadedAt: 0,
				couponsLoading: false,
				couponsLastLoadedAt: 0,
				checkInInfo: { checked_in_today: false, current_streak: 0, can_check_in: true, points_earned_today: 0 },
				checkInLoading: false,
				checkInRolling: false,
				checkInLastLoadedAt: 0,
				bannerLoading: false,
				bannerLastCheckedAt: 0,
				bannerActionTrackedAt: {},
				lastActivityShownId: '',
				pageViewLastTrackedAt: 0,
				homeBenefitLastTrackedAt: 0,
				inviteLandingClosed: false,
				inviteLandingTrackedCode: '',
			};
		},
		onShow() {
			this.syncThemeChrome();
			this.startStoreClock();

			this.loadPromoRooms();
			this.schedulePageViewTrack();
			this.trackHomeBenefitView();
			this.trackInviteLandingView();
			if (this.constance) this.loadData();
			if (this.hasLogin) {
				this.loadCheckInInfo({ force: true });
			}
			this.scheduleDeferredRefresh(false);
		},
			onLoad(options) {
				this.initHomeNavbar();
				this.captureInviteCode(options);
			if (!this.constance) {
				this.getConstanceInfo().catch(() => {});
			} else {
				this.loadData();
			}
			this.scheduleDeferredRefresh(true);
			this.trackHomeBenefitView();
			this.trackInviteLandingView();
		},
		onHide() {
			this.stopStoreClock();
			this.stopBannerPopupTimer();
			this.activeBanner = null;
		},
		beforeDestroy() {
			this.stopStoreClock();
			this.stopBannerPopupTimer();
			if (this._deferredRefreshTimer) clearTimeout(this._deferredRefreshTimer);
		},
		onShareAppMessage() {
			const ticketPrice = '¥' + (this.ticketPriceFen / 100).toFixed(0);
			const titles = [
				'别卷了！花' + ticketPrice + '可以躺一整天的神仙店 🎮',
				'福州这家宝藏店，' + ticketPrice + '能玩一整天，我私藏很久了',
				'周末不知道去哪？来这里躺平，零食还免费',
				'带娃+打游戏两不误，这家店的老板太懂了',
				'我的精神避难所，今天忍痛分享给你 🤫',
			];
			// 有闲时优惠时，用到手价文案做分享钩子（随机一半概率出现，避免每次都是卖货脸）
			const promo = this.weekdayDiscount;
			if (promo.enabled && promo.dealText && Math.random() < 0.5) {
				titles.push(promo.conditionText + ' · ' + promo.dealText + '（含两人入场费）');
			}
			AUTH.trackEvent({
				event: 'share_home',
				page_path: 'pages/index/index',
				share_type: 'wechat_session',
				source: 'home'
			}).catch(function() {});
			return {
				title: titles[Math.floor(Math.random() * titles.length)],
				imageUrl: '/static/share_home.jpg',
				path: '/pages/index/index',
			};
		},
		onShareTimeline() {
			AUTH.trackEvent({
				event: 'share_timeline',
				page_path: 'pages/index/index',
				share_type: 'timeline',
				source: 'home'
			}).catch(function() {});
			return {
				title: '福州周末不知道去哪？来摸鱼划水吧玩一天',
				imageUrl: '/static/share_home.jpg',
			};
		},
		onAddToFavorites() {
			AUTH.trackEvent({
				event: 'share_favorite',
				page_path: 'pages/index/index',
				source: 'home'
			}).catch(function() {});
			return {
				title: '先收藏，下次想玩桌游漫画主机找得到',
				imageUrl: '/static/share_home.jpg',
			};
		},
		methods: {
			...mapActions(['loginAndRegister', 'getConstanceInfo', 'getReviewList']),
			...mapMutations(['setPendingInviteCode']),
			syncThemeChrome() {
				if (typeof THEME !== 'undefined' && THEME && typeof THEME.applyChromeTheme === 'function') {
					THEME.applyChromeTheme(this.siteTheme, {
						setNavBar: true,
						defaultNavBar: { frontColor: '#000000', backgroundColor: '#F8F6F2' },
					});
				}
			},
			goFestivalAction() {
				const path = (this.siteTheme && this.siteTheme.ctaPath) || '/pages/tabBar/appoint/appoint';
				if (path === '/pages/tabBar/appoint/appoint') {
					this.goToReserve();
					return;
				}
				uni.switchTab({
					url: path,
					fail: () => {
						uni.navigateTo({ url: path, fail: () => this.goToReserve() });
					},
				});
			},
				initHomeNavbar() {
					try {
						const info = uni.getSystemInfoSync();
						const statusHeight = Math.max(0, Number(info.statusBarHeight) || 0);
						let height = statusHeight + 44;
						let right = 16;
						if (typeof uni.getMenuButtonBoundingClientRect === 'function') {
							const menu = uni.getMenuButtonBoundingClientRect();
							if (menu && menu.height > 0 && menu.top >= statusHeight && menu.bottom > menu.top) {
								height = menu.bottom + Math.max(4, menu.top - statusHeight);
								if (info.windowWidth > menu.left && menu.left > 0) right = info.windowWidth - menu.left + 12;
							}
						}
						this.homeNavbarStyle = 'padding-top:' + statusHeight + 'px;height:' + height + 'px;padding-right:' + right + 'px;';
					} catch (e) {
						this.homeNavbarStyle = '';
					}
				},
				startStoreClock() {
				this.stopStoreClock();
				this.nowTimestamp = Date.now();
				this._storeClockTimer = setInterval(function() {
					this.nowTimestamp = Date.now();
				}.bind(this), 60 * 1000);
			},
			stopStoreClock() {
				if (!this._storeClockTimer) return;
				clearInterval(this._storeClockTimer);
				this._storeClockTimer = null;
			},
			stopBannerPopupTimer() {
				if (!this._bannerPopupTimer) return;
				clearTimeout(this._bannerPopupTimer);
				this._bannerPopupTimer = null;
			},
			schedulePageViewTrack() {
				var now = Date.now();
				if (now - this.pageViewLastTrackedAt < 30000) return;
				this.pageViewLastTrackedAt = now;
				setTimeout(function() {
					AUTH.trackEvent({
						event: 'page_view',
						page_path: 'pages/index/index',
						source: 'home'
					}).catch(function() {});
				}, 1200);
			},
			scheduleDeferredRefresh(initial) {
				if (this._deferredRefreshTimer) return;
				var delay = initial ? 800 : 500;
				this._deferredRefreshTimer = setTimeout(function() {
					this._deferredRefreshTimer = null;
					this.loadReviews();
					this.checkBanner();
					if (this.hasLogin) {
						this.loadCheckInInfo();
						this.loadClaimableCoupons();
					}
				}.bind(this), delay);
			},
			captureInviteCode(options) {
				var code = options && options.invite_code ? options.invite_code : '';
				if (!code && options && options.scene) {
					var scene = options.scene;
					try {
						scene = decodeURIComponent(scene);
					} catch (e) {}
					var parts = scene.split('&');
					for (var i = 0; i < parts.length; i++) {
						var item = parts[i];
						var eqIndex = item.indexOf('=');
						if (eqIndex <= 0) continue;
						var key = item.slice(0, eqIndex);
						var value = item.slice(eqIndex + 1);
						if (key === 'invite_code') {
							code = value;
							break;
						}
					}
				}
				if (!code) return;
				this.setPendingInviteCode(code);
				try { uni.setStorageSync('pending_invite_code', code); } catch (e) {}
				this.inviteLandingClosed = false;
				AUTH.trackEvent({
					event: 'invite_code_captured',
					page_path: 'pages/index/index',
					source: 'invite_link',
					has_invite: true
				}).catch(function() {});
				this.trackInviteLandingView();
			},
			openLocation() {
				var config = this.constance || {};
				uni.openLocation({
					latitude: parseFloat(config.store_latitude || 26.080446),
					longitude: parseFloat(config.store_longitude || 119.299214),
					scale: 5,
					name: config.store_name || this.addressData.name,
					address: this.storeAddressText
				});
			},
			callStore() {
				var number = this.storePhoneText.replace(/[^\d+]/g, '');
				if (!number) {
					uni.showToast({ title: '暂未配置联系电话', icon: 'none' });
					return;
				}
				uni.makePhoneCall({ phoneNumber: number });
			},
			openStoreNotice() {
				this.storeNoticeVisible = true;
			},
			closeStoreNotice() {
				this.storeNoticeVisible = false;
			},
			// 房间接口返回合并规则与当日占用情况；缓存不代表库存锁定
			loadPromoRooms() {
				const now = Date.now();
				if (this.promoRoomsLoadedAt && now - this.promoRoomsLoadedAt < 10 * 60 * 1000) {

					return;
				}
				const dateKey = this.formatDateKey(new Date());
				AUTH.getRoomDataList(this.token, dateKey).then(res => {
					if (res && res.data && res.data.rooms) {
						this.promoRooms = res.data.rooms.map(room => {
							const appointments = (res.data.appointments || []).filter(item => String(item.room) === String(room.object_id));
							const booked = [];
							appointments.forEach(item => (item.time_list || []).forEach(pair => {
								for (let h = pair[0]; h < pair[1]; h++) booked.push(h);
							}));
							return Object.assign({}, room, { availabilityDate: dateKey,
								appoints: booked.map(h => ({ start: h, status: 3 })) });
						});
						this.promoRoomsLoadedAt = Date.now();
					}
				}).catch(() => {});
			},
			formatDateKey(date) {
				const y = date.getFullYear();
				const m = ('0' + (date.getMonth() + 1)).slice(-2);
				const day = ('0' + date.getDate()).slice(-2);
				return y + '-' + m + '-' + day;
			},
			goPromoReserve() {
				const deal = this.weekdayDiscount.cheapest;
				if (deal) uni.setStorageSync('offpeak_reserve_intent', {
					date: deal.date, roomId: deal.room.object_id, createdAt: Date.now()
				});
				this.goToReserve();
			},
			goToReserve() {
				uni.switchTab({ url: '/pages/tabBar/appoint/appoint' });
			},
			goToGroupSquare() {
				uni.switchTab({ url: '/pages/group/group' });
			},
			goToBuyTicketCount(count) {
				var num = parseInt(count || 1);
				if (num < 1) num = 1;
				if (num > 10) num = 10;
				uni.navigateTo({ url: '/pages/ticket/buy?count=' + num });
			},
			goToPerlerTicket() {
				AUTH.trackEvent({
					event: 'perler_ticket_entry_click',
					page_path: 'pages/index/index',
					source: 'home_scene'
				}, this.token).catch(function() {});
				uni.navigateTo({ url: '/pages/ticket/buy?mode=perler_day' });
			},
			openPerlerUpgradeEntry() {
				AUTH.trackEvent({
					event: 'perler_upgrade_entry_click',
					page_path: 'pages/index/index',
					source: 'home_scene'
				}, this.token).catch(function() {});
				uni.navigateTo({ url: '/pages/ticket/upgrade' });
			},
			goToSubscriptionMall() {
				AUTH.trackEvent({
					event: 'subscription_entry_click',
					page_path: 'pages/index/index',
					source: 'home_saver'
				}, this.token).catch(function() {});
				MALL_NAV.openCardMall({ source: 'home_saver' });
			},
			goToVoucher(source) {
				if (typeof source !== 'string') source = 'home_coupon_hint';
				if (source === 'home_points') {
					uni.navigateTo({ url: '/pages/voucher/points' });
					return;
				}
				var initialTab = 'coupon';
				if (source === 'home_upsell' || source === 'home_shop') initialTab = 'shop';
				uni.setStorageSync('voucherInitialTab', initialTab);
				AUTH.trackEvent({
					event: 'coupon_hint_click',
					page_path: 'pages/index/index',
					source: source || 'home_coupon_hint',
					claimable_count: this.claimableCouponCount
				}, this.token).catch(function() {});
				uni.switchTab({ url: '/pages/voucher/voucher' });
			},
			closeCouponHint() {
				this.couponHintClosed = true;
				this.couponHintClosedKey = this.claimableCouponKey;
			},
			handleHomePromptTap() {
				if (this.homePromptType === 'invite') {
					this.handleInviteLandingTap();
				} else if (this.homePromptType === 'activity') {
					this.goActivityCard();
				} else if (this.homePromptType === 'coupon') {
					this.goToVoucher('home_coupon_hint');
				} else if (this.homePromptType === 'checkin') {
					this.handleHomeBenefitTap();
				}
			},
			closeHomePrompt() {
				if (this.homePromptType === 'invite') {
					this.closeInviteLanding();
				} else if (this.homePromptType === 'activity') {
					this.closeActivityCard();
				} else if (this.homePromptType === 'coupon') {
					this.closeCouponHint();
				}
			},
			trackHomeBenefitView() {
				var now = Date.now();
				if (now - this.homeBenefitLastTrackedAt < 30000) return;
				this.homeBenefitLastTrackedAt = now;
				AUTH.trackEvent({
					event: 'checkin_entry_view',
					page_path: 'pages/index/index',
					source: 'home_benefit',
					has_login: !!this.hasLogin
				}, this.token).catch(function() {});
			},
			trackInviteLandingView() {
				if (!this.pending_invite_code || this.inviteLandingClosed) return;
				if (this.inviteLandingTrackedCode === this.pending_invite_code) return;
				this.inviteLandingTrackedCode = this.pending_invite_code;
				AUTH.trackEvent({
					event: 'invite_landing_view',
					page_path: 'pages/index/index',
					source: 'invite_link',
					has_invite: true
				}, this.token).catch(function() {});
			},
			getCheckInDiceNumber(streak, points) {
				var seed = Number(streak || 0) + Number(points || 0);
				if (!seed || seed < 1) seed = 1;
				return ((seed - 1) % 6) + 1;
			},
			async loadCheckInInfo(options) {
				options = options || {};
				if (!this.hasLogin || this.checkInLoading) return;
				var now = Date.now();
				if (!options.force && this.checkInLastLoadedAt && now - this.checkInLastLoadedAt < 5 * 60 * 1000) return;
				var token = this.token || uni.getStorageSync('token');
				if (!token) return;
				this.checkInLoading = true;
				try {
					const res = await AUTH.checkInInfo(token);
					if (res._status === 0 && res.data) {
						this.checkInInfo = res.data;
						this.checkInLastLoadedAt = Date.now();
					}
				} catch (e) {
				} finally {
					this.checkInLoading = false;
				}
			},
			handleHomeBenefitTap() {
				if (this.checkInLoading || this.checkInRolling) return;
				AUTH.trackEvent({
					event: 'checkin_click',
					page_path: 'pages/index/index',
					source: this.hasLogin ? 'home_benefit' : 'home_benefit_guest',
					has_login: !!this.hasLogin
				}, this.token).catch(function() {});
				if (!this.hasLogin) {
					this.loginAndRegister().then(function() {
						this.loadCheckInInfo({ force: true });
					}.bind(this)).catch(function() {});
					return;
				}
				if (this.checkInInfo.can_check_in) {
					this.doHomeCheckIn();
				} else {
					this.goToVoucher('home_points');
				}
			},
			async doHomeCheckIn() {
				if (this.checkInLoading || this.checkInRolling) return;
				var token = this.token || uni.getStorageSync('token');
				if (!token) {
					this.loginAndRegister().catch(function() {});
					return;
				}
				this.checkInLoading = true;
				this.checkInRolling = true;
				try {
					const res = await AUTH.checkIn(token);
					const d = res && res.data;
					if (d && d.points_earned !== undefined) {
						this.checkInInfo.checked_in_today = true;
						this.checkInInfo.can_check_in = false;
						this.checkInInfo.points_earned_today = d.points_earned;
						AUTH.trackEvent({
							event: 'checkin_success',
							page_path: 'pages/index/index',
							source: 'home_benefit'
						}, token).catch(function() {});
						this.checkInLoading = false;
						await this.loadCheckInInfo({ force: true });
						this.showCheckInSuccess(d);
						return;
					} else {
						uni.showToast({ title: (d && d.message) || '签到失败', icon: 'none' });
					}
				} catch (e) {
					uni.showToast({ title: '签到失败', icon: 'none' });
				} finally {
					this.checkInLoading = false;
					this.checkInRolling = false;
				}
			},
			showCheckInSuccess(data) {
				data = data || {};
				var points = Number(data.points_earned || 0);
				var streak = Number(this.checkInInfo.current_streak || 0);
				var dice = this.getCheckInDiceNumber(streak, points);
				var content = '你投出了 ' + dice + ' 点，本次获得 +' + points + ' 积分';
				if (streak > 0) {
					content += '\n棋盘进度：第' + streak + '格';
				}
				if (this.checkInInfo.tomorrow_points) {
					content += '\n明天继续签到可领 +' + this.checkInInfo.tomorrow_points + ' 积分';
				} else {
					content += '\n连续签到还有额外奖励';
				}
				uni.showModal({
					title: '投骰成功',
					content: content,
					confirmText: '积分福利',
					cancelText: '知道了',
					success: function(res) {
						if (res.confirm) this.goToVoucher('home_points');
					}.bind(this)
				});
			},
			closeInviteLanding() {
				this.inviteLandingClosed = true;
			},
			handleInviteLandingTap() {
				AUTH.trackEvent({
					event: 'invite_landing_click',
					page_path: 'pages/index/index',
					source: 'invite_link',
					has_invite: true,
					has_login: !!this.hasLogin
				}, this.token).catch(function() {});
				if (!this.hasLogin) {
					this.loginAndRegister().then(function() {
						setTimeout(function() {
							var pages = getCurrentPages();
							var current = pages.length ? pages[pages.length - 1].route : '';
							if (current === 'pages/index/index') {
								this.claimPendingInviteCode();
							}
						}.bind(this), 600);
					}.bind(this)).catch(function() {});
					return;
				}
				this.claimPendingInviteCode();
			},
			async claimPendingInviteCode() {
				var code = this.pending_invite_code;
				if (!code) return;
				var token = this.token || uni.getStorageSync('token');
				if (!token) return;
				uni.showLoading({ title: '领取中...' });
				try {
					const res = await AUTH.applyInviteCode(token, code);
					uni.hideLoading();
					const data = (res && res.data) || {};
					if (res && res._status === 0 && data._status !== 1) {
						this.setPendingInviteCode(null);
						this.inviteLandingClosed = true;
						AUTH.trackEvent({
							event: 'invite_reward_claimed',
							page_path: 'pages/index/index',
							source: 'invite_link',
							has_invite: true
						}, token).catch(function() {});
						var msg = data.message || '邀请奖励已到账';
						if (data.invitee_points) msg += '\n你获得 ' + data.invitee_points + ' 积分';
						uni.showModal({ title: '领取成功', content: msg, showCancel: false });
						return;
					}
					var reason = (data && data.message) || (res && res._reason) || '邀请码暂时无法领取';
					if (reason.indexOf('已经使用过') >= 0) {
						this.setPendingInviteCode(null);
						this.inviteLandingClosed = true;
						uni.showModal({ title: '邀请已处理', content: '你的邀请关系已经绑定过啦', showCancel: false });
						return;
					}
					if (reason.indexOf('无效') >= 0 || reason.indexOf('自己') >= 0) {
						this.setPendingInviteCode(null);
						this.inviteLandingClosed = true;
					}
					AUTH.trackEvent({
						event: 'invite_reward_failed',
						page_path: 'pages/index/index',
						source: 'invite_link',
						has_invite: true
					}, token).catch(function() {});
					uni.showToast({ title: reason, icon: 'none' });
				} catch (e) {
					uni.hideLoading();
					uni.showToast({ title: '领取失败', icon: 'none' });
				}
			},
			async loadClaimableCoupons(options) {
				options = options || {};
				if (!this.hasLogin) {
					this.claimableCouponCount = 0;
					this.claimableCouponName = '';
					return;
				}
				if (this.couponsLoading) return;
				var now = Date.now();
				if (!options.force && this.couponsLastLoadedAt && now - this.couponsLastLoadedAt < 5 * 60 * 1000) {
					return;
				}
				var token = uni.getStorageSync('token');
				if (!token) {
					this.claimableCouponCount = 0;
					this.claimableCouponName = '';
					return;
				}
				this.couponsLoading = true;
				try {
					const res = await AUTH.getCouponList(token);
					if (res._status === 0 && res.data) {
						const list = res.data.filter(item => item.can_receive !== false && !item.user_received && item.remaining_count !== 0);
						const key = list.map(item => item.campaign_id).join(',');
						this.claimableCouponCount = list.length;
						this.claimableCouponName = list.length > 0 ? list[0].name : '';
						this.claimableCouponKey = key;
						if (list.length > 0 && this.couponHintClosedKey !== key) this.couponHintClosed = false;
						this.couponsLastLoadedAt = Date.now();
					} else {
						this.claimableCouponCount = 0;
						this.claimableCouponName = '';
						this.claimableCouponKey = '';
					}
				} catch (e) {
					this.claimableCouponCount = 0;
					this.claimableCouponName = '';
					this.claimableCouponKey = '';
				} finally {
					this.couponsLoading = false;
				}
			},
			handleSceneTap(scene) {
				if (!scene) return;
				if (scene.action === 'ticket') {
					this.goToBuyTicketCount(scene.count || 1);
				} else if (scene.action === 'perler') {
					this.goToPerlerTicket();
				} else if (scene.action === 'reserve') {
					this.goToReserve();
				} else if (scene.action === 'voucher') {
					this.goToVoucher('home_scene');
				} else if (scene.action === 'location') {
					this.openLocation();
				}
			},
			goToMyReviews() {
				AUTH.trackEvent({
					event: 'review_list_click',
					page_path: 'pages/index/index',
					source: 'home_reviews',
				}).catch(function() {});
				uni.navigateTo({ url: '/pages/my/reviews' });
			},
			async loadData() {
				if (!this.constance) {
					return;
				}
				var sources = [
					this.constance.home_page_image0,
					this.constance.home_page_image1,
					this.constance.home_page_image2,
					this.constance.home_page_image3
				].filter(function(src) { return !!src; });
				var dataKey = sources.join('|');
				if (this.homeDataLoaded && this.homeDataKey === dataKey) return;
				this.carouselList = [];
				var baseUrl = 'https://moyuhuashui.oss-cn-shenzhen.aliyuncs.com/';
				var addPrefix = function(src) {
					if (!src) return '';
					if (src.indexOf('http://moyuhuashui.oss-cn-shenzhen.aliyuncs.com/') === 0) {
						return src.replace('http://moyuhuashui.oss-cn-shenzhen.aliyuncs.com/', baseUrl);
					}
					if (src.indexOf('http') === 0) return src;
					return baseUrl + src;
				};
				for (var i = 0; i < sources.length; i++) {
					this.carouselList.push(addPrefix(sources[i]));
				}
				this.homeDataLoaded = true;
				this.homeDataKey = dataKey;
			},
			async loadReviews(options) {
				options = options || {};
				if (this.reviewsLoading) return;
				var now = Date.now();
				if (!options.force && this.reviewsLoaded && this.reviewsLastLoadedAt && now - this.reviewsLastLoadedAt < 5 * 60 * 1000) {
					return;
				}
				this.reviewsLoading = true;
				try {
					var payload = await this.getReviewList();
					this.reviewsLoaded = true;
					this.reviewsLastLoadedAt = Date.now();
					payload = payload || {};
					var list = Array.isArray(payload.homepage_reviews) ? payload.homepage_reviews : [];
					var summary = payload.summary || {};
					if (list.length === 0) {
						this.reviews = [];
						this.reviewTotalCount = Number(summary.total_count || 0);
						this.reviewAverageText = Number(summary.average_rating || 0) > 0 ? Number(summary.average_rating).toFixed(1) + '分' : '';
						return;
					}
					var prepared = [];
					for (var i = 0; i < list.length; i++) {
						var item = this.prepareReviewItem(list[i], i);
						if (!item) continue;
						prepared.push(item);
					}
					this.reviewTotalCount = Number(summary.total_count || prepared.length);
					this.reviewAverageText = Number(summary.average_rating || 0) > 0 ? Number(summary.average_rating).toFixed(1) + '分' : '';
					this.reviews = prepared.slice(0, 2);
					if (this.reviews.length > 0) {
						AUTH.trackEvent({
							event: 'review_section_view',
							page_path: 'pages/index/index',
							source: 'home_reviews',
							_dedupe_key: 'review_section_view',
							_dedupe_ttl_ms: 6 * 60 * 60 * 1000,
						}).catch(function() {});
					}
				} catch (e) {
					console.error('加载评价失败:', e);
					this.reviewsLoaded = true;
					this.reviews = [];
					this.reviewTotalCount = 0;
					this.reviewAverageText = '';
				} finally {
					this.reviewsLoading = false;
				}
			},
			prepareReviewItem(raw, index) {
				if (!raw) return null;
				var content = (raw.content || '').replace(/\s+/g, ' ').trim();
				if (!content) return null;
				var rating = parseInt(raw.rating || 0);
				if (!isFinite(rating)) rating = 0;
				if (rating < 0) rating = 0;
				if (rating > 5) rating = 5;
				var name = raw.user_nickname || '匿名玩家';
				var text = content.length > 72 ? content.slice(0, 72) + '...' : content;
				var time = raw.created_at || '';
				var shortTime = time;
				if (time.length >= 10) {
					shortTime = time.slice(5, 10);
				}
				var sceneText = raw.scene_text || '到店体验';
				var avatarText = sceneText.indexOf('包厢') >= 0 ? '包' : (sceneText.indexOf('大厅') >= 0 ? '厅' : '到');
				var tags = Array.isArray(raw.tags) ? raw.tags.slice(0, 2) : [];
				return {
					key: raw.object_id || 'review-' + index,
					object_id: raw.object_id,
					user_id: raw.user_id,
					displayName: name,
					avatarText: avatarText,
					ratingNumber: rating,
					contentText: text,
					shortTime: shortTime,
					badgeText: '已到店 · ' + sceneText,
					tagText: tags.length > 0 ? tags.map(function(tag) { return '#' + tag; }).join('  ') : '',
				};
			},
			swiperChange(e) {
				this.swiperCurrent = e.detail.current;
			},
			recordBannerAction(banner, action) {
				if (!banner || !banner.id) return;
				var actionKey = banner.id + ':' + action;
				var now = Date.now();
				if (action !== 'show' && this.bannerActionTrackedAt[actionKey] && now - this.bannerActionTrackedAt[actionKey] < 1500) {
					return;
				}
				this.bannerActionTrackedAt[actionKey] = now;
				AUTH.recordBanner(banner.id, action).catch(function() {});
			},
			trackActivityCardView() {
				if (!this.activityCard || this.homePromptType !== 'activity') return;
				if (this.lastActivityShownId === this.activityCard.id) return;
				this.lastActivityShownId = this.activityCard.id;
				this.recordBannerAction(this.activityCard, 'show');
			},
			getBannerStorageKey(banner, type) {
				if (!banner || !banner.id) return '';
				return 'activity_' + type + '_' + banner.id;
			},
			getBannerDisplayType(banner) {
				if (!banner) return '';
				return banner.display_type || (banner.image_url ? 'image_popup' : 'text_card');
			},
			findActivityBanner(list, displayType) {
				list = list || [];
				for (var i = 0; i < list.length; i++) {
					var item = list[i];
					if (!item) continue;
					if (this.getBannerDisplayType(item) === displayType) return item;
				}
				return null;
			},
			queueBannerPopup(banner, now) {
				if (!banner || this.activeBanner) return;
				var popupKey = this.getBannerStorageKey(banner, 'popup_shown');
				var popupShownAt = uni.getStorageSync(popupKey);
				if (popupShownAt && now - popupShownAt < 24 * 60 * 60 * 1000) return;
				this.stopBannerPopupTimer();
				this._bannerPopupTimer = setTimeout(function() {
					this._bannerPopupTimer = null;
					if (this.showInviteLanding || this.storeNoticeVisible || this.activeBanner) return;
					this.activeBanner = banner;
					uni.setStorageSync(popupKey, Date.now());
					this.recordBannerAction(banner, 'show');
				}.bind(this), 1200);
			},
			isTabBarPath(url) {
				var path = String(url || '').split('?')[0].replace(/^\//, '');
				return [
					'pages/index/index',
					'pages/voucher/voucher',
					'pages/tabBar/appoint/appoint',
					'pages/group/group',
					'pages/user/user'
				].indexOf(path) >= 0;
			},
			openActivityTarget(banner) {
				if (!banner) return;
				var value = banner.link_value || '';
				if (banner.link_type === 'page' && value) {
					var url = value.charAt(0) === '/' ? value : '/' + value;
					var baseUrl = url.split('?')[0];
					if (this.isTabBarPath(baseUrl)) {
						uni.switchTab({ url: baseUrl });
					} else {
						uni.navigateTo({ url: url });
					}
				} else if (banner.link_type === 'webview' && value) {
					uni.showToast({ title: '外链活动请联系客服查看', icon: 'none' });
				}
			},
			closeBanner(options) {
				var skipRecord = options && options.skipRecord === true;
				if (!skipRecord) this.recordBannerAction(this.activeBanner, 'close');
				this.activeBanner = null;
			},
			goBannerLink() {
				if (!this.activeBanner) return;
				var banner = this.activeBanner;
				var hasTarget = banner.link_type !== 'none' && !!banner.link_value;
				if (hasTarget) {
					this.recordBannerAction(banner, 'click');
					this.openActivityTarget(banner);
				}
				this.closeBanner({ skipRecord: true });
			},
			checkBanner() {
				if (this.bannerLoading) return;
				var checkedAt = Date.now();
				if (this.bannerLastCheckedAt && checkedAt - this.bannerLastCheckedAt < 5 * 60 * 1000) return;
				this.bannerLoading = true;
				AUTH.activeBanners().then(res => {
					this.bannerLastCheckedAt = Date.now();
					if (res._status !== 0 || !res.data) return;
					var list = res.data || [];
					var now = Date.now();
					var card = this.findActivityBanner(list, 'text_card');
					if (card) {
						var cardKey = this.getBannerStorageKey(card, 'card_closed');
						var cardClosedAt = uni.getStorageSync(cardKey);
						if (!cardClosedAt || now - cardClosedAt >= 12 * 60 * 60 * 1000) {
							if (!this.activityCard || this.activityCard.id !== card.id) {
								this.activityCard = card;
							}
						} else {
							this.activityCard = null;
						}
					} else {
						this.activityCard = null;
					}
					var popup = this.findActivityBanner(list, 'image_popup');
					this.queueBannerPopup(popup, now);
				}).catch(function() {
				}).then(function() {
					this.bannerLoading = false;
				}.bind(this));
			},
			closeActivityCard() {
				if (!this.activityCard) return;
				this.recordBannerAction(this.activityCard, 'close');
				var key = this.getBannerStorageKey(this.activityCard, 'card_closed');
				if (key) uni.setStorageSync(key, Date.now());
				this.activityCard = null;
			},
			goActivityCard() {
				if (!this.activityCard) return;
				var card = this.activityCard;
				this.recordBannerAction(card, 'click');
				this.openActivityTarget(card);
			},
		}
	}
</script>

<style lang="scss">
/* ===== 2026 首页重构 ===== */
page {
	background: #F8F6F2;
}

.page-wrapper {
	min-height: 100vh;
	padding-bottom: calc(40rpx + env(safe-area-inset-bottom));
	background: #F8F6F2;
}

.marketing-popup {
	position: fixed;
	top: 0;
	left: 0;
	right: 0;
	bottom: 0;
	z-index: 10000;
	padding: 44rpx;
	box-sizing: border-box;
	display: flex;
	align-items: center;
	justify-content: center;
	background: rgba(25, 21, 18, 0.56);
}

.marketing-panel {
	width: 100%;
	max-width: 620rpx;
	max-height: calc(100vh - 88rpx);
	overflow-y: auto;
	border-radius: 16rpx;
	background: #FFF;
	box-shadow: 0 20rpx 60rpx rgba(45, 36, 30, 0.24);
}

.marketing-media {
	position: relative;
	width: 100%;
	height: 380rpx;
	background: #E9E4DE;
	overflow: hidden;
}

.marketing-image {
	width: 100%;
	height: 100%;
}

.marketing-close {
	position: absolute;
	top: 16rpx;
	right: 16rpx;
	width: 52rpx;
	height: 52rpx;
	border-radius: 8rpx;
	display: flex;
	align-items: center;
	justify-content: center;
	background: rgba(25, 21, 18, 0.66);
	font-size: 22rpx;
	color: #FFF;
}

.marketing-copy {
	padding: 24rpx 24rpx 18rpx;
}

.marketing-kicker {
	display: block;
	font-size: 20rpx;
	font-weight: 700;
	color: #B05E37;
}

.marketing-title {
	display: block;
	margin-top: 5rpx;
	font-size: 32rpx;
	line-height: 1.3;
	font-weight: 800;
	color: #332D28;
}

.marketing-sub {
	display: block;
	margin-top: 8rpx;
	font-size: 22rpx;
	line-height: 1.5;
	color: #746A62;
}

.marketing-actions {
	display: grid;
	grid-template-columns: 1fr 1.45fr;
	gap: 12rpx;
	padding: 0 24rpx 24rpx;
}

.marketing-actions.single {
	grid-template-columns: 1fr;
}

.marketing-secondary,
.marketing-primary {
	height: 74rpx;
	border-radius: 12rpx;
	display: flex;
	align-items: center;
	justify-content: center;
	font-size: 25rpx;
	font-weight: 800;
}

.marketing-secondary {
	background: #F1EDE8;
	color: #746A62;
}

.marketing-primary {
	background: #C96B3F;
	color: #FFF;
}

.notice-popup {
	position: fixed;
	top: 0;
	left: 0;
	right: 0;
	bottom: 0;
	z-index: 10010;
	padding: 44rpx;
	box-sizing: border-box;
	display: flex;
	align-items: center;
	justify-content: center;
	background: rgba(25, 21, 18, 0.54);
}

.notice-panel {
	width: 100%;
	max-width: 620rpx;
	max-height: calc(100vh - 88rpx);
	padding: 28rpx;
	box-sizing: border-box;
	overflow-y: auto;
	border-radius: 16rpx;
	background: #FFF;
	box-shadow: 0 20rpx 56rpx rgba(45, 36, 30, 0.2);
}

.notice-head {
	display: flex;
	align-items: flex-start;
	justify-content: space-between;
	gap: 20rpx;
	margin-bottom: 20rpx;
}

.notice-kicker {
	display: block;
	font-size: 20rpx;
	font-weight: 700;
	color: #B05E37;
}

.notice-title {
	display: block;
	margin-top: 4rpx;
	font-size: 34rpx;
	font-weight: 800;
	color: #332D28;
}

.notice-close {
	width: 52rpx;
	height: 52rpx;
	border-radius: 8rpx;
	background: #F3ECE5;
	color: #7F746B;
	display: flex;
	align-items: center;
	justify-content: center;
	font-size: 22rpx;
	flex-shrink: 0;
}

.notice-list {
	display: flex;
	flex-direction: column;
	gap: 12rpx;
}

.notice-line {
	display: flex;
	align-items: flex-start;
	gap: 12rpx;
	padding: 16rpx;
	border-radius: 12rpx;
	background: #F7F5F1;
}

.notice-dot {
	width: 36rpx;
	font-size: 25rpx;
	line-height: 1.45;
	flex-shrink: 0;
}

.notice-copy {
	flex: 1;
	font-size: 23rpx;
	line-height: 1.55;
	color: #615850;
}

.weekday-banner {
	margin: 18rpx 24rpx 0;
	padding: 20rpx 22rpx;
	border-radius: 22rpx;
	border: 2rpx solid #221F1D;
	background: linear-gradient(125deg, #FFF7EC, #FFE8D4);
	box-shadow: 4rpx 4rpx 0 rgba(34, 31, 29, 0.10);
}

.weekday-banner-top {
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 12rpx;
}

.weekday-banner-badge {
	padding: 4rpx 14rpx;
	border-radius: 8rpx;
	background: #F2B94B;
	color: #221F1D;
	font-size: 21rpx;
	font-weight: 800;
}

.weekday-banner-status { color: #78614B; font-size: 21rpx; font-weight: 600; }

.weekday-banner-body {
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 16rpx;
	margin-top: 10rpx;
}

.weekday-banner-left {
	flex: 1;
	min-width: 0;
}

.weekday-banner-offer {
	display: flex;
	align-items: baseline;
	gap: 14rpx;
	flex-wrap: wrap;
}

.weekday-banner-title { font-size: 29rpx; font-weight: 800; color: #221F1D; }
.weekday-banner-price { display: flex; align-items: baseline; gap: 3rpx; color: #E05A36; }
.weekday-price-currency { font-size: 26rpx; font-weight: 700; }
.weekday-price-value { font-size: 46rpx; font-weight: 800; line-height: 1.1; }
.weekday-price-unit { font-size: 22rpx; margin-left: 2rpx; }
.weekday-banner-sub { display: block; margin-top: 6rpx; font-size: 22rpx; color: #6E5847; line-height: 1.45; overflow-wrap: anywhere; }
.weekday-banner-note { display: block; margin-top: 10rpx; padding-top: 10rpx; border-top: 1rpx dashed rgba(224, 90, 54, 0.22); font-size: 21rpx; line-height: 1.4; color: #7D6756; }
.weekday-banner-cta {
	flex-shrink: 0;
	padding: 14rpx 22rpx;
	border-radius: 14rpx;
	background: #E05A36;
	border: 2rpx solid #221F1D;
	color: #FFF;
	font-size: 23rpx;
	font-weight: 800;
	box-shadow: 0 4rpx 0 rgba(34, 31, 29, 0.16);
	white-space: nowrap;
}

.notice-confirm {
	margin-top: 22rpx;
	height: 76rpx;
	border-radius: 12rpx;
	background: #C96B3F;
	color: #FFF;
	font-size: 26rpx;
	font-weight: 800;
	display: flex;
	align-items: center;
	justify-content: center;
}

.home-navbar {
	display: flex;
	align-items: center;
	padding: env(safe-area-inset-top) 220rpx 0 28rpx;
	height: calc(env(safe-area-inset-top) + 88rpx);
	box-sizing: border-box;
}

.home-navbar-name {
	font-size: 28rpx;
	font-weight: 800;
	color: #514234;
	white-space: nowrap;
	overflow: hidden;
	text-overflow: ellipsis;
}

.home-hero {
	position: relative;
	height: 496rpx;
	margin: 12rpx 24rpx 0;
	border-radius: 26rpx;
	background: #E7DCCF;
	overflow: hidden;
	box-shadow: 0 14rpx 34rpx rgba(51, 45, 40, 0.13);
}

.hero-media,
.hero-image,
.hero-fallback {
	position: absolute;
	top: 0;
	left: 0;
	width: 100%;
	height: 100%;
}

.hero-fallback {
	background: linear-gradient(135deg, #F2DBC0, #F9EDDA 65%, #E5EADD);
}

.hero-fallback::before,
.hero-fallback::after {
	content: '';
	position: absolute;
	width: 240rpx;
	height: 240rpx;
	border: 2rpx solid rgba(165, 121, 79, 0.16);
	border-radius: 50%;
	right: -76rpx;
	top: 98rpx;
}

.hero-fallback::after {
	width: 180rpx;
	height: 180rpx;
	right: -46rpx;
	top: 128rpx;
}

.hero-logo {
	position: absolute;
	top: 110rpx;
	right: 28rpx;
	width: 104rpx;
	height: 104rpx;
	border-radius: 26rpx;
	transform: rotate(8deg);
}

.hero-scrim {
	position: absolute;
	top: 0;
	left: 0;
	right: 0;
	bottom: 0;
	background: linear-gradient(180deg, rgba(28, 25, 21, 0.2), rgba(28, 25, 21, 0.06) 20%, rgba(28, 25, 21, 0.84) 100%);
	pointer-events: none;
}

.no-photo .hero-scrim { background: none; }

.hero-topbar {
	position: absolute;
	top: 24rpx;
	left: 24rpx;
	right: 24rpx;
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 12rpx;
	z-index: 2;
}

.store-status {
	min-height: 46rpx;
	padding: 0 14rpx;
	display: flex;
	align-items: center;
	gap: 8rpx;
	border-radius: 999rpx;
	background: rgba(255, 255, 255, 0.94);
	font-size: 22rpx;
	font-weight: 700;
	color: #3E352E;
	flex-shrink: 0;
}

.store-status-dot {
	width: 10rpx;
	height: 10rpx;
	border-radius: 50%;
	background: #8B8178;
}

.store-status.open .store-status-dot { background: #3F8C52; }
.store-status.open { color: #2F6F40; }
.store-status.closing .store-status-dot { background: #D99028; }
.store-status.closing { color: #9A641E; }
.store-status.closed .store-status-dot { background: #A65A4E; }
.store-status.closed { color: #86493F; }

.hero-hours {
	padding: 10rpx 14rpx;
	border-radius: 999rpx;
	background: rgba(31, 27, 24, 0.54);
	font-size: 22rpx;
	color: #FFF;
	text-align: right;
}

.no-photo .hero-hours {
	background: rgba(255, 255, 255, 0.6);
	color: #675649;
}

.hero-content {
	position: absolute;
	left: 28rpx;
	right: 28rpx;
	bottom: 46rpx;
	z-index: 2;
}

.hero-kicker {
	display: block;
	font-size: 23rpx;
	font-weight: 700;
	color: #F3CE9B;
}

.hero-title {
	display: block;
	margin-top: 12rpx;
	font-size: 48rpx;
	line-height: 1.28;
	font-weight: 800;
	color: #FFF;
	letter-spacing: 1rpx;
}

.hero-subtitle {
	display: block;
	margin-top: 12rpx;
	font-size: 24rpx;
	line-height: 1.5;
	color: rgba(255, 255, 255, 0.9);
}

.hero-value-line {
	display: flex;
	align-items: baseline;
	flex-wrap: wrap;
	gap: 10rpx;
	margin-top: 18rpx;
}

.hero-value-main {
	font-size: 27rpx;
	font-weight: 800;
	color: #FFF;
}

.hero-value-separator,
.hero-value-sub {
	font-size: 22rpx;
	color: rgba(255, 255, 255, 0.85);
}

.no-photo .hero-kicker { color: #93603F; }
.no-photo .hero-title { color: #473629; }
.no-photo .hero-subtitle,
.no-photo .hero-value-separator,
.no-photo .hero-value-sub { color: #75604E; }
.no-photo .hero-value-main { color: #9A4A26; }

.hero-actions {
	display: flex;
	align-items: center;
	gap: 14rpx;
	margin-top: 24rpx;
}

.hero-book,
.hero-location {
	min-height: 76rpx;
	display: flex;
	align-items: center;
	justify-content: center;
	box-sizing: border-box;
	padding: 16rpx 24rpx;
	border-radius: 18rpx;
	font-size: 25rpx;
	font-weight: 700;
}

.hero-book {
	flex: 1;
	background: #E05A36;
	border: 2rpx solid #221F1D;
	color: #FFF;
	gap: 8rpx;
	box-shadow: 0 6rpx 0 rgba(34, 31, 29, 0.26);
}

.hero-book text { font-size: 28rpx; }

.hero-location {
	flex: 1;
	border: 1rpx solid rgba(255, 255, 255, 0.44);
	background: rgba(255, 255, 255, 0.16);
	color: #FFF;
	backdrop-filter: blur(8px);
}

.no-photo .hero-book { background: #C96B3F; color: #FFF; box-shadow: 0 8rpx 20rpx rgba(185, 87, 48, 0.24); }
.no-photo .hero-location { color: #5C493A; border-color: #CFB99F; background: rgba(255, 255, 255, 0.65); }
.home-action-pressed { opacity: 0.8; }

.hero-dots {
	position: absolute;
	right: 28rpx;
	bottom: 18rpx;
	display: flex;
	align-items: center;
	gap: 8rpx;
	z-index: 3;
}

.hero-dot {
	width: 8rpx;
	height: 8rpx;
	border-radius: 50%;
	background: rgba(255, 255, 255, 0.45);
}

.hero-dot.active {
	width: 24rpx;
	border-radius: 4rpx;
	background: #FFF;
}

.play-section,
.service-section,
.store-section,
.review-section {
	margin: 0 24rpx;
	padding-top: 32rpx;
}

.section-heading {
	display: flex;
	align-items: flex-end;
	justify-content: space-between;
	gap: 20rpx;
	margin-bottom: 20rpx;
}

.section-heading.compact {
	margin-bottom: 16rpx;
}

.section-kicker {
	display: block;
	font-size: 22rpx;
	color: #92755C;
}

.section-title {
	display: block;
	margin-top: 4rpx;
	font-size: 34rpx;
	line-height: 1.25;
	font-weight: 800;
	color: #332D28;
	letter-spacing: 0;
}

.section-heading-note,
.section-summary {
	font-size: 22rpx;
	color: #786E63;
}

.section-summary {
	display: block;
	margin-top: 6rpx;
}

.section-link {
	flex-shrink: 0;
	font-size: 22rpx;
	font-weight: 700;
	color: #B05E37;
}

.play-grid {
	display: grid;
	grid-template-columns: minmax(0, 1fr) minmax(0, 1fr);
	gap: 16rpx;
}

.play-option {
	min-width: 0;
	min-height: 304rpx;
	padding: 24rpx;
	box-sizing: border-box;
	border: 2rpx solid #221F1D;
	border-radius: 24rpx;
	background: #FFF;
	box-shadow: 4rpx 4rpx 0 rgba(34, 31, 29, 0.08);
	display: flex;
	flex-direction: column;
}

.play-option.hall,
.play-option.full { grid-column: 1 / -1; }

.play-option.hall {
	min-height: 0;
	position: relative;
	padding-right: 132rpx;
	background: #FFFCF7;
}

.play-option.perler { background: #EBF7F4; border-color: #221F1D; }
.play-option.room { background: #F4F5FC; border-color: #221F1D; }

.play-option-head {
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 10rpx;
}

.play-option.hall .play-option-head {
	position: absolute;
	right: 24rpx;
	top: 28rpx;
}

.play-option.hall .play-option-badge { display: none; }

.play-option-badge {
	padding: 4rpx 12rpx;
	border-radius: 8rpx;
	background: #EEF0FB;
	font-size: 20rpx;
	font-weight: 700;
	color: #5663B8;
}

.perler .play-option-badge { background: rgba(45, 138, 116, 0.14); color: #2D8A74; }

.play-icon {
	position: relative;
	width: 64rpx;
	height: 58rpx;
	box-sizing: border-box;
	flex-shrink: 0;
	color: #926448;
}

.play-icon.dice {
	width: 68rpx;
	height: 68rpx;
	border: 3rpx solid #C98659;
	background: #F6E4D1;
	border-radius: 18rpx;
	transform: rotate(10deg);
}

.dice .play-icon-detail {
	position: absolute;
	width: 9rpx;
	height: 9rpx;
	border-radius: 50%;
	background: #AB6941;
}

.dice .a { top: 15rpx; left: 15rpx; }
.dice .b { top: 15rpx; right: 15rpx; }
.dice .c { bottom: 15rpx; left: 15rpx; }
.dice .d { bottom: 15rpx; right: 15rpx; }

.play-icon.controller {
	margin-top: 6rpx;
	height: 46rpx;
	border: 3rpx solid #B48D6F;
	border-radius: 18rpx 18rpx 14rpx 14rpx;
	background: #E6D6C6;
}

.controller .a,
.controller .b { position: absolute; background: #87644D; border-radius: 2rpx; }
.controller .a { left: 11rpx; top: 18rpx; width: 20rpx; height: 4rpx; }
.controller .b { left: 19rpx; top: 10rpx; width: 4rpx; height: 20rpx; }
.controller .c,
.controller .d { position: absolute; width: 7rpx; height: 7rpx; border-radius: 50%; background: #B57550; }
.controller .c { right: 11rpx; top: 11rpx; }
.controller .d { right: 18rpx; top: 22rpx; }

.pixels .play-icon-detail {
	position: absolute;
	width: 19rpx;
	height: 19rpx;
	border-radius: 4rpx;
	background: #91AD85;
}

.pixels .a { top: 3rpx; left: 23rpx; background: #D8B17B; }
.pixels .b { top: 25rpx; left: 1rpx; }
.pixels .c { top: 25rpx; left: 23rpx; background: #597E54; }
.pixels .d { top: 25rpx; left: 45rpx; }

.play-option-name {
	display: block;
	margin-top: 16rpx;
	font-size: 30rpx;
	line-height: 1.3;
	font-weight: 800;
	color: #3C332B;
}

.hall .play-option-name { margin-top: 0; }

.play-option-desc {
	display: block;
	margin-top: 10rpx;
	font-size: 23rpx;
	line-height: 1.55;
	color: #776C60;
	flex: 1;
}

.play-inclusions {
	display: flex;
	flex-wrap: wrap;
	gap: 10rpx;
	margin-top: 16rpx;
}

.play-inclusions text {
	padding: 5rpx 10rpx;
	border-radius: 8rpx;
	background: #F5EEE4;
	font-size: 21rpx;
	color: #80654D;
}

.play-option-foot {
	display: flex;
	align-items: center;
	justify-content: space-between;
	flex-wrap: wrap;
	gap: 10rpx;
	margin-top: 22rpx;
}

.hall .play-option-foot { margin-right: -108rpx; }

.play-option-price {
	font-size: 26rpx;
	font-weight: 800;
	color: #E05A36;
}

.perler .play-option-price { color: #2D8A74; }
.room .play-option-price { color: #5663B8; font-size: 25rpx; }

.play-option-action {
	font-size: 23rpx;
	font-weight: 800;
	color: #E05A36;
	white-space: nowrap;
}

.hall .play-option-action {
	padding: 12rpx 24rpx;
	border-radius: 14rpx;
	background: #E05A36;
	border: 2rpx solid #221F1D;
	color: #FFF;
	box-shadow: 0 4rpx 0 rgba(34, 31, 29, 0.16);
}

.perler .play-option-action { color: #2D8A74; }
.room .play-option-action { color: #5663B8; }

.home-prompt {
	margin: 24rpx 24rpx 0;
	padding: 22rpx;
	display: flex;
	align-items: center;
	gap: 16rpx;
	border: 1rpx solid #E5DDD2;
	border-radius: 20rpx;
	background: #FFF;
	box-shadow: 0 4rpx 14rpx rgba(51, 45, 40, 0.04);
}

.home-prompt.invite { border-left: 6rpx solid #C96B3F; }
.home-prompt.activity { border-left: 6rpx solid #4E7754; }
.home-prompt.coupon { border-left: 6rpx solid #B5534F; }
.home-prompt.checkin { border-left: 6rpx solid #D99028; }

.home-prompt-icon {
	width: 58rpx;
	height: 58rpx;
	border-radius: 14rpx;
	display: flex;
	align-items: center;
	justify-content: center;
	flex-shrink: 0;
	background: #F5EEE6;
	font-size: 24rpx;
	font-weight: 800;
	color: #6A5B50;
}

.home-prompt-copy,
.service-copy,
.social-copy,
.store-row-copy {
	flex: 1;
	min-width: 0;
}

.home-prompt-kicker {
	display: block;
	font-size: 21rpx;
	font-weight: 700;
	color: #9B6A4E;
}

.home-prompt-title {
	display: block;
	margin-top: 4rpx;
	font-size: 27rpx;
	font-weight: 800;
	line-height: 1.3;
	color: #332D28;
}

.home-prompt-sub {
	display: block;
	margin-top: 5rpx;
	font-size: 22rpx;
	line-height: 1.45;
	color: #7D7269;
}

.home-prompt-side {
	display: flex;
	flex-direction: column;
	align-items: flex-end;
	flex-shrink: 0;
}

.home-prompt-action {
	font-size: 22rpx;
	font-weight: 800;
	color: #B95730;
	white-space: nowrap;
}

.home-prompt-close {
	margin-top: 12rpx;
	padding: 4rpx 8rpx;
	font-size: 21rpx;
	color: #A79C93;
}

.service-list {
	display: flex;
	flex-direction: column;
	gap: 14rpx;
}

.service-row {
	min-height: 118rpx;
	padding: 20rpx 22rpx;
	display: flex;
	align-items: center;
	gap: 16rpx;
	box-sizing: border-box;
	border: 1rpx solid #E5DDD2;
	border-radius: 20rpx;
	background: #FFF;
	box-shadow: 0 4rpx 14rpx rgba(51, 45, 40, 0.035);
}

.service-mark,
.social-mark,
.store-row-mark {
	width: 58rpx;
	height: 58rpx;
	border-radius: 14rpx;
	display: flex;
	align-items: center;
	justify-content: center;
	flex-shrink: 0;
	font-size: 24rpx;
	font-weight: 800;
}

.service-row.perler .service-mark {
	background: #3F7B6C;
	color: #FFF;
}

.service-row.saver .service-mark {
	background: #4E7754;
	color: #FFF;
}

.service-title {
	display: block;
	font-size: 27rpx;
	font-weight: 800;
	color: #332D28;
}

.service-sub {
	display: block;
	margin-top: 5rpx;
	font-size: 22rpx;
	line-height: 1.45;
	color: #7D7269;
}

.service-action {
	flex-shrink: 0;
	font-size: 22rpx;
	font-weight: 800;
	color: #5C6B5E;
	white-space: nowrap;
}

.social-section {
	margin: 24rpx 24rpx 0;
	padding: 24rpx;
	display: flex;
	align-items: center;
	gap: 18rpx;
	border: 1rpx solid #CFE0D0;
	border-radius: 24rpx;
	background: #EDF4EE;
	box-shadow: 0 6rpx 16rpx rgba(78, 119, 84, 0.06);
}

.social-mark {
	background: #4E7754;
	color: #FFF;
}

.social-kicker {
	display: block;
	font-size: 21rpx;
	font-weight: 700;
	color: #4E7754;
}

.social-title {
	display: block;
	margin-top: 4rpx;
	font-size: 29rpx;
	line-height: 1.3;
	font-weight: 800;
	color: #2E3D31;
}

.social-desc {
	display: block;
	margin-top: 6rpx;
	font-size: 22rpx;
	line-height: 1.45;
	color: #5E6E61;
}

.social-action {
	flex-shrink: 0;
	padding: 10rpx 18rpx;
	border-radius: 12rpx;
	background: #4E7754;
	font-size: 22rpx;
	font-weight: 700;
	color: #FFF;
	white-space: nowrap;
}

.store-panel {
	border: 1rpx solid #E5DDD2;
	border-radius: 24rpx;
	background: #FFF;
	box-shadow: 0 4rpx 14rpx rgba(51, 45, 40, 0.04);
	overflow: hidden;
}

.store-primary-row {
	min-height: 124rpx;
	padding: 22rpx;
	display: flex;
	align-items: center;
	gap: 16rpx;
	box-sizing: border-box;
	border-bottom: 1rpx solid #EFE9E2;
}

.store-row-mark {
	background: #C96B3F;
	color: #FFF;
}

.store-row-label,
.store-detail-label {
	display: block;
	font-size: 21rpx;
	color: #8E8379;
}

.store-row-value {
	display: block;
	margin-top: 5rpx;
	font-size: 25rpx;
	font-weight: 700;
	line-height: 1.42;
	color: #332D28;
}

.store-row-action {
	flex-shrink: 0;
	font-size: 22rpx;
	font-weight: 800;
	color: #B95730;
}

.store-detail-grid {
	display: grid;
	grid-template-columns: 1fr 1fr;
}

.store-detail {
	min-width: 0;
	padding: 22rpx;
	box-sizing: border-box;
}

.store-detail + .store-detail {
	border-left: 1rpx solid #EFE9E2;
}

.store-detail-value {
	display: block;
	margin-top: 7rpx;
	font-size: 25rpx;
	font-weight: 800;
	line-height: 1.35;
	color: #3E3731;
}

.store-detail-value.accent { color: #B95730; }

.store-detail-action {
	display: block;
	margin-top: 8rpx;
	font-size: 21rpx;
	color: #8A8077;
}

.home-review-list {
	display: flex;
	flex-direction: column;
	gap: 14rpx;
}

.review-card {
	padding: 22rpx;
	box-sizing: border-box;
	border: 1rpx solid #E5DDD2;
	border-radius: 20rpx;
	background: #FFF;
	box-shadow: 0 4rpx 14rpx rgba(51, 45, 40, 0.035);
}

.review-header {
	display: flex;
	align-items: center;
}

.review-avatar {
	width: 54rpx;
	height: 54rpx;
	border-radius: 50%;
	display: flex;
	align-items: center;
	justify-content: center;
	background: #F1E8DE;
	font-size: 24rpx;
	font-weight: 700;
	color: #7A5C46;
}

.review-meta {
	flex: 1;
	min-width: 0;
	margin-left: 14rpx;
}

.review-name {
	display: block;
	font-size: 25rpx;
	font-weight: 800;
	color: #332D28;
}

.review-stars {
	display: flex;
	gap: 3rpx;
	margin-top: 4rpx;
}

.star {
	font-size: 20rpx;
	color: #D8D1C9;
}

.star.filled { color: #D99028; }

.review-badge {
	flex-shrink: 0;
	padding: 5rpx 12rpx;
	border-radius: 8rpx;
	background: #F5EEE6;
	font-size: 20rpx;
	color: #9A5C3D;
	white-space: nowrap;
}

.review-tag-line {
	display: block;
	margin-top: 12rpx;
	font-size: 21rpx;
	color: #4E7754;
}

.review-text {
	display: -webkit-box;
	margin-top: 10rpx;
	overflow: hidden;
	-webkit-line-clamp: 2;
	-webkit-box-orient: vertical;
	font-size: 24rpx;
	line-height: 1.55;
	color: #5C534A;
}

.review-time {
	display: block;
	margin-top: 8rpx;
	font-size: 20rpx;
	color: #9C9289;
}

@media screen and (max-width: 360px) {
	.hero-title { font-size: 45rpx; }
	.hero-book, .hero-location { padding-left: 16rpx; padding-right: 16rpx; }
	.play-option { padding: 22rpx; }
	.play-option.hall { padding-right: 112rpx; }
	.hall .play-option-foot { margin-right: -90rpx; }
	.play-option-head { flex-wrap: wrap; }
	.social-section { gap: 12rpx; padding: 22rpx; }
	.social-mark { width: 48rpx; height: 48rpx; }
	.social-title { font-size: 27rpx; }
	.service-row { flex-wrap: wrap; }
	.service-action { margin-left: 72rpx; }
}

/* ===== 2027 元旦新年红金皮肤 ===== */
.home-navbar-festival {
	margin-left: 12rpx;
	padding: 4rpx 12rpx;
	border-radius: 999rpx;
	background: #F7D37A;
	border: 2rpx solid #7A1418;
	color: #7A1418;
	font-size: 19rpx;
	font-weight: 800;
	line-height: 1.3;
	flex-shrink: 0;
}

.page-wrapper.theme-new-year {
	background: radial-gradient(circle at 10% 18%, rgba(244, 196, 87, 0.16), transparent 36%),
		radial-gradient(circle at 90% 34%, rgba(200, 40, 41, 0.08), transparent 38%),
		#FFF7F0;
}

.page-wrapper.theme-new-year .home-navbar {
	background: linear-gradient(135deg, #B51D24 0%, #C82829 65%, #D63932 100%);
}

.page-wrapper.theme-new-year .home-navbar-name {
	color: #FFF6DF;
}

.page-wrapper.theme-new-year .home-hero {
	border: 2rpx solid #F4C457;
	box-shadow: 0 14rpx 34rpx rgba(169, 27, 34, 0.16);
}

.page-wrapper.theme-new-year .hero-kicker {
	color: #FFE49E;
}

.page-wrapper.theme-new-year .hero-book {
	background: linear-gradient(135deg, #D9302E 0%, #B81A22 100%);
	border-color: #221F1D;
	box-shadow: 0 6rpx 0 rgba(122, 20, 24, 0.34);
}

.page-wrapper.theme-new-year .weekday-banner {
	background: linear-gradient(125deg, #FFFDF8 0%, #FFEBE3 100%);
	box-shadow: 4rpx 4rpx 0 rgba(184, 26, 34, 0.14);
}

.page-wrapper.theme-new-year .weekday-banner-badge {
	background: #F4C457;
	color: #7A1418;
}

.page-wrapper.theme-new-year .weekday-banner-price,
.page-wrapper.theme-new-year .play-option-price,
.page-wrapper.theme-new-year .section-link,
.page-wrapper.theme-new-year .store-detail-value.accent {
	color: #C82829;
}

.page-wrapper.theme-new-year .weekday-banner-cta,
.page-wrapper.theme-new-year .hall .play-option-action,
.page-wrapper.theme-new-year .notice-confirm {
	background: #C82829;
}

.page-wrapper.theme-new-year .play-option.hall {
	background: #FFFDF8;
	box-shadow: 4rpx 4rpx 0 rgba(184, 26, 34, 0.10);
}

.page-wrapper.theme-new-year .social-section {
	border-color: #221F1D;
	box-shadow: 4rpx 4rpx 0 rgba(184, 26, 34, 0.12);
}

.page-wrapper.theme-new-year .social-action {
	color: #C82829;
}
</style>
