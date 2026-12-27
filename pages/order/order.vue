<template>
	<view :class="pageThemeClass">
		<!-- 顶部状态导航栏 -->
		<view class="tab-bar">
			<view
				v-for="(item, index) in navList"
				:key="index"
				:class="item.tabClass"
				@click="tabClick(index)"
			>
				<text class="tab-text">{{ item.text }}</text>
				<text :class="item.badgeClass" v-if="item.showBadge">{{ item.badgeText }}</text>
			</view>
		</view>

		<!-- 待付款快捷提醒（仅在全部 Tab 且存在待付款单时显示） -->
		<view class="unpaid-banner" v-if="showUnpaidBanner" @tap="tabClick(1)">
			<view class="unpaid-banner-left">
				<text class="unpaid-banner-icon">⏱</text>
				<text class="unpaid-banner-text">有 {{ unpaidCount }} 笔订单待付款，超时将自动关闭</text>
			</view>
			<text class="unpaid-banner-cta">去处理 ›</text>
		</view>

		<!-- 订单类型快捷筛选胶囊（当前列表包含 2 种及以上类型时自动展示） -->
		<scroll-view class="type-filter-bar" scroll-x :show-scrollbar="false" v-if="typeFilterOptions.length > 2">
			<view class="type-filter-inner">
				<view
					v-for="opt in typeFilterOptions"
					:key="opt.key"
					:class="opt.className"
					@tap="selectTypeFilter(opt.key)"
				>
					<text>{{ opt.label }}</text>
				</view>
			</view>
		</scroll-view>

		<!-- 订单列表 -->
		<scroll-view
			class="order-list"
			scroll-y
			:refresher-enabled="hasLogin"
			:refresher-triggered="refreshing"
			@refresherrefresh="onPullRefresh"
			v-if="currentOrders.length > 0"
			@scrolltolower="loadMore"
		>
			<view class="order-list-inner">
			<view
				:class="item.cardClass"
				v-for="item in currentOrders"
				:key="item.order_number"
			>
				<!-- 待付款顶部倒计时条 -->
				<view class="unpaid-countdown-strip" v-if="item.order_status === 0 && item.end_time && item.countdownText">
					<text class="countdown-strip-text">⏱ {{ item.isExpiredUnpaid ? '支付已超时，请重新下单' : (item.countdownText + ' 内完成支付') }}</text>
				</view>

				<!-- 卡片头部 -->
				<view class="card-header">
					<view class="header-left">
						<text :class="item.typeBadgeClass">{{ item.typeMark }}</text>
						<view class="order-info">
							<text class="order-type-name">{{ item.typeName }}</text>
							<view class="order-number-row">
								<text class="order-number">No.{{ item.order_number }}</text>
								<text class="copy-chip" @tap.stop="copyOrderNumber(item.order_number)">复制</text>
							</view>
						</view>
					</view>
					<view class="status-badge" :class="item.order_status === 1 && goodsFulfillmentEntries[item.object_id] ? goodsFulfillmentEntries[item.object_id].className : item.statusClass">
						<text>{{ item.order_status === 1 && goodsFulfillmentEntries[item.object_id] ? goodsFulfillmentEntries[item.object_id].title : item.stateTip }}</text>
					</view>
				</view>

				<!-- 摘要核心信息 -->
				<view class="order-summary">
					<text class="summary-title">{{ item.summaryTitle }}</text>
					<view class="summary-rows" v-if="item.summaryRows && item.summaryRows.length">
						<view class="summary-row" v-for="row in item.summaryRows" :key="row.key">
							<text class="summary-label">{{ row.label }}</text>
							<text :class="row.valueClass">{{ row.value }}</text>
						</view>
					</view>
					<!-- 待使用门票一键亮码快捷条 -->
					<view class="verify-quick-pill" v-if="item.canShowVerifyCode" @tap.stop="openVerifyCodeModal(item)">
						<view class="verify-quick-left">
							<text class="verify-quick-label">到店核销码</text>
							<text class="verify-quick-code">{{ item.verify_code }}</text>
						</view>
						<text class="verify-quick-cta">放大出示 ›</text>
					</view>
				</view>

				<!-- 商品支付与领取分开展示，仅服务端履约记录可确认已领取/到账 -->
				<view class="goods-fulfillment" v-if="goodsFulfillmentEntries[item.object_id]">
					<view class="goods-fulfillment-head">
						<text class="goods-fulfillment-title">{{ goodsFulfillmentEntries[item.object_id].title }}</text>
						<text class="goods-fulfillment-link" v-if="goodsFulfillmentEntries[item.object_id].action === 'coupons'" @tap.stop="goFulfillmentCoupons(item)">我的优惠券 ›</text>
					</view>
					<text class="goods-fulfillment-hint">{{ goodsFulfillmentEntries[item.object_id].description }}</text>
				</view>

				<!-- 展开后的完整票据明细 -->
				<view class="order-detail-body" v-if="item.expanded">
					<!-- 房间信息（预约类） -->
					<view class="room-section" v-if="item.room && item.goodsInfo">
						<view class="room-top">
							<view class="room-img-box" v-if="item.room.image1">
								<image class="room-img" :src="item.room.image1" mode="aspectFill"></image>
							</view>
							<view class="room-detail">
								<text class="room-name">{{ item.room.name }}</text>
								<view class="room-meta">
									<text class="meta-tag">包厢预约</text>
								</view>
							</view>
						</view>
					</view>

					<!-- 门票详情 -->
					<view class="detail-section" v-if="item.order_type === 6">
						<view class="detail-row">
							<text class="detail-label">门票</text>
							<text class="detail-value">{{ item.ticketName }} × {{ item.goodsInfo.ticket_count || 1 }}人</text>
						</view>
						<view class="detail-row" v-if="item.goodsInfo.material_spec">
							<text class="detail-label">体验包含</text>
							<text class="detail-value">{{ item.goodsInfo.material_spec }}</text>
						</view>
						<view class="detail-row" v-if="item.goodsInfo.source_order_number">
							<text class="detail-label">关联订单</text>
							<text class="detail-value">{{ item.goodsInfo.source_order_number }}</text>
						</view>
						<view class="detail-row" v-if="item.verify_code">
							<text class="detail-label">核销码</text>
							<text class="detail-value code-text">{{ item.verify_code }}</text>
						</view>
						<view class="detail-row" v-if="item.expire_at">
							<text class="detail-label">有效期至</text>
							<text class="detail-value">{{ item.formattedExpireAt }}</text>
						</view>
					</view>

					<!-- 卡包购买详情 -->
					<view class="detail-section" v-if="item.order_type === 7">
						<view class="detail-row">
							<text class="detail-label">卡包</text>
							<text class="detail-value">{{ item.subscriptionName }}</text>
						</view>
						<view class="detail-row" v-if="item.subscriptionLimitText">
							<text class="detail-label">额度</text>
							<text class="detail-value">{{ item.subscriptionLimitText }}</text>
						</view>
						<view class="detail-row" v-if="item.subscriptionUseTypeText">
							<text class="detail-label">适用</text>
							<text class="detail-value">{{ item.subscriptionUseTypeText }}</text>
						</view>
						<view class="detail-row" v-if="item.subscriptionValidityText">
							<text class="detail-label">有效期</text>
							<text class="detail-value">{{ item.subscriptionValidityText }}</text>
						</view>
					</view>

					<!-- 预约详情 -->
					<view class="detail-section" v-if="item.order_type === 1">
						<view class="detail-row">
							<text class="detail-label">预约日期</text>
							<text class="detail-value">{{ item.goodsInfo.date }}</text>
						</view>
						<view class="detail-row">
							<text class="detail-label">预约时段</text>
							<text class="detail-value">{{ item.formattedTimeSlots }}</text>
						</view>
						<view class="detail-row">
							<text class="detail-label">预约人数</text>
							<text class="detail-value">{{ item.goodsInfo.user_count }}人</text>
						</view>
						<view class="detail-row" v-if="item.goodsInfo.contact_name">
							<text class="detail-label">联系人</text>
							<text class="detail-value">{{ item.goodsInfo.contact_name }}</text>
						</view>
						<view class="detail-row" v-if="item.goodsInfo.remark">
							<text class="detail-label">备注</text>
							<text class="detail-value">{{ item.goodsInfo.remark }}</text>
						</view>
						<!-- 增值服务 -->
						<view class="detail-row" v-if="item.goodsInfo.addons && item.goodsInfo.addons.length > 0">
							<text class="detail-label">增值服务</text>
							<view class="detail-value addon-tags">
								<text class="addon-tag" v-for="(a, ai) in item.goodsInfo.addons" :key="ai">{{ a.displayName }}{{ a.displayPriceText }}</text>
							</view>
						</view>
					</view>

					<!-- 待使用提醒 -->
					<view class="visit-reminder" v-if="item.order_status === 1 && (item.order_type === 1 || item.order_type === 6)">
						<view class="visit-reminder-title">
							<text>📌 到店提醒</text>
						</view>
						<view class="visit-reminder-row" v-if="item.order_type === 6">
							<text class="visit-reminder-dot"></text>
							<text class="visit-reminder-text">{{ item.ticketVariant === 'hall' ? '到店出示核销码或报数字码，店员核销后即可入场。' : '到店出示拼豆体验核销码，核销后领取标准材料并开始制作。' }}</text>
						</view>
						<view class="visit-reminder-row" v-if="item.order_type === 1">
							<text class="visit-reminder-dot"></text>
							<text class="visit-reminder-text">请按预约时段到店，临时改期或迟到可先联系店员确认。</text>
						</view>
						<view class="visit-reminder-row">
							<text class="visit-reminder-dot"></text>
							<text class="visit-reminder-text">大厅自助内容按需取用，桌游和漫画使用后请放回原处。</text>
						</view>
					</view>

					<!-- 充值详情 -->
					<view class="detail-section recharge-detail" v-if="item.showRechargeDetail">
						<view class="recharge-amount">
							<text class="recharge-num">¥{{ item.rechargeAmountText }}</text>
							<text class="recharge-label">充值金额</text>
						</view>
						<view class="recharge-bonus" v-if="item.rechargeBonusText">
							<text class="bonus-num">+{{ item.rechargeBonusText }}</text>
							<text class="recharge-label">赠送积分</text>
						</view>
						<view class="recharge-present" v-if="item.rechargePresentText">
							<text class="present-num">+¥{{ item.rechargePresentText }}</text>
							<text class="recharge-label">赠送余额</text>
						</view>
					</view>

					<!-- 商品订单详情 -->
					<view class="detail-section" v-if="(item.order_type === 3 || item.order_type === 5) && item.goodsInfo">
						<view class="detail-row">
							<text class="detail-label">商品</text>
							<text class="detail-value">{{ item.goods_name || '商品订单' }}</text>
						</view>
						<view class="detail-row" v-if="item.goodsInfo.points_price">
							<text class="detail-label">积分</text>
							<text class="detail-value">{{ item.goodsInfo.points_price }} 积分</text>
						</view>
						<view class="detail-row" v-if="item.goodsInfo.use_points">
							<text class="detail-label">积分抵扣</text>
							<text class="detail-value">{{ item.goodsInfo.use_points }} 积分</text>
						</view>
						<view class="detail-row" v-if="item.goodsInfo.use_balance">
							<text class="detail-label">余额抵扣</text>
							<text class="detail-value">¥{{ (item.goodsInfo.use_balance / 100).toFixed(2) }}</text>
						</view>
					</view>

					<!-- 线下消费详情 -->
					<view class="detail-section" v-if="item.order_type === 4">
						<view class="detail-row">
							<text class="detail-label">房间</text>
							<text class="detail-value">{{ (item.goodsInfo && item.goodsInfo.room_name) || '未知房间' }}</text>
						</view>
						<view class="detail-row" v-if="item.durationText || (item.goodsInfo && item.goodsInfo.duration)">
							<text class="detail-label">消费时长</text>
							<text class="detail-value">{{ item.durationText || (item.goodsInfo.duration + '小时') }}</text>
						</view>
						<view class="detail-row" v-if="item.goodsInfo && item.goodsInfo.user_count">
							<text class="detail-label">消费人数</text>
							<text class="detail-value">{{ item.goodsInfo.user_count }}人</text>
						</view>
						<view class="detail-row" v-if="item.goodsInfo && item.goodsInfo.contact_name">
							<text class="detail-label">联系人</text>
							<text class="detail-value">{{ item.goodsInfo.contact_name }}</text>
						</view>
					</view>

					<!-- 价格明细 -->
					<view class="price-section">
						<view class="price-row" v-if="item.order_type === 1 && item.goodsInfo">
							<text class="price-label">房间费用</text>
							<text class="price-value">¥{{ item.roomPrice }}</text>
						</view>
						<view class="price-row" v-if="item.order_type === 6 && item.originalPrice > 0">
							<text class="price-label">门票金额</text>
							<text class="price-value">¥{{ item.originalPrice }}</text>
						</view>
						<view class="price-row" v-if="item.addonsPrice > 0 && item.order_type !== 4">
							<text class="price-label">增值服务</text>
							<text class="price-value">+¥{{ item.addonsPrice }}</text>
						</view>
						<view class="price-row" v-if="item.overnightFee > 0">
							<text class="price-label">{{ item.overnightFeeLabel }}</text>
							<text class="price-value">+¥{{ item.overnightFee }}</text>
						</view>
						<view class="price-row" v-if="item.order_type === 4 && item.originalPrice > 0">
							<text class="price-label">基础消费</text>
							<text class="price-value">¥{{ item.originalPrice }}</text>
						</view>
						<view class="price-row" v-if="item.order_type === 4 && item.addonsPrice > 0">
							<text class="price-label">增值服务</text>
							<text class="price-value">+¥{{ item.addonsPrice }}</text>
						</view>
						<view class="price-row" v-if="(item.order_type === 3 || item.order_type === 5) && item.originalPrice > 0">
							<text class="price-label">商品金额</text>
							<text class="price-value">¥{{ item.originalPrice }}</text>
						</view>
						<view class="price-row" v-if="item.order_type === 7 && item.originalPrice > 0">
							<text class="price-label">卡包金额</text>
							<text class="price-value">¥{{ item.originalPrice }}</text>
						</view>
						<view class="price-row" v-for="deduct in item.subscriptionDeductions" :key="deduct.key">
							<text class="price-label">{{ deduct.label }}</text>
							<text class="price-value discount">-¥{{ deduct.amountText }}</text>
						</view>
						<view class="price-row" v-if="item.memberDiscount > 0">
							<text class="price-label">会员折扣</text>
							<text class="price-value discount">-¥{{ item.memberDiscount }}</text>
						</view>
						<view class="price-row" v-if="item.manualDiscount > 0">
							<text class="price-label">店员减免</text>
							<text class="price-value discount">-¥{{ item.manualDiscount }}</text>
						</view>
						<view class="price-row" v-if="item.pointsDeduction > 0">
							<text class="price-label">积分抵扣</text>
							<text class="price-value discount">-¥{{ item.pointsDeduction }}</text>
						</view>
						<view class="price-row" v-if="item.couponDiscount > 0">
							<text class="price-label">优惠券</text>
							<text class="price-value discount">-¥{{ item.couponDiscount }}</text>
						</view>
						<view class="price-row" v-if="item.balanceDeductText">
							<text class="price-label">余额抵扣</text>
							<text class="price-value discount">-¥{{ item.balanceDeductText }}</text>
						</view>
						<view class="price-row" v-if="item.channelPayText">
							<text class="price-label">现金实付</text>
							<text class="price-value">¥{{ item.channelPayText }}</text>
						</view>
						<view class="price-row">
							<text class="price-label">支付方式</text>
							<text class="price-value">{{ item.payMethodText }}</text>
						</view>
						<view class="price-row total-row">
							<text class="price-label">实付款</text>
							<text class="price-num">¥{{ item.actualPrice }}</text>
						</view>
					</view>
				</view>

				<!-- 紧凑底栏：时间/方式 + 展开明细胶囊 + 实付金额合并一行 -->
				<view class="order-scan-footer">
					<view class="scan-left">
						<view class="scan-meta">
							<text class="create-time">{{ item.formattedCreatedAt }}</text>
							<text class="pay-method-pill">{{ item.payMethodText }}</text>
						</view>
						<view class="detail-toggle-chip" @tap.stop="toggleOrderDetails(item)">
							<text>{{ item.detailToggleText }}</text>
							<text class="detail-toggle-arrow">{{ item.detailToggleArrow }}</text>
						</view>
					</view>
					<view class="scan-total">
						<text class="scan-total-label">实付</text>
						<text class="scan-price">¥{{ item.actualPrice }}</text>
					</view>
				</view>

				<!-- 自愿到店补给，不替代订单已有增值服务 -->
				<view class="supply-entry" v-if="supplyEntryIds[item.object_id]" @tap.stop="goToSupply(item)">
					<view class="supply-entry-head">
						<text class="supply-entry-title">🍜 到店补给</text>
						<text class="supply-entry-link">自愿选购 ›</text>
					</view>
					<text class="supply-entry-hint">额外付费饮品/餐食 · 门票已含零食茶水</text>
					<text class="supply-entry-hint">到店自取，不提供配送</text>
				</view>

				<!-- 操作按钮区 -->
				<view class="action-section" v-if="item.order_status === 0">
					<button class="btn-cancel" @click.stop="cancelOrder(item)">取消订单</button>
					<button :class="item.isExpiredUnpaid ? 'btn-pay btn-disabled' : 'btn-pay'" @click.stop="goPay(item)">{{ item.isExpiredUnpaid ? '已超时' : '立即支付' }}</button>
				</view>
				<view class="action-section" v-else-if="item.order_status === 1 && (item.canShowVerifyCode || item.canPerlerUpgrade || item.refundable || item.canQuickReview)">
					<button v-if="item.refundable" class="btn-refund" @click.stop="refundOrder(item)">申请退款</button>
					<button class="btn-review" v-if="item.canQuickReview" @click.stop="goQuickReview(item)">去评价</button>
					<button class="btn-perler" v-if="item.canPerlerUpgrade" @click.stop="goPerlerUpgrade(item)">+¥{{ perlerUpgradePriceText }} 升级拼豆</button>
					<button class="btn-code" v-if="item.canShowVerifyCode" @click.stop="openVerifyCodeModal(item)">出示核销码</button>
				</view>
				<view class="action-section" v-else-if="item.deletable">
					<button class="btn-delete" @click.stop="deleteOrder(item)">删除记录</button>
				</view>
			</view>

			<!-- 底部加载更多 / 已加载完提示 -->
			<view class="load-more" v-if="isLoadingMore">
				<text>正在加载更多订单...</text>
			</view>
			<view class="load-more clickable" v-else-if="hasMore" @tap="loadMore">
				<text>上拉或点击加载更多</text>
			</view>
			<view class="list-end-tip" v-else>
				<text>— 已显示全部 {{ currentOrders.length }} 笔订单 —</text>
			</view>
			</view>
		</scroll-view>

		<!-- Tab 首次加载占位（避免切 Tab 时闪烁空态） -->
		<view class="loading-state" v-else-if="isLoadingInitial">
			<text class="loading-state-text">正在加载订单...</text>
		</view>

		<!-- 空状态 -->
		<view class="empty-state" v-else-if="!hasLogin">
			<text class="empty-icon">📋</text>
			<text class="empty-title">登录后查看你的订单</text>
			<text class="empty-text">包厢预约、门票核销码和充值记录都在这里</text>
			<button class="empty-btn" @tap="loginAndLoad">立即登录</button>
		</view>
		<view class="empty-state" v-else-if="activeTypeFilter !== 'all'">
			<text class="empty-icon">🔍</text>
			<text class="empty-title">该类型下暂无订单</text>
			<text class="empty-text">切换其他订单类型或查看本栏全部记录</text>
			<button class="empty-btn" @tap="selectTypeFilter('all')">查看全部类型</button>
		</view>
		<view class="empty-state" v-else>
			<text class="empty-icon">🎮</text>
			<text class="empty-title">{{ emptyStateTitle }}</text>
			<text class="empty-text">挑个心仪的包厢或买张大厅票，随时来摸鱼开黑</text>
			<view class="empty-actions">
				<button class="empty-btn" @tap="goAppoint">约个包厢</button>
				<button class="empty-btn ghost" @tap="goVoucher">逛福利社</button>
			</view>
		</view>

		<!-- 门票大号核销码弹窗 -->
		<view class="code-modal-mask" v-if="codeModalVisible && codeModalOrder" @tap="closeVerifyCodeModal">
			<view class="code-modal-card" @tap.stop>
				<text class="code-modal-kicker">到店出示给店员核销</text>
				<text class="code-modal-title">{{ codeModalOrder.ticketName || '到店门票' }}</text>
				<view class="code-modal-digits">
					<text class="code-modal-value" selectable>{{ codeModalOrder.verify_code }}</text>
				</view>
				<text class="code-modal-meta">订单号：{{ codeModalOrder.order_number }}</text>
				<button class="code-modal-close" @tap="closeVerifyCodeModal">知道了</button>
			</view>
		</view>
	</view>
</template>

<script>
	import { mapState, mapActions } from 'vuex';
	import AUTH from '../../utils/auth.js';
	import OFFPEAK from '../../utils/offpeak.js';
	import SUBSCRIPTION from '../../utils/subscription.js';
	import GOODS_FULFILLMENT from '../../utils/goodsFulfillment.js';
	import { formatDate, formatDateTime } from '../../common/util.js';

	const ORDER_TYPE_MAP = {
		1: { icon: '🎮', name: '包厢预约', badgeClass: 'order-icon type-room', filterKey: 'room', filterLabel: '包厢' },
		2: { icon: '💰', name: '余额充值', badgeClass: 'order-icon type-recharge', filterKey: 'recharge', filterLabel: '充值' },
		3: { icon: '🎁', name: '商城购买', badgeClass: 'order-icon type-goods', filterKey: 'goods', filterLabel: '商城' },
		4: { icon: '🏪', name: '线下消费', badgeClass: 'order-icon type-offline', filterKey: 'offline', filterLabel: '线下' },
		5: { icon: '🎁', name: '积分兑换', badgeClass: 'order-icon type-goods', filterKey: 'goods', filterLabel: '商城' },
		6: { icon: '🎫', name: '大厅门票', badgeClass: 'order-icon type-ticket', filterKey: 'ticket', filterLabel: '门票' },
		7: { icon: '💳', name: '次卡/月卡', badgeClass: 'order-icon type-card', filterKey: 'card', filterLabel: '卡包' },
	};

	const TYPE_FILTER_ORDER = [
		{ key: 'room', label: '🎮 包厢' },
		{ key: 'ticket', label: '🎫 门票' },
		{ key: 'card', label: '💳 卡包' },
		{ key: 'offline', label: '🏪 线下' },
		{ key: 'goods', label: '🎁 商城' },
		{ key: 'recharge', label: '💰 充值' },
	];

	const PAY_METHOD_MAP = {
		0: '未支付',
		1: '余额支付',
		2: '微信支付',
		3: '抖音支付',
		4: '次卡抵扣',
		9: '线下补差',
	};

	const PAGE_SIZE = 20;

	export default {
		computed: {
			...mapState(['hasLogin', 'userInfo', 'token', 'constance', 'siteTheme']),
			pageThemeClass() {
				var cls = this.siteTheme && this.siteTheme.rootClass;
				return cls ? ('page-wrapper ' + cls) : 'page-wrapper';
			},
			perlerUpgradePriceText() {
				var price = this.constance && this.constance.perler_upgrade_price;
				return ((parseInt(price) || 3100) / 100).toFixed(0);
			},
			activeTab() {
				return this.navList[this.tabCurrentIndex] || this.navList[0];
			},
			activeTabOrders() {
				return (this.activeTab && this.activeTab.orderList) || [];
			},
			unpaidCount() {
				return (this.navList[1] && this.navList[1].count) || 0;
			},
			showUnpaidBanner() {
				return this.hasLogin && this.tabCurrentIndex === 0 && this.unpaidCount > 0;
			},
			typeFilterOptions() {
				var tab = this.activeTab;
				var list = this.activeTabOrders;
				var counts = null;
				var totalCount = list.length;
				if (this.serverPaginated && tab && tab.typeCounts && typeof tab.typeCounts === 'object') {
					counts = tab.typeCounts;
					totalCount = Number(tab.count || 0) || list.length;
				} else {
					if (!list.length) return [];
					counts = {};
					for (var i = 0; i < list.length; i++) {
						var meta = ORDER_TYPE_MAP[list[i].order_type];
						var key = (meta && meta.filterKey) || 'other';
						counts[key] = (counts[key] || 0) + 1;
					}
				}
				if (totalCount <= 0) return [];
				var opts = [{
					key: 'all',
					label: '全部 ' + totalCount,
					className: this.activeTypeFilter === 'all' ? 'type-pill active' : 'type-pill',
				}];
				for (var j = 0; j < TYPE_FILTER_ORDER.length; j++) {
					var def = TYPE_FILTER_ORDER[j];
					var typeCnt = Number(counts[def.key] || 0);
					if (!typeCnt) continue;
					opts.push({
						key: def.key,
						label: def.label + ' ' + typeCnt,
						className: this.activeTypeFilter === def.key ? 'type-pill active' : 'type-pill',
					});
				}
				return opts;
			},
			currentOrders() {
				var list = this.activeTabOrders;
				if (this.activeTypeFilter === 'all') return list;
				if (this.serverPaginated && this.activeTab && this.activeTab.loadedTypeGroup === this.activeTypeFilter) {
					return list;
				}
				var targetKey = this.activeTypeFilter;
				return list.filter(function(item) {
					var meta = ORDER_TYPE_MAP[item.order_type];
					return ((meta && meta.filterKey) || 'other') === targetKey;
				});
			},
			emptyStateTitle() {
				var tab = this.navList[this.tabCurrentIndex];
				if (!tab || tab.state === -1) return '还没有订单记录';
				return '暂无「' + tab.text + '」订单';
			},
			goodsFulfillmentEntries() {
				var entries = {};
				if (!this.hasLogin) return entries;
				this.currentOrders.forEach(function(item) {
					if (!item.object_id || [3, 5].indexOf(Number(item.order_type)) === -1) return;
					entries[item.object_id] = GOODS_FULFILLMENT.goodsFulfillmentView(item);
				});
				return entries;
			},
			supplyEntryIds() {
				var ids = {};
				if (!this.hasLogin) return ids;
				this.currentOrders.forEach(function(item) {
					if (this.canShowSupplyEntry(item)) ids[item.object_id] = true;
				}.bind(this));
				return ids;
			},
			hasMore() {
				return !!(this.activeTab && this.activeTab.hasMore);
			},
			isLoadingInitial() {
				return !!(this.activeTab && this.activeTab.loading && this.currentOrders.length === 0);
			},
			isLoadingMore() {
				return !!(this.activeTab && this.activeTab.loadingMore);
			},
		},
		data() {
			return {
				tabCurrentIndex: 0,
				activeTypeFilter: 'all',
				refreshing: false,
				serverPaginated: false,
				roomsCache: null,
				targetOrderKey: '',
				codeModalVisible: false,
				codeModalOrder: null,
				navList: [
					{ key: 'all', state: -1, text: '全部', count: 0, orderList: [], loaded: false, offset: 0, hasMore: false, loading: false, loadingMore: false, typeCounts: null, loadedTypeGroup: 'all', tabClass: 'tab-item active', badgeClass: 'tab-count-muted', showBadge: false, badgeText: '' },
					{ key: 'unpaid', state: 0, text: '待付款', count: 0, orderList: [], loaded: false, offset: 0, hasMore: false, loading: false, loadingMore: false, typeCounts: null, loadedTypeGroup: 'all', tabClass: 'tab-item', badgeClass: 'tab-dot warn', showBadge: false, badgeText: '' },
					{ key: 'pending_use', state: 1, text: '待使用', count: 0, orderList: [], loaded: false, offset: 0, hasMore: false, loading: false, loadingMore: false, typeCounts: null, loadedTypeGroup: 'all', tabClass: 'tab-item', badgeClass: 'tab-dot ready', showBadge: false, badgeText: '' },
					{ key: 'finished', state: 2, text: '已完成', count: 0, orderList: [], loaded: false, offset: 0, hasMore: false, loading: false, loadingMore: false, typeCounts: null, loadedTypeGroup: 'all', tabClass: 'tab-item', badgeClass: 'tab-count-muted', showBadge: false, badgeText: '' },
					{ key: 'invalid', state: 9, text: '已失效', count: 0, orderList: [], loaded: false, offset: 0, hasMore: false, loading: false, loadingMore: false, typeCounts: null, loadedTypeGroup: 'all', tabClass: 'tab-item', badgeClass: 'tab-count-muted', showBadge: false, badgeText: '' },
				],
			};
		},
		watch: {
			hasLogin(val) {
				if (val) this.refreshData();
			},
		},
		onLoad(options) {
			if (options && options.state !== undefined) {
				var stateIndex = parseInt(options.state);
				if (!isNaN(stateIndex) && stateIndex >= 0 && stateIndex < this.navList.length) {
					this.tabCurrentIndex = stateIndex;
				}
			}
			if (options && (options.order_number || options.id)) {
				this.targetOrderKey = String(options.order_number || options.id);
			}
			this.syncTabVisuals();
			this.countdownTimer = null;
		},
		onShow() {
			this.refreshData();
		},
		onHide() {
			this.clearCountdown();
		},
		onUnload() {
			this.clearCountdown();
		},
		methods: {
			...mapActions(['getUserInfo', 'loginAndRegister']),
			formatDate: formatDate,
			loginAndLoad() {
				this.loginAndRegister().then(() => {
					this.refreshData();
				}).catch(() => {
					uni.showToast({ title: '登录失败，请重试', icon: 'none' });
				});
			},
			async onPullRefresh() {
				if (!this.hasLogin) {
					this.refreshing = false;
					return;
				}
				this.refreshing = true;
				try {
					await this.refreshData({ silent: true });
				} finally {
					this.refreshing = false;
				}
			},
			selectTypeFilter(key) {
				var nextKey = key || 'all';
				if (this.activeTypeFilter === nextKey) return;
				this.activeTypeFilter = nextKey;
				if (!this.serverPaginated) return;
				var tab = this.activeTab;
				if (!tab) return;
				// 当前 Tab 已全量加载在内存时直接本地瞬时过滤，无需多余请求
				if (!tab.hasMore && tab.loadedTypeGroup === 'all') return;
				this.loadTabPage(this.tabCurrentIndex, {
					reset: true,
					silent: false,
					typeGroup: nextKey,
					includeCounts: false,
				});
			},
			parseSlotDate(dateStr, hourVal) {
				if (!dateStr) return null;
				var parts = String(dateStr).split('-');
				if (parts.length !== 3) return null;
				var y = parseInt(parts[0], 10);
				var m = parseInt(parts[1], 10);
				var d = parseInt(parts[2], 10);
				var timeParts = String(hourVal || '0').split(':');
				var h = parseInt(timeParts[0], 10);
				var min = parseInt(timeParts[1] || '0', 10);
				if (!isFinite(y) || !isFinite(m) || !isFinite(d) || !isFinite(h) || !isFinite(min)) return null;
				return new Date(y, m - 1, d, h, min, 0, 0);
			},
			async ensureRoomsIfNeeded(orders) {
				if (Array.isArray(this.roomsCache)) return this.roomsCache;
				var needsRoomLookup = false;
				for (var i = 0; i < orders.length; i++) {
					var o = orders[i];
					if (o && o.order_type === 1 && o.room_image === undefined) {
						needsRoomLookup = true;
						break;
					}
				}
				if (!needsRoomLookup) return [];
				var today = new Date();
				var date = today.getFullYear() + '-' + String(today.getMonth() + 1).padStart(2, '0') + '-' + String(today.getDate()).padStart(2, '0');
				var roomsRes = await AUTH.getRoomDataList(this.token, date).catch(function() { return null; });
				var roomsData = roomsRes && roomsRes.data;
				var rooms = Array.isArray(roomsData) ? roomsData : ((roomsData && roomsData.rooms) || []);
				this.roomsCache = rooms;
				return rooms;
			},
			prepareOrderItem(item, rooms) {
				var goodsInfoStr = item.goods_info;
				var goodsInfo = {};
				if (typeof goodsInfoStr === 'string') {
					try {
						goodsInfo = JSON.parse(goodsInfoStr || '{}');
					} catch (e) {
						goodsInfo = {};
					}
				} else {
					goodsInfo = goodsInfoStr || {};
				}
				item.goodsInfo = goodsInfo;
				item.ticketVariant = item.ticket_variant || goodsInfo.ticket_variant || 'hall';
				item.ticketName = item.ticket_name || goodsInfo.ticket_name || (item.ticketVariant === 'hall' ? '大厅入场券' : '拼豆体验票');
				if (item.perler_upgrade_remaining !== undefined && item.perler_upgrade_remaining !== null) {
					var serverRemaining = Math.max(0, Number(item.perler_upgrade_remaining) || 0);
					item.perlerUpgradeRemaining = serverRemaining;
					item.canPerlerUpgrade = serverRemaining > 0;
				} else {
					item.canPerlerUpgrade = false;
				}
				item.deletable = [2, 8, 9, 99].indexOf(Number(item.order_status)) !== -1;

				if (item.order_type === 1) {
					if (item.room_image !== undefined) {
						item.room = {
							object_id: goodsInfo.room_id || '',
							name: item.room_name || goodsInfo.room_name || '包厢预约',
							image1: item.room_image || '',
						};
					} else if (goodsInfo.room_id && rooms && rooms.length) {
						item.room = this.getRoomById(rooms, goodsInfo.room_id);
					}
				}

				var stateRes = this.orderStateExp(item);
				item.stateTip = stateRes.stateTip;
				item.stateTipColor = stateRes.stateTipColor;

				this.computePriceDetails(item);
				item.payMethodText = this.getPayMethodText(item);
				item.refundable = this.canRefund(item);
				this.buildOrderPresentation(item);
				return item;
			},
			highlightTargetOrder(item) {
				item.expanded = true;
				item.detailToggleText = '收起明细';
				item.detailToggleArrow = '▴';
				item.isHighlighted = true;
				item.cardClass = this.computeOrderCardClass(item);
			},
			applyServerTabCounts(tabCounts) {
				if (!tabCounts || typeof tabCounts !== 'object') return;
				for (var i = 0; i < this.navList.length; i++) {
					var key = this.navList[i].key;
					if (tabCounts[key] !== undefined && tabCounts[key] !== null) {
						this.navList[i].count = Math.max(0, Number(tabCounts[key]) || 0);
					}
				}
			},
			adjustTypeCounts(tab, orderType, delta) {
				if (!tab || !tab.typeCounts || typeof tab.typeCounts !== 'object') return;
				var meta = ORDER_TYPE_MAP[orderType];
				var key = meta && meta.filterKey;
				if (!key) return;
				var nextVal = Math.max(0, Number(tab.typeCounts[key] || 0) + delta);
				if (nextVal > 0) tab.typeCounts[key] = nextVal;
				else delete tab.typeCounts[key];
			},
			async refreshData(options) {
				if (!this.hasLogin) return;
				for (var i = 0; i < this.navList.length; i++) {
					var tab = this.navList[i];
					tab.orderList = [];
					tab.loaded = false;
					tab.offset = 0;
					tab.hasMore = false;
					tab.loading = false;
					tab.loadingMore = false;
					tab.typeCounts = null;
					tab.loadedTypeGroup = 'all';
				}
				await this.loadTabPage(this.tabCurrentIndex, Object.assign({
					reset: true,
					typeGroup: this.activeTypeFilter,
					includeCounts: true,
				}, options || {}));
			},
			async loadData(options) {
				await this.loadTabPage(this.tabCurrentIndex, Object.assign({
					reset: true,
					typeGroup: this.activeTypeFilter,
					includeCounts: true,
				}, options || {}));
			},
			async loadTabPage(tabIndex, options) {
				if (!this.hasLogin) return;
				var opts = options || {};
				var tab = this.navList[tabIndex];
				if (!tab) return;
				var reset = opts.reset !== false;
				var silent = !!opts.silent;
				var typeGroup = opts.typeGroup || (reset ? this.activeTypeFilter : (tab.loadedTypeGroup || this.activeTypeFilter)) || 'all';
				var offset = reset ? 0 : Number(tab.offset || tab.orderList.length || 0);
				var includeCounts = opts.includeCounts !== undefined ? !!opts.includeCounts : (reset && offset === 0);

				this._loadSeq = (this._loadSeq || 0) + 1;
				var seq = this._loadSeq;
				tab._reqSeq = seq;

				if (reset) tab.loading = true;
				else tab.loadingMore = true;

				if (!silent && reset) uni.showLoading({ title: '加载中...' });
				try {
					var params = {
						tab: tab.key,
						offset: offset,
						limit: PAGE_SIZE,
						include_counts: includeCounts ? 1 : 0,
					};
					if (typeGroup && typeGroup !== 'all') {
						params.type_group = typeGroup;
					}

					var orderRes = await AUTH.getOrderList(-1, this.token, params);
					if (tab._reqSeq !== seq) return;
					if (!orderRes || !orderRes.data) return;

					var payload = orderRes.data;
					var orders = Array.isArray(payload.orders) ? payload.orders : [];
					var rooms = await this.ensureRoomsIfNeeded(orders);
					if (tab._reqSeq !== seq) return;

					var isServerPaginated = payload.has_more !== undefined || (payload.tab_counts && typeof payload.tab_counts === 'object');

					if (isServerPaginated) {
						this.serverPaginated = true;
						var prepared = [];
						for (var i = 0; i < orders.length; i++) {
							prepared.push(this.prepareOrderItem(orders[i], rooms));
						}
						var needsLocalPerler = prepared.some(function(o) {
							return o.perler_upgrade_remaining === undefined || o.perler_upgrade_remaining === null;
						});
						if (needsLocalPerler) {
							this.applyPerlerUpgradeEligibility(prepared);
						}

						if (reset) {
							tab.orderList = prepared;
						} else {
							var existingNos = {};
							for (var ei = 0; ei < tab.orderList.length; ei++) {
								existingNos[tab.orderList[ei].order_number] = true;
							}
							for (var pi = 0; pi < prepared.length; pi++) {
								if (!existingNos[prepared[pi].order_number]) {
									tab.orderList.push(prepared[pi]);
								}
							}
						}

						tab.offset = payload.next_offset !== undefined ? Number(payload.next_offset) : (offset + orders.length);
						tab.hasMore = !!payload.has_more;
						tab.loaded = true;
						tab.loadedTypeGroup = typeGroup;

						if (payload.tab_counts && typeof payload.tab_counts === 'object') {
							this.applyServerTabCounts(payload.tab_counts);
						}
						if (payload.type_counts && typeof payload.type_counts === 'object') {
							tab.typeCounts = payload.type_counts;
						}

						if (this.targetOrderKey) {
							var targetKey = this.targetOrderKey;
							this.targetOrderKey = '';
							var matched = tab.orderList.find(function(o) {
								return String(o.order_number || '') === targetKey || String(o.object_id || '') === targetKey;
							});
							if (!matched) {
								var directRes = await AUTH.getOrderList(-1, this.token, { order_number: targetKey, limit: 1 }).catch(function() { return null; });
								var directOrders = directRes && directRes.data && Array.isArray(directRes.data.orders) ? directRes.data.orders : [];
								if (directOrders.length > 0) {
									var directRooms = await this.ensureRoomsIfNeeded(directOrders);
									matched = this.prepareOrderItem(directOrders[0], directRooms);
									var allTab = this.navList[0];
									if (!allTab.orderList.some(function(o) { return o.order_number === matched.order_number; })) {
										allTab.orderList.unshift(matched);
									}
									allTab.loaded = true;
									this.tabCurrentIndex = 0;
									this.activeTypeFilter = 'all';
								}
							} else {
								this.tabCurrentIndex = tabIndex;
								this.activeTypeFilter = 'all';
							}
							if (matched) {
								this.highlightTargetOrder(matched);
							}
						}

						this.ensureValidTypeFilter();
						this.syncTabVisuals();
					} else {
						// 兼容旧版后端或测试 mock（未返回 has_more / tab_counts 时全量分桶）
						this.serverPaginated = false;
						for (var r = 0; r < this.navList.length; r++) {
							this.navList[r].orderList = [];
							this.navList[r].hasMore = false;
							this.navList[r].typeCounts = null;
							this.navList[r].loadedTypeGroup = 'all';
						}
						var allList = this.navList[0];
						var unpaidList = this.navList[1];
						var pendingUseList = this.navList[2];
						var finishedList = this.navList[3];
						var invalidList = this.navList[4];

						for (var j = 0; j < orders.length; j++) {
							var item = this.prepareOrderItem(orders[j], rooms);
							allList.orderList.push(item);

							if (item.order_status === 0) {
								unpaidList.orderList.push(item);
							} else if (this.isPendingUseOrder(item)) {
								pendingUseList.orderList.push(item);
							} else if (this.isFinishedOrder(item)) {
								finishedList.orderList.push(item);
							} else {
								invalidList.orderList.push(item);
							}
						}

						this.applyPerlerUpgradeEligibility(allList.orderList);

						if (this.targetOrderKey) {
							var legacyMatched = allList.orderList.find(function(o) {
								return String(o.order_number || '') === this.targetOrderKey
									|| String(o.object_id || '') === this.targetOrderKey;
							}.bind(this));
							if (legacyMatched) {
								this.highlightTargetOrder(legacyMatched);
								this.tabCurrentIndex = 0;
								this.activeTypeFilter = 'all';
							}
							this.targetOrderKey = '';
						}

						this.syncTabCounts();

						for (var k = 0; k < this.navList.length; k++) {
							this.navList[k].loaded = true;
							this.navList[k].offset = this.navList[k].orderList.length;
						}
					}
				} catch (e) {
					console.error('加载订单失败:', e);
				} finally {
					if (tab._reqSeq === seq) {
						tab.loading = false;
						tab.loadingMore = false;
					}
					if (!silent && reset) uni.hideLoading();
					this.startCountdown();
				}
			},
			computeOrderCardClass(item) {
				var classes = ['order-card'];
				var st = Number(item && item.order_status);
				if (st === 0 || st === 10) classes.push('card-pending');
				else if (st === 1 && this.isPendingUseOrder(item)) classes.push('card-ready');
				else if (st !== 1) classes.push('card-muted');
				if (item && item.isHighlighted) classes.push('is-highlighted');
				return classes.join(' ');
			},
			computePriceDetails(item) {
				var goodsInfo = item.goodsInfo || {};
				var payAmount = this.toFen(item.pay_amount);
				item.actualPrice = this.formatFen(payAmount);
				item.subscriptionDeductions = [];
				this.computeRechargeDetails(item);

				var addons = goodsInfo.addons || [];
				var addonsPrice = 0;
				for (var i = 0; i < addons.length; i++) {
					addonsPrice += addons[i].price || 0;
					addons[i].displayName = this.formatAddonName(addons[i].name);
					addons[i].displayPriceText = addons[i].price ? ' +¥' + this.formatAddonPrice(addons[i].price) : '';
				}
				item.addonsPrice = (addonsPrice / 100).toFixed(2);
				item.overnightFee = 0;
				item.overnightFeeLabel = '跨夜费';
				item.manualDiscount = 0;
				var balanceUsedFen = this.toFen(item.balance_used || goodsInfo.use_balance || (goodsInfo.pricing && goodsInfo.pricing.balance_deducted));
				var payMethodNum = Number(item.pay_method || 0);
				if (balanceUsedFen > 0 && payMethodNum !== 0 && payMethodNum !== 1 && [1, 3, 4, 6].indexOf(Number(item.order_type)) !== -1) {
					item.balanceDeductText = this.formatFen(balanceUsedFen);
					item.channelPayText = this.formatFen(Math.max(0, payAmount - balanceUsedFen));
				} else {
					item.balanceDeductText = '';
					item.channelPayText = '';
				}

				if (item.order_type === 1) {
					item.subscriptionDeductions = this.buildSubscriptionDeductions(goodsInfo, item.room);
					var subDiscountFen = item.subscriptionDeductions.reduce(function(sum, row) {
						return sum + (Number(row.amount) || 0);
					}, 0);
					var pricing = goodsInfo.pricing || {};
					var hasSavedBase = goodsInfo._original_amount !== undefined && goodsInfo._original_amount !== null
						|| pricing.base_amount !== undefined && pricing.base_amount !== null;
					var roomPrice = 0;
					if (hasSavedBase) {
						var baseAfterSub = goodsInfo._original_amount !== undefined && goodsInfo._original_amount !== null
							? Number(goodsInfo._original_amount) || 0
							: Number(pricing.base_amount) || 0;
						roomPrice = baseAfterSub + subDiscountFen;
					} else if (item.room && goodsInfo.time_list && goodsInfo.user_count) {
						var hours = goodsInfo.time_list.length;
						roomPrice = item.room.price_per_hour * hours + item.room.price_per_person * goodsInfo.user_count;
					} else {
						roomPrice = Number(item.original_amount || item.sku_price_real || item.pay_amount || 0);
					}
					var overnightFen = Number(pricing.overnight_fee || (goodsInfo.snapshot && goodsInfo.snapshot.overnight_fee) || goodsInfo.overnight_fee || 0);
					if (isFinite(overnightFen) && overnightFen > 0) {
						item.overnightFee = (overnightFen / 100).toFixed(2);
						var ovLabel = (goodsInfo.snapshot && goodsInfo.snapshot.overnight_fee_label) || goodsInfo.overnight_fee_label || '跨夜费';
						var ovPeople = Number(goodsInfo.overnight_fee_people || (goodsInfo.snapshot && goodsInfo.snapshot.overnight_fee_people) || 0);
						item.overnightFeeLabel = ovPeople > 0 ? (ovLabel + '（' + ovPeople + '人）') : ovLabel;
					} else {
						overnightFen = 0;
					}
					item.roomPrice = (roomPrice / 100).toFixed(2);
					item.originalPrice = ((roomPrice + addonsPrice + overnightFen) / 100).toFixed(2);

					var savedMemberDiscount = goodsInfo._member_discount !== undefined && goodsInfo._member_discount !== null
						? Number(goodsInfo._member_discount)
						: (pricing.member_discount !== undefined && pricing.member_discount !== null ? Number(pricing.member_discount) : null);
					if (savedMemberDiscount !== null && isFinite(savedMemberDiscount)) {
						item.memberDiscount = savedMemberDiscount > 0 ? (savedMemberDiscount / 100).toFixed(2) : 0;
					} else {
						item.memberDiscount = 0;
					}

					if (goodsInfo._points_deducted) {
						item.pointsDeduction = (goodsInfo._points_deducted / 100).toFixed(2);
					} else if (pricing.points_deducted) {
						item.pointsDeduction = (pricing.points_deducted / 100).toFixed(2);
					} else if (goodsInfo.points_used) {
						item.pointsDeduction = (goodsInfo.points_used / 100).toFixed(2);
					} else {
						item.pointsDeduction = 0;
					}

					if (goodsInfo._coupon_discount) {
						item.couponDiscount = (goodsInfo._coupon_discount / 100).toFixed(2);
					} else if (pricing.coupon_discount) {
						item.couponDiscount = (pricing.coupon_discount / 100).toFixed(2);
					} else if (goodsInfo.coupon_discount) {
						item.couponDiscount = (goodsInfo.coupon_discount / 100).toFixed(2);
					} else {
						item.couponDiscount = 0;
					}
				} else if (item.order_type === 4) {
					var offlineAddons = goodsInfo.addons || [];
					var offlineAddonsPrice = goodsInfo._addons_total || 0;
					if (!offlineAddonsPrice) {
						for (var oi = 0; oi < offlineAddons.length; oi++) {
							offlineAddonsPrice += offlineAddons[oi].price || 0;
						}
					}
					var offlineTotalOrig = goodsInfo._total_original || item.pay_amount || 0;
					var offlineBase = goodsInfo._original_amount || Math.max(0, offlineTotalOrig - offlineAddonsPrice);
					item.originalPrice = (offlineBase / 100).toFixed(2);
					item.roomPrice = item.originalPrice;
					item.addonsPrice = (offlineAddonsPrice / 100).toFixed(2);
					item.memberDiscount = goodsInfo._member_discount ? (goodsInfo._member_discount / 100).toFixed(2) : 0;
					item.manualDiscount = goodsInfo._manual_discount ? (goodsInfo._manual_discount / 100).toFixed(2) : 0;
					item.pointsDeduction = goodsInfo._points_deducted ? (goodsInfo._points_deducted / 100).toFixed(2) : 0;
					item.couponDiscount = goodsInfo._coupon_discount ? (goodsInfo._coupon_discount / 100).toFixed(2) : 0;
				} else if (item.order_type === 6) {
					var ticketCount = item.goodsInfo.ticket_count || 1;
					var ticketPrice = item.goodsInfo.ticket_price || item.pay_amount / ticketCount;
					item.roomPrice = ((ticketPrice * ticketCount) / 100).toFixed(2);
					item.originalPrice = item.roomPrice;
					item.subscriptionDeductions = this.buildSubscriptionDeductions(goodsInfo, null);
					var ticketMemberDiscount = goodsInfo._member_discount || (goodsInfo.pricing && goodsInfo.pricing.member_discount) || 0;
					item.memberDiscount = ticketMemberDiscount > 0 ? (ticketMemberDiscount / 100).toFixed(2) : 0;
					item.pointsDeduction = goodsInfo._points_deducted ? (goodsInfo._points_deducted / 100).toFixed(2) : 0;
					item.couponDiscount = goodsInfo._coupon_discount ? (goodsInfo._coupon_discount / 100).toFixed(2) : 0;
				} else if (item.order_type === 7) {
					this.computeSubscriptionDetails(item);
				} else if (item.order_type === 3 || item.order_type === 5) {
					var skuPrice = item.sku_price_real || item.pay_amount || 0;
					item.roomPrice = (skuPrice / 100).toFixed(2);
					item.originalPrice = item.roomPrice;
					item.memberDiscount = 0;
					item.pointsDeduction = goodsInfo._points_deducted ? (goodsInfo._points_deducted / 100).toFixed(2) : 0;
					item.couponDiscount = 0;
				} else {
					item.roomPrice = '0.00';
					item.subscriptionDeductions = [];
					item.memberDiscount = 0;
					item.pointsDeduction = 0;
					item.couponDiscount = 0;
				}
			},
			buildSubscriptionDeductions(goodsInfo, room) {
				return SUBSCRIPTION.buildDeductionRows(goodsInfo, room).map(row => {
					return Object.assign({}, row, {
						amountText: this.formatFen(row.amount)
					});
				});
			},
			computeSubscriptionDetails(item) {
				var goodsInfo = item.goodsInfo || {};
				var card = goodsInfo.card_template || goodsInfo.subscription_card || goodsInfo.card || {};
				var template = Object.assign({}, goodsInfo, card);
				var name = card.name || goodsInfo.card_name || goodsInfo.name || item.goods_name || '次卡/月卡';
				var totalLimit = Number(card.total_limit || goodsInfo.total_limit || 0);
				var validityDays = Number(card.validity_days || goodsInfo.validity_days || 0);
				var unit = SUBSCRIPTION.getCardUnit(template);
				var useTypeText = SUBSCRIPTION.getCardUsageText(template);

				item.subscriptionName = name;
				item.subscriptionLimitText = totalLimit > 0 ? totalLimit + unit : '';
				item.subscriptionUseTypeText = useTypeText;
				item.subscriptionValidityText = validityDays > 0 ? '购买后' + validityDays + '天内有效' : '';

				var cardAmount = this.firstValidFen(card.price, goodsInfo.price, goodsInfo.amount, item.pay_amount);
				item.roomPrice = this.formatFen(cardAmount);
				item.originalPrice = item.roomPrice;
				item.addonsPrice = '0.00';
				item.memberDiscount = 0;
				item.pointsDeduction = goodsInfo._points_deducted ? this.formatFen(goodsInfo._points_deducted) : 0;
				item.couponDiscount = goodsInfo._coupon_discount ? this.formatFen(goodsInfo._coupon_discount) : 0;
			},
			computeRechargeDetails(item) {
				var goodsInfo = item.goodsInfo || {};
				var isRecharge = Number(item.order_type) === 2 || Number(goodsInfo.goods_type) === 2;
				item.showRechargeDetail = isRecharge;
				item.rechargeAmountText = '';
				item.rechargeBonusText = '';
				item.rechargePresentText = '';
				if (!isRecharge) return;

				var amount = this.firstValidFen(goodsInfo.amount, item.recharge_amount, item.pay_amount);
				var present = this.firstValidFen(goodsInfo.present_money, 0);
				var bonus = Number(goodsInfo.bonus_points || 0);
				item.rechargeAmountText = this.formatFen(amount);
				item.rechargePresentText = present > 0 ? this.formatFen(present) : '';
				item.rechargeBonusText = isFinite(bonus) && bonus > 0 ? String(Math.floor(bonus)) : '';
			},
			firstValidFen() {
				for (var i = 0; i < arguments.length; i++) {
					var value = arguments[i];
					if (value === undefined || value === null || value === '') continue;
					var amount = Number(value);
					if (isFinite(amount)) return amount;
				}
				return 0;
			},
			toFen(value) {
				if (value === undefined || value === null || value === '') return 0;
				var amount = Number(value);
				return isFinite(amount) ? amount : 0;
			},
			formatFen(value) {
				return (this.toFen(value) / 100).toFixed(2);
			},
			getPayMethodText(item) {
				var payMethod = Number(item.pay_method || 0);
				if (item.order_type === 2) {
					return PAY_METHOD_MAP[payMethod] || '微信支付';
				}
				var balanceUsed = item.goodsInfo && Number(item.goodsInfo.use_balance || 0);
				if (balanceUsed > 0) {
					if (payMethod === 1) return '余额支付';
					if (payMethod === 3) return '余额+抖音';
					if (payMethod === 2) return '余额+微信';
					if (payMethod === 9) return '余额+线下补差';
				}
				if (PAY_METHOD_MAP[payMethod]) return PAY_METHOD_MAP[payMethod];
				if (item.order_type === 1 && item.request_data) {
					var totalFee = item.request_data.total_fee || 0;
					if (item.goodsInfo && item.goodsInfo.use_balance && totalFee < parseInt(item.roomPrice * 100)) {
						return '余额+微信';
					}
					return '微信支付';
				}
				return '微信支付';
			},
			getOrderTypeIcon(item) {
				if (item && item.order_type === 6 && item.ticketVariant && item.ticketVariant !== 'hall') return '🧩';
				var map = ORDER_TYPE_MAP[item.order_type];
				return map && map.icon || '📋';
			},
			getOrderTypeBadgeClass(item) {
				if (item && item.order_type === 6 && item.ticketVariant && item.ticketVariant !== 'hall') return 'order-icon type-perler';
				var map = ORDER_TYPE_MAP[item.order_type];
				return (map && map.badgeClass) || 'order-icon';
			},
			getOrderTypeName(item) {
				if (item && item.order_type === 6 && item.ticketName) return item.ticketName;
				var map = ORDER_TYPE_MAP[item.order_type];
				return map && map.name || '订单';
			},
			getOrderStatusClass(item) {
				var state = Number(item && item.order_status);
				if (state === 0) return 'status-badge status-pending';
				if (state === 1 && this.isPendingUseOrder(item)) return 'status-badge status-ready';
				if (state === 1) return 'status-badge status-done';
				if (state === 10) return 'status-badge status-pending';
				return 'status-badge status-muted';
			},
			buildOrderPresentation(item) {
				var goodsInfo = item.goodsInfo || {};
				var rows = [];
				var addRow = function(key, label, value, isCode) {
					if (value === undefined || value === null || value === '') return;
					rows.push({
						key: key,
						label: label,
						value: String(value),
						valueClass: isCode ? 'summary-value code' : 'summary-value'
					});
				};

				item.typeMark = this.getOrderTypeIcon(item);
				item.typeBadgeClass = this.getOrderTypeBadgeClass(item);
				item.typeName = this.getOrderTypeName(item);
				item.statusClass = this.getOrderStatusClass(item);
				item.summaryTitle = item.typeName;
				item.formattedExpireAt = item.expire_at ? this.formatDate(item.expire_at) : '';
				item.formattedTimeSlots = this.formatTimeSlots(goodsInfo.time_list);
				item.formattedCreatedAt = this.formatTime(item.created_at);

				if (item.order_type === 1) {
					item.summaryTitle = (item.room && item.room.name) || goodsInfo.room_name || item.room_name || '包厢预约';
					addRow('date', '日期', goodsInfo.date);
					addRow('time', '时段', this.formatTimeSlots(goodsInfo.time_list));
					addRow('people', '人数', goodsInfo.user_count ? goodsInfo.user_count + '人' : '');
				} else if (item.order_type === 6) {
					item.summaryTitle = item.ticketName || '门票';
					addRow('count', '数量', (goodsInfo.ticket_count || 1) + '人');
					addRow('expire', '有效期', item.expire_at ? this.formatDate(item.expire_at) : '');
				} else if (item.order_type === 7) {
					item.summaryTitle = item.subscriptionName || '次卡/月卡';
					addRow('limit', '额度', item.subscriptionLimitText);
					addRow('scope', '适用', item.subscriptionUseTypeText);
					addRow('validity', '有效期', item.subscriptionValidityText);
				} else if (item.order_type === 2) {
					item.summaryTitle = '余额充值';
					addRow('amount', '充值', item.rechargeAmountText ? '¥' + item.rechargeAmountText : '');
					addRow('points', '赠送积分', item.rechargeBonusText ? '+' + item.rechargeBonusText : '');
					addRow('balance', '赠送余额', item.rechargePresentText ? '+¥' + item.rechargePresentText : '');
				} else if (item.order_type === 4) {
					item.summaryTitle = goodsInfo.room_name || item.room_name || '线下消费';
					item.durationText = goodsInfo.duration_label || (goodsInfo.duration ? goodsInfo.duration + '小时' : '');
					addRow('duration', '时长', item.durationText);
					addRow('people', '人数', goodsInfo.user_count ? goodsInfo.user_count + '人' : '');
					addRow('contact', '联系人', goodsInfo.contact_name);
				} else {
					item.summaryTitle = item.goods_name || item.typeName;
					addRow('points', '积分', goodsInfo.points_price ? goodsInfo.points_price + '积分' : '');
				}

				item.summaryRows = rows;
				item.expanded = false;
				item.isHighlighted = false;
				item.isExpiredUnpaid = false;
				item.detailToggleText = '查看明细';
				item.detailToggleArrow = '▾';
				item.canShowVerifyCode = item.order_type === 6 && this.isPendingUseOrder(item) && !!item.verify_code;
				item.canQuickReview = item.order_status === 1 && this.isFinishedOrder(item) && [1, 4, 6].indexOf(Number(item.order_type)) !== -1;
				item.cardClass = this.computeOrderCardClass(item);
			},
			syncTabVisuals() {
				for (var i = 0; i < this.navList.length; i++) {
					var tab = this.navList[i];
					tab.tabClass = this.tabCurrentIndex === i ? 'tab-item active' : 'tab-item';
					var count = Number(tab.count || 0);
					if (i === 1) {
						tab.showBadge = count > 0;
						tab.badgeClass = 'tab-dot warn';
						tab.badgeText = count > 99 ? '99+' : String(count);
					} else if (i === 2) {
						tab.showBadge = count > 0;
						tab.badgeClass = 'tab-dot ready';
						tab.badgeText = count > 99 ? '99+' : String(count);
					} else {
						tab.showBadge = count > 0;
						tab.badgeClass = 'tab-count-muted';
						tab.badgeText = String(count);
					}
				}
			},
			ensureValidTypeFilter() {
				if (this.activeTypeFilter === 'all') return;
				var opts = this.typeFilterOptions;
				var stillAvailable = opts.length > 2 && opts.some(function(o) {
					return o.key === this.activeTypeFilter;
				}.bind(this));
				if (!stillAvailable) {
					this.activeTypeFilter = 'all';
					var tab = this.activeTab;
					if (this.serverPaginated && tab && tab.loadedTypeGroup !== 'all') {
						this.loadTabPage(this.tabCurrentIndex, {
							reset: true,
							silent: true,
							typeGroup: 'all',
							includeCounts: true,
						});
					}
				}
			},
			syncTabCounts() {
				for (var i = 0; i < this.navList.length; i++) {
					this.navList[i].count = this.navList[i].orderList.length;
				}
				this.ensureValidTypeFilter();
				this.syncTabVisuals();
			},
			extractErrorMessage(err, fallback) {
				if (!err) return fallback;
				if (typeof err === 'string') return err;
				if (err._reason) return err._reason;
				if (err.data && (err.data._reason || err.data.detail)) return err.data._reason || err.data.detail;
				if (err.message) return err.message;
				return fallback;
			},
			copyOrderNumber(orderNumber) {
				if (!orderNumber) return;
				uni.setClipboardData({
					data: String(orderNumber),
					success: function() {
						uni.showToast({ title: '订单号已复制', icon: 'none' });
					}
				});
			},
			openVerifyCodeModal(item) {
				if (!item || !item.verify_code) return;
				this.codeModalOrder = item;
				this.codeModalVisible = true;
			},
			closeVerifyCodeModal() {
				this.codeModalVisible = false;
				this.codeModalOrder = null;
			},
			goQuickReview(item) {
				if (!item || !item.object_id) return;
				uni.navigateTo({ url: '/pages/my/reviews?order_id=' + encodeURIComponent(item.object_id) });
			},
			toggleOrderDetails(item) {
				item.expanded = !item.expanded;
				item.detailToggleText = item.expanded ? '收起明细' : '查看明细';
				item.detailToggleArrow = item.expanded ? '▴' : '▾';
			},
			applyPerlerUpgradeEligibility(orders) {
				var usedBySource = {};
				var now = Date.now();
				for (var i = 0; i < orders.length; i++) {
					var upgrade = orders[i];
					if (upgrade.ticketVariant !== 'perler_upgrade') continue;
					if (upgrade.order_status !== 0 && upgrade.order_status !== 1) continue;
					if (upgrade.order_status === 0 && upgrade.end_time && upgrade.end_time * 1000 <= now) continue;
					var sourceNumber = upgrade.goodsInfo && upgrade.goodsInfo.source_order_number;
					if (!sourceNumber) continue;
					usedBySource[sourceNumber] = (usedBySource[sourceNumber] || 0) + Number(upgrade.goodsInfo.ticket_count || 1);
				}

				var today = new Date();
				var todayText = today.getFullYear() + '-' + String(today.getMonth() + 1).padStart(2, '0') + '-' + String(today.getDate()).padStart(2, '0');
				for (var j = 0; j < orders.length; j++) {
					var item = orders[j];
					if (item.perler_upgrade_remaining !== undefined && item.perler_upgrade_remaining !== null) continue;
					if (item.order_status !== 1) continue;
					var sourceCount = 0;
					if (item.order_type === 1 && String(item.goodsInfo.date || '') === todayText) {
						sourceCount = Number(item.goodsInfo.user_count || item.user_count || 1);
					} else if (item.order_type === 6 && item.ticketVariant === 'hall' && item.verified_at) {
						var verifiedDate = new Date(item.verified_at < 1e12 ? item.verified_at * 1000 : item.verified_at);
						if (verifiedDate.getFullYear() === today.getFullYear()
							&& verifiedDate.getMonth() === today.getMonth()
							&& verifiedDate.getDate() === today.getDate()) {
							sourceCount = Number(item.goodsInfo.ticket_count || item.ticket_count || 1);
						}
					}
					if (sourceCount <= 0) continue;
					var remaining = Math.max(0, sourceCount - Number(usedBySource[item.order_number] || 0));
					item.perlerUpgradeRemaining = remaining;
					item.canPerlerUpgrade = remaining > 0;
				}
			},
			canShowSupplyEntry(item) {
				if (!item || Number(item.order_status) !== 1 || !item.object_id) return false;
				var type = Number(item.order_type);
				var goodsInfo = item.goodsInfo || {};
				if (type === 1) {
					var date = goodsInfo.date || item.date;
					var slots = goodsInfo.time_list || item.time_list || [];
					if (!date || !slots.length) return false;
					var lastSlot = slots[slots.length - 1];
					if (!lastSlot || lastSlot[1] === undefined || lastSlot[1] === null || lastSlot[1] === '') return false;
					var end = this.parseSlotDate(date, lastSlot[1]);
					return !!end && isFinite(end.getTime()) && end.getTime() >= Date.now();
				}
				if (type !== 6) return false;
				var variant = item.ticketVariant || item.ticket_variant || goodsInfo.ticket_variant;
				if (variant === 'perler_upgrade' || item.includes_entry === false || goodsInfo.includes_entry === false) return false;
				if (!item.verified_at) {
					if (!item.expire_at) return true;
					var expiry = new Date(item.expire_at < 1e12 ? item.expire_at * 1000 : item.expire_at);
					return isFinite(expiry.getTime()) && !this.isExpiredTime(item.expire_at);
				}
				var visit = new Date(item.verified_at < 1e12 ? item.verified_at * 1000 : item.verified_at);
				var now = new Date();
				return visit.getFullYear() === now.getFullYear()
					&& visit.getMonth() === now.getMonth() && visit.getDate() === now.getDate();
			},
			goToSupply(item) {
				if (!this.hasLogin || !this.canShowSupplyEntry(item)) return;
				uni.navigateTo({ url: '/pages/voucher/supply?source=order&order_id=' + encodeURIComponent(item.object_id) });
			},
			goFulfillmentCoupons(item) {
				if (!this.hasLogin || !item || [3, 5].indexOf(Number(item.order_type)) === -1) return;
				var view = GOODS_FULFILLMENT.goodsFulfillmentView(item);
				if (view.action !== 'coupons' || view.status !== 'issued') return;
				uni.navigateTo({ url: '/pages/my/coupons/coupons?tab=unused' });
			},
			goPerlerUpgrade(item) {
				var source = encodeURIComponent(item.order_number || '');
				AUTH.trackEvent({
					event: 'perler_upgrade_entry_click',
					page_path: 'pages/order/order',
					source: item.order_type === 1 ? 'appointment_order' : 'verified_ticket',
					source_order_number: item.order_number
				}, this.token).catch(function() {});
				uni.navigateTo({ url: '/pages/ticket/upgrade?source_order=' + source });
			},
			isPendingUseOrder(item) {
				if (!item || item.order_status !== 1) return false;
				if (item.order_type === 1) return !this.isPastAppointment(item);
				if (item.order_type === 6) return !item.verified_at && !this.isExpiredTime(item.expire_at);
				return false;
			},
			isFinishedOrder(item) {
				if (!item || item.order_status !== 1) return false;
				if (item.order_type === 6) return !!item.verified_at;
				return !this.isPendingUseOrder(item);
			},
			isPastAppointment(item) {
				if (!item || item.order_type !== 1) return false;
				var goodsInfo = item.goodsInfo || {};
				var dateStr = goodsInfo.date || item.date;
				var timeList = goodsInfo.time_list || item.time_list || [];
				if (!dateStr || !timeList.length) return false;
				var lastSlot = timeList[timeList.length - 1];
				if (!lastSlot || lastSlot[1] === undefined || lastSlot[1] === null || lastSlot[1] === '') return false;
				var apptEndTime = this.parseSlotDate(dateStr, lastSlot[1]);
				if (!apptEndTime || !isFinite(apptEndTime.getTime())) return false;
				return apptEndTime.getTime() < Date.now();
			},
			isExpiredTime(value) {
				if (!value) return false;
				var expireTime = new Date(value < 1e12 ? value * 1000 : value);
				return expireTime.getTime() < Date.now();
			},
			getRoomById(rooms, id) {
				for (var i = 0; i < rooms.length; i++) {
					if (rooms[i].object_id == id) return rooms[i];
				}
				return null;
			},
			formatTimeSlots(timeList) {
				if (!timeList || timeList.length === 0) return '-';
				return timeList.map(function(t) {
					return OFFPEAK.formatHourRange(t[0], t[1], ' - ');
				}).join('、');
			},
			formatTime(timeStr) {
				return formatDateTime(timeStr);
			},
			startCountdown() {
				var self = this;
				this.clearCountdown();
				var hasUnpaidWithEndTime = this.navList.some(function(tab) {
					return (tab.orderList || []).some(function(o) {
						return o.order_status === 0 && !!o.end_time;
					});
				});
				if (!hasUnpaidWithEndTime) return;
				var tick = function() {
					var now = Date.now();
					var lists = self.navList;
					var updated = false;
					var activeCount = 0;
					for (var i = 0; i < lists.length; i++) {
						var orders = lists[i].orderList;
						for (var j = 0; j < orders.length; j++) {
							var item = orders[j];
							if (item.order_status !== 0 || !item.end_time) continue;
							var left = item.end_time * 1000 - now;
							var text;
							var expired = left <= 0;
							if (expired) {
								text = '已超时';
							} else {
								activeCount++;
								var mm = Math.floor(left / 60000);
								var ss = Math.floor((left % 60000) / 1000);
								text = '剩余 ' + mm + ' 分 ' + (ss < 10 ? '0' : '') + ss + ' 秒';
							}
							if (item.countdownText !== text || item.isExpiredUnpaid !== expired) {
								item.countdownText = text;
								item.isExpiredUnpaid = expired;
								updated = true;
							}
						}
					}
					if (updated) self.$forceUpdate();
					if (activeCount === 0) self.clearCountdown();
				};
				tick();
				var stillActive = this.navList.some(function(tab) {
					return (tab.orderList || []).some(function(o) {
						return o.order_status === 0 && o.end_time && !o.isExpiredUnpaid;
					});
				});
				if (stillActive) {
					this.countdownTimer = setInterval(tick, 1000);
				}
			},
			clearCountdown() {
				if (this.countdownTimer) {
					clearInterval(this.countdownTimer);
					this.countdownTimer = null;
				}
			},
			tabClick(index) {
				if (this.tabCurrentIndex === index) return;
				this.tabCurrentIndex = index;
				this.activeTypeFilter = 'all';
				this.syncTabVisuals();
				var tab = this.navList[index];
				if (!tab.loaded || (this.serverPaginated && tab.loadedTypeGroup !== 'all')) {
					this.loadTabPage(index, { reset: true, silent: false, typeGroup: 'all', includeCounts: true });
				}
			},
			loadMore() {
				if (!this.hasLogin) return;
				var tab = this.activeTab;
				if (!tab || !tab.hasMore || tab.loading || tab.loadingMore) return;
				this.loadTabPage(this.tabCurrentIndex, { reset: false, silent: true, includeCounts: false });
			},
			goPay(item) {
				if (item && item.isExpiredUnpaid) {
					uni.showToast({ title: '订单已超时，正在刷新状态', icon: 'none' });
					this.refreshData();
					return;
				}
				var url = '/pages/order/payment?parent_sn=' + encodeURIComponent(item.order_number) + '&entry=2';
				uni.navigateTo({ url: url });
			},
			goAppoint() {
				uni.switchTab({ url: '/pages/tabBar/appoint/appoint' });
			},
			goVoucher() {
				uni.switchTab({ url: '/pages/voucher/voucher' });
			},
			formatAddonName(name) {
				return String(name || '').replace(/^[^\u4e00-\u9fa5A-Za-z0-9]+/g, '').trim();
			},
			formatAddonPrice(price) {
				var amount = (price || 0) / 100;
				return amount % 1 === 0 ? amount.toFixed(0) : amount.toFixed(1);
			},
			cancelOrder(item) {
				var self = this;
				uni.showModal({
					title: '确认取消',
					content: '确定要取消这个订单吗？',
					success: function(res) {
						if (!res.confirm) return;
						uni.showLoading({ title: '请稍后' });
						AUTH.cancelOrder(self.token, { order_number: item.order_number }).then(function(res) {
							uni.hideLoading();
							if (!res || (res._status !== undefined && res._status !== 0)) {
								uni.showToast({ title: self.extractErrorMessage(res, '取消订单失败'), icon: 'none' });
								return;
							}
							item.order_status = 8;
							item.deletable = true;
							item.refundable = false;
							item.countdownText = '';
							item.isExpiredUnpaid = false;
							var stateResult = self.orderStateExp(item);
							item.stateTip = stateResult.stateTip;
							item.stateTipColor = stateResult.stateTipColor;
							item.statusClass = self.getOrderStatusClass(item);
							item.cardClass = self.computeOrderCardClass(item);
							var unpaidIdx = self.navList[1].orderList.findIndex(function(o) { return o.order_number === item.order_number; });
							if (unpaidIdx !== -1) {
								self.navList[1].orderList.splice(unpaidIdx, 1);
								self.navList[1].offset = Math.max(0, Number(self.navList[1].offset || 0) - 1);
							}
							if (self.serverPaginated) {
								self.navList[1].count = Math.max(0, Number(self.navList[1].count || 0) - 1);
								self.navList[4].count = Number(self.navList[4].count || 0) + 1;
								self.adjustTypeCounts(self.navList[1], item.order_type, -1);
								self.adjustTypeCounts(self.navList[4], item.order_type, 1);
								if (self.navList[4].loaded) {
									var existsPagInvalid = self.navList[4].orderList.some(function(o) { return o.order_number === item.order_number; });
									if (!existsPagInvalid) {
										self.navList[4].orderList.unshift(item);
										self.navList[4].offset = Number(self.navList[4].offset || 0) + 1;
									}
								}
								self.ensureValidTypeFilter();
								self.syncTabVisuals();
							} else {
								var existsInInvalid = self.navList[4].orderList.some(function(o) { return o.order_number === item.order_number; });
								if (!existsInInvalid) self.navList[4].orderList.unshift(item);
								self.syncTabCounts();
							}
							self.getUserInfo(true).catch(function() {});
							uni.showToast({ title: '订单已取消', icon: 'none' });
						}).catch(function(err) {
							uni.hideLoading();
							uni.showToast({ title: self.extractErrorMessage(err, '取消订单失败'), icon: 'none' });
						});
					}
				});
			},
			deleteOrder(item) {
				var self = this;
				uni.showModal({
					title: '确认删除',
					content: '删除后无法恢复，确定要删除吗？',
					success: function(res) {
						if (!res.confirm) return;
						uni.showLoading({ title: '请稍后' });
						AUTH.deleteOrder(self.token, { order_number: item.order_number }).then(function(res) {
							uni.hideLoading();
							if (!res || (res._status !== undefined && res._status !== 0)) {
								uni.showToast({ title: self.extractErrorMessage(res, '删除订单失败'), icon: 'none' });
								return;
							}
							var bucketIdx = item.order_status === 0 ? 1 : (self.isPendingUseOrder(item) ? 2 : (self.isFinishedOrder(item) ? 3 : 4));
							for (var i = 0; i < self.navList.length; i++) {
								var list = self.navList[i].orderList;
								var idx = list.findIndex(function(o) { return o.order_number === item.order_number; });
								if (idx !== -1) {
									list.splice(idx, 1);
									self.navList[i].offset = Math.max(0, Number(self.navList[i].offset || 0) - 1);
								}
							}
							if (self.serverPaginated) {
								self.navList[0].count = Math.max(0, Number(self.navList[0].count || 0) - 1);
								self.navList[bucketIdx].count = Math.max(0, Number(self.navList[bucketIdx].count || 0) - 1);
								self.adjustTypeCounts(self.navList[0], item.order_type, -1);
								self.adjustTypeCounts(self.navList[bucketIdx], item.order_type, -1);
								self.ensureValidTypeFilter();
								self.syncTabVisuals();
							} else {
								self.syncTabCounts();
							}
							uni.showToast({ title: '记录已删除', icon: 'none' });
						}).catch(function(err) {
							uni.hideLoading();
							uni.showToast({ title: self.extractErrorMessage(err, '删除订单失败'), icon: 'none' });
						});
					}
				});
			},
			canRefund(item) {
				if (item.order_type === 1) {
					var goodsInfo = item.goodsInfo || {};
					var context = goodsInfo.context || goodsInfo;
					if (goodsInfo.group_shadow_order || context.group_shadow_order) return false;
					var dateStr = goodsInfo.date || item.date;
					var timeList = goodsInfo.time_list || item.time_list || [];
					if (!dateStr || !timeList.length) return false;
					var firstSlot = timeList[0];
					if (!firstSlot || firstSlot[0] === undefined || firstSlot[0] === null || firstSlot[0] === '') return false;
					var apptTime = this.parseSlotDate(dateStr, firstSlot[0]);
					if (!apptTime || !isFinite(apptTime.getTime())) return false;
					var now = new Date();
					return apptTime.getTime() - now.getTime() > 3600000;
				}
				if (item.order_type === 6) {
					if (item.received_transfer) return false;
					if (item.verified_at) return false;
					if (item.expire_at) {
						var expireTime = new Date(item.expire_at < 1e12 ? item.expire_at * 1000 : item.expire_at);
						var now = new Date();
						return expireTime.getTime() > now.getTime();
					}
					return true;
				}
				return false;
			},
			refundOrder(item) {
				var self = this;
				var goodsInfo = item.goodsInfo || {};
				var refundInfo = [];
				if (item.subscriptionDeductions && item.subscriptionDeductions.length > 0) refundInfo.push('次卡/月卡额度');
				if (goodsInfo.use_balance) refundInfo.push('余额');
				if (goodsInfo.use_points) refundInfo.push(goodsInfo.use_points + '积分');
				if (goodsInfo._coupon_id) refundInfo.push('优惠券');
				var payMethod = Number(item.pay_method || 0);
				if (payMethod === 2 || payMethod === 3) refundInfo.push('实付原路退回');
				var msg = '确定申请退款？' + (refundInfo.length ? '\n退款将返还：' + refundInfo.join('、') : '');
				uni.showModal({
					title: '申请退款',
					content: msg,
					success: function(res) {
						if (!res.confirm) return;
						uni.showLoading({ title: '请稍后' });
						AUTH.refundOrder(self.token, { order_number: item.order_number }).then(function(res) {
							uni.hideLoading();
							if (!res || res._status !== 0) {
								uni.showToast({ title: (res && res._reason) || '退款失败', icon: 'none' });
								return;
							}
							var refundResult = res.data || {};
							var prevBucketIdx = self.isPendingUseOrder(item) ? 2 : 3;
							item.order_status = refundResult.refund_status === 'SUCCESS' ? 6 : 10;
							item.refundable = false;
							item.canPerlerUpgrade = false;
							item.canShowVerifyCode = false;
							item.deletable = false;
							var stateResult = self.orderStateExp(item);
							item.stateTip = stateResult.stateTip;
							item.stateTipColor = stateResult.stateTipColor;
							item.statusClass = self.getOrderStatusClass(item);
							item.cardClass = self.computeOrderCardClass(item);
							[2, 3].forEach(function(tabIdx) {
								var list = self.navList[tabIdx].orderList;
								var idx = list.findIndex(function(o) { return o.order_number === item.order_number; });
								if (idx !== -1) {
									list.splice(idx, 1);
									self.navList[tabIdx].offset = Math.max(0, Number(self.navList[tabIdx].offset || 0) - 1);
								}
							});
							if (self.serverPaginated) {
								self.navList[prevBucketIdx].count = Math.max(0, Number(self.navList[prevBucketIdx].count || 0) - 1);
								self.navList[4].count = Number(self.navList[4].count || 0) + 1;
								self.adjustTypeCounts(self.navList[prevBucketIdx], item.order_type, -1);
								self.adjustTypeCounts(self.navList[4], item.order_type, 1);
								if (self.navList[4].loaded) {
									var existsPagRefund = self.navList[4].orderList.some(function(o) { return o.order_number === item.order_number; });
									if (!existsPagRefund) {
										self.navList[4].orderList.unshift(item);
										self.navList[4].offset = Number(self.navList[4].offset || 0) + 1;
									}
								}
								self.ensureValidTypeFilter();
								self.syncTabVisuals();
							} else {
								var existsInInvalid = self.navList[4].orderList.some(function(o) { return o.order_number === item.order_number; });
								if (!existsInInvalid) self.navList[4].orderList.unshift(item);
								self.syncTabCounts();
							}
							self.getUserInfo(true).catch(function() {});
							uni.showToast({
								title: refundResult.message || '退款申请已提交',
								icon: 'none'
							});
						}).catch(function(err) {
							uni.hideLoading();
							uni.showToast({ title: self.extractErrorMessage(err, '退款失败'), icon: 'none' });
						});
					}
				});
			},
			orderStateExp(itemOrState) {
				var state = typeof itemOrState === 'object' ? itemOrState.order_status : itemOrState;
				var item = typeof itemOrState === 'object' ? itemOrState : null;
				var stateTip = '';
				var stateTipColor = '#E05A36';
				if (item && item.order_type === 6 && state === 1) {
					if (item.verified_at) {
						stateTip = '已核销';
						stateTipColor = '#8B8178';
					} else if (item.expire_at) {
						var expireTime = new Date(item.expire_at < 1e12 ? item.expire_at * 1000 : item.expire_at);
						var now = new Date();
						if (expireTime.getTime() < now.getTime()) {
							stateTip = '已过期';
							stateTipColor = '#8B8178';
						} else {
							stateTip = '待使用';
							stateTipColor = '#2D8A74';
						}
					} else {
						stateTip = '待使用';
						stateTipColor = '#2D8A74';
					}
					return { stateTip: stateTip, stateTipColor: stateTipColor };
				}
				switch (state) {
					case 0: stateTip = '待付款'; stateTipColor = '#E05A36'; break;
					case 1:
						if (item && this.isPendingUseOrder(item)) {
							stateTip = '待使用';
						} else {
							stateTip = '已完成';
						}
						stateTipColor = '#2D8A74';
						break;
					case 2: stateTip = '支付失败'; stateTipColor = '#D94B38'; break;
					case 6: stateTip = '已退款'; stateTipColor = '#8B8178'; break;
					case 8: stateTip = '已取消'; stateTipColor = '#8B8178'; break;
					case 9: stateTip = '已关闭'; stateTipColor = '#8B8178'; break;
					case 10: stateTip = '退款中'; stateTipColor = '#D98A1F'; break;
					case 11: stateTip = '拒绝退款'; stateTipColor = '#D94B38'; break;
					default: stateTip = '未知'; stateTipColor = '#8B8178';
				}
				return { stateTip: stateTip, stateTipColor: stateTipColor };
			},
		},
	};
</script>

<style lang="scss">
page {
	background: #F8F6F2;
}

.page-wrapper {
	height: 100vh;
	display: flex;
	flex-direction: column;
	background: #F8F6F2;
	color: #221F1D;
}

/* ===== 1. 顶部状态 Tab 栏 ===== */
.tab-bar {
	display: flex;
	background: #FFFFFF;
	padding: 0 12rpx;
	border-bottom: 1rpx solid #EAE3DA;
	flex-shrink: 0;
}

.tab-item {
	flex: 1;
	display: flex;
	align-items: center;
	justify-content: center;
	gap: 6rpx;
	padding: 22rpx 4rpx 20rpx;
	position: relative;
}

.tab-text {
	font-size: 25rpx;
	font-weight: 600;
	color: #7D746D;
}

.tab-item.active .tab-text {
	color: #221F1D;
	font-weight: 800;
}

.tab-item.active::after {
	content: '';
	position: absolute;
	bottom: 0;
	left: 50%;
	transform: translateX(-50%);
	width: 44rpx;
	height: 5rpx;
	border-radius: 999rpx;
	background: #E05A36;
}

.tab-dot {
	min-width: 28rpx;
	height: 28rpx;
	padding: 0 7rpx;
	border-radius: 999rpx;
	font-size: 17rpx;
	font-weight: 800;
	line-height: 28rpx;
	text-align: center;
	color: #FFFFFF;
	box-sizing: border-box;
}

.tab-dot.warn { background: #E05A36; }
.tab-dot.ready { background: #2D8A74; }

.tab-count-muted {
	font-size: 19rpx;
	font-weight: 600;
	color: #AAA096;
}
.tab-item.active .tab-count-muted {
	color: #E05A36;
}

/* ===== 2. 待付款提示条 & 类型筛选胶囊 ===== */
.unpaid-banner {
	margin: 16rpx 24rpx 0;
	padding: 14rpx 20rpx;
	border-radius: 16rpx;
	background: #FFF2EC;
	border: 2rpx solid #F0B79E;
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 12rpx;
	flex-shrink: 0;
}

.unpaid-banner-left {
	display: flex;
	align-items: center;
	gap: 8rpx;
	min-width: 0;
}

.unpaid-banner-icon { font-size: 24rpx; }
.unpaid-banner-text { font-size: 22rpx; font-weight: 700; color: #9F3A1D; }
.unpaid-banner-cta { font-size: 22rpx; font-weight: 800; color: #E05A36; flex-shrink: 0; }

.type-filter-bar {
	width: 100%;
	white-space: nowrap;
	padding: 14rpx 0 4rpx;
	flex-shrink: 0;
}

.type-filter-inner {
	display: inline-flex;
	align-items: center;
	gap: 10rpx;
	padding: 0 24rpx;
}

.type-pill {
	padding: 8rpx 20rpx;
	border-radius: 999rpx;
	background: #FFFFFF;
	border: 1.5rpx solid #E5DDD3;
	font-size: 22rpx;
	font-weight: 600;
	color: #6B6158;
	flex-shrink: 0;
}

.type-pill.active {
	background: #FFF2EC;
	border: 2rpx solid #221F1D;
	box-shadow: 2rpx 2rpx 0 rgba(34, 31, 29, 0.08);
	color: #E05A36;
	font-weight: 800;
}

/* ===== 3. 订单列表滚动容器 ===== */
.order-list {
	flex: 1;
	height: 0;
	min-height: 0;
	width: 100%;
}

.order-list-inner {
	padding: 18rpx 24rpx calc(36rpx + env(safe-area-inset-bottom));
	box-sizing: border-box;
}

/* ===== 4. 手绘潮玩风订单卡片 ===== */
.order-card {
	position: relative;
	background: #FFFFFF;
	border-radius: 22rpx;
	margin-bottom: 20rpx;
	overflow: hidden;
	border: 2rpx solid #E8E1D8;
	box-shadow: 0 4rpx 14rpx rgba(34, 31, 29, 0.05);
}

.order-card.card-pending {
	border-color: #221F1D;
	box-shadow: 4rpx 4rpx 0 rgba(224, 90, 54, 0.14);
	border-left: 8rpx solid #E05A36;
}

.order-card.card-ready {
	border-color: #221F1D;
	box-shadow: 4rpx 4rpx 0 rgba(45, 138, 116, 0.14);
	border-left: 8rpx solid #2D8A74;
}

.order-card.card-muted {
	background: #FCFBF9;
	border-color: #EAE4DC;
}

.order-card.is-highlighted {
	border: 2rpx solid #E05A36;
	box-shadow: 0 8rpx 24rpx rgba(224, 90, 54, 0.18);
}

/* 待付款顶部倒计时条 */
.unpaid-countdown-strip {
	padding: 10rpx 22rpx;
	background: linear-gradient(90deg, #FFF0E7 0%, #FFF8F2 100%);
	border-bottom: 1rpx solid #F4D8C7;
}

.countdown-strip-text {
	font-size: 21rpx;
	font-weight: 700;
	color: #C74623;
}

/* 卡片头部 */
.card-header {
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 14rpx;
	padding: 20rpx 22rpx 14rpx;
}

.header-left {
	display: flex;
	align-items: center;
	gap: 14rpx;
	min-width: 0;
	flex: 1;
}

.order-icon {
	flex-shrink: 0;
	width: 56rpx;
	height: 56rpx;
	border-radius: 14rpx;
	background: #F4EFE9;
	font-size: 28rpx;
	display: flex;
	align-items: center;
	justify-content: center;
}

.order-icon.type-room { background: #EEF0FB; }
.order-icon.type-ticket { background: #FFF0E7; }
.order-icon.type-perler { background: #EBF7F4; }
.order-icon.type-card { background: #FFF6DE; }
.order-icon.type-offline { background: #EAF6F2; }
.order-icon.type-recharge { background: #FFF4DC; }
.order-icon.type-goods { background: #FFF0F2; }

.order-info {
	display: flex;
	flex-direction: column;
	gap: 4rpx;
	min-width: 0;
}

.order-type-name {
	font-size: 27rpx;
	font-weight: 800;
	color: #221F1D;
}

.order-number-row {
	display: flex;
	align-items: center;
	gap: 8rpx;
}

.order-number {
	max-width: 310rpx;
	font-size: 19rpx;
	color: #9A9087;
	white-space: nowrap;
	overflow: hidden;
	text-overflow: ellipsis;
}

.copy-chip {
	flex-shrink: 0;
	padding: 2rpx 10rpx;
	border-radius: 999rpx;
	background: #F3EEE8;
	color: #6B6158;
	font-size: 18rpx;
	font-weight: 700;
	line-height: 1.4;
}

.status-badge {
	flex-shrink: 0;
	padding: 6rpx 14rpx;
	border-radius: 999rpx;
	font-size: 21rpx;
	font-weight: 800;
}

.status-pending { background: #FFF0E7; color: #D44F2A; }
.status-ready { background: #E6F6F0; color: #23765C; }
.status-done,
.status-muted { background: #F1EEEA; color: #857B72; }

.status-badge.fulfillment-pending,
.status-badge.fulfillment-processing { background: #FFF4DE; color: #9A6D1E; }
.status-badge.fulfillment-received,
.status-badge.fulfillment-issued { background: #E6F6F0; color: #23765C; }
.status-badge.fulfillment-unknown,
.status-badge.fulfillment-closed,
.status-badge.fulfillment-notpaid {
	max-width: 220rpx;
	white-space: normal;
	background: #F1EEEA;
	color: #857B72;
}

/* 摘要主内容 */
.order-summary {
	padding: 4rpx 22rpx 18rpx;
}

.summary-title {
	display: block;
	font-size: 31rpx;
	font-weight: 800;
	line-height: 1.35;
	color: #221F1D;
}

.summary-rows {
	margin-top: 12rpx;
	padding: 12rpx 16rpx;
	border-radius: 14rpx;
	background: #FAF8F4;
	display: flex;
	flex-direction: column;
	gap: 8rpx;
}

.summary-row {
	display: flex;
	align-items: flex-start;
	gap: 16rpx;
}

.summary-label {
	flex-shrink: 0;
	width: 86rpx;
	font-size: 22rpx;
	color: #8B8178;
}

.summary-value {
	flex: 1;
	min-width: 0;
	font-size: 23rpx;
	font-weight: 600;
	line-height: 1.4;
	color: #3D352F;
	word-break: break-all;
}

.summary-value.code {
	font-size: 28rpx;
	font-weight: 800;
	color: #E05A36;
}

/* 门票核销码快捷条 */
.verify-quick-pill {
	margin-top: 12rpx;
	padding: 14rpx 18rpx;
	border-radius: 14rpx;
	background: linear-gradient(135deg, #FFFDF8 0%, #FFF2E8 100%);
	border: 2rpx dashed #E6A88D;
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 12rpx;
}

.verify-quick-left {
	display: flex;
	align-items: baseline;
	gap: 12rpx;
}

.verify-quick-label {
	font-size: 21rpx;
	font-weight: 700;
	color: #8B6550;
}

.verify-quick-code {
	font-size: 32rpx;
	font-weight: 900;
	letter-spacing: 4rpx;
	color: #E05A36;
}

.verify-quick-cta {
	font-size: 21rpx;
	font-weight: 800;
	color: #2D8A74;
	flex-shrink: 0;
}

/* 商品履约区块 */
.goods-fulfillment {
	margin: 0 22rpx 16rpx;
	padding: 14rpx 16rpx;
	border-radius: 14rpx;
	background: #FAF7F2;
	border: 1rpx solid #EDE5DC;
}

.goods-fulfillment-head {
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 12rpx;
}

.goods-fulfillment-title {
	font-size: 23rpx;
	font-weight: 700;
	color: #3D352F;
}

.goods-fulfillment-hint {
	display: block;
	margin-top: 6rpx;
	font-size: 21rpx;
	line-height: 1.5;
	color: #8B8178;
}

.goods-fulfillment-link {
	font-size: 22rpx;
	font-weight: 700;
	color: #2D8A74;
	flex-shrink: 0;
}

/* ===== 展开后的票据明细区 ===== */
.order-detail-body {
	border-top: 2rpx dashed #E8DFD5;
	background: #FBF9F6;
}

.room-section,
.detail-section,
.price-section {
	padding: 18rpx 22rpx;
	border-bottom: 1rpx solid #EFE9E1;
}

.price-section {
	border-bottom: none;
}

.room-top {
	display: flex;
	align-items: center;
	gap: 16rpx;
}

.room-img-box {
	width: 112rpx;
	height: 84rpx;
	border-radius: 12rpx;
	overflow: hidden;
	flex-shrink: 0;
}

.room-img { width: 100%; height: 100%; }

.room-detail {
	flex: 1;
	display: flex;
	flex-direction: column;
	gap: 6rpx;
}

.room-name { font-size: 27rpx; font-weight: 800; color: #221F1D; }
.meta-tag {
	align-self: flex-start;
	padding: 3rpx 12rpx;
	border-radius: 8rpx;
	background: #EEF0FB;
	color: #5663B8;
	font-size: 19rpx;
	font-weight: 700;
}

.detail-row {
	display: flex;
	align-items: flex-start;
	gap: 16rpx;
	margin-bottom: 12rpx;
}
.detail-row:last-child { margin-bottom: 0; }
.detail-label { width: 120rpx; flex-shrink: 0; font-size: 22rpx; color: #8B8178; }
.detail-value { flex: 1; font-size: 23rpx; line-height: 1.45; color: #3D352F; }
.detail-value.code-text { font-weight: 800; color: #E05A36; letter-spacing: 2rpx; }

.addon-tags {
	display: flex;
	flex-wrap: wrap;
	gap: 8rpx;
}

.addon-tag {
	padding: 4rpx 12rpx;
	border-radius: 8rpx;
	background: #FFF0E7;
	color: #A64324;
	font-size: 20rpx;
	font-weight: 600;
}

.visit-reminder {
	margin: 16rpx 22rpx 0;
	padding: 16rpx 18rpx;
	border-radius: 14rpx;
	background: #FFF8F0;
	border: 1rpx solid #F0D9C7;
}

.visit-reminder-title {
	margin-bottom: 10rpx;
	font-size: 23rpx;
	font-weight: 800;
	color: #574538;
}

.visit-reminder-row {
	display: flex;
	align-items: flex-start;
	gap: 10rpx;
	margin-bottom: 8rpx;
}
.visit-reminder-row:last-child { margin-bottom: 0; }

.visit-reminder-dot {
	width: 8rpx;
	height: 8rpx;
	border-radius: 50%;
	background: #E05A36;
	margin-top: 13rpx;
	flex-shrink: 0;
}

.visit-reminder-text {
	flex: 1;
	font-size: 21rpx;
	line-height: 1.5;
	color: #786A5E;
}

.recharge-detail {
	display: flex;
	justify-content: space-around;
	gap: 16rpx;
}

.recharge-amount,
.recharge-bonus,
.recharge-present {
	display: flex;
	flex-direction: column;
	align-items: center;
	gap: 4rpx;
}

.recharge-num { font-size: 36rpx; font-weight: 900; color: #E05A36; }
.bonus-num { font-size: 34rpx; font-weight: 900; color: #2D8A74; }
.present-num { font-size: 34rpx; font-weight: 900; color: #D98A1F; }
.recharge-label { font-size: 20rpx; color: #8B8178; }

.price-row {
	display: flex;
	justify-content: space-between;
	align-items: center;
	margin-bottom: 10rpx;
}
.price-row:last-child { margin-bottom: 0; }
.price-label { font-size: 23rpx; color: #8B8178; }
.price-value { font-size: 23rpx; color: #4A423C; font-weight: 600; }
.price-value.discount { color: #2D8A74; }

.total-row {
	margin-top: 12rpx;
	padding-top: 12rpx;
	border-top: 1rpx dashed #E6DDD3;
}
.total-row .price-label { font-size: 25rpx; font-weight: 800; color: #221F1D; }
.total-row .price-num { font-size: 34rpx; font-weight: 900; color: #E05A36; }

/* ===== 紧凑底栏：时间/支付方式 + 展开胶囊 + 实付金额 ===== */
.order-scan-footer {
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 16rpx;
	padding: 16rpx 22rpx;
	border-top: 1rpx solid #F0EAE2;
}

.scan-left {
	display: flex;
	flex-direction: column;
	gap: 8rpx;
	min-width: 0;
}

.scan-meta {
	display: flex;
	align-items: center;
	flex-wrap: wrap;
	gap: 10rpx;
}

.create-time {
	font-size: 20rpx;
	color: #9A9087;
}

.pay-method-pill {
	padding: 2rpx 10rpx;
	border-radius: 6rpx;
	background: #F4EFE9;
	color: #6E655D;
	font-size: 18rpx;
	font-weight: 700;
}

.detail-toggle-chip {
	align-self: flex-start;
	display: inline-flex;
	align-items: center;
	gap: 4rpx;
	font-size: 21rpx;
	font-weight: 700;
	color: #2D8A74;
}

.detail-toggle-arrow { font-size: 20rpx; }

.scan-total {
	display: flex;
	align-items: baseline;
	gap: 6rpx;
	flex-shrink: 0;
}

.scan-total-label {
	font-size: 21rpx;
	color: #8B8178;
}

.scan-price {
	font-size: 34rpx;
	font-weight: 900;
	color: #E05A36;
}

/* 自愿到店补给条 */
.supply-entry {
	margin: 0 22rpx 16rpx;
	padding: 14rpx 16rpx;
	border-radius: 14rpx;
	background: #F6FBF8;
	border: 1rpx solid #D5ECE1;
}

.supply-entry-head {
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 12rpx;
}

.supply-entry-title { font-size: 23rpx; font-weight: 800; color: #1F5B4B; }
.supply-entry-link { font-size: 21rpx; font-weight: 700; color: #2D8A74; }
.supply-entry-hint { display: block; margin-top: 5rpx; font-size: 20rpx; line-height: 1.45; color: #6E827A; }

/* 操作按钮栏 */
.action-section {
	display: flex;
	justify-content: flex-end;
	align-items: center;
	flex-wrap: wrap;
	gap: 12rpx;
	padding: 14rpx 22rpx 20rpx;
	border-top: 1rpx solid #F0EAE2;
}

.action-section button {
	margin: 0;
	min-width: 132rpx;
	height: 64rpx;
	padding: 0 24rpx;
	border-radius: 14rpx;
	font-size: 23rpx;
	font-weight: 700;
	line-height: 60rpx;
	background: #FFFFFF;
	border: 2rpx solid #DDD5CC;
	color: #5C524A;
	box-sizing: border-box;
	&::after { border: none; }
}

.action-section .btn-pay {
	background: #E05A36;
	border: 2rpx solid #221F1D;
	box-shadow: 0 4rpx 0 rgba(34, 31, 29, 0.14);
	color: #FFFFFF;
	font-weight: 800;
}

.action-section .btn-pay.btn-disabled {
	background: #CBC3BB;
	border-color: #B6AEA6;
	box-shadow: none;
}

.action-section .btn-code {
	background: #2D8A74;
	border: 2rpx solid #221F1D;
	box-shadow: 0 4rpx 0 rgba(34, 31, 29, 0.14);
	color: #FFFFFF;
	font-weight: 800;
}

.action-section .btn-perler {
	background: #FFF6DE;
	border: 2rpx solid #221F1D;
	color: #221F1D;
	font-weight: 800;
}

.action-section .btn-review {
	background: #FFF2EC;
	border-color: #E7B39B;
	color: #C24524;
}

.action-section .btn-refund {
	border-color: #E5B4A1;
	background: #FFFFFF;
	color: #C24524;
}

.action-section .btn-delete {
	background: #F5F2EE;
	border-color: #E3DCD4;
	color: #8B8178;
}

/* 列表结尾、加载占位与空状态 */
.list-end-tip,
.load-more {
	text-align: center;
	padding: 24rpx 0 12rpx;
	font-size: 21rpx;
	color: #A89E94;
}

.load-more.clickable {
	color: #2D8A74;
	font-weight: 700;
}

.loading-state {
	flex: 1;
	display: flex;
	align-items: center;
	justify-content: center;
	padding: 80rpx 40rpx 140rpx;
}

.loading-state-text {
	font-size: 24rpx;
	font-weight: 600;
	color: #9A9087;
}

.empty-state {
	flex: 1;
	display: flex;
	flex-direction: column;
	align-items: center;
	justify-content: center;
	padding: 80rpx 40rpx 140rpx;
	text-align: center;
}

.empty-icon {
	width: 112rpx;
	height: 112rpx;
	border-radius: 28rpx;
	background: #FFFDF8;
	border: 2rpx solid #221F1D;
	box-shadow: 4rpx 4rpx 0 rgba(34, 31, 29, 0.08);
	font-size: 52rpx;
	line-height: 112rpx;
	margin-bottom: 24rpx;
}

.empty-title {
	font-size: 32rpx;
	font-weight: 800;
	color: #221F1D;
	margin-bottom: 10rpx;
}

.empty-text {
	font-size: 24rpx;
	color: #8B8178;
	line-height: 1.5;
	margin-bottom: 36rpx;
}

.empty-actions {
	display: flex;
	gap: 16rpx;
}

.empty-btn {
	min-width: 200rpx;
	height: 76rpx;
	line-height: 72rpx;
	padding: 0 36rpx;
	margin: 0;
	border-radius: 16rpx;
	background: #E05A36;
	border: 2rpx solid #221F1D;
	box-shadow: 0 4rpx 0 rgba(34, 31, 29, 0.16);
	color: #FFFFFF;
	font-size: 26rpx;
	font-weight: 800;
	&::after { border: none; }
}

.empty-btn.ghost {
	background: #FFFDF8;
	color: #221F1D;
}

/* 大号核销码弹窗 */
.code-modal-mask {
	position: fixed;
	left: 0;
	right: 0;
	top: 0;
	bottom: 0;
	z-index: 999;
	background: rgba(34, 31, 29, 0.56);
	display: flex;
	align-items: center;
	justify-content: center;
	padding: 40rpx;
}

.code-modal-card {
	width: 100%;
	max-width: 560rpx;
	padding: 36rpx 32rpx 32rpx;
	border-radius: 24rpx;
	background: #FFFDF9;
	border: 2rpx solid #221F1D;
	box-shadow: 0 12rpx 36rpx rgba(0, 0, 0, 0.22);
	text-align: center;
}

.code-modal-kicker {
	display: inline-block;
	padding: 4rpx 16rpx;
	border-radius: 999rpx;
	background: #E6F6F0;
	color: #23765C;
	font-size: 20rpx;
	font-weight: 700;
	margin-bottom: 12rpx;
}

.code-modal-title {
	display: block;
	font-size: 32rpx;
	font-weight: 800;
	color: #221F1D;
}

.code-modal-digits {
	margin: 26rpx 0 18rpx;
	padding: 26rpx 16rpx;
	border-radius: 16rpx;
	background: #FFF4EC;
	border: 2rpx dashed #E05A36;
}

.code-modal-value {
	font-size: 58rpx;
	font-weight: 900;
	letter-spacing: 12rpx;
	color: #E05A36;
}

.code-modal-meta {
	display: block;
	font-size: 21rpx;
	color: #9A9087;
	margin-bottom: 24rpx;
	word-break: break-all;
}

.code-modal-close {
	width: 100%;
	height: 78rpx;
	line-height: 74rpx;
	border-radius: 14rpx;
	background: #E05A36;
	border: 2rpx solid #221F1D;
	color: #FFFFFF;
	font-size: 27rpx;
	font-weight: 800;
	&::after { border: none; }
}

/* ===== 2027 羊年新年红金皮肤适配 ===== */
.page-wrapper.theme-new-year {
	background: #FFF8F3;
}
.page-wrapper.theme-new-year .tab-item.active::after,
.page-wrapper.theme-new-year .tab-dot.warn,
.page-wrapper.theme-new-year .action-section .btn-pay,
.page-wrapper.theme-new-year .empty-btn,
.page-wrapper.theme-new-year .code-modal-close {
	background: #C82829;
}
.page-wrapper.theme-new-year .empty-btn.ghost {
	background: #FFFDF8;
	color: #221F1D;
}
.page-wrapper.theme-new-year .action-section .btn-pay.btn-disabled {
	background: #CBC3BB;
}
.page-wrapper.theme-new-year .unpaid-banner {
	background: #FFF1EF;
	border-color: #EFA6A6;
}
.page-wrapper.theme-new-year .unpaid-banner-text,
.page-wrapper.theme-new-year .countdown-strip-text {
	color: #9E1F20;
}
.page-wrapper.theme-new-year .unpaid-countdown-strip {
	background: linear-gradient(90deg, #FFF0EE 0%, #FFF9F3 100%);
	border-bottom-color: #F3CBCB;
}
.page-wrapper.theme-new-year .type-pill.active {
	background: #FFF0EE;
	color: #C82829;
}
.page-wrapper.theme-new-year .tab-item.active .tab-count-muted,
.page-wrapper.theme-new-year .scan-price,
.page-wrapper.theme-new-year .verify-quick-code,
.page-wrapper.theme-new-year .code-modal-value,
.page-wrapper.theme-new-year .unpaid-banner-cta {
	color: #C82829;
}
.page-wrapper.theme-new-year .code-modal-digits {
	background: #FFF2F0;
	border-color: #C82829;
}
.page-wrapper.theme-new-year .order-card.card-pending {
	border-left-color: #C82829;
}
</style>
