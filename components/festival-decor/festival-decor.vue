<template>
	<view class="festival-decor" v-if="isNewYear">
		<!-- 首页完整版：手绘潮玩灯笼挂饰 + 新年可点击氛围横幅 -->
		<view class="ny-banner-wrap" v-if="variant === 'banner'">
			<view class="ny-garland" aria-hidden="true">
				<view class="ny-cord"></view>
				<text class="ny-spark left">✦</text>
				<text class="ny-spark right">✦</text>
				<view class="ny-lantern-row">
					<view class="ny-lantern l1">
						<view class="ny-cap"></view>
						<view class="ny-body"><text class="ny-char">2</text></view>
						<view class="ny-tassel"></view>
					</view>
					<view class="ny-lantern l2">
						<view class="ny-cap"></view>
						<view class="ny-body"><text class="ny-char">0</text></view>
						<view class="ny-tassel"></view>
					</view>
					<view class="ny-lantern l3">
						<view class="ny-cap"></view>
						<view class="ny-body"><text class="ny-char">2</text></view>
						<view class="ny-tassel"></view>
					</view>
					<view class="ny-lantern l4">
						<view class="ny-cap"></view>
						<view class="ny-body"><text class="ny-char">7</text></view>
						<view class="ny-tassel"></view>
					</view>
				</view>
			</view>

			<view class="ny-ribbon" hover-class="ny-ribbon-pressed" @tap="onActionTap">
				<view class="ny-ribbon-left">
					<text class="ny-ribbon-badge">{{ badgeText }}</text>
					<text class="ny-ribbon-text">{{ greetingText }}</text>
				</view>
				<text class="ny-ribbon-cta" v-if="ctaText">{{ ctaText }}</text>
			</view>
		</view>

		<!-- 其余 Tab 页轻量顶栏挂饰（不占位、不挡交互） -->
		<view class="ny-header-strip" v-else aria-hidden="true">
			<view class="ny-gold-line"></view>
			<view class="ny-corner-left">
				<view class="ny-mini-lantern"><text class="ny-mini-char">福</text></view>
				<text class="ny-mini-spark">✦</text>
			</view>
			<view class="ny-corner-right">
				<text class="ny-mini-spark">✧</text>
				<view class="ny-mini-lantern gold"><text class="ny-mini-char">27</text></view>
			</view>
		</view>
	</view>
</template>

<script>
export default {
	name: 'FestivalDecor',
	props: {
		theme: {
			type: Object,
			default: function() { return null; },
		},
		variant: {
			type: String,
			default: 'header',
		},
	},
	computed: {
		isNewYear() {
			return !!(this.theme && this.theme.key === 'new_year');
		},
		badgeText() {
			return (this.theme && this.theme.badge) || '2027 新年限定';
		},
		greetingText() {
			return (this.theme && this.theme.greeting) || '2027 元旦快乐 · 跨年开黑不打烊';
		},
		ctaText() {
			return (this.theme && this.theme.ctaText) || '约新年局 ›';
		},
	},
	methods: {
		onActionTap() {
			this.$emit('action');
		},
	},
};
</script>

<style lang="scss" scoped>
.festival-decor {
	width: 100%;
	box-sizing: border-box;
}

/* 首页完整新年横幅 + 手绘红金灯笼挂饰 */
.ny-banner-wrap {
	position: relative;
	padding: 0 24rpx 14rpx;
	background: linear-gradient(180deg, #C82829 0%, #D63932 46%, rgba(255, 248, 243, 0) 100%);
}

.ny-garland {
	position: relative;
	height: 78rpx;
	display: flex;
	align-items: flex-start;
	justify-content: center;
	pointer-events: none;
	overflow: visible;
}

.ny-cord {
	position: absolute;
	top: 10rpx;
	left: 24rpx;
	right: 24rpx;
	height: 4rpx;
	border-radius: 999rpx;
	background: linear-gradient(90deg, rgba(243, 196, 90, 0.25) 0%, #F7D37A 50%, rgba(243, 196, 90, 0.25) 100%);
}

.ny-spark {
	position: absolute;
	top: 18rpx;
	font-size: 22rpx;
	color: #FFE49E;
	opacity: 0.92;
}
.ny-spark.left { left: 14rpx; }
.ny-spark.right { right: 14rpx; }

.ny-lantern-row {
	display: flex;
	align-items: flex-start;
	justify-content: center;
	gap: 44rpx;
	padding-top: 8rpx;
	position: relative;
	z-index: 2;
}

.ny-lantern {
	display: flex;
	flex-direction: column;
	align-items: center;
	transform-origin: top center;
	animation: nySway 3.6s ease-in-out infinite;
}
.ny-lantern.l2 { animation-delay: 0.45s; }
.ny-lantern.l3 { animation-delay: 0.9s; }
.ny-lantern.l4 { animation-delay: 1.35s; }

.ny-cap {
	width: 18rpx;
	height: 6rpx;
	border-radius: 4rpx;
	background: #F4C457;
	border: 1rpx solid #7A1418;
}

.ny-body {
	width: 44rpx;
	height: 40rpx;
	border-radius: 18rpx;
	background: linear-gradient(145deg, #E83B35 0%, #B81A22 100%);
	border: 2rpx solid #F4C457;
	box-shadow: 0 4rpx 10rpx rgba(122, 20, 24, 0.28);
	display: flex;
	align-items: center;
	justify-content: center;
}

.ny-char {
	font-size: 22rpx;
	font-weight: 900;
	color: #FFF3C4;
	line-height: 1;
}

.ny-tassel {
	width: 4rpx;
	height: 14rpx;
	margin-top: 2rpx;
	border-radius: 999rpx;
	background: linear-gradient(180deg, #F4C457 0%, #D98B26 100%);
}

.ny-ribbon {
	margin-top: 6rpx;
	padding: 16rpx 20rpx;
	border-radius: 20rpx;
	background: linear-gradient(135deg, #FFFDF8 0%, #FFF2E6 100%);
	border: 2rpx solid #221F1D;
	box-shadow: 4rpx 4rpx 0 rgba(169, 27, 34, 0.22);
	display: flex;
	align-items: center;
	justify-content: space-between;
	gap: 14rpx;
}

.ny-ribbon-pressed {
	transform: translate(2rpx, 2rpx);
	box-shadow: 2rpx 2rpx 0 rgba(169, 27, 34, 0.22);
}

.ny-ribbon-left {
	flex: 1;
	min-width: 0;
	display: flex;
	align-items: center;
	gap: 12rpx;
}

.ny-ribbon-badge {
	flex-shrink: 0;
	padding: 4rpx 12rpx;
	border-radius: 999rpx;
	background: #C82829;
	color: #FFF4CF;
	font-size: 20rpx;
	font-weight: 800;
	line-height: 1.35;
}

.ny-ribbon-text {
	flex: 1;
	min-width: 0;
	font-size: 23rpx;
	font-weight: 700;
	color: #3D1A18;
	line-height: 1.35;
	overflow: hidden;
	text-overflow: ellipsis;
	white-space: nowrap;
}

.ny-ribbon-cta {
	flex-shrink: 0;
	padding: 6rpx 16rpx;
	border-radius: 999rpx;
	background: #F7D37A;
	border: 2rpx solid #221F1D;
	color: #221F1D;
	font-size: 21rpx;
	font-weight: 800;
	line-height: 1.3;
}

/* 其余 Tab 页轻量顶栏挂饰 */
.ny-header-strip {
	position: relative;
	height: 44rpx;
	width: 100%;
	pointer-events: none;
	overflow: hidden;
	background: linear-gradient(180deg, rgba(200, 40, 41, 0.14) 0%, rgba(255, 248, 243, 0) 100%);
}

.ny-gold-line {
	position: absolute;
	top: 0;
	left: 0;
	right: 0;
	height: 4rpx;
	background: linear-gradient(90deg, #C82829 0%, #F4C457 50%, #C82829 100%);
}

.ny-corner-left,
.ny-corner-right {
	position: absolute;
	top: 4rpx;
	display: flex;
	align-items: center;
	gap: 8rpx;
}
.ny-corner-left { left: 22rpx; }
.ny-corner-right { right: 22rpx; }

.ny-mini-lantern {
	padding: 2rpx 10rpx;
	border-radius: 0 0 12rpx 12rpx;
	background: #C82829;
	border: 1rpx solid #F4C457;
	border-top: none;
}

.ny-mini-lantern.gold {
	background: #F4C457;
	border-color: #B81A22;
}

.ny-mini-lantern.gold .ny-mini-char {
	color: #7A1418;
}

.ny-mini-char {
	font-size: 18rpx;
	font-weight: 800;
	color: #FFF4CF;
	line-height: 1.4;
}

.ny-mini-spark {
	font-size: 18rpx;
	color: #D48C28;
}

@keyframes nySway {
	0%, 100% { transform: rotate(-2.5deg); }
	50% { transform: rotate(2.5deg); }
}
</style>
