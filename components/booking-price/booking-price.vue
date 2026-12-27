<template>
    <view class="booking-price">
        <view class="rate-heading">
            <text class="rate-title">{{ view.hasSelection ? '本次计费' : '当天价目表' }}</text>
            <text class="rate-date">{{ date }}</text>
        </view>
        <view v-if="!view.hasSelection">
            <view v-for="row in view.day.rows" :key="row.key" :class="row.className">
                <text>{{ row.timeText }}</text>
                <text>{{ row.label }} <text class="rate-amount">¥{{ row.priceText }}/小时</text></text>
            </view>
            <text class="rate-note">跨时段按各段单价相加，不会整单恢复原价。</text>
            <text class="rate-overnight-note" v-if="view.daySchedule && view.daySchedule.overnight_fee_per_person > 0">🌙 当日结束满 {{ view.overnightTriggerText }} 另收 ¥{{ view.overnightFeeYuan }}/人{{ view.overnightLabel }}（单独计收，不参与折扣）</text>
        </view>
        <view v-else-if="view.valid">
            <view class="rate-total-row">
                <view>
                    <text class="rate-selection">{{ view.label }}</text>
                    <view class="rate-total"><text class="rate-total-label">包厢费</text><text>¥{{ view.roomText }}</text></view>
                </view>
                <text class="rate-saving" v-if="view.quote.saveFee > 0">房费已省 ¥{{ view.saveText }}</text>
            </view>
            <view class="rate-summary">
                <text class="rate-note">另加 ¥{{ view.personText }}/人入场费</text>
                <view class="rate-toggle" role="button" @tap="expanded = !expanded">{{ expanded ? '收起明细' : '计费明细' }} {{ expanded ? '−' : '+' }}</view>
            </view>
            <view class="rate-overnight-alert" v-if="view.overnight && view.overnight.slotTriggered">
                <text>🌙 含跨夜时段：另按人数加收 ¥{{ view.overnight.feePerPersonText }}/人{{ view.overnight.label }}（不参与折扣/卡包）</text>
            </view>
            <view class="rate-details" v-if="expanded">
                <view v-for="row in view.rows" :key="row.key" :class="row.className">
                    <view><text class="rate-time">{{ row.timeText }}</text><text class="rate-formula">{{ row.hours }}小时 × ¥{{ row.priceText }}</text></view>
                    <text class="rate-amount">¥{{ row.amountText }}</text>
                </view>
            </view>
        </view>
        <text class="rate-warning" v-else>请在同一天选择连续时段，再查看本次费用。</text>
    </view>
</template>

<script>
import OFFPEAK from '../../utils/offpeak.js';
export default {
    props: {
        room: { type: Object, default: null },
        date: { type: String, default: '' },
        selects: { type: Array, default: function() { return []; } },
    },
    data() { return { expanded: false }; },
    computed: {
        view() { return OFFPEAK.selectionView(this.room, this.date, this.selects); },
    },
    watch: {
        date() { this.expanded = false; },
    },
};
</script>

<style lang="scss" scoped>
.booking-price { margin: 8rpx 24rpx 20rpx; padding: 24rpx; border: 2rpx solid #221F1D; border-radius: 20rpx; background: #FFFCF7; box-shadow: 4rpx 4rpx 0 rgba(34, 31, 29, 0.08); color: #221F1D; }
.rate-heading, .rate-total-row, .rate-summary, .rate-row { display: flex; justify-content: space-between; align-items: center; gap: 14rpx; }
.rate-heading { margin-bottom: 14rpx; }
.rate-title { font-size: 26rpx; font-weight: 800; color: #221F1D; }
.rate-date { font-size: 22rpx; color: #7D746D; }
.rate-row { padding: 12rpx 0; border-top: 1rpx solid #EAE4DB; font-size: 24rpx; flex-wrap: wrap; color: #544B44; }
.rate-row-promo .rate-amount { color: #E05A36; }
.rate-amount { margin-left: 8rpx; font-weight: 700; white-space: nowrap; color: #221F1D; }
.rate-note { display: block; margin-top: 10rpx; font-size: 22rpx; line-height: 1.6; color: #7D746D; }
.rate-selection { font-size: 24rpx; color: #544B44; font-weight: 600; }
.rate-total { display: flex; align-items: baseline; gap: 12rpx; font-size: 40rpx; font-weight: 800; color: #E05A36; margin-top: 8rpx; }
.rate-total-label { font-size: 24rpx; font-weight: 500; color: #544B44; }
.rate-saving { font-size: 22rpx; font-weight: 700; color: #2D8A74; padding: 8rpx 14rpx; background: #EBF7F4; border-radius: 999rpx; }
.rate-total-row, .rate-summary { flex-wrap: wrap; }
.rate-toggle { padding: 14rpx 0 8rpx 16rpx; color: #E05A36; font-size: 24rpx; font-weight: 700; flex-shrink: 0; }
.rate-details { margin-top: 6rpx; }
.rate-time, .rate-formula { display: block; }
.rate-formula { margin-top: 4rpx; font-size: 22rpx; color: #7D746D; }
.rate-overnight-note { display: block; margin-top: 8rpx; padding: 10rpx 14rpx; border-radius: 12rpx; background: #F4F0FF; color: #5B3FA6; font-size: 22rpx; font-weight: 600; line-height: 1.5; }
.rate-overnight-alert { margin-top: 10rpx; padding: 12rpx 14rpx; border-radius: 12rpx; background: #F4F0FF; border: 1rpx solid #D7C8F5; color: #5B3FA6; font-size: 22rpx; font-weight: 600; line-height: 1.5; }
.rate-warning { display: block; font-size: 24rpx; color: #D94848; line-height: 1.6; }
</style>
