<template>
	<view :class="pageThemeClass">
		<!-- 自定义导航栏 -->
		<view class="custom-nav">
			<view class="nav-content">
				<text class="nav-title">个人中心</text>
			</view>
		</view>

		<!-- 节日轻量顶栏挂饰（非节日自动隐藏） -->
		<festival-decor :theme="siteTheme" variant="header" />

		<!-- 1. 冒险者通行证身份与资产卡 -->
		<view class="profile-panel">
			<view class="profile-festival-row" v-if="isNewYearTheme">
				<view class="profile-festival-left">
					<image class="profile-festival-sheep" src="/static/festival-sheep-2027.jpg" mode="aspectFill" />
					<text class="profile-festival-badge">2027 羊年通行证</text>
				</view>
				<text class="profile-festival-note">喜气洋洋 · 羊眉吐气 ✦</text>
			</view>

			<view class="profile-top" v-if="hasLogin">
				<view class="avatar-wrap" @tap="openAuthorizationModal">
					<image class="avatar" :src="avatarUrl || '/static/missing-face.png'"></image>
					<view class="avatar-badge" :style="memberBgStyle">
						<text class="badge-icon">{{ memberIcon }}</text>
					</view>
				</view>
				<view class="profile-info">
					<view class="profile-name-row">
						<text class="nickname">{{ userInfo && userInfo.nickname || '游客' }}</text>
						<view class="member-tag" :style="memberBgStyle">
							<text class="tag-icon">{{ memberIcon }}</text>
							<text class="tag-name">{{ memberLevelName }}</text>
						</view>
					</view>
					<view class="member-no-row" v-if="memberNo" @tap="copyMemberNo">
						<text class="member-no">会员号 {{ memberNo }}</text>
						<text class="member-no-copy">复制</text>
					</view>
				</view>
				<view class="edit-btn" @tap="openAuthorizationModal">
					<text>编辑</text>
				</view>
			</view>

			<view class="profile-top guest" v-else>
				<view class="avatar-wrap guest-avatar">
					<image class="avatar" src="/static/missing-face.png"></image>
				</view>
				<view class="profile-info">
					<text class="nickname">Hi，游客</text>
					<text class="guest-tip">登录领每日签到积分与搭子邀请礼</text>
				</view>
				<view class="login-btn" @tap="handleLogin">
					<text>点击登录</text>
				</view>
			</view>

			<view class="asset-grid">
				<view class="asset-item" @tap="goBalance">
					<text class="asset-value">{{ balanceText }}</text>
					<text class="asset-label">余额</text>
				</view>
				<view class="asset-item" @tap="goPointsCenter">
					<text class="asset-value">{{ availablePointsText }}</text>
					<text class="asset-label">{{ hasLogin ? '可用积分' : '积分' }}</text>
				</view>
			</view>
			<view class="points-retention" v-if="hasLogin" @tap="goPointsCenter">
				<view class="points-retention-copy">
					<text class="points-retention-link">⚡ 积分福利</text>
					<text class="points-retention-hint">可兑换到店礼或按规则抵扣消费</text>
				</view>
				<text class="points-retention-go">去兑换 ›</text>
			</view>
		</view>

		<!-- 2. 每日投骰签到（提权至黄金首屏，默认展开 7 日积分棋盘） -->
		<view :class="checkInSectionClass">
			<view class="checkin-header">
				<view class="checkin-title-wrap">
					<text class="section-title">🎲 每日投骰签到</text>
					<text :class="checkInStatusPillClass">{{ checkInHeaderPillText }}</text>
				</view>
				<text class="checkin-milestone-pill" v-if="checkInMilestoneHint">{{ checkInMilestoneHint }}</text>
			</view>

			<!-- 7 日奖励棋盘（一眼看到每一天精确积分与第 3 / 7 天大宝箱） -->
			<view class="checkin-week-track">
				<view
					v-for="step in checkInBoardSteps"
					:key="step.day"
					:class="step.className"
				>
					<text class="week-step-day">{{ step.dayText }}</text>
					<text class="week-step-icon">{{ step.icon }}</text>
					<text class="week-step-pts">{{ step.pointsText }}</text>
				</view>
			</view>

			<!-- 已登录行动栏 -->
			<view :class="checkInMainClass" v-if="hasLogin">
				<view class="mini-dice-face" @tap="doCheckIn">
					<view
						v-for="dot in checkInDiceDots"
						:key="dot.key"
						:class="dot.className"
					></view>
				</view>
				<view class="checkin-copy">
					<text class="checkin-title">{{ checkInActionTitle }}</text>
					<text class="checkin-sub">{{ checkInActionSub }}</text>
				</view>
				<view class="checkin-button" @tap="doCheckIn">{{ checkInButtonText }}</view>
			</view>

			<!-- 游客签到预告栏（主动点击登录，不自动弹窗） -->
			<view class="checkin-main guest-preview" v-else>
				<view class="mini-dice-face">
					<view
						v-for="dot in checkInDiceDots"
						:key="dot.key"
						:class="dot.className"
					></view>
				</view>
				<view class="checkin-copy">
					<text class="checkin-title">登录领首签 +10 积分</text>
					<text class="checkin-sub">连签3天多送+50，连签7天多送+100，可抵消费或换好物</text>
				</view>
				<view class="checkin-button" @tap="handleLogin">登录领</view>
			</view>

			<view class="checkin-broken" v-if="hasLogin && checkInInfo.is_broken_streak">
				<text>连续签到已中断，今天重新投骰，连签 3 天就能拿 +50 积分宝箱！</text>
			</view>

			<view class="checkin-footer-bar" v-if="hasLogin">
				<text class="checkin-toggle-link" @tap="toggleCheckInBoard">{{ checkInBoardToggleText }} {{ checkInBoardToggleArrow }}</text>
				<text class="checkin-points-go" @tap="goPointsCenter">去花积分 ›</text>
			</view>

			<view class="retention-rewards" v-if="hasLogin && checkInBoardExpanded && checkInMilestonesList.length">
				<text class="retention-rewards-label">全阶段连签宝箱</text>
				<view class="retention-rewards-pills">
					<text class="retention-reward-item" v-for="(m, idx) in checkInMilestonesList" :key="idx">
						{{ m.days }}天额外 +{{ m.bonus_points }}
					</text>
				</view>
			</view>
		</view>

		<!-- 已购卡包与已领优惠券集中展示，不与商城购买入口混淆 -->
		<view class="surface-section rights-section">
			<view class="section-head compact">
				<view>
					<text class="section-title">我的权益</text>
					<text class="section-sub">{{ hasLogin ? '已购卡包与已领优惠券' : '登录后查看已拥有的权益' }}</text>
				</view>
			</view>
			<view class="service-grid rights-grid">
				<view class="service-item" @tap="goCardPack">
					<text class="service-mark orange">💳</text>
					<text class="service-name">我的卡包</text>
					<text class="rights-hint">剩余额度与有效期</text>
				</view>
				<view class="service-item" @tap="goCouponCenter">
					<text class="service-mark green">🎟️</text>
					<text class="service-name">我的优惠券</text>
					<text class="rights-hint">已领优惠，下单时使用</text>
				</view>
			</view>
		</view>

		<!-- 订单优先展示 -->
		<view class="surface-section order-section">
			<view class="section-head">
				<view>
					<text class="section-title">我的订单</text>
					<text class="section-sub">{{ hasLogin ? orderSectionHint : '登录后查看预约和门票' }}</text>
				</view>
				<text class="section-link" @tap="goOrderList(0)">全部订单 ›</text>
			</view>
			<view class="order-grid">
				<view class="order-entry pay" @tap="goOrderList(1)">
					<view class="order-entry-mark">💸</view>
					<text class="order-entry-label">待付款</text>
					<text class="order-entry-count" v-if="orderCounts.waitPay > 0">{{ orderCounts.waitPay > 99 ? '99+' : orderCounts.waitPay }}</text>
				</view>
				<view class="order-entry use" @tap="goOrderList(2)">
					<view class="order-entry-mark">🎮</view>
					<text class="order-entry-label">待使用</text>
					<text class="order-entry-count" v-if="orderCounts.waitUse > 0">{{ orderCounts.waitUse > 99 ? '99+' : orderCounts.waitUse }}</text>
				</view>
				<view class="order-entry" @tap="goOrderList(0)">
					<view class="order-entry-mark">📋</view>
					<text class="order-entry-label">全部</text>
				</view>
				<view class="order-entry" @tap="goOrderList(3)">
					<view class="order-entry-mark">✅</view>
					<text class="order-entry-label">已完成</text>
				</view>
			</view>
		</view>

		<!-- 4. 喊搭子一起玩 · 高转化邀请有礼双赢卡 -->
		<view class="surface-section invite-section">
			<view class="invite-head">
				<view class="invite-head-left">
					<text class="section-title">🎉 喊搭子一起玩</text>
					<text class="invite-head-sub">好友点开首次加入，双方积分秒到账</text>
				</view>
				<text class="invite-hot-badge">双方有奖</text>
			</view>

			<!-- 双人具体收益对比双卡 -->
			<view class="invite-reward-pair">
				<view class="invite-reward-box inviter">
					<text class="reward-role">每邀 1 位 · 你得</text>
					<text class="reward-amount">+{{ inviterPoints }} 积分</text>
					<text class="reward-extra-coupon" v-if="inviteCouponName">再加赠 {{ inviteCouponName }}</text>
					<text class="reward-desc" v-else>不限人数 · 邀请越多赚越多</text>
				</view>
				<text class="reward-swap">⇄</text>
				<view class="invite-reward-box invitee">
					<text class="reward-role">新搭子 · 好友得</text>
					<text class="reward-amount">+{{ inviteePoints }} 积分</text>
					<text class="reward-desc">注册即到账 · 下单可直接用</text>
				</view>
			</view>

			<!-- 极简三步引导 -->
			<view class="invite-steps">
				<text class="invite-step-item">① 微信发给搭子</text>
				<text class="invite-step-arrow">›</text>
				<text class="invite-step-item">② 好友点开加入</text>
				<text class="invite-step-arrow">›</text>
				<text class="invite-step-item">③ 双方积分到账</text>
			</view>

			<!-- 已登录邀请操作区 -->
			<view v-if="hasLogin">
				<view class="invite-cta-row">
					<button class="invite-share-btn" open-type="share">微信喊搭子赚 +{{ inviterPoints }} 积分</button>
					<view class="invite-code-btn" v-if="inviteCode" @tap="copyInviteCode">
						<text class="invite-code-val">{{ inviteCode }}</text>
						<text class="invite-code-act">复制码</text>
					</view>
				</view>

				<!-- 战绩 / 好友助力墙 -->
				<view class="invite-record-bar" v-if="inviteTotalCount > 0">
					<view class="invite-avatars" v-if="recentInvitees.length">
						<image
							v-for="(item, idx) in recentInvitees"
							:key="idx"
							class="invite-avatar-mini"
							:src="item.avatarUrl"
							mode="aspectFill"
						/>
					</view>
					<text class="invite-record-text">已成功喊来 {{ inviteTotalCount }} 位搭子 · 累计赚取 +{{ inviteTotalPoints }} 积分</text>
				</view>
				<view class="invite-record-bar empty" v-else>
					<text class="invite-record-text">约局前顺手发给开黑搭子，你赚 +{{ inviterPoints }} 积分，TA 拿 +{{ inviteePoints }} 积分～</text>
				</view>

				<!-- 老友补填邀请码入口（未绑定过别人的邀请码时展示） -->
				<view class="invite-bind-entry" v-if="canBindInviteCode" @tap="openBindInviteModal">
					<text class="invite-bind-text">有朋友推荐你来？点此补填邀请码立领 +{{ inviteePoints }} 积分</text>
					<text class="invite-bind-arrow">去补填 ›</text>
				</view>
			</view>

			<!-- 游客邀请入口 -->
			<view class="invite-guest-cta" v-else @tap="handleLogin">
				<text>登录后生成我的专属邀请码 ›</text>
			</view>
		</view>

		<!-- 5. 会员成长与权益（紧凑版，等级阶梯可一键展开） -->
		<view class="surface-section member-section" v-if="hasLogin && memberConfig.length > 0">
			<view class="section-head compact">
				<view class="member-current">
					<view class="member-current-mark" :style="memberBgStyle">{{ memberIcon }}</view>
					<view>
						<text class="section-title">{{ memberLevelName }}</text>
						<text class="section-sub">累计消费 ¥{{ totalConsumeText }}</text>
					</view>
				</view>
				<view class="member-discount" :style="memberBgStyle">{{ currentDiscountText }}</view>
			</view>
			<view class="member-progress-head">
				<text v-if="nextLevelName">距离{{ nextLevelName }}还差 ¥{{ needToNext }}</text>
				<text v-else>已解锁当前全部会员折扣</text>
				<text>{{ progressPercent }}%</text>
			</view>
			<view class="member-progress">
				<view class="member-progress-fill" :style="progressFillStyle"></view>
			</view>
			<view class="member-foot-row">
				<text class="member-upgrade-gift" v-if="nextLevelGiftText">{{ nextLevelGiftText }}</text>
				<text class="member-upgrade-gift muted" v-else>消费累计自动升级，永久保留折扣</text>
				<text class="member-levels-toggle" @tap="toggleMemberLevels">{{ memberLevelsToggleText }}</text>
			</view>
			<view class="member-level-track" v-if="memberLevelsExpanded">
				<view v-for="lv in memberBenefitLevels" :key="lv.level" :class="lv.className">
					<text class="member-level-icon">{{ lv.icon }}</text>
					<text class="member-level-name">{{ lv.name }}</text>
					<text class="member-level-discount">{{ lv.discountText }}</text>
				</view>
			</view>
		</view>

		<!-- 6. 常用服务 -->
		<view class="surface-section service-section">
			<view class="section-head compact">
				<view>
					<text class="section-title">常用服务</text>
					<text class="section-sub">门票、组局和会员服务</text>
				</view>
			</view>
			<view class="service-grid">
				<view class="service-item" @tap="goTicketList">
					<text class="service-mark green">🎫</text>
					<text class="service-name">我的门票</text>
				</view>
				<view class="service-item" @tap="goGroup">
					<text class="service-mark orange">🎮</text>
					<text class="service-name">我的组局</text>
				</view>
				<view class="service-item" @tap="goDeposit">
					<text class="service-mark blue">💰</text>
					<text class="service-name">充值余额</text>
				</view>
				<view class="service-item" @tap="goSubscriptionMall">
					<text class="service-mark orange">🎁</text>
					<text class="service-name">逛福利社</text>
				</view>
				<view class="service-item" @tap="goReviews">
					<text class="service-mark green">⭐</text>
					<text class="service-name">我的评价</text>
				</view>
				<view class="service-item" @tap="goDeviceHelp">
					<text class="service-mark blue">🕹️</text>
					<text class="service-name">主机帮助</text>
				</view>
			</view>
		</view>

		<view class="utility-row" @tap="goSettings">
			<text class="utility-mark">⚙️</text>
			<text class="utility-text">账号与设置</text>
			<text class="utility-arrow">›</text>
		</view>

		<!-- 补填好友邀请码弹窗 -->
		<view class="invite-modal-mask" v-if="bindInviteVisible" @tap="closeBindInviteModal">
			<view class="invite-modal-panel" @tap.stop>
				<view class="invite-modal-head">
					<text class="invite-modal-title">补填好友邀请码</text>
					<text class="invite-modal-close" @tap="closeBindInviteModal">✕</text>
				</view>
				<text class="invite-modal-desc">输入朋友分享给你的 6 位邀请码，绑定成功后你立得 +{{ inviteePoints }} 积分，好友得 +{{ inviterPoints }} 积分。</text>
				<input
					class="invite-modal-input"
					v-model="bindInviteCodeInput"
					maxlength="12"
					placeholder="请输入好友邀请码（如 A1B2C3）"
					placeholder-class="placeholder"
				/>
				<view class="invite-modal-actions">
					<view class="invite-modal-cancel" @tap="closeBindInviteModal">取消</view>
					<view :class="bindInviteSubmitClass" @tap="submitBindInviteCode">{{ bindInviteSubmitting ? '领取中...' : '立即领取' }}</view>
				</view>
			</view>
		</view>

		<!-- 隐藏 canvas 用于生成专属邀请海报 -->
		<canvas id="invitePoster" type="2d" class="invite-poster-canvas"></canvas>
	</view>
</template>

<script>
	import AUTH from '../../utils/auth.js'
	import MALL_NAV from '../../utils/mallNavigation.js'
	import PLATFORM from '../../common/platform.js'
	import THEME from '../../utils/theme.js'
	import FestivalDecor from '../../components/festival-decor/festival-decor.vue'
	import {
		mapState,
		mapActions,
		mapMutations
	} from 'vuex';

	export default {
		components: { FestivalDecor },
		computed: {
			...mapState(['hasLogin', 'userInfo', 'token', 'siteTheme']),
			pageThemeClass() {
				const cls = this.siteTheme && this.siteTheme.rootClass;
				return cls ? ('page-wrapper ' + cls) : 'page-wrapper';
			},
			isNewYearTheme() {
				return !!(this.siteTheme && this.siteTheme.key === 'new_year');
			},
			avatarUrl() {
				return AUTH.parseAvatarUrl(this.userInfo && this.userInfo.avatar);
			},
			memberLevelData() {
				var level = (this.userInfo && this.userInfo.member_level) || 0;
				return this.memberConfig.find(l => l.level === level) || null;
			},
			memberLevelName() {
				return (this.memberLevelData && this.memberLevelData.name) || '魔法学徒';
			},
			memberIcon() {
				return (this.memberLevelData && this.memberLevelData.icon) || '🌱';
			},
			memberColor() {
				return (this.memberLevelData && this.memberLevelData.color) || '#AAAAAA';
			},
			memberBgStyle() {
				return 'background: ' + this.memberColor + ';';
			},
			progressFillStyle() {
				return 'width: ' + this.progressPercent + '%; background: ' + this.memberColor + ';';
			},
			memberNo() {
				var oid = this.userInfo && this.userInfo.object_id ? this.userInfo.object_id : '';
				return oid.replace(/-/g, '').toUpperCase().slice(0, 8);
			},
			balanceAmountText() {
				var amount = this.userInfo && this.userInfo.account_balance;
				amount = parseFloat(amount);
				if (!isFinite(amount)) amount = 0;
				return (amount / 100).toFixed(2);
			},
			balanceText() {
				if (!this.hasLogin) return '-';
				return '¥' + this.balanceAmountText;
			},
			availablePointsText() {
				if (!this.hasLogin) return '-';
				var points = this.userInfo && this.userInfo.points;
				if (points === undefined || points === null || points === '') return '-';
				points = Number(points);
				return isFinite(points) && points >= 0 ? String(points) : '-';
			},
			totalConsumeText() {
				if (!this.hasLogin) return '-';
				var amount = this.userInfo && this.userInfo.total_consume;
				amount = parseFloat(amount);
				if (!isFinite(amount)) amount = 0;
				return (amount / 100).toFixed(0);
			},
			inviteCode() {
				if (this.inviteInfo && this.inviteInfo.invite_code) return this.inviteInfo.invite_code;
				if (this.userInfo && this.userInfo.invite_code) return this.userInfo.invite_code;
				return '';
			},
			inviterPoints() {
				var cfg = this.inviteInfo && this.inviteInfo.config;
				var pts = cfg && Number(cfg.inviter_points);
				return isFinite(pts) && pts > 0 ? pts : 100;
			},
			inviteePoints() {
				var cfg = this.inviteInfo && this.inviteInfo.config;
				var pts = cfg && Number(cfg.invitee_points);
				return isFinite(pts) && pts > 0 ? pts : 50;
			},
			inviteCouponName() {
				return (this.inviteInfo && this.inviteInfo.invite_coupon_name) || '';
			},
			inviteTotalCount() {
				return Number((this.inviteInfo && this.inviteInfo.total_invites) || 0);
			},
			inviteTotalPoints() {
				var serverTotal = this.inviteInfo && this.inviteInfo.total_points_earned;
				if (serverTotal !== undefined && serverTotal !== null && isFinite(Number(serverTotal))) {
					return Number(serverTotal);
				}
				return this.inviteTotalCount * this.inviterPoints;
			},
			recentInvitees() {
				var list = (this.inviteInfo && Array.isArray(this.inviteInfo.invites)) ? this.inviteInfo.invites : [];
				return list.slice(0, 5).map(function(item) {
					var rawAvatar = item && item.avatar;
					var parsed = (AUTH && typeof AUTH.parseAvatarUrl === 'function')
						? AUTH.parseAvatarUrl(rawAvatar)
						: (rawAvatar || '');
					return {
						nickname: (item && item.nickname) || '搭子',
						avatarUrl: parsed || '/static/missing-face.png',
					};
				});
			},
			canBindInviteCode() {
				return !!(this.hasLogin && this.inviteInfo && this.inviteInfo.has_used_invite_code === false);
			},
			bindInviteSubmitClass() {
				return this.bindInviteSubmitting ? 'invite-modal-confirm disabled' : 'invite-modal-confirm';
			},
			couponAssetText() {
				if (!this.hasLogin) return '-';
				if (this.claimableCouponCount > 0) return '可领' + this.claimableCouponCount;
				return String(this.unusedCouponCount || 0);
			},
			checkInSectionClass() {
				if (this.hasLogin && this.checkInInfo.checked_in_today) {
					return 'surface-section checkin-section is-done';
				}
				return 'surface-section checkin-section';
			},
			checkInStatusPillClass() {
				if (this.hasLogin && this.checkInInfo.checked_in_today) return 'checkin-status-pill done';
				if (this.hasLogin && Number(this.checkInInfo.current_streak || 0) > 0) return 'checkin-status-pill streak';
				return 'checkin-status-pill';
			},
			checkInHeaderPillText() {
				if (!this.hasLogin) return '天天白领积分';
				var streak = Number(this.checkInInfo.current_streak || 0);
				if (this.checkInInfo.checked_in_today) {
					return streak > 0 ? '✓ 已连签 ' + streak + ' 天' : '✓ 今日已签';
				}
				return streak > 0 ? '🔥 已连签 ' + streak + ' 天' : '今日待投骰';
			},
			checkInMilestonesList() {
				var list = this.checkInInfo && this.checkInInfo.config && this.checkInInfo.config.milestones;
				if (Array.isArray(list) && list.length) return list;
				return [
					{ days: 3, bonus_points: 50 },
					{ days: 7, bonus_points: 100 },
					{ days: 15, bonus_points: 200 },
					{ days: 30, bonus_points: 500 },
				];
			},
			checkInMilestoneHint() {
				if (!this.hasLogin) return '连签7天最高领 +100';
				var nextM = this.checkInInfo && this.checkInInfo.next_milestone;
				if (nextM && nextM.days_left > 0 && nextM.bonus_points > 0) {
					return '再签' + nextM.days_left + '天领 +' + nextM.bonus_points + '宝箱';
				}
				var streak = Number(this.checkInInfo.current_streak || 0);
				var milestones = this.checkInMilestonesList;
				for (var i = 0; i < milestones.length; i++) {
					var m = milestones[i];
					if (Number(m.days) > streak && Number(m.bonus_points) > 0) {
						return '再签' + (Number(m.days) - streak) + '天领 +' + m.bonus_points + '宝箱';
					}
				}
				return '';
			},
			checkInPointsText() {
				var points = this.checkInInfo.next_points || (this.checkInInfo.config && this.checkInInfo.config.daily_points) || 10;
				return '+' + points + '积分';
			},
			checkInActionTitle() {
				if (this.checkInInfo.checked_in_today) {
					var earned = Number(this.checkInInfo.points_earned_today || 0);
					return earned > 0 ? '今日已领 +' + earned + ' 积分' : '今日已投骰签到';
				}
				if (this.checkInInfo.can_check_in) return '投骰立领 ' + this.checkInPointsText;
				return '明天继续投骰';
			},
			checkInActionSub() {
				if (this.checkInInfo.checked_in_today) {
					var tomorrow = Number(this.checkInInfo.tomorrow_points || 0);
					return tomorrow > 0 ? '明天继续投骰可领 +' + tomorrow + ' 积分' : '坚持连签解锁大额积分宝箱';
				}
				var bonus = Number(this.checkInInfo.next_milestone_bonus || 0);
				if (bonus > 0) return '今日命中连签宝箱，含额外 +' + bonus + ' 积分！';
				return '积分可兑换到店礼或下单直接抵扣（100积分≈¥1）';
			},
			checkInDiceNumber() {
				var streak = Number(this.checkInInfo.current_streak || 0);
				var points = Number(this.checkInInfo.points_earned_today || this.checkInInfo.next_points || 0);
				if (this.checkInInfo.can_check_in) streak += 1;
				return this.getCheckInDiceNumber(streak, points);
			},
			checkInDiceDots() {
				return this.buildDiceDots(this.checkInDiceNumber, 'mini-dice-dot ');
			},
			checkInMainClass() {
				var names = ['checkin-main'];
				if (this.checkInInfo.checked_in_today) names.push('done');
				if (this.checkInLoading) names.push('loading');
				return names.join(' ');
			},
			checkInButtonText() {
				if (this.checkInLoading) return '投骰中...';
				if (this.checkInInfo.checked_in_today) return '今日已签';
				if (this.checkInInfo.can_check_in) return '投骰签到';
				return '明天再来';
			},
			checkInBoardToggleText() {
				return this.checkInBoardExpanded ? '收起连签宝箱规则' : '查看全部连签宝箱（最高+500）';
			},
			checkInBoardToggleArrow() {
				return this.checkInBoardExpanded ? '↑' : '↓';
			},
			checkInBoardCompletedDay() {
				if (!this.hasLogin) return 0;
				var raw = Number(this.checkInInfo.current_streak || 0);
				if (raw <= 0) return 0;
				if (!this.checkInInfo.checked_in_today && raw % 7 === 0) return 0;
				return this.getBoardDay(raw);
			},
			checkInBoardCurrentDay() {
				if (!this.hasLogin) return 1;
				var raw = Number(this.checkInInfo.current_streak || 0);
				if (this.checkInInfo.checked_in_today) return this.getBoardDay(raw);
				return this.getBoardDay(raw + 1);
			},
			checkInMilestoneMap() {
				var map = {};
				this.checkInMilestonesList.forEach(function(item) {
					var day = Number(item.days || 0);
					if (day >= 1 && day <= 7) {
						map[day] = Number(item.bonus_points || 0);
					}
				});
				return map;
			},
			checkInBoardSteps() {
				var steps = [];
				var completedDay = this.checkInBoardCompletedDay;
				var currentDay = this.checkInBoardCurrentDay;
				var milestoneMap = this.checkInMilestoneMap;
				var preview = this.checkInInfo && Array.isArray(this.checkInInfo.week_preview) ? this.checkInInfo.week_preview : null;
				var cfg = (this.checkInInfo && this.checkInInfo.config) || {};
				var baseDaily = Number(cfg.daily_points || 10);
				var incDaily = Number(cfg.daily_increment || 2);
				var maxDaily = Number(cfg.max_daily_points || 30);

				for (var day = 1; day <= 7; day += 1) {
					var isDone = completedDay > 0 && day <= completedDay;
					var isCurrent = this.hasLogin && !this.checkInInfo.checked_in_today && day === currentDay;
					var pItem = preview && preview[day - 1];
					var reward = pItem ? Number(pItem.bonus_points || 0) : (milestoneMap[day] || 0);
					var dayPts = pItem
						? Number(pItem.points || 0)
						: (Math.min(maxDaily, baseDaily + (day - 1) * incDaily) + reward);
					var classes = ['week-step'];
					if (isDone) classes.push('done');
					if (isCurrent) classes.push('current');
					if (reward > 0) classes.push('reward');
					var icon = isDone ? '✓' : (day === 7 && reward > 0 ? '👑' : (reward > 0 ? '🎁' : (isCurrent ? '🎲' : '✦')));
					steps.push({
						day: day,
						dayText: isCurrent ? '今天' : ('第' + day + '天'),
						pointsText: '+' + dayPts,
						rewardText: reward > 0 ? '+' + reward : '',
						icon: icon,
						className: classes.join(' ')
					});
				}
				return steps;
			},
			checkInBoardSummary() {
				var streak = Number(this.checkInInfo.current_streak || 0);
				if (this.checkInInfo.checked_in_today) return '已点亮本轮第' + this.checkInBoardCurrentDay + '格，连续' + streak + '天';
				return '今日投骰后点亮第' + this.checkInBoardCurrentDay + '格';
			},
			orderSectionHint() {
				if (this.orderCounts.waitPay > 0) return '待付款 ' + this.orderCounts.waitPay + ' 单';
				if (this.orderCounts.waitUse > 0) return '待使用 ' + this.orderCounts.waitUse + ' 单';
				return '暂无待处理订单';
			},
			nextLevelData() {
				var level = (this.userInfo && this.userInfo.member_level) || 0;
				var maxLevel = this.memberConfig.length > 0 ? Math.max(...this.memberConfig.map(l => l.level)) : 0;
				if (level >= maxLevel) return null;
				return this.memberConfig.find(l => l.level > level) || null;
			},
			nextLevelName() {
				return (this.nextLevelData && this.nextLevelData.name) || '';
			},
			nextLevelGiftText() {
				return (this.nextLevelData && this.nextLevelData.upgrade_gift_text) || '';
			},
			currentDiscountText() {
				if (this.userInfo && this.userInfo.discount_text) return this.userInfo.discount_text;
				if (this.memberLevelData && this.memberLevelData.discount_text) return this.memberLevelData.discount_text;
				return this.formatMemberDiscount(this.userInfo && this.userInfo.discount);
			},
			needToNext() {
				if (!this.nextLevelData) return 0;
				var next = this.nextLevelData.threshold / 100;
				var total = this.userInfo && this.userInfo.total_consume / 100 || 0;
				return Math.max(0, next - total).toFixed(0);
			},
			progressPercent() {
				var level = (this.userInfo && this.userInfo.member_level) || 0;
				var maxLevel = this.memberConfig.length > 0 ? Math.max(...this.memberConfig.map(l => l.level)) : 0;
				if (level >= maxLevel) return 100;
				var currLevel = this.memberLevelData;
				var nextLevel = this.nextLevelData;
				if (!currLevel || !nextLevel || nextLevel.threshold === currLevel.threshold) return 0;
				var curr = currLevel.threshold / 100;
				var next = nextLevel.threshold / 100;
				var total = this.userInfo && this.userInfo.total_consume / 100 || 0;
				return Math.max(0, Math.min(100, ((total - curr) / (next - curr)) * 100)).toFixed(0);
			},
			memberBenefitLevels() {
				var currentLevel = (this.userInfo && this.userInfo.member_level) || 0;
				return this.memberConfig.map(function(l) {
					return {
						level: l.level,
						icon: l.icon,
						name: l.name,
						discount: l.discount,
						discountText: l.discount_text || this.formatMemberDiscount(l.discount),
						className: currentLevel >= l.level ? 'vip-level active' : 'vip-level',
					};
				}.bind(this));
			},
			memberLevelsToggleText() {
				return this.memberLevelsExpanded ? '收起等级权益 ↑' : '全部等级折扣 ↓';
			},
		},
		data() {
			return {
				orderCounts: { waitPay: 0, waitUse: 0 },
				checkInInfo: { checked_in_today: false, current_streak: 0, can_check_in: true, points_earned_today: 0 },
				checkInLoading: false,
				checkInBoardExpanded: false,
				checkInEntryLastTrackedAt: 0,
				memberLevelsExpanded: false,
				inviteInfo: {},
				bindInviteVisible: false,
				bindInviteCodeInput: '',
				bindInviteSubmitting: false,
				memberConfig: [],
				claimableCouponCount: 0,
				unusedCouponCount: 0,
				shareImagePath: '',
			};
		},
		watch: {
			siteTheme() {
				this.syncThemeChrome();
			},
		},
		onShow() {
			this.syncThemeChrome();
			if (this.hasLogin) {
				this.trackCheckInEntryView();
				// 静默刷新用户信息（仅发一次请求，弱网不弹错误框）
				this.getUserInfo(true).catch(function() {});
				// 延迟生成专属邀请海报（等 userInfo 与 inviteInfo 更新）
				setTimeout(function() { this.generateInvitePoster(); }.bind(this), 600);
				// 加载签到信息和邀请信息
				this.loadCheckInInfo();
				this.loadInviteInfo();
				this.loadMemberConfig();
				this.loadOrderCounts();
				this.loadCouponCounts();
			} else {
				this.resetUserPageState();
			}
		},
		methods: {
			syncThemeChrome() {
				if (typeof THEME !== 'undefined' && THEME && typeof THEME.applyChromeTheme === 'function') {
					THEME.applyChromeTheme(this.siteTheme, {
						setNavBar: true,
						defaultNavBar: { frontColor: '#000000', backgroundColor: '#FFFFFF' },
					});
				}
			},
			...mapActions(['loginAndRegister', 'getUserInfo', 'requestUpdateUserInfo']),
			...mapMutations(['updateUserInfo']),
			formatMemberDiscount(discount) {
				discount = Number(discount || 100);
				if (!isFinite(discount) || discount >= 100 || discount <= 0) return '原价';
				if (discount % 10 === 0) return (discount / 10).toFixed(0) + '折';
				return (discount / 10).toFixed(1) + '折';
			},
			handleLogin() {
				this.loginAndRegister().then(() => {
					this.getUserInfo();
					this.loadCheckInInfo();
					this.loadInviteInfo();
					this.loadMemberConfig();
					this.loadOrderCounts();
					this.loadCouponCounts();
				});
			},
			ensureLoggedIn() {
				if (this.hasLogin) return true;
				this.handleLogin();
				return false;
			},
			copyMemberNo() {
				if (!this.memberNo) return;
				uni.setClipboardData({
					data: this.memberNo,
					success: () => uni.showToast({ title: '已复制会员号', icon: 'success' })
				});
			},
			goBalance() {
				if (!this.ensureLoggedIn()) return;
				this.navTo('/pages/user/balance/balance');
			},
			goCardPack() {
				if (!this.ensureLoggedIn()) return;
				this.navTo('/pages/user/subscription/my');
			},
			goTicketList() {
				if (!this.ensureLoggedIn()) return;
				this.navTo('/pages/ticket/list');
			},
			goDeposit() {
				if (!this.ensureLoggedIn()) return;
				this.navTo('/pages/user/deposit/deposit');
			},
			goReviews() {
				if (!this.ensureLoggedIn()) return;
				this.navTo('/pages/my/reviews');
			},
			goDeviceHelp() {
				this.navTo('/pages/help/device');
			},
			goSettings() {
				this.navTo('/pages/user/setting/setting');
			},
			goGroup() {
				if (!this.ensureLoggedIn()) return;
				uni.navigateTo({ url: '/pages/group/my' });
			},
			goCouponCenter() {
				if (!this.ensureLoggedIn()) return;
				uni.navigateTo({ url: '/pages/my/coupons/coupons?tab=unused' });
			},
			goPointsCenter() {
				if (!this.ensureLoggedIn()) return;
				uni.navigateTo({ url: '/pages/voucher/points' });
			},
			goSubscriptionMall() {
				AUTH.trackEvent({
					event: 'subscription_entry_click',
					page_path: 'pages/user/user',
					source: 'user_center'
				}, this.token).catch(function() {});
				MALL_NAV.openCardMall({ source: 'user_center' });
			},
			goOrderList(state) {
				if (!this.ensureLoggedIn()) return;
				this.navTo('/pages/order/order?state=' + state);
			},
			trackCheckInEntryView() {
				var now = Date.now();
				if (now - this.checkInEntryLastTrackedAt < 30000) return;
				this.checkInEntryLastTrackedAt = now;
				AUTH.trackEvent({
					event: 'checkin_entry_view',
					page_path: 'pages/user/user',
					source: 'user_center',
					has_login: true
				}, this.token).catch(function() {});
			},
			toggleCheckInBoard() {
				this.checkInBoardExpanded = !this.checkInBoardExpanded;
			},
			toggleMemberLevels() {
				this.memberLevelsExpanded = !this.memberLevelsExpanded;
			},
			getBoardDay(rawDay) {
				rawDay = Number(rawDay || 0);
				if (rawDay <= 0) return 1;
				var day = rawDay % 7;
				return day === 0 ? 7 : day;
			},
			getCheckInDiceNumber(streak, points) {
				var seed = Number(streak || 0) + Number(points || 0);
				if (!seed || seed < 1) seed = 1;
				return ((seed - 1) % 6) + 1;
			},
			buildDiceDots(number, prefix) {
				var map = {
					1: ['center'],
					2: ['top-left', 'bottom-right'],
					3: ['top-left', 'center', 'bottom-right'],
					4: ['top-left', 'top-right', 'bottom-left', 'bottom-right'],
					5: ['top-left', 'top-right', 'center', 'bottom-left', 'bottom-right'],
					6: ['top-left', 'top-right', 'middle-left', 'middle-right', 'bottom-left', 'bottom-right']
				};
				var positions = map[number] || map[1];
				prefix = prefix || 'dice-dot ';
				return positions.map(function(pos, idx) {
					return {
						key: 'dot' + idx,
						className: prefix + pos
					};
				});
			},
			async loadCheckInInfo() {
				if (!this.hasLogin) return;
				try {
					const res = await AUTH.checkInInfo(this.token);
					if (res && res._status === 0 && res.data) {
						this.checkInInfo = res.data;
					}
				} catch (e) {
					console.log('loadCheckInInfo error:', e);
				}
			},
			async doCheckIn() {
				if (!this.hasLogin) {
					this.handleLogin();
					return;
				}
				if (this.checkInLoading) return;
				AUTH.trackEvent({
					event: 'checkin_click',
					page_path: 'pages/user/user',
					source: 'user_center'
				}, this.token).catch(function() {});
				if (!this.checkInInfo.can_check_in) {
					uni.showToast({ title: '今日已签到，明天再来领积分吧', icon: 'none' });
					return;
				}
				this.checkInLoading = true;
				try {
					const res = await AUTH.checkIn(this.token);
					const d = res && res.data;
					if (d && d.points_earned !== undefined) {
						this.checkInInfo.checked_in_today = true;
						this.checkInInfo.can_check_in = false;
						this.checkInInfo.points_earned_today = d.points_earned;
						AUTH.trackEvent({
							event: 'checkin_success',
							page_path: 'pages/user/user',
							source: 'user_center'
						}, this.token).catch(function() {});
						this.getUserInfo(true).catch(function() {});
						await this.loadCheckInInfo();
						this.showCheckInSuccess(d);
					} else {
						uni.showToast({ title: (d && d.message) || '签到失败', icon: 'none' });
					}
				} catch (e) {
					uni.showToast({ title: '签到失败', icon: 'none' });
				} finally {
					this.checkInLoading = false;
				}
			},
			showCheckInSuccess(data) {
				data = data || {};
				var points = Number(data.points_earned || 0);
				var streak = Number(this.checkInInfo.current_streak || 0);
				var dice = this.getCheckInDiceNumber(streak, points);
				var content = '你投出了 ' + dice + ' 点，本次获得 +' + points + ' 积分';
				if (streak > 0) {
					content += '\n棋盘进度：第' + this.checkInBoardCurrentDay + '格，连续' + streak + '天';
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
						if (res.confirm) this.goPointsCenter();
					}.bind(this)
				});
			},
			openBindInviteModal() {
				if (!this.ensureLoggedIn()) return;
				this.bindInviteCodeInput = '';
				this.bindInviteVisible = true;
			},
			closeBindInviteModal() {
				this.bindInviteVisible = false;
			},
			async submitBindInviteCode() {
				if (this.bindInviteSubmitting) return;
				var code = String(this.bindInviteCodeInput || '').trim().toUpperCase();
				if (!code) {
					uni.showToast({ title: '请输入好友的邀请码', icon: 'none' });
					return;
				}
				if (this.inviteCode && code === String(this.inviteCode).toUpperCase()) {
					uni.showToast({ title: '不能填写自己的邀请码哦', icon: 'none' });
					return;
				}
				this.bindInviteSubmitting = true;
				try {
					const res = await AUTH.applyInviteCode(this.token, code);
					const data = (res && res.data) || {};
					if (res && res._status === 0 && data._status !== 1) {
						this.bindInviteVisible = false;
						this.bindInviteCodeInput = '';
						var earned = Number(data.invitee_points || this.inviteePoints);
						uni.showToast({ title: '绑定成功！+' + earned + '积分已到账', icon: 'success' });
						this.getUserInfo(true).catch(function() {});
						this.loadInviteInfo();
					} else {
						uni.showToast({ title: data.message || (res && res._reason) || '邀请码无效或已使用', icon: 'none' });
					}
				} catch (e) {
					uni.showToast({ title: '绑定失败，请稍后重试', icon: 'none' });
				} finally {
					this.bindInviteSubmitting = false;
				}
			},
			async loadInviteInfo() {
				if (!this.hasLogin) return;
				try {
					const res = await AUTH.inviteInfo(this.token);
					if (res && res._status === 0 && res.data) {
						this.inviteInfo = res.data;
					}
				} catch (e) {
					console.log('loadInviteInfo error:', e);
				}
			},
			async loadMemberConfig() {
				if (!this.hasLogin) return;
				try {
					const res = await AUTH.memberConfig(this.token);
					if (res && res._status === 0 && res.data && res.data.levels) {
						this.memberConfig = res.data.levels;
					}
				} catch (e) {
					console.log('loadMemberConfig error:', e);
				}
			},
			async loadOrderCounts() {
				if (!this.hasLogin) return;
				try {
					const res = await AUTH.getOrderList(-1, this.token, { summary_only: 1 });
					const data = res && res.data ? res.data : {};
					if (data.tab_counts && typeof data.tab_counts === 'object') {
						this.orderCounts.waitPay = Number(data.tab_counts.unpaid || 0);
						this.orderCounts.waitUse = Number(data.tab_counts.pending_use || 0);
						return;
					}
					const orders = Array.isArray(data.orders) ? data.orders : [];
					this.orderCounts.waitPay = orders.filter(function(item) { return item.order_status === 0; }).length;
					this.orderCounts.waitUse = orders.filter(function(item) {
						return item.order_status === 1 && (this.isPendingAppointment(item) || this.isPendingTicket(item));
					}.bind(this)).length;
				} catch (e) {
					this.orderCounts.waitPay = 0;
					this.orderCounts.waitUse = 0;
				}
			},
			isPendingAppointment(item) {
				if (!item || item.order_type !== 1) return false;
				var goodsInfo = item.goods_info;
				if (typeof goodsInfo === 'string') {
					try {
						goodsInfo = JSON.parse(goodsInfo || '{}');
					} catch (e) {
						goodsInfo = {};
					}
				}
				goodsInfo = goodsInfo || {};
				var dateStr = goodsInfo.date || item.date;
				var timeList = goodsInfo.time_list || item.time_list || [];
				if (!dateStr || !timeList.length) return true;
				var lastSlot = timeList[timeList.length - 1];
				if (!lastSlot || lastSlot[1] === undefined || lastSlot[1] === null || lastSlot[1] === '') return true;
				var dateParts = String(dateStr).split('-');
				if (dateParts.length !== 3) return true;
				var timeParts = String(lastSlot[1]).split(':');
				var apptEndTime = new Date(
					parseInt(dateParts[0], 10),
					parseInt(dateParts[1], 10) - 1,
					parseInt(dateParts[2], 10),
					parseInt(timeParts[0], 10),
					parseInt(timeParts[1] || '0', 10),
					0,
					0
				);
				if (isNaN(apptEndTime.getTime())) return true;
				return apptEndTime.getTime() >= Date.now();
			},
			isPendingTicket(item) {
				if (!item || item.order_type !== 6) return false;
				if (item.verified_at) return false;
				if (!item.expire_at) return true;
				var expireTime = new Date(item.expire_at < 1e12 ? item.expire_at * 1000 : item.expire_at);
				return expireTime.getTime() >= Date.now();
			},
			async loadCouponCounts() {
				if (!this.hasLogin) return;
				try {
					const availableRes = await AUTH.getCouponList(this.token);
					if (availableRes._status === 0 && availableRes.data) {
						this.claimableCouponCount = availableRes.data.filter(function(item) {
							return item.can_receive !== false && !item.user_received && item.remaining_count !== 0;
						}).length;
					}
				} catch (e) {
					this.claimableCouponCount = 0;
				}
				try {
					const myRes = await AUTH.getMyCoupons(this.token, 0);
					if (myRes._status === 0 && myRes.data) {
						this.unusedCouponCount = myRes.data.length;
					}
				} catch (e) {
					this.unusedCouponCount = 0;
				}
			},
			copyInviteCode() {
				if (!this.inviteCode) return;
				uni.setClipboardData({
					data: this.inviteCode,
					success: () => uni.showToast({ title: '已复制邀请码，快发给搭子吧', icon: 'none' })
				});
			},
			navTo(url) {
				uni.navigateTo({ url });
			},
			openAuthorizationModal() {
				uni.navigateTo({ url: '/pages/user/setting/setting' });
			},
			resetUserPageState() {
				this.orderCounts = { waitPay: 0, waitUse: 0 };
				this.checkInInfo = { checked_in_today: false, current_streak: 0, can_check_in: true, points_earned_today: 0 };
				this.checkInBoardExpanded = false;
				this.memberLevelsExpanded = false;
				this.bindInviteVisible = false;
				this.bindInviteCodeInput = '';
				this.inviteInfo = {};
				this.claimableCouponCount = 0;
				this.unusedCouponCount = 0;
			},
			loadCanvasImage(canvas, src) {
				return new Promise(function(resolve, reject) {
					if (!canvas || typeof canvas.createImage !== 'function') {
						reject(new Error('canvas 2d image api unavailable'));
						return;
					}
					var image = canvas.createImage();
					image.onload = function() {
						resolve(image);
					};
					image.onerror = reject;
					image.src = src;
				});
			},
			drawInvitePoster(ctx, bgImage, code) {
				ctx.clearRect(0, 0, 500, 400);
				if (bgImage) {
					ctx.drawImage(bgImage, 0, 0, 500, 400);
				} else {
					ctx.fillStyle = '#FFF8F0';
					ctx.fillRect(0, 0, 500, 400);
				}
				ctx.fillStyle = 'rgba(34, 31, 29, 0.86)';
				ctx.fillRect(32, 246, 436, 108);
				ctx.fillStyle = '#F7D37A';
				ctx.font = 'bold 16px sans-serif';
				ctx.fillText('送你 +' + this.inviteePoints + ' 积分新人见面礼 · 喊你一起开黑', 52, 276);
				ctx.fillStyle = '#FFFFFF';
				ctx.font = 'bold 34px sans-serif';
				ctx.fillText(code, 52, 326);
				ctx.fillStyle = '#F3C45A';
				ctx.font = '14px sans-serif';
				ctx.fillText('专属邀请码', 278, 304);
				ctx.fillStyle = 'rgba(255, 255, 255, 0.88)';
				ctx.font = '13px sans-serif';
				ctx.fillText('点开直接领 · 双方都有奖', 278, 328);
			},
			generateInvitePoster() {
				var code = this.inviteCode;
				if (!code) return;
				var query = uni.createSelectorQuery().in(this);
				query.select('#invitePoster').fields({ node: true, size: true }).exec(function(res) {
					var nodeInfo = res && res[0];
					var canvas = nodeInfo && nodeInfo.node;
					if (!canvas || typeof canvas.getContext !== 'function') return;

					var posterWidth = 500;
					var posterHeight = 400;
					var systemInfo = PLATFORM.getSystemInfo();
					var dpr = Number(systemInfo.pixelRatio || 1);
					canvas.width = posterWidth * dpr;
					canvas.height = posterHeight * dpr;

					var ctx = canvas.getContext('2d');
					ctx.save();
					ctx.scale(dpr, dpr);
					this.loadCanvasImage(canvas, '/static/share_invite.jpg').then(function(bgImage) {
						this.drawInvitePoster(ctx, bgImage, code);
					}.bind(this)).catch(function() {
						this.drawInvitePoster(ctx, null, code);
					}.bind(this)).then(function() {
						ctx.restore();
						uni.canvasToTempFilePath({
							canvas: canvas,
							x: 0,
							y: 0,
							width: posterWidth,
							height: posterHeight,
							destWidth: posterWidth * dpr,
							destHeight: posterHeight * dpr,
							success: function(fileRes) {
								this.shareImagePath = fileRes.tempFilePath;
							}.bind(this)
						}, this);
					}.bind(this));
				}.bind(this));
			},
		},
		onShareAppMessage() {
			const path = this.inviteCode
				? '/pages/index/index?invite_code=' + this.inviteCode
				: '/pages/index/index';
			AUTH.trackEvent({
				event: 'share_invite',
				page_path: 'pages/user/user',
				share_type: 'wechat_session',
				source: 'invite_card',
				has_invite: !!this.inviteCode
			}, this.token).catch(function() {});
			return {
				title: '送你 +' + this.inviteePoints + ' 积分新人礼！来摸鱼划水吧一起开黑/看漫 🎮',
				imageUrl: this.shareImagePath || '/static/share_invite.jpg',
				path: path,
			};
		},
		onShareTimeline() {
			AUTH.trackEvent({
				event: 'share_invite',
				page_path: 'pages/user/user',
				share_type: 'timeline',
				source: 'invite_card',
				has_invite: !!this.inviteCode
			}, this.token).catch(function() {});
			return {
				title: '送你 +' + this.inviteePoints + ' 积分见面礼，来摸鱼划水吧桌游/主机躺平充电 🎮',
				imageUrl: this.shareImagePath || '/static/share_invite.jpg',
				query: this.inviteCode
					? 'invite_code=' + this.inviteCode
					: '',
			};
		},
		onAddToFavorites() {
			AUTH.trackEvent({
				event: 'share_favorite',
				page_path: 'pages/user/user',
				source: 'user_center'
			}, this.token).catch(function() {});
			return {
				title: '摸鱼划水吧 — 福州最舒服的线下娱乐空间',
				imageUrl: '/static/share_home.jpg',
			};
		},
	}
</script>

<style lang="scss">
page {
	background: #F8F6F2;
}

.page-wrapper {
	padding-top: 0;
	min-height: 100vh;
	padding-bottom: calc(44rpx + env(safe-area-inset-bottom));
}

.invite-poster-canvas {
	width: 500px;
	height: 400px;
	position: fixed;
	left: -9999px;
	top: 0;
	pointer-events: none;
}

/* ===== 自定义导航栏 ===== */
.custom-nav {
	background: #FFFFFF;
	padding-top: var(--status-bar-height);
	border-bottom: 1rpx solid #EAE4DB;
	position: sticky;
	top: 0;
	z-index: 100;
}
.nav-content {
	height: 88rpx;
	display: flex;
	align-items: center;
	justify-content: center;
	position: relative;
}
.nav-title {
	font-size: 32rpx;
	font-weight: 800;
	color: #221F1D;
}

/* ===== 1. 冒险者通行证身份卡 ===== */
.profile-panel {
	margin: 18rpx 24rpx 20rpx;
	border-radius: 24rpx;
	background: linear-gradient(135deg, #272321 0%, #3A322D 100%);
	border: 2rpx solid #221F1D;
	box-shadow: 0 8rpx 0 rgba(34, 31, 29, 0.14);
	padding: 28rpx 26rpx 22rpx;
}

.profile-top {
	display: flex;
	align-items: center;
}
.profile-top.guest {
	gap: 18rpx;
}

.avatar-wrap {
	position: relative;
	margin-right: 20rpx;
	flex-shrink: 0;
}
.guest-avatar {
	margin-right: 0;
}
.avatar-wrap .avatar {
	width: 96rpx;
	height: 96rpx;
	border-radius: 50%;
	border: 4rpx solid rgba(255, 255, 255, 0.9);
}
.avatar-wrap .avatar-badge {
	position: absolute;
	bottom: -4rpx;
	right: -4rpx;
	width: 38rpx;
	height: 38rpx;
	border-radius: 50%;
	display: flex;
	align-items: center;
	justify-content: center;
	border: 3rpx solid #272321;
}
.avatar-wrap .avatar-badge .badge-icon { font-size: 20rpx; }

.profile-info {
	flex: 1;
	min-width: 0;
}
.profile-name-row {
	display: flex;
	align-items: center;
	flex-wrap: wrap;
	gap: 10rpx;
}
.profile-info .nickname {
	color: #FFFFFF;
	font-size: 34rpx;
	font-weight: 800;
	max-width: 280rpx;
	white-space: nowrap;
	overflow: hidden;
	text-overflow: ellipsis;
}
.member-tag {
	display: inline-flex;
	align-items: center;
	padding: 3rpx 12rpx;
	border-radius: 999rpx;
}
.member-tag .tag-icon { font-size: 18rpx; margin-right: 4rpx; }
.member-tag .tag-name { font-size: 19rpx; color: #FFFFFF; font-weight: 700; }

.member-no-row {
	display: inline-flex;
	align-items: center;
	gap: 8rpx;
	margin-top: 8rpx;
	padding: 3rpx 12rpx;
	border-radius: 999rpx;
	background: rgba(255, 255, 255, 0.12);
}
.member-no {
	font-size: 20rpx;
	color: rgba(255, 255, 255, 0.82);
}
.member-no-copy {
	font-size: 19rpx;
	color: #F7D37A;
	font-weight: 700;
}

.guest-tip {
	display: block;
	margin-top: 6rpx;
	font-size: 22rpx;
	color: rgba(255, 255, 255, 0.78);
}

.edit-btn {
	flex-shrink: 0;
	padding: 10rpx 22rpx;
	background: rgba(255, 255, 255, 0.14);
	border-radius: 12rpx;
}
.edit-btn text { font-size: 23rpx; color: #FFFFFF; font-weight: 700; }

.login-btn {
	flex-shrink: 0;
	background: #E05A36;
	border: 2rpx solid #FFFFFF;
	color: #FFFFFF;
	padding: 12rpx 28rpx;
	border-radius: 14rpx;
	font-size: 25rpx;
	font-weight: 800;
}

.asset-grid {
	display: grid;
	grid-template-columns: repeat(2, minmax(0, 1fr));
	margin-top: 24rpx;
	padding-top: 20rpx;
	border-top: 1rpx solid rgba(255, 255, 255, 0.14);
}
.asset-item {
	position: relative;
	display: flex;
	flex-direction: column;
	align-items: center;
	justify-content: center;
	min-width: 0;
	min-height: 74rpx;
}
.asset-item:not(:last-child)::after {
	content: '';
	position: absolute;
	right: 0;
	top: 10rpx;
	width: 1rpx;
	height: 46rpx;
	background: rgba(255, 255, 255, 0.14);
}
.asset-value {
	max-width: 180rpx;
	font-size: 32rpx;
	font-weight: 800;
	color: #FFFFFF;
	white-space: nowrap;
	overflow: hidden;
	text-overflow: ellipsis;
}
.asset-label {
	margin-top: 4rpx;
	font-size: 21rpx;
	color: rgba(255, 255, 255, 0.7);
}

.points-retention {
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 12rpx;
	margin-top: 18rpx;
	padding-top: 16rpx;
	border-top: 1rpx solid rgba(255, 255, 255, 0.14);
}
.points-retention-copy {
	display: flex;
	flex-direction: column;
	gap: 4rpx;
	min-width: 0;
}
.points-retention-link {
	font-size: 23rpx;
	font-weight: 700;
	color: #F7D37A;
}
.points-retention-hint {
	font-size: 20rpx;
	color: rgba(255, 255, 255, 0.72);
}
.points-retention-go {
	flex-shrink: 0;
	padding: 6rpx 16rpx;
	border-radius: 999rpx;
	background: rgba(247, 211, 122, 0.18);
	color: #F7D37A;
	font-size: 21rpx;
	font-weight: 700;
}

/* ===== 通用手绘风卡片 ===== */
.surface-section {
	margin: 0 24rpx 20rpx;
	padding: 24rpx;
	background: #FFFFFF;
	border: 2rpx solid #EAE4DB;
	border-radius: 22rpx;
	box-shadow: 0 4rpx 14rpx rgba(34, 31, 29, 0.04);
}

.section-head {
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 18rpx;
	margin-bottom: 18rpx;
}
.section-head.compact {
	margin-bottom: 16rpx;
}
.section-title {
	display: block;
	font-size: 29rpx;
	font-weight: 800;
	color: #221F1D;
}
.section-sub {
	display: block;
	margin-top: 4rpx;
	font-size: 21rpx;
	color: #8B8178;
}
.section-link {
	flex-shrink: 0;
	font-size: 23rpx;
	font-weight: 700;
	color: #2D8A74;
}

/* ===== 2. 黄金首屏 · 每日投骰签到卡 ===== */
.checkin-section {
	background: linear-gradient(155deg, #FFFDF9 0%, #FFF5EA 100%);
	border: 2rpx solid #221F1D;
	box-shadow: 4rpx 4rpx 0 rgba(34, 31, 29, 0.09);
}
.checkin-section.is-done {
	background: linear-gradient(155deg, #FFFFFF 0%, #F4FBF7 100%);
	border-color: #B9DEC9;
	box-shadow: 0 4rpx 14rpx rgba(45, 138, 116, 0.06);
}

.checkin-header {
	display: flex;
	align-items: center;
	justify-content: space-between;
	flex-wrap: wrap;
	gap: 10rpx;
	margin-bottom: 16rpx;
}
.checkin-title-wrap {
	display: flex;
	align-items: center;
	gap: 10rpx;
}
.checkin-status-pill {
	padding: 4rpx 12rpx;
	border-radius: 999rpx;
	background: #FFF0E7;
	color: #D44F2A;
	font-size: 20rpx;
	font-weight: 800;
}
.checkin-status-pill.streak {
	background: #FFF4D4;
	color: #A65E0E;
}
.checkin-status-pill.done {
	background: #E4F5EC;
	color: #23765C;
}
.checkin-milestone-pill {
	padding: 4rpx 12rpx;
	border-radius: 999rpx;
	background: #F4C457;
	border: 1.5rpx solid #221F1D;
	color: #221F1D;
	font-size: 19rpx;
	font-weight: 800;
}

/* 7 日积分棋盘（紧凑单行 7 格） */
.checkin-week-track {
	display: grid;
	grid-template-columns: repeat(7, minmax(0, 1fr));
	gap: 8rpx;
	margin-bottom: 18rpx;
}
.week-step {
	display: flex;
	flex-direction: column;
	align-items: center;
	justify-content: center;
	padding: 10rpx 4rpx;
	border-radius: 14rpx;
	background: #FFFFFF;
	border: 1.5rpx solid #EDE5DC;
	gap: 4rpx;
}
.week-step.reward {
	background: #FFF9E6;
	border-color: #F0CA6E;
}
.week-step.done {
	background: #E8F6EE;
	border-color: #9BD4B6;
}
.week-step.current {
	background: #FFF0E7;
	border: 2rpx solid #E05A36;
	box-shadow: 0 3rpx 8rpx rgba(224, 90, 54, 0.16);
}
.week-step-day {
	font-size: 18rpx;
	font-weight: 700;
	color: #8A7E73;
	line-height: 1.2;
}
.week-step.current .week-step-day { color: #E05A36; }
.week-step.done .week-step-day { color: #2D8A74; }

.week-step-icon {
	font-size: 22rpx;
	line-height: 1.2;
}
.week-step.done .week-step-icon {
	color: #2D8A74;
	font-weight: 900;
}

.week-step-pts {
	font-size: 19rpx;
	font-weight: 800;
	color: #463D36;
	line-height: 1.1;
}
.week-step.reward .week-step-pts { color: #C26B0E; }
.week-step.current .week-step-pts { color: #E05A36; }
.week-step.done .week-step-pts { color: #2D8A74; }

.checkin-main {
	display: flex;
	align-items: center;
	gap: 16rpx;
	padding: 16rpx 18rpx;
	border-radius: 16rpx;
	background: #FFFFFF;
	border: 1.5rpx solid #F0E6DA;
}
.checkin-main.loading .mini-dice-face {
	animation: mini-dice-roll 0.45s ease-in-out infinite;
}
.checkin-main.done .mini-dice-face {
	border-color: #2D8A74;
	box-shadow: 0 4rpx 0 rgba(45, 138, 116, 0.16);
}
.checkin-main.done .mini-dice-dot {
	background: #2D8A74;
}

.mini-dice-face {
	position: relative;
	flex-shrink: 0;
	width: 56rpx;
	height: 56rpx;
	border-radius: 14rpx;
	background: #FFFDF8;
	border: 2rpx solid #221F1D;
	box-shadow: 0 5rpx 0 rgba(34, 31, 29, 0.14);
	box-sizing: border-box;
}
.mini-dice-dot {
	position: absolute;
	width: 8rpx;
	height: 8rpx;
	border-radius: 999rpx;
	background: #221F1D;
}
.mini-dice-dot.top-left { left: 11rpx; top: 11rpx; }
.mini-dice-dot.top-right { right: 11rpx; top: 11rpx; }
.mini-dice-dot.middle-left { left: 11rpx; top: 22rpx; }
.mini-dice-dot.middle-right { right: 11rpx; top: 22rpx; }
.mini-dice-dot.center { left: 22rpx; top: 22rpx; }
.mini-dice-dot.bottom-left { left: 11rpx; bottom: 11rpx; }
.mini-dice-dot.bottom-right { right: 11rpx; bottom: 11rpx; }

.checkin-copy {
	flex: 1;
	min-width: 0;
}
.checkin-title {
	display: block;
	font-size: 27rpx;
	font-weight: 800;
	color: #221F1D;
}
.checkin-sub {
	display: block;
	margin-top: 4rpx;
	font-size: 20rpx;
	line-height: 1.4;
	color: #7D746D;
}

.checkin-button {
	flex-shrink: 0;
	min-width: 136rpx;
	height: 66rpx;
	padding: 0 22rpx;
	border-radius: 14rpx;
	box-sizing: border-box;
	background: #E05A36;
	border: 2rpx solid #221F1D;
	box-shadow: 0 4rpx 0 rgba(34, 31, 29, 0.16);
	color: #FFFFFF;
	font-size: 23rpx;
	font-weight: 800;
	line-height: 62rpx;
	text-align: center;
}
.checkin-main.done .checkin-button {
	background: #E4F5EC;
	border-color: #2D8A74;
	box-shadow: none;
	color: #23765C;
}

.checkin-broken {
	margin-top: 14rpx;
	padding: 10rpx 14rpx;
	border-radius: 10rpx;
	background: #FFF0E7;
	color: #A63C1E;
	font-size: 21rpx;
	font-weight: 600;
}

.checkin-footer-bar {
	display: flex;
	align-items: center;
	justify-content: space-between;
	margin-top: 14rpx;
	padding-top: 12rpx;
	border-top: 1rpx dashed #E8DFD5;
}
.checkin-toggle-link {
	font-size: 21rpx;
	color: #7D746D;
	font-weight: 600;
}
.checkin-points-go {
	font-size: 22rpx;
	color: #E05A36;
	font-weight: 800;
}

.retention-rewards {
	margin-top: 12rpx;
	padding: 12rpx 14rpx;
	border-radius: 12rpx;
	background: #FFFDF8;
	border: 1rpx solid #EFE6DC;
}
.retention-rewards-label {
	display: block;
	font-size: 20rpx;
	color: #8B8178;
	margin-bottom: 8rpx;
}
.retention-rewards-pills {
	display: flex;
	flex-wrap: wrap;
	gap: 8rpx;
}
.retention-reward-item {
	font-size: 20rpx;
	font-weight: 700;
	color: #B45309;
	background: #FFF5DA;
	padding: 4rpx 12rpx;
	border-radius: 999rpx;
}

/* ===== 3. 我的权益 & 我的订单 ===== */
.service-grid {
	display: grid;
	grid-template-columns: repeat(3, minmax(0, 1fr));
	gap: 14rpx;
}
.rights-grid {
	grid-template-columns: repeat(2, minmax(0, 1fr));
}
.service-item {
	display: flex;
	flex-direction: column;
	align-items: center;
	justify-content: center;
	padding: 20rpx 12rpx;
	border-radius: 16rpx;
	background: #FAF8F5;
	border: 1.5rpx solid #EFE9E1;
	text-align: center;
}
.service-mark {
	width: 58rpx;
	height: 58rpx;
	border-radius: 14rpx;
	display: flex;
	align-items: center;
	justify-content: center;
	font-size: 30rpx;
	margin-bottom: 10rpx;
}
.service-mark.orange { background: #FFF0E7; }
.service-mark.green { background: #EBF7F4; }
.service-mark.blue { background: #EEF0FB; }
.service-name {
	font-size: 24rpx;
	font-weight: 700;
	color: #221F1D;
}
.rights-hint {
	margin-top: 4rpx;
	font-size: 19rpx;
	color: #8B8178;
}

.order-grid {
	display: grid;
	grid-template-columns: repeat(4, minmax(0, 1fr));
	gap: 12rpx;
}
.order-entry {
	position: relative;
	display: flex;
	flex-direction: column;
	align-items: center;
	justify-content: center;
	min-height: 112rpx;
	border-radius: 14rpx;
	background: #FAF8F5;
}
.order-entry-mark {
	width: 54rpx;
	height: 54rpx;
	line-height: 54rpx;
	text-align: center;
	border-radius: 12rpx;
	background: #F1ECE5;
	font-size: 26rpx;
}
.order-entry.pay .order-entry-mark { background: #FFF0E7; }
.order-entry.use .order-entry-mark { background: #EBF7F4; }
.order-entry-label {
	margin-top: 8rpx;
	font-size: 22rpx;
	font-weight: 600;
	color: #463E37;
}
.order-entry-count {
	position: absolute;
	top: 6rpx;
	right: 12rpx;
	min-width: 30rpx;
	height: 30rpx;
	padding: 0 7rpx;
	border-radius: 15rpx;
	background: #E05A36;
	color: #FFFFFF;
	font-size: 18rpx;
	font-weight: 700;
	line-height: 30rpx;
	text-align: center;
}

/* ===== 4. 高转化邀请有礼双赢卡 ===== */
.invite-section {
	background: linear-gradient(155deg, #FFFDF9 0%, #FFF3EC 100%);
	border: 2rpx solid #221F1D;
	box-shadow: 4rpx 4rpx 0 rgba(34, 31, 29, 0.09);
}

.invite-head {
	display: flex;
	align-items: flex-start;
	justify-content: space-between;
	gap: 12rpx;
	margin-bottom: 16rpx;
}
.invite-head-sub {
	display: block;
	margin-top: 4rpx;
	font-size: 21rpx;
	color: #7D746D;
}
.invite-hot-badge {
	flex-shrink: 0;
	padding: 4rpx 14rpx;
	border-radius: 999rpx;
	background: #E05A36;
	color: #FFFFFF;
	font-size: 20rpx;
	font-weight: 800;
}

.invite-reward-pair {
	display: flex;
	align-items: stretch;
	gap: 10rpx;
	margin-bottom: 14rpx;
}
.invite-reward-box {
	flex: 1;
	min-width: 0;
	padding: 16rpx 14rpx;
	border-radius: 16rpx;
	background: #FFFFFF;
	border: 1.5rpx solid #EFE3D8;
	display: flex;
	flex-direction: column;
	align-items: center;
	text-align: center;
}
.invite-reward-box.inviter {
	background: #FFF9F3;
	border-color: #F2C4AD;
}
.invite-reward-box.invitee {
	background: #F4FBF8;
	border-color: #BEE4D4;
}
.reward-role {
	font-size: 20rpx;
	font-weight: 700;
	color: #7D746D;
}
.reward-amount {
	margin-top: 6rpx;
	font-size: 36rpx;
	font-weight: 900;
	color: #E05A36;
	line-height: 1.15;
}
.invite-reward-box.invitee .reward-amount {
	color: #2D8A74;
}
.reward-extra-coupon {
	margin-top: 6rpx;
	padding: 2rpx 10rpx;
	border-radius: 999rpx;
	background: #FFF0E7;
	color: #C82829;
	font-size: 18rpx;
	font-weight: 800;
}
.reward-desc {
	margin-top: 6rpx;
	font-size: 19rpx;
	color: #8B8178;
	line-height: 1.3;
}
.reward-swap {
	align-self: center;
	font-size: 24rpx;
	font-weight: 800;
	color: #B4A89E;
	flex-shrink: 0;
}

.invite-steps {
	display: flex;
	align-items: center;
	justify-content: space-between;
	padding: 10rpx 14rpx;
	border-radius: 12rpx;
	background: rgba(255, 255, 255, 0.85);
	margin-bottom: 16rpx;
}
.invite-step-item {
	font-size: 20rpx;
	font-weight: 700;
	color: #5C5148;
}
.invite-step-arrow {
	font-size: 20rpx;
	color: #C0B4A9;
}

.invite-cta-row {
	display: flex;
	align-items: stretch;
	gap: 12rpx;
}
.invite-share-btn {
	flex: 1.5;
	min-width: 0;
	height: 78rpx !important;
	line-height: 74rpx !important;
	margin: 0 !important;
	padding: 0 18rpx !important;
	border-radius: 16rpx !important;
	background: #E05A36 !important;
	border: 2rpx solid #221F1D !important;
	box-shadow: 0 4rpx 0 rgba(34, 31, 29, 0.16);
	color: #FFFFFF !important;
	font-size: 25rpx !important;
	font-weight: 800 !important;
}
.invite-share-btn::after { border: none; }

.invite-code-btn {
	flex: 1;
	min-width: 0;
	height: 78rpx;
	padding: 0 12rpx;
	border-radius: 16rpx;
	background: #FFFDF8;
	border: 2rpx solid #221F1D;
	display: flex;
	flex-direction: column;
	align-items: center;
	justify-content: center;
}
.invite-code-val {
	font-size: 24rpx;
	font-weight: 900;
	color: #221F1D;
	letter-spacing: 2rpx;
	line-height: 1.15;
}
.invite-code-act {
	font-size: 18rpx;
	color: #E05A36;
	font-weight: 700;
	line-height: 1.2;
}

.invite-record-bar {
	display: flex;
	align-items: center;
	gap: 10rpx;
	margin-top: 14rpx;
	padding: 12rpx 14rpx;
	border-radius: 12rpx;
	background: #FFFFFF;
	border: 1rpx solid #EFE5DA;
}
.invite-avatars {
	display: flex;
	align-items: center;
	flex-shrink: 0;
}
.invite-avatar-mini {
	width: 36rpx;
	height: 36rpx;
	border-radius: 50%;
	border: 2rpx solid #FFFFFF;
	margin-left: -10rpx;
	background: #EEE;
}
.invite-avatar-mini:first-child { margin-left: 0; }
.invite-record-text {
	flex: 1;
	min-width: 0;
	font-size: 21rpx;
	color: #5C5148;
	font-weight: 600;
	line-height: 1.4;
}

.invite-bind-entry {
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 10rpx;
	margin-top: 12rpx;
	padding: 12rpx 14rpx;
	border-radius: 12rpx;
	background: #EEF8F4;
	border: 1rpx dashed #7AC2A7;
}
.invite-bind-text {
	flex: 1;
	font-size: 21rpx;
	font-weight: 700;
	color: #1F6854;
}
.invite-bind-arrow {
	flex-shrink: 0;
	font-size: 21rpx;
	font-weight: 800;
	color: #2D8A74;
}

.invite-guest-cta {
	height: 76rpx;
	border-radius: 16rpx;
	background: #E05A36;
	border: 2rpx solid #221F1D;
	box-shadow: 0 4rpx 0 rgba(34, 31, 29, 0.16);
	color: #FFFFFF;
	font-size: 25rpx;
	font-weight: 800;
	display: flex;
	align-items: center;
	justify-content: center;
}

/* ===== 5. 会员成长卡（紧凑版） ===== */
.member-current {
	display: flex;
	align-items: center;
	gap: 14rpx;
}
.member-current-mark {
	width: 56rpx;
	height: 56rpx;
	border-radius: 14rpx;
	display: flex;
	align-items: center;
	justify-content: center;
	font-size: 28rpx;
}
.member-discount {
	padding: 6rpx 16rpx;
	border-radius: 999rpx;
	color: #FFFFFF;
	font-size: 22rpx;
	font-weight: 800;
}
.member-progress-head {
	display: flex;
	justify-content: space-between;
	font-size: 22rpx;
	color: #6B6158;
	margin-bottom: 10rpx;
}
.member-progress {
	height: 14rpx;
	border-radius: 999rpx;
	background: #EFE9E1;
	overflow: hidden;
}
.member-progress-fill {
	height: 100%;
	border-radius: 999rpx;
	transition: width 0.3s ease;
}
.member-foot-row {
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 12rpx;
	margin-top: 12rpx;
}
.member-upgrade-gift {
	flex: 1;
	font-size: 21rpx;
	color: #C25A28;
	font-weight: 600;
}
.member-upgrade-gift.muted { color: #8B8178; font-weight: 500; }
.member-levels-toggle {
	flex-shrink: 0;
	font-size: 21rpx;
	font-weight: 700;
	color: #2D8A74;
}
.member-level-track {
	display: grid;
	grid-template-columns: repeat(4, minmax(0, 1fr));
	gap: 10rpx;
	margin-top: 16rpx;
	padding-top: 16rpx;
	border-top: 1rpx dashed #EAE2D9;
}
.vip-level {
	display: flex;
	flex-direction: column;
	align-items: center;
	padding: 12rpx 6rpx;
	border-radius: 12rpx;
	background: #FAF8F5;
	border: 1rpx solid #EFE9E1;
	opacity: 0.65;
}
.vip-level.active {
	background: #FFF6EE;
	border-color: #E8B899;
	opacity: 1;
}
.member-level-icon { font-size: 26rpx; }
.member-level-name { font-size: 20rpx; font-weight: 700; color: #332D28; margin-top: 4rpx; }
.member-level-discount { font-size: 19rpx; color: #E05A36; font-weight: 700; margin-top: 2rpx; }

/* ===== 6. 账号与设置 ===== */
.utility-row {
	margin: 0 24rpx;
	padding: 0 24rpx;
	min-height: 88rpx;
	border-radius: 20rpx;
	background: #FFFFFF;
	border: 2rpx solid #EAE4DB;
	display: flex;
	align-items: center;
	gap: 14rpx;
}
.utility-mark { font-size: 28rpx; }
.utility-text { flex: 1; font-size: 26rpx; font-weight: 700; color: #332D28; }
.utility-arrow { font-size: 32rpx; color: #AAA39C; }

/* ===== 补填邀请码弹窗 ===== */
.invite-modal-mask {
	position: fixed;
	top: 0;
	left: 0;
	right: 0;
	bottom: 0;
	background: rgba(24, 20, 17, 0.55);
	z-index: 999;
	display: flex;
	align-items: center;
	justify-content: center;
	padding: 36rpx;
}
.invite-modal-panel {
	width: 100%;
	padding: 28rpx;
	border-radius: 24rpx;
	background: #FFFDF9;
	border: 2rpx solid #221F1D;
	box-shadow: 0 12rpx 32rpx rgba(0, 0, 0, 0.22);
}
.invite-modal-head {
	display: flex;
	align-items: center;
	justify-content: space-between;
	margin-bottom: 12rpx;
}
.invite-modal-title {
	font-size: 32rpx;
	font-weight: 800;
	color: #221F1D;
}
.invite-modal-close {
	font-size: 30rpx;
	color: #8B8178;
	padding: 6rpx 10rpx;
}
.invite-modal-desc {
	display: block;
	font-size: 23rpx;
	line-height: 1.55;
	color: #6B6158;
	margin-bottom: 20rpx;
}
.invite-modal-input {
	width: 100%;
	height: 84rpx;
	padding: 0 22rpx;
	border-radius: 14rpx;
	background: #FFFFFF;
	border: 2rpx solid #221F1D;
	font-size: 30rpx;
	font-weight: 800;
	letter-spacing: 4rpx;
	color: #221F1D;
	margin-bottom: 22rpx;
}
.invite-modal-actions {
	display: flex;
	gap: 14rpx;
}
.invite-modal-cancel,
.invite-modal-confirm {
	flex: 1;
	height: 78rpx;
	border-radius: 14rpx;
	font-size: 26rpx;
	font-weight: 800;
	display: flex;
	align-items: center;
	justify-content: center;
}
.invite-modal-cancel {
	background: #F3EFE9;
	color: #5C5148;
}
.invite-modal-confirm {
	background: #E05A36;
	border: 2rpx solid #221F1D;
	color: #FFFFFF;
}
.invite-modal-confirm.disabled {
	background: #CFC7BF;
	border-color: #B7AFA7;
}

@keyframes mini-dice-roll {
	0% { transform: rotate(0deg) scale(1); }
	50% { transform: rotate(14deg) scale(1.08); }
	100% { transform: rotate(0deg) scale(1); }
}

/* ===== 2027 羊年新年红金皮肤 ===== */
.profile-festival-row {
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 12rpx;
	margin-bottom: 18rpx;
	padding-bottom: 14rpx;
	border-bottom: 1rpx solid rgba(247, 211, 122, 0.3);
}
.profile-festival-left {
	display: flex;
	align-items: center;
	gap: 10rpx;
}
.profile-festival-sheep {
	width: 44rpx;
	height: 44rpx;
	border-radius: 12rpx;
	border: 2rpx solid #F7D37A;
	background: #FFF6EA;
	flex-shrink: 0;
}
.profile-festival-badge {
	padding: 4rpx 14rpx;
	border-radius: 999rpx;
	background: #F7D37A;
	color: #7A1418;
	font-size: 20rpx;
	font-weight: 800;
	line-height: 1.3;
}
.profile-festival-note {
	font-size: 21rpx;
	color: #FFE7AC;
	font-weight: 600;
}

.page-wrapper.theme-new-year {
	background: #FFF8F3;
}
.page-wrapper.theme-new-year .custom-nav {
	background: linear-gradient(135deg, #B51D24 0%, #C82829 100%);
	border-bottom-color: #F4C457;
}
.page-wrapper.theme-new-year .nav-title {
	color: #FFF6DF;
}
.page-wrapper.theme-new-year .profile-panel {
	background: linear-gradient(135deg, #8F151D 0%, #C82829 58%, #A91B22 100%);
	border-color: #F4C457;
	box-shadow: 0 8rpx 0 rgba(143, 21, 29, 0.18);
}
.page-wrapper.theme-new-year .profile-panel .login-btn {
	background: #F7D37A;
	color: #7A1418;
	border-color: #FFF6DF;
}
.page-wrapper.theme-new-year .surface-section,
.page-wrapper.theme-new-year .utility-row {
	border-color: #F0DCD3;
}
.page-wrapper.theme-new-year .checkin-section,
.page-wrapper.theme-new-year .invite-section {
	border-color: #221F1D;
	box-shadow: 4rpx 4rpx 0 rgba(184, 26, 34, 0.14);
}
.page-wrapper.theme-new-year .checkin-button,
.page-wrapper.theme-new-year .invite-share-btn,
.page-wrapper.theme-new-year .invite-guest-cta,
.page-wrapper.theme-new-year .invite-hot-badge,
.page-wrapper.theme-new-year .order-entry-count {
	background: #C82829 !important;
}
.page-wrapper.theme-new-year .checkin-main.done .checkin-button {
	background: #E4F5EC !important;
	color: #23765C !important;
}
.page-wrapper.theme-new-year .reward-amount,
.page-wrapper.theme-new-year .checkin-points-go,
.page-wrapper.theme-new-year .invite-code-act {
	color: #C82829;
}
.page-wrapper.theme-new-year .invite-reward-box.invitee .reward-amount {
	color: #2D8A74;
}
</style>
