<template>
	<view class="content">
		<view class="container">
			<!-- 日期列表 -->
			<scroll-view class="date-scroll" scroll-x="true">
				<view class="date-inner">
					<view
						v-for="(item,index) in dateViews"
						:key="index"
						class="date-pill"
						:class="item.className"
						@click="selectDateEvent(index,item)"
					>
						<text class="pill-week">{{item.week}}</text>
						<text class="pill-date">{{item.date.split('-')[2]}}</text>
						<view class="pill-dot" v-if="item.isToday"></view>
					</view>
				</view>
			</scroll-view>

			<!-- 时段标签 -->
			<view class="time-header">
				<text class="time-hint">点击选择连续时段（可多选，再点可取消）</text>
				<text class="time-overnight-hint" v-if="overnightHintText">{{ overnightHintText }}</text>
			</view>

			<!-- 时间选项 -->
			<view class="time-grid" v-if="isQuantum || isMultiple">
				<view class="time-row" v-for="row in timeRows" :key="row.key">
					<view class="time-slot" v-for="item in row.slots" :key="item.key">
						<view
							v-if="!item.isPlaceholder"
							class="time-cell"
							:class="item.className"
							@click="handleSelect(item.index,item.source)"
						>
							<text class="cell-overnight-tag" v-if="item.isOvernight && !item.isActive">跨夜</text>
							<text class="cell-nextday-tag" v-else-if="item.isNextDay && !item.isActive">次日</text>
							<text class="cell-offpeak-tag" v-else-if="item.isOffpeak && !item.isActive">闲时</text>
							<text class="cell-time">{{item.displayTime}}</text>
							<text class="cell-status">{{item.statusLabel}}</text>
							<view class="cell-check" v-if="item.isActive">
								<text>✓</text>
							</view>
						</view>
					</view>
				</view>
			</view>

			<!-- 单选时间段 -->
			<view class="time-grid" v-else>
				<view class="time-row" v-for="row in timeRows" :key="row.key">
					<view class="time-slot" v-for="item in row.slots" :key="item.key">
						<view
							v-if="!item.isPlaceholder"
							class="time-cell single"
							:class="item.className"
							@click="selectTimeEvent(item.index,item.source)"
						>
							<text class="cell-time">{{item.time}}</text>
							<text class="cell-status">{{item.disable ? disableText : '可预约'}}</text>
						</view>
					</view>
				</view>
			</view>
		</view>

		<!-- 底部栏 -->
		<view class="bottom-bar" v-if="showSubmitButton">
			<view class="selected-info" v-if="isMultiple">
				<text class="info-label">已选时段</text>
				<text class="info-count" v-if="selectedCount > 0">{{ selectedCount }} 个时段</text>
				<text class="info-count zero" v-else>请选择预约时段</text>
			</view>
			<view class="selected-info" v-else>
				<text class="info-label">预约时间</text>
				<text class="info-time">{{ orderDateTime }}</text>
			</view>
			<view
				class="submit-btn"
				:class="canSubmit ? 'ready' : ''"
				@click="handleSubmit"
			>
				<text>确认预约</text>
			</view>
		</view>
	</view>
</template>

<script>
	import { initData, initTime, currentTime } from '../utils/date.js';
	export default {
		name: 'times',
		model: { prop: "showPop", event: "change" },
		props: {
			showSubmitButton: { type: Boolean, default: false },
			isQuantum: { type: Boolean, default: false },
			isMultiple: { type: Boolean, default: false },
			isSection: { type: Boolean, default: false },
			disableText: { type: String, default: "已约满" },
			undisableText: { type: String, default: "可预约" },
			timeInterval: { type: Number, default: 1 },
			selectedTabColor: { type: String, default: "#C96B3F" },
			selectedItemColor: { type: String, default: "#C96B3F" },
			selectedDate: { type: String, default: "" },
			beginTime: { type: String, default: "09:00:00" },
			endTime: { type: String, default: "22:00:00" },
			appointTime: { type: Array, default: () => [] },
			disableTimeSlot: { type: Array, default: () => [] },
			offpeakHours: { type: Array, default: () => [] },
			overnightStartHour: { type: Number, default: 24 },
			overnightFeePerPerson: { type: Number, default: 0 },
			overnightFeeLabel: { type: String, default: '跨夜费' }
		},
		watch: {
			appointTime: { handler() { this.initOnload(); } },
			selectedDate: { handler(val) { if (val) { this.selectDate = val; this.dateActive = this.getCurrentSelectDateIndex(); this.orderTimeArr = {}; this.initOnload(); } } },
			beginTime: { handler() { this.initOnload(); } },
			endTime: { handler() { this.initOnload(); } },
			disableTimeSlot: { handler() { this.initOnload(); } }
		},
		data() {
			return {
				orderDateTime: '请选择时段',
				orderTimeArr: {},
				dateArr: [],
				timeArr: [],
				nowDate: "",
				dateActive: 0,
				timeActive: 0,
				timeQuanBeginIndex: 0,
				selectDate: "",
				timeQuanBegin: "",
				timeQuanEnd: "",
			};
		},
		created() {
			// 优先使用传入的 selectedDate prop，没有则用今天
			const today = currentTime().date;
			this.selectDate = this.selectedDate || today;
			this.nowDate = today;
			this.initOnload();
		},
		computed: {
			dateViews() {
				return this.dateArr.map((item, index) => Object.assign({}, item, {
					isToday: item.date === this.nowDate,
					className: (index === this.dateActive ? 'active ' : '') + (item.date === this.nowDate ? 'today' : ''),
				}));
			},
			overnightHintText() {
				const fee = Number(this.overnightFeePerPerson || 0);
				if (!isFinite(fee) || fee <= 0) return '';
				const startH = Number(this.overnightStartHour || 24);
				const yuan = (fee / 100).toFixed(2).replace(/\.?0+$/, '');
				const startText = startH === 24 ? '00:00' : (startH > 24 ? ('次日0' + (startH - 24) + ':00') : (startH + ':00'));
				return '🌙 结束达 ' + startText + ' 及之后，另按人头收 ¥' + yuan + '/人' + (this.overnightFeeLabel || '跨夜费');
			},
			timeViews() {
				const offpeakList = Array.isArray(this.offpeakHours) ? this.offpeakHours : [];
				const ovFee = Number(this.overnightFeePerPerson || 0);
				const ovStart = Number(this.overnightStartHour || 24);
				const pad2 = n => (n < 10 ? '0' + n : String(n));
				return this.timeArr.map((item, index) => {
					const hourNum = parseInt(String(item.begin || item.time || '').split(':')[0], 10);
					const endHourNum = parseInt(String(item.end || '').split(':')[0], 10);
					const isNextDay = isFinite(hourNum) && hourNum >= 24;
					const isOvernight = !item.disable && ovFee > 0 && isFinite(endHourNum) && endHourNum >= ovStart;
					const isOffpeak = !item.disable && isFinite(hourNum) && offpeakList.indexOf(hourNum) !== -1;
					const isSelected = this.isQuantum || this.isMultiple ? item.isActive : index === this.timeActive;
					let displayTime = item.begin + '~' + item.end;
					if (isNextDay && isFinite(endHourNum)) {
						displayTime = '次日' + pad2(hourNum - 24) + '~' + pad2(endHourNum - 24) + '点';
					}
					let className = '';
					if (item.disable) className += 'disable ';
					if (isOvernight) className += 'overnight ';
					else if (isOffpeak) className += 'offpeak ';
					if (isSelected) className += 'active selected';
					const statusLabel = item.disable
						? this.disableText
						: (isSelected ? '已选' : (isOvernight ? '+跨夜费' : (isOffpeak ? '特惠可约' : '可约')));
					return Object.assign({}, item, {
						source: item,
						isNextDay,
						isOvernight,
						isOffpeak,
						displayTime,
						statusLabel,
						className: className.trim(),
					});
				});
			},
			timeRows() {
				const items = this.timeViews;
				const rows = [];
				for (let start = 0; start < items.length; start += 3) {
					const slots = [];
					for (let column = 0; column < 3; column++) {
						const index = start + column;
						slots.push(Object.assign({}, items[index], {
							key: 'time-slot-' + index,
							index,
							isPlaceholder: index >= items.length,
						}));
					}
					rows.push({ key: 'time-row-' + start, slots });
				}
				return rows;
			},
			selectedCount() {
				let count = 0;
				for (const date in this.orderTimeArr) {
					count += this.orderTimeArr[date].length;
				}
				return count;
			},
			canSubmit() {
				if (this.isMultiple) return this.selectedCount > 0;
				if (this.isSection) return this.timeQuanBegin && this.timeQuanEnd;
				return this.timeActive >= 0 && this.timeArr[this.timeActive] && !this.timeArr[this.timeActive].disable;
			}
		},
		methods: {
			isToday(dateStr) {
				return dateStr === this.nowDate;
			},
			initOnload() {
				// 保存当前日期的已选时段（initOnload 可能被 watcher 多次触发，不能丢失用户选择）
				const prevSelected = this.orderTimeArr[this.selectDate] || [];

				this.dateArr = initData();
				this.dateActive = this.getCurrentSelectDateIndex();
				this.timeArr = initTime(this.beginTime, this.endTime, this.timeInterval, this.isQuantum);
				this.timeQuanBegin = this.timeQuanEnd = "";

				let isFullTime = true;
				const nowTime = currentTime().time;
				const nowDate = currentTime().date;

				this.timeArr.forEach((item, index) => {
					if (this.isQuantum) {
						// 统一补秒，避免 '09:00:00' <= '09:00' 字符串比较失败
						const cur_be_time = this.selectDate + ' ' + item.begin + ':00';
						const cur_end_time = this.selectDate + ' ' + item.end + ':00';
						for (const time of this.disableTimeSlot) {
							const [begin_time = "", end_time = ""] = time;
							if (begin_time && end_time && begin_time <= cur_be_time && cur_end_time <= end_time) {
								item.disable = true;
							}
						}
						// past hour
						if (this.selectDate == nowDate && nowTime >= item.begin + ':00') {
							item.disable = true;
						}
						if (!item.disable) isFullTime = false;
						// 恢复之前已选的时段：比对 begin~end 是否在 prevSelected 中
						const slotKey = this.selectDate + ' ' + item.begin + ':00';
						item.isActive = !item.disable && prevSelected.some(s => s[0] === slotKey);
					} else {
						if (this.selectDate == nowDate && nowTime >= item.time) {
							item.disable = true;
						}
						this.appointTime.forEach(t => {
							const [date, time] = t.split(' ');
							if (date == this.selectDate && item.time == time) {
								item.disable = true;
							}
						});
						const cur_time = this.selectDate + ' ' + item.time + ':00';
						for (const time of this.disableTimeSlot) {
							const [begin_time = "", end_time = ""] = time;
							if (begin_time && end_time && begin_time <= cur_time && cur_time <= end_time) {
								item.disable = true;
							}
						}
						if (!item.disable) isFullTime = false;
						item.isActive = !!(this.isMultiple && (this.orderTimeArr[this.selectDate] || []).includes(item.time));
					}
				});

				if (this.isQuantum && this.isMultiple && prevSelected.length) {
					const remaining = this.timeArr.filter(item => item.isActive && !item.disable).map(item => [
						this.selectDate + ' ' + item.begin + ':00', this.selectDate + ' ' + item.end + ':00',
					]);
					if (remaining.length !== prevSelected.length) {
						this.$set(this.orderTimeArr, this.selectDate, remaining);
						this.emitChange();
					}
				}
				this.orderDateTime = isFullTime ? '请选择时段' : this.selectDate;
				this.timeActive = -1;
				for (let i = 0; i < this.timeArr.length; i++) {
					if (!this.timeArr[i].disable) {
						this.orderDateTime = this.selectDate + ' ' + this.timeArr[i].time;
						this.timeActive = i;
						break;
					}
				}
			},

			selectDateEvent(index, item) {
				if (this.selectDate === item.date) return;
				this.dateActive = index;
				this.selectDate = item.date;
				this.orderTimeArr = {};
				this.initOnload();
				this.$emit('selected-date-change', item.date);
				if (this.isMultiple) this.emitChange();
			},

			getCurrentSelectDateIndex() {
				for (let i = 0; i < this.dateArr.length; i++) {
					if (this.dateArr[i].date == this.selectDate) return i;
				}
				return 0;
			},

			selectTimeEvent(index, item) {
				if (this.isQuantum) { this.handleSelect(index, item); return; }
				if (item.disable) return;
				if (this.isMultiple) {
					item.isActive = !item.isActive;
					this.timeArr = this.timeArr.slice();
					this.orderTimeArr[this.selectDate] = this.timeArr.reduce((prev, cur) => {
						cur.isActive && prev.push(cur.time);
						return prev;
					}, []);
				} else {
					this.timeActive = index;
					this.orderDateTime = this.selectDate + ' ' + item.time;
				}
				this.emitChange();
			},

			handleSelect(index, item) {
				if (item.disable) return;
				if (this.isMultiple) {
					item.isActive = !item.isActive;
					this.$set(this.timeArr[index], 'isActive', item.isActive);
					this.timeArr = [...this.timeArr];
					const selected = this.timeArr.filter(cur => cur.isActive).map(cur => {
						return [this.selectDate + ' ' + cur.begin + ':00', this.selectDate + ' ' + cur.end + ':00'];
					});
					this.$set(this.orderTimeArr, this.selectDate, selected);
					this.$nextTick(() => {
						this.$forceUpdate();
					});
				} else {
					this.timeActive = index;
					this.orderDateTime = { begin: this.selectDate + ' ' + item.begin + ':00', end: this.selectDate + ' ' + item.end + ':00' };
				}
				this.emitChange();
			},

			emitChange() {
				if (this.isSection) {
					this.handleChange();
					this.$emit('change', { beginTime: this.selectDate + ' ' + this.timeQuanBegin, endTime: this.selectDate + ' ' + this.timeQuanEnd });
					return;
				}
				if (this.isMultiple) {
					let time = [];
					for (const date in this.orderTimeArr) {
						this.orderTimeArr[date].forEach(item => {
							this.isQuantum ? time.push({ date, item }) : time.push({ date, item: date + ' ' + item });
						});
					}
					this.$emit('change', time);
				} else {
					this.$emit('change', this.orderDateTime);
				}
			},

			handleSection(index, item) {
				if (item.disable) return;
				if (!this.timeQuanBegin) {
					this.timeQuanBeginIndex = index;
					this.timeQuanBegin = item.time;
					this.timeQuanEnd = "";
					return;
				}
				if (!this.timeQuanEnd && this.timeQuanBegin) {
					let isDisable = false;
					let start = this.timeQuanBeginIndex;
					let end = index;
					if (start > end) [start, end] = [end, start];
					for (let i = start + 1; i < end; i++) {
						if (this.timeArr[i].disable) { isDisable = true; break; }
					}
					if (isDisable) {
						this.timeQuanBeginIndex = index;
						this.timeQuanBegin = item.time;
						this.timeQuanEnd = "";
						return;
					}
					for (let i = start + 1; i < end; i++) { this.timeArr[i].isInclude = true; }
					this.timeQuanEnd = item.time;
					return;
				}
				if (this.timeQuanBegin && this.timeQuanEnd) {
					this.timeArr.forEach(t => { t.isInclude = false; });
					this.timeQuanBeginIndex = index;
					this.timeQuanBegin = item.time;
					this.timeQuanEnd = "";
				}
			},

			reset() {
				this.orderTimeArr = {};
				this.timeQuanBegin = '';
				this.timeQuanEnd = '';
				this.initOnload();
			},
			getSelection() {
				if (this.isSection) {
					if (this.timeQuanBegin > this.timeQuanEnd) {
						return { beginTime: this.selectDate + ' ' + this.timeQuanEnd, endTime: this.selectDate + ' ' + this.timeQuanBegin };
					}
					return { beginTime: this.selectDate + ' ' + this.timeQuanBegin, endTime: this.selectDate + ' ' + this.timeQuanEnd };
				}
				if (this.isMultiple) {
					let time = [];
					for (const date in this.orderTimeArr) {
						this.orderTimeArr[date].forEach(item => {
							this.isQuantum ? time.push({ date, item }) : time.push({ date, item: date + ' ' + item });
						});
					}
					return time;
				}
				return this.orderDateTime;
			},

			handleChange() {
				if (this.timeQuanBegin > this.timeQuanEnd) {
					[this.timeQuanBegin, this.timeQuanEnd] = [this.timeQuanEnd, this.timeQuanBegin];
				}
			},

			handleSubmit() {
				if (!this.canSubmit) return;
				this.emitChange();
			}
		}
	};
</script>

<style lang="scss" scoped>
$primary: #E05A36;
$green: #2D8A74;
$gold: #D99028;
$red: #B5534F;
$gray: #8B8178;
$dark: #332D28;
$light: #F7F5F1;
$border: #EAE3DA;

/* page selector removed - not allowed in component wxss */

.content {
	width: 100%;
	height: auto;
	box-sizing: border-box;
	flex-shrink: 0;
	display: flex;
	flex-direction: column;
	background: #fff;
}

// 日期横向滚动
.date-scroll {
	width: 100%;
	height: 156rpx;
	box-sizing: border-box;
	background: #fff;
	white-space: nowrap;

	.date-inner {
		display: block;
		white-space: nowrap;
		padding: 20rpx 16rpx 16rpx;
		font-size: 0; /* 消除 inline-block 间隙 */
	}
}

.date-pill {
	display: inline-block;
	vertical-align: top;
	text-align: center;
	width: 88rpx;
	height: 120rpx;
	border-radius: 18rpx;
	margin: 0 8rpx;
	background: #F7F5F1;
	border: 1rpx solid #EDE6DC;
	position: relative;
	transition: all 0.2s;
	padding-top: 22rpx;
	box-sizing: border-box;

	&.active {
		background: $primary;
		border-color: $primary;
		.pill-week, .pill-date { color: #fff; }
		.pill-dot { background: #fff; }
	}

	&.today:not(.active) {
		.pill-date { color: $primary; font-weight: bold; }
	}

	.pill-week {
		display: block;
		font-size: 20rpx;
		color: $gray;
		margin-bottom: 6rpx;
		line-height: 1.2;
	}

	.pill-date {
		display: block;
		font-size: 34rpx;
		font-weight: bold;
		color: $dark;
		line-height: 1.2;
	}

	.pill-dot {
		width: 8rpx;
		height: 8rpx;
		border-radius: 50%;
		background: $primary;
		position: absolute;
		left: 50%;
		transform: translateX(-50%);
		bottom: 12rpx;
	}
}

// 时段提示
.time-header {
	padding: 14rpx 28rpx 8rpx;
	.time-hint {
		display: block;
		font-size: 22rpx;
		color: $gray;
	}
	.time-overnight-hint {
		display: block;
		margin-top: 8rpx;
		padding: 8rpx 14rpx;
		border-radius: 10rpx;
		background: #F4F0FF;
		color: #5B3FA6;
		font-size: 22rpx;
		font-weight: 600;
		line-height: 1.4;
	}
}

// 时间网格
.time-grid {
	padding: 4rpx 16rpx 12rpx;
	box-sizing: border-box;
}

.time-row {
	display: flex;
	flex-wrap: nowrap;
	width: 100%;
	box-sizing: border-box;
}

.time-slot {
	flex: 1;
	min-width: 0;
	padding: 8rpx;
	box-sizing: border-box;
}

.time-cell {
	width: 100%;
	margin: 0;
	box-sizing: border-box;
	border-radius: 16rpx;
	display: flex;
	flex-direction: column;
	align-items: center;
	justify-content: center;
	padding: 20rpx 8rpx;
	background: #FAF8F5;
	border: 2rpx solid #EDE6DC;
	position: relative;
	transition: all 0.2s;
	min-height: 126rpx;

	.cell-offpeak-tag,
	.cell-overnight-tag,
	.cell-nextday-tag {
		position: absolute;
		top: 0;
		left: 0;
		padding: 2rpx 10rpx;
		border-radius: 14rpx 0 10rpx 0;
		font-size: 18rpx;
		font-weight: 700;
		line-height: 1.35;
	}
	.cell-offpeak-tag {
		background: #F6DFC7;
		color: #A24A22;
	}
	.cell-overnight-tag {
		background: #E8E0FF;
		color: #5B3FA6;
	}
	.cell-nextday-tag {
		background: #E7EEF8;
		color: #365C8D;
	}

	.cell-time {
		font-size: 26rpx;
		font-weight: bold;
		color: $dark;
		margin-bottom: 6rpx;
		white-space: nowrap;
		word-break: normal;
		line-height: 1.3;
		flex-shrink: 0;
	}

	.cell-status {
		font-size: 20rpx;
		color: $gray;
	}

	&.offpeak {
		background: #FFF9F2;
		border-color: #EED5BE;
		.cell-status { color: #B95730; font-weight: 600; }
	}

	&.overnight {
		background: #FAF7FF;
		border-color: #D7C8F5;
		.cell-status { color: #5B3FA6; font-weight: 600; }
	}

	// 已约满
	&.disable {
		background: #F3F1EE;
		border-color: #E7E2DC;
		opacity: 0.65;
		.cell-time {
			color: #ABA29A;
		}
		.cell-status { color: #B7AFA7; }
	}

	// 选中态（多选/量子）
	&.active, &.selected {
		background: #FFF2EB;
		border-color: $primary;
		.cell-time { color: $primary; }
		.cell-status { color: $primary; font-weight: 600; }
	}

	// 单选激活
	&.single.active {
		background: $primary;
		border-color: $primary;
		.cell-time, .cell-status { color: #fff; }
	}

	// 多选打勾
	.cell-check {
		position: absolute;
		top: 8rpx;
		right: 8rpx;
		width: 30rpx;
		height: 30rpx;
		border-radius: 50%;
		background: $primary;
		color: #fff;
		font-size: 19rpx;
		display: flex;
		align-items: center;
		justify-content: center;
	}
}

// 底部栏
.bottom-bar {
	display: flex;
	align-items: center;
	justify-content: space-between;
	padding: 20rpx 30rpx;
	padding-bottom: calc(20rpx + env(safe-area-inset-bottom));
	background: #fff;
	border-top: 1rpx solid $border;
	box-shadow: 0 -2rpx 12rpx rgba(0,0,0,0.04);

	.selected-info {
		flex: 1;
		display: flex;
		flex-direction: column;

		.info-label {
			font-size: 22rpx;
			color: $gray;
			margin-bottom: 4rpx;
		}

		.info-count {
			font-size: 28rpx;
			font-weight: bold;
			color: $primary;
			&.zero { color: $gray; font-weight: normal; }
		}

		.info-time {
			font-size: 28rpx;
			font-weight: bold;
			color: $dark;
		}
	}

	.submit-btn {
		width: 220rpx;
		height: 80rpx;
		background: #CCC;
		border-radius: 40rpx;
		display: flex;
		align-items: center;
		justify-content: center;
		font-size: 30rpx;
		font-weight: bold;
		color: #fff;
		transition: background 0.2s;

		&.ready {
			background: $primary;
		}
	}
}
</style>
