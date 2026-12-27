<template>
	<view class="festival-decor" v-if="isNewYear">
		<!-- 首页全屏飘彩带 + 金箔星芒（纯 CSS 轻量动画，不阻挡任何点击与滑动） -->
		<view class="ny-confetti-layer" v-if="variant === 'banner'" aria-hidden="true">
			<view class="ny-piece ribbon red p1"></view>
			<view class="ny-piece curl gold p2"></view>
			<view class="ny-piece ribbon mint p3"></view>
			<view class="ny-piece dot coral p4"></view>
			<view class="ny-piece ribbon gold p5"></view>
			<view class="ny-piece curl red p6"></view>
			<view class="ny-piece star p7">✦</view>
			<view class="ny-piece ribbon pink p8"></view>
			<view class="ny-piece ribbon gold p9"></view>
			<view class="ny-piece curl mint p10"></view>
			<view class="ny-piece dot red p11"></view>
			<view class="ny-piece ribbon coral p12"></view>
			<view class="ny-piece star p13">✧</view>
			<view class="ny-piece curl gold p14"></view>
			<view class="ny-piece ribbon red p15"></view>
			<view class="ny-piece dot gold p16"></view>
		</view>

		<!-- 首页完整版：2027 羊年对称五灯挂饰 + 手绘萌羊贺岁横幅 -->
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
					<view class="ny-lantern l3 hero-sheep-lantern">
						<view class="ny-cap"></view>
						<view class="ny-body gold"><text class="ny-char gold">羊</text></view>
						<view class="ny-tassel"></view>
					</view>
					<view class="ny-lantern l4">
						<view class="ny-cap"></view>
						<view class="ny-body"><text class="ny-char">2</text></view>
						<view class="ny-tassel"></view>
					</view>
					<view class="ny-lantern l5">
						<view class="ny-cap"></view>
						<view class="ny-body"><text class="ny-char">7</text></view>
						<view class="ny-tassel"></view>
					</view>
				</view>
			</view>

			<view class="ny-sheep-card" hover-class="ny-sheep-card-pressed" @tap="onActionTap">
				<view class="ny-sheep-avatar-wrap">
					<image class="ny-sheep-avatar" src="/static/festival-sheep-2027.jpg" mode="aspectFill" />
					<text class="ny-sheep-star">✦</text>
				</view>
				<view class="ny-sheep-copy">
					<view class="ny-sheep-tags">
						<text class="ny-ribbon-badge">{{ badgeText }}</text>
						<text class="ny-sub-chip">喜气洋洋</text>
					</view>
					<text class="ny-ribbon-text">{{ greetingText }}</text>
				</view>
				<text class="ny-ribbon-cta" v-if="ctaText">{{ ctaText }}</text>
			</view>
		</view>

		<!-- 其余 Tab 页轻量顶栏挂饰（羊年迷你双灯 + 丝带金边，不占位不挡交互） -->
		<view class="ny-header-strip" v-else aria-hidden="true">
			<view class="ny-gold-line"></view>
			<view class="ny-corner-left">
				<view class="ny-mini-lantern"><text class="ny-mini-char">羊年</text></view>
				<text class="ny-mini-spark">✦</text>
			</view>
			<text class="ny-strip-center">🐑 喜气洋洋 · 2027 羊年大吉</text>
			<view class="ny-corner-right">
				<text class="ny-mini-spark">✧</text>
				<view class="ny-mini-lantern gold"><text class="ny-mini-char">2027</text></view>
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
			return (this.theme && this.theme.badge) || '2027 羊年限定';
		},
		greetingText() {
			return (this.theme && this.theme.greeting) || '2027 羊年大吉 · 喜气洋洋来开黑';
		},
		ctaText() {
			return (this.theme && this.theme.ctaText) || '约羊年局 ›';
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

/* ===== 首页全屏飘彩带 + 卷丝带 + 星芒 ===== */
.ny-confetti-layer {
	position: fixed;
	top: 0;
	left: 0;
	right: 0;
	bottom: 0;
	pointer-events: none;
	z-index: 20;
	overflow: hidden;
}

.ny-piece {
	position: absolute;
	top: -60rpx;
	opacity: 0;
	will-change: transform, opacity;
}

/* 长飘彩带条 */
.ny-piece.ribbon {
	width: 12rpx;
	height: 40rpx;
	border-radius: 10rpx 2rpx 10rpx 2rpx;
}

/* 弯卷丝带弧 */
.ny-piece.curl {
	width: 24rpx;
	height: 24rpx;
	border-radius: 50%;
	border: 5rpx solid transparent;
	background: transparent;
}

/* 菱形彩纸屑 */
.ny-piece.dot {
	width: 14rpx;
	height: 14rpx;
	border-radius: 4rpx;
}

/* 金色星芒 */
.ny-piece.star {
	font-size: 22rpx;
	font-weight: 700;
	color: #F2B94B;
	text-shadow: 0 2rpx 6rpx rgba(200, 40, 41, 0.22);
}

.ny-piece.ribbon.red,
.ny-piece.dot.red { background: linear-gradient(160deg, #F04842 0%, #C82829 100%); }
.ny-piece.ribbon.gold,
.ny-piece.dot.gold { background: linear-gradient(160deg, #FFE49E 0%, #E8AC30 100%); }
.ny-piece.ribbon.mint { background: linear-gradient(160deg, #52C9AB 0%, #2D8A74 100%); }
.ny-piece.ribbon.pink { background: linear-gradient(160deg, #FFA5B8 0%, #EC6A87 100%); }
.ny-piece.ribbon.coral,
.ny-piece.dot.coral { background: linear-gradient(160deg, #FF9966 0%, #E05A36 100%); }

.ny-piece.curl.gold { border-top-color: #F4C457; border-right-color: #E8AC30; }
.ny-piece.curl.red { border-top-color: #E63946; border-left-color: #C82829; }
.ny-piece.curl.mint { border-bottom-color: #3BB296; border-right-color: #2D8A74; }

/* 错落位置、速度与负延迟（进入首页瞬间即有彩带在空中飘落） */
.p1  { left: 4%;  animation: nyFallR 8.6s linear -1.2s infinite; }
.p2  { left: 11%; animation: nyFallL 10.2s linear -5.4s infinite; }
.p3  { left: 18%; animation: nyFallR 9.4s linear -3.1s infinite; }
.p4  { left: 25%; animation: nyFallL 7.8s linear -6.2s infinite; }
.p5  { left: 32%; animation: nyFallR 11.0s linear -2.0s infinite; }
.p6  { left: 40%; animation: nyFallL 8.9s linear -7.5s infinite; }
.p7  { left: 47%; animation: nyFallR 10.6s linear -4.3s infinite; }
.p8  { left: 54%; animation: nyFallL 9.2s linear -0.8s infinite; }
.p9  { left: 62%; animation: nyFallR 8.4s linear -5.9s infinite; }
.p10 { left: 69%; animation: nyFallL 11.4s linear -2.7s infinite; }
.p11 { left: 75%; animation: nyFallR 7.6s linear -4.8s infinite; }
.p12 { left: 82%; animation: nyFallL 9.8s linear -1.6s infinite; }
.p13 { left: 87%; animation: nyFallR 10.8s linear -6.9s infinite; }
.p14 { left: 92%; animation: nyFallL 8.8s linear -3.6s infinite; }
.p15 { left: 15%; animation: nyFallL 12.2s linear -9.1s infinite; }
.p16 { left: 78%; animation: nyFallR 11.8s linear -8.2s infinite; }

@keyframes nyFallR {
	0%   { transform: translate3d(0, -6vh, 0) rotate(0deg); opacity: 0; }
	8%   { opacity: 0.74; }
	35%  { transform: translate3d(38rpx, 34vh, 0) rotate(160deg); opacity: 0.72; }
	68%  { transform: translate3d(-24rpx, 70vh, 0) rotate(320deg); opacity: 0.64; }
	90%  { opacity: 0.4; }
	100% { transform: translate3d(30rpx, 108vh, 0) rotate(480deg); opacity: 0; }
}

@keyframes nyFallL {
	0%   { transform: translate3d(0, -6vh, 0) rotate(0deg); opacity: 0; }
	8%   { opacity: 0.72; }
	38%  { transform: translate3d(-40rpx, 36vh, 0) rotate(-170deg); opacity: 0.7; }
	70%  { transform: translate3d(26rpx, 72vh, 0) rotate(-340deg); opacity: 0.62; }
	90%  { opacity: 0.38; }
	100% { transform: translate3d(-28rpx, 108vh, 0) rotate(-500deg); opacity: 0; }
}

/* ===== 首页完整 2027 羊年横幅 + 五灯挂饰 ===== */
.ny-banner-wrap {
	position: relative;
	z-index: 4;
	padding: 0 24rpx 14rpx;
	background: linear-gradient(180deg, #C82829 0%, #D63932 52%, rgba(255, 247, 240, 0) 100%);
}

.ny-garland {
	position: relative;
	height: 86rpx;
	display: flex;
	align-items: flex-start;
	justify-content: center;
	pointer-events: none;
	overflow: visible;
}

.ny-cord {
	position: absolute;
	top: 10rpx;
	left: 20rpx;
	right: 20rpx;
	height: 4rpx;
	border-radius: 999rpx;
	background: linear-gradient(90deg, rgba(243, 196, 90, 0.28) 0%, #F7D37A 50%, rgba(243, 196, 90, 0.28) 100%);
}

.ny-spark {
	position: absolute;
	top: 18rpx;
	font-size: 22rpx;
	color: #FFE49E;
	opacity: 0.94;
}
.ny-spark.left { left: 10rpx; }
.ny-spark.right { right: 10rpx; }

.ny-lantern-row {
	display: flex;
	align-items: flex-start;
	justify-content: center;
	gap: 30rpx;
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
.ny-lantern.l2 { animation-delay: 0.35s; }
.ny-lantern.l3 { animation-delay: 0.7s; }
.ny-lantern.l4 { animation-delay: 1.05s; }
.ny-lantern.l5 { animation-delay: 1.4s; }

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

.ny-body.gold {
	width: 52rpx;
	height: 46rpx;
	border-radius: 20rpx;
	background: linear-gradient(145deg, #FFF1B8 0%, #F4C457 55%, #E39F28 100%);
	border-color: #FFF7D6;
	box-shadow: 0 6rpx 14rpx rgba(122, 20, 24, 0.36);
}

.ny-char {
	font-size: 22rpx;
	font-weight: 900;
	color: #FFF3C4;
	line-height: 1;
}

.ny-char.gold {
	font-size: 25rpx;
	color: #9A161D;
}

.ny-tassel {
	width: 4rpx;
	height: 14rpx;
	margin-top: 2rpx;
	border-radius: 999rpx;
	background: linear-gradient(180deg, #F4C457 0%, #D98B26 100%);
}

/* 2027 羊年萌羊贺岁横幅卡 */
.ny-sheep-card {
	margin-top: 6rpx;
	padding: 14rpx 18rpx 14rpx 14rpx;
	border-radius: 22rpx;
	background: linear-gradient(135deg, #FFFDF8 0%, #FFF4E8 100%);
	border: 2rpx solid #221F1D;
	box-shadow: 4rpx 4rpx 0 rgba(169, 27, 34, 0.24);
	display: flex;
	align-items: center;
	gap: 14rpx;
}

.ny-sheep-card-pressed {
	transform: translate(2rpx, 2rpx);
	box-shadow: 2rpx 2rpx 0 rgba(169, 27, 34, 0.24);
}

.ny-sheep-avatar-wrap {
	position: relative;
	width: 92rpx;
	height: 92rpx;
	flex-shrink: 0;
	animation: nySheepBob 2.8s ease-in-out infinite;
}

.ny-sheep-avatar {
	width: 92rpx;
	height: 92rpx;
	border-radius: 20rpx;
	border: 2rpx solid #221F1D;
	background: #FFF6EA;
	box-shadow: 0 4rpx 10rpx rgba(169, 27, 34, 0.14);
}

.ny-sheep-star {
	position: absolute;
	top: -8rpx;
	right: -8rpx;
	width: 26rpx;
	height: 26rpx;
	border-radius: 50%;
	background: #F4C457;
	border: 2rpx solid #221F1D;
	color: #9A161D;
	font-size: 16rpx;
	font-weight: 900;
	display: flex;
	align-items: center;
	justify-content: center;
	line-height: 1;
}

.ny-sheep-copy {
	flex: 1;
	min-width: 0;
	display: flex;
	flex-direction: column;
	gap: 6rpx;
}

.ny-sheep-tags {
	display: flex;
	align-items: center;
	flex-wrap: wrap;
	gap: 8rpx;
}

.ny-ribbon-badge {
	padding: 3rpx 12rpx;
	border-radius: 999rpx;
	background: #C82829;
	color: #FFF4CF;
	font-size: 19rpx;
	font-weight: 800;
	line-height: 1.35;
}

.ny-sub-chip {
	padding: 2rpx 10rpx;
	border-radius: 999rpx;
	background: #FFF4D4;
	border: 1rpx solid #E7B24B;
	color: #945112;
	font-size: 18rpx;
	font-weight: 700;
	line-height: 1.35;
}

.ny-ribbon-text {
	font-size: 23rpx;
	font-weight: 800;
	color: #3D1A18;
	line-height: 1.35;
	display: -webkit-box;
	-webkit-line-clamp: 2;
	-webkit-box-orient: vertical;
	overflow: hidden;
}

.ny-ribbon-cta {
	flex-shrink: 0;
	padding: 8rpx 16rpx;
	border-radius: 999rpx;
	background: linear-gradient(135deg, #FCE08B 0%, #F4C457 100%);
	border: 2rpx solid #221F1D;
	box-shadow: 0 3rpx 0 rgba(34, 31, 29, 0.16);
	color: #221F1D;
	font-size: 21rpx;
	font-weight: 800;
	line-height: 1.3;
	white-space: nowrap;
}

/* ===== 其余 Tab 页轻量顶栏挂饰 ===== */
.ny-header-strip {
	position: relative;
	height: 48rpx;
	width: 100%;
	pointer-events: none;
	overflow: hidden;
	display: flex;
	align-items: center;
	justify-content: center;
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

.ny-strip-center {
	font-size: 19rpx;
	font-weight: 700;
	color: #A8352E;
	letter-spacing: 1rpx;
	opacity: 0.88;
}

.ny-corner-left,
.ny-corner-right {
	position: absolute;
	top: 4rpx;
	display: flex;
	align-items: center;
	gap: 6rpx;
}
.ny-corner-left { left: 20rpx; }
.ny-corner-right { right: 20rpx; }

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

@keyframes nySheepBob {
	0%, 100% { transform: translateY(0); }
	50% { transform: translateY(-4rpx); }
}
</style>
