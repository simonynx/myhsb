<template>
	<view class="page-wrapper">
		<!-- 支付页跳转回流提示 -->
		<view class="payment-return-strip" v-if="fromPayment">
			<text class="return-badge">充完即用</text>
			<text class="return-text">{{ paymentReturnTip }}</text>
		</view>

		<!-- 余额卡片 -->
		<view class="balance-card">
			<view class="balance-left">
				<text class="balance-label">当前余额</text>
				<view class="balance-amount">
					<text class="yuan">¥</text>
					<text class="num">{{ balanceText }}</text>
				</view>
			</view>
			<view class="balance-right">
				<view class="member-badge" :style="memberBgStyle">
					<text class="badge-icon">{{ memberIcon }}</text>
					<text class="badge-name">{{ memberLevelName }}</text>
				</view>
				<text class="detail-link" @tap="navToBalance">明细 →</text>
			</view>
		</view>

		<!-- 本次权益预览 -->
		<view class="value-card" v-if="selectedAmount">
			<view class="value-main">
				<text class="value-eyebrow">本次充值预计到账</text>
				<view class="value-amount">
					<text class="value-yuan">¥</text>
					<text class="value-num">{{ arrivalAmountText }}</text>
				</view>
				<text class="value-note">{{ selectedValueNote }}</text>
			</view>
			<view class="value-side">
				<text class="side-label">多得权益</text>
				<text class="side-value">{{ selectedExtraText }}</text>
			</view>
		</view>

		<!-- 充值金额 -->
		<view class="section">
			<view class="section-header">
				<text class="section-emoji">💰</text>
				<text class="section-title">选择充值金额</text>
			</view>
			<view class="amount-grid">
				<view
					class="amount-item"
					v-for="(item, idx) in dynamicAmountList"
					:key="idx"
					:class="item.className"
					@tap="selectAmount(item)"
				>
					<view class="popular-tag" v-if="item.tagText">{{ item.tagText }}</view>
					<view class="amount-top">
						<text class="amount-icon">{{ item.icon }}</text>
						<text class="amount-reason">{{ item.reasonText }}</text>
					</view>
					<text class="amount-num">¥{{ item.amount }}</text>
					<text class="amount-arrival">到账¥{{ item.arrival }}</text>
					<view class="amount-benefits">
						<text class="benefit-chip" v-if="item.present">送¥{{ item.present }}</text>
						<text class="benefit-chip soft" v-if="item.bonus">+{{ item.bonus }}积分</text>
					</view>
				</view>
			</view>
		</view>

		<!-- 支付方式 -->
		<view class="section">
			<view class="section-header">
				<text class="section-emoji">💳</text>
				<text class="section-title">支付方式</text>
			</view>
			<view class="pay-list">
				<view class="pay-item" :class="paytype === 'wxpay' ? 'active' : ''" @tap="paytype = 'wxpay'">
					<image class="pay-icon" src="/static/wxpay.png" mode="aspectFit"></image>
					<text class="pay-name">{{ platformPayName }}</text>
					<view class="pay-check">
						<text v-if="paytype === 'wxpay'" class="check-icon">✓</text>
					</view>
				</view>
				<view class="pay-item disabled">
					<image class="pay-icon" src="/static/alipay.png" mode="aspectFit"></image>
					<text class="pay-name">支付宝支付</text>
					<text class="pay-soon">即将上线</text>
				</view>
			</view>
		</view>

		<!-- 使用规则 -->
		<view class="rules-section">
			<text class="rules-title">📝 使用规则</text>
			<view class="rules-list">
				<text class="rule-item">· 余额仅限本小程序预约消费使用</text>
				<text class="rule-item">· 赠送余额与本金一起到账，赠送积分可用于积分活动</text>
				<text class="rule-item">· 次卡/月卡已享套餐价，不支持使用余额购买</text>
				<text class="rule-item">· 余额不支持提现或转账</text>
			</view>
		</view>

		<!-- 底部安全区占位 -->
		<view style="height: 460rpx;"></view>

		<!-- 充值按钮 -->
		<view class="bottom-area">
			<view class="selected-detail" v-if="selectedAmount">
				<view class="detail-row">
					<text class="detail-label">实付金额</text>
					<text class="detail-value">¥{{ selectedAmount }}</text>
				</view>
				<view class="detail-row" v-if="selectedTierPresent > 0">
					<text class="detail-label">到账余额</text>
					<text class="detail-value highlight">¥{{ arrivalAmountText }}</text>
				</view>
				<view class="detail-row" v-if="selectedTierBonus > 0">
					<text class="detail-label">赠送积分</text>
					<text class="detail-value highlight">+{{ selectedTierBonus }}</text>
				</view>
				<view class="detail-row">
					<text class="detail-label">预计余额</text>
					<text class="detail-value highlight">¥{{ estimatedBalanceText }}</text>
				</view>
				<text class="selected-tip">{{ selectedBottomTip }}</text>
			</view>
			<view class="submit-btn" :class="submitBtnClass" @tap="doDeposit">
				<text class="btn-text">{{ submitBtnText }}</text>
			</view>
			<view class="terms">
				点击立即充值，即表示同意
				<text class="terms-link" @tap="showTerms">《充值服务协议》</text>
			</view>
		</view>
	</view>
</template>

<script>
	import { mapState, mapActions } from 'vuex';
	import AUTH from '../../../utils/auth.js';
	import PLATFORM from '../../../common/platform.js';

	const TIER_ICONS = ['🎯', '🔥', '⭐', '💎', '👑'];
	const TIER_REASON_MAP = {
		200: '轻量补能',
		300: '回头客首选',
		500: '聚会更划算',
		1000: '常客囤值',
	};
	const TIER_NOTE_MAP = {
		200: '适合先试一次，余额下次预约可直接抵扣',
		300: '适合双人或小包厢，权益和门槛比较均衡',
		500: '适合多人聚会，赠送余额更容易用起来',
		1000: '适合高频常客，后续预约省去反复付款',
	};

	export default {
		computed: {
			...mapState(['hasLogin', 'userInfo', 'token', 'rechargeTiers']),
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
			balanceText() {
				var balance = this.userInfo && this.userInfo.account_balance;
				balance = Number(balance);
				if (!isFinite(balance)) balance = 0;
				return (balance / 100).toFixed(2);
			},
			currentBalanceFen() {
				var balance = this.userInfo && this.userInfo.account_balance;
				balance = Number(balance);
				return isFinite(balance) ? balance : 0;
			},
			arrivalAmount() {
				return this.selectedAmount + this.selectedTierPresent;
			},
			arrivalAmountText() {
				return this.formatYuan(this.arrivalAmount);
			},
			estimatedBalanceText() {
				return this.formatFen(this.currentBalanceFen + this.arrivalAmount * 100);
			},
			paymentReturnTip() {
				if (!this.fromPayment) return '';
				var afterPayFen = this.currentBalanceFen + this.arrivalAmount * 100 - this.returnOrderAmountFen;
				if (this.returnOrderAmountFen > 0 && afterPayFen >= 0) {
					return '充值成功后自动回订单页，付完本单还剩 ¥' + this.formatFen(afterPayFen);
				}
				return '充值成功后自动返回刚才的订单，用余额付款';
			},
			selectedExtraText() {
				var parts = [];
				if (this.selectedTierPresent > 0) parts.push('送¥' + this.formatYuan(this.selectedTierPresent));
				if (this.selectedTierBonus > 0) parts.push('+' + this.selectedTierBonus + '积分');
				return parts.length ? parts.join(' / ') : '无额外赠送';
			},
			selectedValueNote() {
				if (!this.selectedAmount) return '';
				return TIER_NOTE_MAP[this.selectedAmount] || '余额可用于预约和到店消费，付款更省心';
			},
			selectedBottomTip() {
				if (this.selectedTierPresent > 0 || this.selectedTierBonus > 0) {
					return '本次多得 ' + this.selectedExtraText + '，到账后即可使用';
				}
				return '余额到账后可用于下次预约抵扣';
			},
			submitBtnClass() {
				return this.depositing ? 'disabled' : '';
			},
			submitBtnText() {
				return this.depositing ? '支付中...' : '立即充值';
			},
			platformPayName() {
				return PLATFORM.getPlatform() === 'toutiao' ? '抖音支付' : '微信支付';
			},
			dynamicAmountList() {
				var source = [];
				if (this.rechargeTiers && this.rechargeTiers.length > 0) {
					source = this.rechargeTiers.map(function(t, idx) {
						return {
							amount: Number(t.amount) || 0,
							bonus: Number(t.bonus) || 0,
							present: Number(t.present) || 0,
							popular: false,
							icon: TIER_ICONS[idx % TIER_ICONS.length],
						};
					});
				} else {
					source = this.defaultAmountList;
				}

				var selectedAmount = this.selectedAmount;
				var hasMainTier = source.some(function(item) {
					return item.amount === 300;
				});
				return source.map(function(item) {
					var popular = hasMainTier ? item.amount === 300 : !!item.popular;
					var className = '';
					if (selectedAmount == item.amount) className = 'active';
					if (popular) className += className ? ' popular' : 'popular';
					return {
						amount: item.amount,
						bonus: item.bonus || 0,
						present: item.present || 0,
						arrival: item.amount + (item.present || 0),
						popular: popular,
						tagText: popular ? '推荐' : '',
						icon: item.icon,
						reasonText: TIER_REASON_MAP[item.amount] || (popular ? '推荐档位' : '灵活选择'),
						className: className,
					};
				});
			},
		},
		data() {
			return {
				paytype: 'wxpay',
				selectedAmount: 0,
				selectedTierBonus: 0,
				selectedTierPresent: 0,
				preferredAmount: 0,
				fromPayment: false,
				returnOrderAmountFen: 0,
				depositing: false,
				memberConfig: [],
				defaultAmountList: [
					{ amount: 200, bonus: 0, present: 20, popular: false, icon: '🎯' },
					{ amount: 300, bonus: 100, present: 50, popular: true, icon: '🔥' },
					{ amount: 500, bonus: 300, present: 90, popular: false, icon: '💎' },
					{ amount: 1000, bonus: 1000, present: 200, popular: false, icon: '👑' },
				],
			};
		},
		onLoad(options) {
			var amount = Number(options && options.amount || 0);
			if (amount > 0) this.preferredAmount = amount;
			if (options && options.from === 'payment') {
				this.fromPayment = true;
				var orderAmt = Number(options.order_amount || 0);
				if (isFinite(orderAmt) && orderAmt > 0) this.returnOrderAmountFen = orderAmt;
			}
		},
		onShow() {
			if (this.token) {
				this.getUserInfo(true).catch(function() {});
			}
			this.loadRechargeTiers();
			this.loadMemberConfig();
		},
		methods: {
			...mapActions(['getRechargeTiers', 'loginAndRegister', 'getUserInfo']),
			loadRechargeTiers() {
				var self = this;
				if (!this.rechargeTiers || this.rechargeTiers.length === 0) {
					this.getRechargeTiers().then(function() {
						self.ensureDefaultSelected();
					}).catch(function() {
						self.ensureDefaultSelected();
					});
					return;
				}
				this.ensureDefaultSelected();
			},
			ensureDefaultSelected() {
				if (this.selectedAmount) return;
				var list = this.dynamicAmountList;
				var preferredAmount = this.preferredAmount;
				var preferred = preferredAmount ? list.find(function(item) {
					return item.amount == preferredAmount;
				}) : null;
				var selected = preferred || list.find(function(item) {
					return item.popular;
				}) || list[0];
				if (selected) this.selectAmount(selected);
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
			selectAmount(item) {
				this.selectedAmount = Number(item.amount) || 0;
				this.selectedTierBonus = Number(item.bonus) || 0;
				this.selectedTierPresent = Number(item.present) || 0;
			},
			formatYuan(amount) {
				var value = Number(amount || 0);
				if (!isFinite(value)) value = 0;
				return value % 1 === 0 ? value.toFixed(0) : value.toFixed(2);
			},
			formatFen(amountFen) {
				var value = Number(amountFen || 0);
				if (!isFinite(value)) value = 0;
				return (value / 100).toFixed(2);
			},
			showTerms() {
				uni.showModal({
					title: '充值服务协议',
					content: '1. 充值金额仅限本小程序消费使用\n2. 次卡/月卡已享套餐价，不支持余额购买\n3. 余额不可提现或转账\n4. 充值赠送积分将在支付后到账\n5. 如有疑问请联系店主',
					showCancel: false,
				});
			},
			navToBalance() {
				uni.navigateTo({ url: '/pages/user/balance/balance' });
			},
			doDeposit() {
				if (this.depositing) return;
				if (!this.hasLogin || !this.token) {
					uni.showModal({
						title: '请先登录',
						content: '登录后才能充值余额',
						confirmText: '去登录',
						success: function(res) {
							if (res.confirm) {
								uni.switchTab({ url: '/pages/user/user' });
							}
						},
					});
					return;
				}
				if (!this.selectedAmount) {
					uni.showToast({ title: '请选择充值金额', icon: 'none' });
					return;
				}
				this.depositing = true;
				uni.showLoading({ title: '支付中...' });
				var amountFen = this.selectedAmount * 100;
				AUTH.recharge(amountFen, this.token).then((res) => {
					if (!res) {
						uni.hideLoading();
						this.depositing = false;
						return;
					}
					if (res._status !== 0) {
						uni.hideLoading();
						this.depositing = false;
						uni.showModal({ title: '充值失败', content: res._reason || '请重试', showCancel: false });
						return;
					}
					var wxpayData = res.data;
					console.log('后端返回的支付参数:', JSON.stringify(wxpayData));

					// 参数校验：后端可能返回嵌套结构或缺少字段
					if (!wxpayData) {
						uni.hideLoading();
						this.depositing = false;
						uni.showModal({ title: '支付参数错误', content: '后端未返回支付数据', showCancel: false });
						return;
					}
					// 兼容后端可能返回 { payment: {...} } 或 { wxpay: {...} } 的嵌套结构
					var payment = wxpayData.payment || wxpayData.wxpay || wxpayData;
					var rechargeOrderNumber = wxpayData.order_number || payment.order_number || payment.out_trade_no || '';
					// 使用跨平台支付封装
					var platform = PLATFORM.getPlatform();
					var missing = [];
					if (platform === 'toutiao') {
						var orderInfo = payment.toutiaoOrderInfo || payment.orderInfo || {};
						if (!orderInfo.order_id) missing.push('orderInfo.order_id');
						if (!orderInfo.order_token) missing.push('orderInfo.order_token');
					} else {
						var paySign = payment.paySign || payment.sign;
						var requiredFields = ['timeStamp', 'nonceStr', 'package'];
						missing = requiredFields.filter(k => !payment[k]);
						if (!paySign) missing.push('sign/paySign');
					}
					if (missing.length > 0) {
						uni.hideLoading();
						this.depositing = false;
						uni.showModal({
							title: '支付参数缺失',
							content: '缺少字段: ' + missing.join(', ') + '\n请检查后端 /users/recharge/ 接口返回',
							showCancel: false,
						});
						return;
					}
					PLATFORM.requestPayment(payment).then(() => {
						uni.hideLoading();
						this.goRechargeSuccess(amountFen, rechargeOrderNumber);
					}).catch((err) => {
						uni.hideLoading();
						this.depositing = false;
						console.error('支付失败详情:', err);
						if (err && err.errMsg && err.errMsg.indexOf('cancel') !== -1) {
							uni.showToast({ title: '支付已取消', icon: 'none' });
						} else {
							uni.showModal({
								title: '支付失败',
								content: (err && err.errMsg) || '支付调起失败，请在真机上测试',
								showCancel: false,
							});
						}
					});
				}).catch((err) => {
					uni.hideLoading();
					this.depositing = false;
					uni.showToast({ title: '充值失败', icon: 'none' });
				});
			},
			goRechargeSuccess(amountFen, orderNumber) {
				var presentFen = this.selectedTierPresent * 100;
				var fromPayment = this.fromPayment;
				var url = '/pages/pay/success/success?amount=' + amountFen
					+ '&type=recharge'
					+ '&present=' + presentFen
					+ '&bonus=' + this.selectedTierBonus;
				if (orderNumber) {
					url += '&id=' + encodeURIComponent(orderNumber);
				}
				this.getUserInfo(true).catch(function() {}).then(function() {
					if (fromPayment) {
						uni.showToast({ title: '充值成功，返回支付', icon: 'success' });
						setTimeout(function() {
							uni.navigateBack({
								fail: function() {
									uni.redirectTo({ url: url });
								}
							});
						}, 400);
						return;
					}
					uni.redirectTo({ url: url });
				});
			},
		},
	};
</script>

<style lang="scss">
page {
	background: #F8F6F2;
}
.page-wrapper {
	min-height: 100vh;
	padding-top: 12rpx;
	padding-bottom: 40rpx;
}

.payment-return-strip {
	margin: 4rpx 24rpx 16rpx;
	padding: 16rpx 22rpx;
	border-radius: 16rpx;
	background: #EBF7F4;
	border: 2rpx solid #2D8A74;
	display: flex;
	align-items: center;
	gap: 12rpx;
	.return-badge {
		padding: 4rpx 12rpx;
		border-radius: 8rpx;
		background: #2D8A74;
		color: #FFF;
		font-size: 20rpx;
		font-weight: 700;
		flex-shrink: 0;
	}
	.return-text {
		flex: 1;
		font-size: 23rpx;
		color: #1F5E50;
		font-weight: 600;
		line-height: 1.4;
	}
}

/* ===== 余额卡片（基地通行证质感） ===== */
.balance-card {
	margin: 8rpx 24rpx 20rpx;
	background: linear-gradient(135deg, #272321 0%, #3E342F 100%);
	border: 2rpx solid #221F1D;
	border-radius: 24rpx;
	padding: 36rpx 32rpx;
	display: flex;
	align-items: center;
	box-shadow: 0 8rpx 0 rgba(34, 31, 29, 0.14);
	position: relative;
	overflow: hidden;

	&::after {
		content: '';
		position: absolute;
		right: -30rpx;
		top: -30rpx;
		width: 140rpx;
		height: 140rpx;
		background: radial-gradient(circle, rgba(255,255,255,0.15) 0%, transparent 70%);
		border-radius: 50%;
	}

	.balance-left {
		flex: 1;
		.balance-label {
			display: block;
			font-size: 24rpx;
			color: rgba(255,255,255,0.85);
			margin-bottom: 8rpx;
		}
		.balance-amount {
			display: flex;
			align-items: baseline;
			gap: 4rpx;
			.yuan { font-size: 32rpx; color: #FFF; font-weight: bold; }
			.num { font-size: 56rpx; font-weight: bold; color: #FFF; }
		}
	}
	.balance-right {
		text-align: right;
		.member-badge {
			display: inline-flex;
			align-items: center;
			gap: 6rpx;
			padding: 8rpx 20rpx;
			border-radius: 20rpx;
			.badge-icon { font-size: 22rpx; }
			.badge-name { font-size: 22rpx; color: #FFF; font-weight: bold; }
		}
		.detail-link {
			display: block;
			font-size: 22rpx;
			color: rgba(255,255,255,0.85);
			margin-top: 12rpx;
			transition: opacity 0.2s;
			&:active { opacity: 0.6; }
		}
	}
}

/* ===== 价值预览 ===== */
.value-card {
	margin: 0 24rpx 32rpx;
	padding: 28rpx 30rpx;
	border-radius: 24rpx;
	background: #FFF;
	border: 1rpx solid rgba(240, 220, 196, 0.85);
	box-shadow: 0 8rpx 28rpx rgba(160, 110, 70, 0.08);
	display: flex;
	align-items: center;
	gap: 24rpx;
	box-sizing: border-box;
}
.value-main {
	flex: 1;
	min-width: 0;
}
.value-eyebrow {
	display: block;
	font-size: 23rpx;
	color: #9A7A5A;
	margin-bottom: 6rpx;
}
.value-amount {
	display: flex;
	align-items: baseline;
	color: #E05A36;
	margin-bottom: 6rpx;
	.value-yuan {
		font-size: 34rpx;
		font-weight: bold;
	}
	.value-num {
		font-size: 56rpx;
		font-weight: bold;
	}
}
.value-note {
	display: block;
	font-size: 23rpx;
	line-height: 1.45;
	color: #7A6C5F;
}
.value-side {
	width: 188rpx;
	padding: 18rpx 14rpx;
	border-radius: 16rpx;
	background: #FAF6F0;
	border: 1rpx solid #EDE3D6;
	text-align: center;
	box-sizing: border-box;
}
.side-label {
	display: block;
	font-size: 22rpx;
	color: #8B8178;
	margin-bottom: 8rpx;
}
.side-value {
	display: block;
	font-size: 25rpx;
	color: #E05A36;
	font-weight: bold;
	line-height: 1.35;
}

/* ===== 通用区块 ===== */
.section {
	margin: 0 24rpx 32rpx;
	background: #FFF;
	border-radius: 24rpx;
	padding: 28rpx;
	box-shadow: 0 8rpx 32rpx rgba(140, 100, 60, 0.06);
	border: 1rpx solid rgba(240, 230, 216, 0.6);
}
.section-header {
	display: flex;
	align-items: center;
	gap: 12rpx;
	margin-bottom: 20rpx;
	.section-emoji { font-size: 36rpx; }
	.section-title { font-size: 32rpx; font-weight: bold; color: #5C4B3A; }
}

/* ===== 金额选择 ===== */
.amount-grid {
	display: flex;
	flex-wrap: wrap;
	gap: 16rpx;
}
.amount-item {
	position: relative;
	width: calc(50% - 8rpx);
	background: #FFF;
	border-radius: 20rpx;
	padding: 22rpx 16rpx 18rpx;
	border: 2rpx solid #F0E6D8;
	box-shadow: 0 2rpx 8rpx rgba(140,100,60,0.04);
	transition: all 0.2s ease;
	box-sizing: border-box;
	.amount-top {
		display: flex;
		align-items: center;
		gap: 8rpx;
		margin-bottom: 10rpx;
	}
	.amount-icon { font-size: 30rpx; }
	.amount-reason {
		flex: 1;
		font-size: 20rpx;
		color: #9A7A5A;
		white-space: nowrap;
		overflow: hidden;
		text-overflow: ellipsis;
	}
	.amount-num { display: block; font-size: 38rpx; font-weight: bold; color: #332D28; margin-bottom: 4rpx; }
	.amount-arrival { display: block; font-size: 22rpx; color: #E05A36; font-weight: bold; margin-bottom: 10rpx; }
	.amount-benefits {
		display: flex;
		flex-wrap: wrap;
		gap: 6rpx;
		min-height: 32rpx;
	}
	.benefit-chip {
		display: inline-flex;
		align-items: center;
		height: 34rpx;
		padding: 0 10rpx;
		border-radius: 8rpx;
		background: #FCEEE6;
		color: #E05A36;
		font-size: 20rpx;
		font-weight: bold;
		&.soft {
			background: #EDF5EE;
			color: #2D8A74;
		}
	}
	.popular-tag {
		position: absolute;
		top: -1rpx;
		right: -1rpx;
		background: #E05A36;
		color: #FFF;
		font-size: 19rpx;
		padding: 4rpx 12rpx;
		border-radius: 0 18rpx 0 14rpx;
		font-weight: bold;
	}
}
.amount-item.active {
	border-color: #221F1D;
	background: #FFF6F1;
	box-shadow: 4rpx 4rpx 0 rgba(34, 31, 29, 0.12);
	transform: scale(1.01);
}
.amount-item.popular {
	border-color: rgba(224, 90, 54, 0.45);
}

/* ===== 支付方式 ===== */
.pay-list {
	background: #FFF;
	border-radius: 24rpx;
	overflow: hidden;
}
.pay-item {
	display: flex;
	align-items: center;
	padding: 28rpx 24rpx;
	border-bottom: 1rpx solid #F0E6D8;
	&:last-child { border-bottom: none; }
	.pay-icon { width: 48rpx; height: 48rpx; margin-right: 16rpx; }
	.pay-name { flex: 1; font-size: 28rpx; color: #5C4B3A; }
	.pay-check {
		width: 40rpx;
		height: 40rpx;
		border-radius: 50%;
		border: 2rpx solid #DDD;
		display: flex;
		align-items: center;
		justify-content: center;
		transition: all 0.2s;
	}
	.check-icon { color: #FFF; font-size: 24rpx; font-weight: bold; }
	.pay-soon {
		background: #F5F5F5;
		color: #A09080;
		font-size: 20rpx;
		padding: 6rpx 16rpx;
		border-radius: 10rpx;
	}
}
.pay-item.disabled { opacity: 0.5; }
.pay-item.active .pay-check { background: #E05A36; border-color: #E05A36; }

/* ===== 使用规则 ===== */
.rules-section {
	margin: 0 24rpx 32rpx;
	padding: 24rpx 28rpx;
	background: #FFFCF7;
	border-radius: 20rpx;
	border: 1rpx solid #EAE3DA;
	.rules-title {
		font-size: 26rpx;
		font-weight: bold;
		color: #332D28;
		display: block;
		margin-bottom: 12rpx;
	}
	.rules-list {
		display: flex;
		flex-direction: column;
		gap: 8rpx;
	}
	.rule-item {
		font-size: 23rpx;
		color: #7A6C5F;
		line-height: 1.55;
	}
}

/* ===== 底部 ===== */
.bottom-area {
	padding: 24rpx 28rpx;
	position: fixed;
	bottom: 0;
	left: 0;
	right: 0;
	background: linear-gradient(to top, #F8F6F2 84%, transparent);
	padding-top: 36rpx;
	padding-bottom: calc(24rpx + env(safe-area-inset-bottom));
}
.selected-detail {
	background: #FFF;
	border-radius: 20rpx;
	padding: 20rpx 26rpx;
	margin-bottom: 18rpx;
	box-shadow: 0 4rpx 16rpx rgba(51, 45, 40, 0.06);
	border: 1rpx solid #EAE3DA;
	.detail-row {
		display: flex;
		justify-content: space-between;
		align-items: center;
		padding: 8rpx 0;
		.detail-label { font-size: 25rpx; color: #8B8178; }
		.detail-value { font-size: 27rpx; color: #332D28; font-weight: bold; }
		.detail-value.highlight { color: #E05A36; }
	}
	.selected-tip {
		display: block;
		margin-top: 12rpx;
		padding-top: 14rpx;
		border-top: 1rpx dashed #EAE3DA;
		font-size: 23rpx;
		line-height: 1.45;
		color: #7A6C5F;
	}
}
.submit-btn {
	background: #E05A36;
	border: 2rpx solid #221F1D;
	border-radius: 18rpx;
	padding: 26rpx;
	text-align: center;
	box-shadow: 0 6rpx 0 rgba(34, 31, 29, 0.16);
	transition: transform 0.1s;
	&:active { transform: translateY(2rpx); }
	.btn-text { color: #FFF; font-size: 30rpx; font-weight: bold; }
}
.submit-btn.disabled {
	opacity: 0.72;
}
.terms {
	text-align: center;
	font-size: 22rpx;
	color: #8B8178;
	margin-top: 16rpx;
	.terms-link { color: #E05A36; }
}
</style>
