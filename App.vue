<script>
	/**
	 * vuex管理登陆状态，具体可以参考官方登陆模板示例
	 */
	import {
		mapActions,
		mapState,
	} from 'vuex';
	import AUTH from './utils/auth.js';
	import THEME from './utils/theme.js';
	export default {
		methods: {
			...mapActions(['loginAndRegister', 'getConstanceInfo', 'getUserInfo']),
			trackMarketingEvent(event, options, extra) {
				try {
					var PLATFORM = require('./common/platform.js');
					var query = PLATFORM.getLaunchQuery(options || {});
					var payload = {
						event: event,
						platform: PLATFORM.getPlatform(),
						page_path: (options && options.path) || '',
						scene: options && options.scene ? String(options.scene) : '',
						source: query.source || query.utm_source || query.from || '',
						share_type: query.share_type || '',
						has_invite: !!query.invite_code,
						has_transfer: !!(query.transfer_token || query.ticket_transfer_token)
					};
					extra = extra || {};
					var delay = extra._delay_ms || 1500;
					delete extra._delay_ms;
					Object.keys(extra).forEach(function(key) {
						payload[key] = extra[key];
					});
					setTimeout(function() {
						AUTH.trackEvent(payload).catch(function() {});
					}, delay);
				} catch (e) {}
			},
			handleSharedTicketLaunch(options) {
				try {
					var PLATFORM = require('./common/platform.js');
					var query = PLATFORM.getLaunchQuery(options || {});
					var transferToken = query.transfer_token || query.ticket_transfer_token || '';
					if (!transferToken) return false;

					var path = options && options.path || '';
					if (path.indexOf('pages/ticket/receive') >= 0) return true;

					var now = Date.now();
					if (this._lastTicketTransferToken === transferToken && now - (this._lastTicketTransferAt || 0) < 1500) {
						return true;
					}
					this._lastTicketTransferToken = transferToken;
					this._lastTicketTransferAt = now;

					var url = PLATFORM.buildPagePath('/pages/ticket/receive', {
						transfer_token: transferToken,
						message: query.message || ''
					});
					setTimeout(function() {
						uni.navigateTo({
							url: url,
							fail: function() {
								uni.redirectTo({ url: url });
							}
						});
					}, 500);
					return true;
				} catch (e) {
					console.log('处理门票转赠分享失败', e);
				}
				return false;
			},
			handleOrderQrLaunch(options) {
				try {
					var PLATFORM = require('./common/platform.js');
					var launchQuery = PLATFORM.getLaunchQuery(options || {});
					var orderSn = launchQuery.order_sn || '';
					if (!orderSn) return false;
					var path = (options && options.path) || '';
					if (path.indexOf('pages/order/payment') >= 0) return true;
					var now = Date.now();
					if (this._lastOrderQrSn === orderSn && now - (this._lastOrderQrAt || 0) < 1500) {
						return true;
					}
					this._lastOrderQrSn = orderSn;
					this._lastOrderQrAt = now;
					var url = '/pages/order/payment?parent_sn=' + encodeURIComponent(orderSn);
					setTimeout(function() {
						uni.navigateTo({
							url: url,
							fail: function() {
								uni.redirectTo({ url: url });
							}
						});
					}, 500);
					return true;
				} catch (e) {
					console.log('解析扫码场景失败', e);
				}
				return false;
			}
		},
		computed:{
			...mapState(['hasLogin'])
		},
			onLaunch: function(options) {
				// 微信审核要求：打开小程序不强制登录，让用户先浏览
				// 配置是公开数据，先独立加载；登录态等 token 验证成功后再恢复
				this._launchedAt = Date.now();
				var self = this;
				if (AUTH && typeof AUTH.setUnauthorizedHandler === 'function') {
					AUTH.setUnauthorizedHandler(function(info) {
						var currentToken = self.$store && self.$store.state && self.$store.state.token;
						if (info && info.token && currentToken && info.token === currentToken) {
							self.$store.commit('logout');
						}
					});
				}
				var platform = 'weixin';
				// #ifdef MP-TOUTIAO
				platform = 'toutiao';
				// #endif
				if (typeof THEME !== 'undefined' && THEME && typeof THEME.applyChromeTheme === 'function') {
					THEME.applyChromeTheme(this.$store && this.$store.state && this.$store.state.siteTheme);
				}
				this.getConstanceInfo().catch(function() {});
				try {
					var token = uni.getStorageSync('token');
					if (token) {
						this.$store.commit('setToken', token);
						this.getUserInfo(true).then(() => {
							this.$store.commit('login', platform);
						}).catch(() => {
							// token 已过期，静默清除登录态
							this.$store.commit('logout');
						});
					}
				} catch (e) {
					console.log('恢复登录态失败', e);
				}
				this.handleSharedTicketLaunch(options);
				this.handleOrderQrLaunch(options);
				this.trackMarketingEvent('launch', options, { platform: platform, _delay_ms: 2000 });
			},
		onShow: function(options) {
			if (typeof THEME !== 'undefined' && THEME && typeof THEME.applyChromeTheme === 'function') {
				THEME.applyChromeTheme(this.$store && this.$store.state && this.$store.state.siteTheme);
			}
			this.getConstanceInfo().catch(function() {});
			this.handleSharedTicketLaunch(options);
			this.handleOrderQrLaunch(options);
			var now = Date.now();
			if (now - (this._launchedAt || 0) > 3000 && now - (this._lastAppShowTrackAt || 0) > 30000) {
				this._lastAppShowTrackAt = now;
				this.trackMarketingEvent('app_show', options || {}, { _delay_ms: 2000 });
			}
		},
		onHide: function() {
		},
	}
</script>

<style lang='scss'>
	/*
		全局公共样式和字体图标
	*/
	@font-face {
		font-family: yticon;
		font-weight: normal;
		font-style: normal;
		src: url('https://at.alicdn.com/t/font_1078604_w4kpxh0rafi.ttf') format('truetype');
	}
	@import './static/weui.css';
	.hide{display: none !important;}
	.disable{background-color: #ccc !important;color: #fff;}
	.maskLayer{width:100%;height: 100vh; position: fixed;top:0;z-index:9;background: rgba(1, 1, 1,.4);-webkit-animation: spin-opacity .2s linear ;animation: spin-opacity .5s linear;}
	/*带输入的弹窗*/
	.m-content{background-color: #fff;width: 80%;height: 20%;position:absolute;left:10%;top:30%;z-index: 999;border-radius: 5px;}
	.m-content .input-box{margin: 20rpx 0 0 20rpx;}
	.m-content input{text-align: center;}
	.op-bar{width: 100%;position: absolute;bottom: 0; display: flex;border-top:1px solid #ececec;}
	.op-bar view{width: 50%;text-align: center;padding: 25rpx 0;font-size: 30rpx;}
	.m-content .cancel{color:#999;border-right:1px solid #ececec;}
	.m-content .yes{color:#44B549;}
	.yticon {
		font-family: "yticon" !important;
		font-size: 16px;
		font-style: normal;
		-webkit-font-smoothing: antialiased;
		-moz-osx-font-smoothing: grayscale;
	}

	.icon-yiguoqi1:before {
		content: "\e700";
	}

	.icon-iconfontshanchu1:before {
		content: "\e619";
	}

	.icon-iconfontweixin:before {
		content: "\e611";
	}

	.icon-alipay:before {
		content: "\e636";
	}

	.icon-shang:before {
		content: "\e624";
	}

	.icon-shouye:before {
		content: "\e626";
	}

	.icon-shanchu4:before {
		content: "\e622";
	}

	.icon-xiaoxi:before {
		content: "\e618";
	}

	.icon-jiantour-copy:before {
		content: "\e600";
	}

	.icon-fenxiang2:before {
		content: "\e61e";
	}

	.icon-pingjia:before {
		content: "\e67b";
	}

	.icon-daifukuan:before {
		content: "\e68f";
	}

	.icon-pinglun-copy:before {
		content: "\e612";
	}

	.icon-dianhua-copy:before {
		content: "\e621";
	}

	.icon-shoucang:before {
		content: "\e645";
	}

	.icon-xuanzhong2:before {
		content: "\e62f";
	}

	.icon-gouwuche_:before {
		content: "\e630";
	}

	.icon-icon-test:before {
		content: "\e60c";
	}

	.icon-icon-test1:before {
		content: "\e632";
	}

	.icon-bianji:before {
		content: "\e646";
	}

	.icon-jiazailoading-A:before {
		content: "\e8fc";
	}

	.icon-zuoshang:before {
		content: "\e613";
	}

	.icon-jia2:before {
		content: "\e60a";
	}

	.icon-huifu:before {
		content: "\e68b";
	}

	.icon-sousuo:before {
		content: "\e7ce";
	}

	.icon-arrow-fine-up:before {
		content: "\e601";
	}

	.icon-hot:before {
		content: "\e60e";
	}

	.icon-lishijilu:before {
		content: "\e6b9";
	}

	.icon-zhengxinchaxun-zhifubaoceping-:before {
		content: "\e616";
	}

	.icon-naozhong:before {
		content: "\e64a";
	}

	.icon-xiatubiao--copy:before {
		content: "\e608";
	}

	.icon-shoucang_xuanzhongzhuangtai:before {
		content: "\e6a9";
	}

	.icon-jia1:before {
		content: "\e61c";
	}

	.icon-bangzhu1:before {
		content: "\e63d";
	}

	.icon-arrow-left-bottom:before {
		content: "\e602";
	}

	.icon-arrow-right-bottom:before {
		content: "\e603";
	}

	.icon-arrow-left-top:before {
		content: "\e604";
	}

	.icon-icon--:before {
		content: "\e744";
	}

	.icon-zuojiantou-up:before {
		content: "\e605";
	}

	.icon-xia:before {
		content: "\e62d";
	}

	.icon--jianhao:before {
		content: "\e60b";
	}

	.icon-weixinzhifu:before {
		content: "\e61a";
	}

	.icon-comment:before {
		content: "\e64f";
	}

	.icon-weixin:before {
		content: "\e61f";
	}

	.icon-fenlei1:before {
		content: "\e620";
	}

	.icon-erjiye-yucunkuan:before {
		content: "\e623";
	}

	.icon-Group-:before {
		content: "\e688";
	}

	.icon-you:before {
		content: "\e606";
	}

	.icon-forward:before {
		content: "\e607";
	}

	.icon-tuijian:before {
		content: "\e610";
	}

	.icon-bangzhu:before {
		content: "\e679";
	}

	.icon-share:before {
		content: "\e656";
	}

	.icon-yiguoqi:before {
		content: "\e997";
	}

	.icon-shezhi1:before {
		content: "\e61d";
	}

	.icon-fork:before {
		content: "\e61b";
	}

	.icon-kafei:before {
		content: "\e66a";
	}

	.icon-iLinkapp-:before {
		content: "\e654";
	}

	.icon-saomiao:before {
		content: "\e60d";
	}

	.icon-shezhi:before {
		content: "\e60f";
	}

	.icon-shouhoutuikuan:before {
		content: "\e631";
	}

	.icon-gouwuche:before {
		content: "\e609";
	}

	.icon-dizhi:before {
		content: "\e614";
	}

	.icon-fenlei:before {
		content: "\e706";
	}

	.icon-xingxing:before {
		content: "\e70b";
	}

	.icon-tuandui:before {
		content: "\e633";
	}

	.icon-zuanshi:before {
		content: "\e615";
	}

	.icon-zuo:before {
		content: "\e63c";
	}

	.icon-shoucang2:before {
		content: "\e62e";
	}

	.icon-shouhuodizhi:before {
		content: "\e712";
	}

	.icon-yishouhuo:before {
		content: "\e71a";
	}

	.icon-dianzan-ash:before {
		content: "\e617";
	}





	view,
	scroll-view,
	swiper,
	swiper-item,
	cover-view,
	cover-image,
	icon,
	text,
	rich-text,
	progress,
	button,
	checkbox,
	form,
	input,
	label,
	radio,
	slider,
	switch,
	textarea,
	navigator,
	audio,
	camera,
	image,
	video {
		box-sizing: border-box;
	}
	/* 骨架屏替代方案 */
	.Skeleton {
		background: #f3f3f3;
		padding: 20upx 0;
		border-radius: 8upx;
	}

	/* 图片载入替代方案 */
	.image-wrapper {
		font-size: 0;
		background: #f3f3f3;
		border-radius: 4px;

		image {
			width: 100%;
			height: 100%;
			transition: .6s;
			opacity: 0;

			&.loaded {
				opacity: 1;
			}
		}
	}

	.clamp {
		overflow: hidden;
		text-overflow: ellipsis;
		white-space: nowrap;
		display: block;
	}

	.common-hover {
		background: #f5f5f5;
	}

	/*边框*/
	.b-b:after,
	.b-t:after {
		position: absolute;
		z-index: 3;
		left: 0;
		right: 0;
		height: 0;
		content: '';
		transform: scaleY(.5);
		border-bottom: 1px solid $border-color-base;
	}

	.b-b:after {
		bottom: 0;
	}

	.b-t:after {
		top: 0;
	}

	/* button样式改写 */
	uni-button,
	button {
		height: 80upx;
		line-height: 80upx;
		font-size: $font-lg + 2upx;
		font-weight: normal;

		&.no-border:before,
		&.no-border:after {
			border: 0;
		}
	}

	uni-button[type=default],
	button[type=default] {
		color: $font-color-dark;
	}

	/* input 样式 */
	.input-placeholder {
		color: #999999;
	}

	.placeholder {
		color: #999999;
	}
</style>
