<template>
    <view class="page">
        <!-- 下单进度条 -->
        <view class="step-strip">
            <view class="step-node done">
                <text class="step-badge">✓</text>
                <text class="step-label">选时段</text>
            </view>
            <view class="step-line done"></view>
            <view class="step-node active">
                <text class="step-badge">2</text>
                <text class="step-label">确认账单</text>
            </view>
            <view class="step-line"></view>
            <view class="step-node">
                <text class="step-badge">3</text>
                <text class="step-label">完成支付</text>
            </view>
        </view>

        <!-- 预约摘要 -->
        <view class="room-card">
            <view class="room-top">
                <view class="room-heading-copy">
                    <text class="summary-kicker">本次预约</text>
                    <text class="room-name">{{ currentProduct && currentProduct.name || '包厢' }}</text>
                </view>
                <view class="room-badge" v-if="memberLevelName">{{ memberLevelName }}</view>
            </view>

            <view class="booking-meta">
                <view class="meta-row">
                    <text class="meta-label">日期</text>
                    <text class="meta-value">{{ selectDate }}</text>
                </view>
                <view class="meta-row">
                    <text class="meta-label">时段</text>
                    <text class="meta-value accent">{{ selectedTimeSummary }}</text>
                    <text class="meta-edit" @click="changeTimeSlots">改时段 ›</text>
                </view>
            </view>

            <view class="offpeak-banner" v-if="!hasValidBooking" @click="goBackAppoint">
                <text class="offpeak-banner-title">预约时段已失效</text>
                <text class="offpeak-banner-note">请返回预约页重新选择包厢与时段 ›</text>
            </view>

            <view class="people-modifier">
                <view class="people-copy">
                    <text class="modifier-label">到店人数</text>
                    <text class="modifier-hint">{{ capacityText }}</text>
                </view>
                <view class="stepper">
                    <view :class="decPeopleBtnClass" @click="decPeople">-</view>
                    <text class="stepper-num">{{ numOfPeople }}</text>
                    <view :class="incPeopleBtnClass" @click="incPeople">+</view>
                </view>
            </view>

            <view class="offpeak-banner" v-if="isOffpeakActive">
                <text class="offpeak-banner-title">{{ offpeakQuote.allOffpeak ? '本次房费已享闲时价' : '部分时段已享闲时价' }}</text>
                <text class="offpeak-banner-note">相比门市房费省 ¥{{ offpeakSaveAmount }}，各项费用见下方账单。</text>
            </view>

            <view class="overnight-banner" v-if="overnightFeeFen > 0">
                <text class="overnight-banner-title">🌙 含跨夜时段 · 另收 {{ overnightFeeInfo.label }} ¥{{ overnightFeeInfo.feePerPersonText }}/人</text>
                <text class="overnight-banner-note">结束时间满 {{ overnightFeeInfo.startHourText }} 按实际到店人数一次性加收，不参与会员折扣与卡包抵扣。</text>
            </view>
        </view>

        <!-- 增值服务 -->
        <view class="addons-section" v-if="roomAddons.length > 0">
            <view class="section-title" @click="toggleAddons">
                <view class="addon-title-main">
                    <text class="addon-title-text">升级体验</text>
                    <text class="addon-title-sub">{{ addonTitleSub }}</text>
                </view>
                <view class="title-right">
                    <text class="addon-summary" v-if="selectedAddons.length > 0">已选{{ selectedAddons.length }}项 +¥{{ addonsPrice }}</text>
                    <text class="addon-arrow">{{ addonsOpen ? '收起' : '查看' }} ›</text>
                </view>
            </view>
            <view class="addon-content" v-if="addonsOpen">
                <view
                    class="addon-item"
                    v-for="a in displayRoomAddons"
                    :key="a.object_id"
                    @click="toggleAddon(a)"
                >
                    <view class="addon-info">
                        <view class="addon-name-row">
                            <text class="addon-name">{{ a.displayName }}</text>
                            <text class="addon-recommend-tag" v-if="a.recommendTag">{{ a.recommendTag }}</text>
                        </view>
                        <text class="addon-desc" v-if="a.recommendReason || a.description">{{ a.recommendReason || a.description }}</text>
                    </view>
                    <view class="addon-action">
                        <text class="addon-price">+¥{{ a.displayPrice }}</text>
                        <view class="addon-check" :class="a.selectedClass">
                            <text v-if="a.selected">✓</text>
                        </view>
                    </view>
                </view>
            </view>
        </view>

        <!-- 优惠与支付 -->
        <view class="price-section">
            <view class="price-heading">
                <view class="price-heading-copy">
                    <text class="section-title">本次账单</text>
                    <text class="section-subtitle">价格、优惠和实付一次看清</text>
                </view>
                <text class="saving-total" v-if="totalDiscountFen > 0">已省 ¥{{ totalDiscountText }}</text>
            </view>
            <view class="price-list">
                <view class="bill-row">
                    <view><text class="benefit-title">包厢费 · {{ selectedRoomHours }}小时</text>
                        <view class="bill-detail-toggle" role="button" @tap="priceDetailsOpen = !priceDetailsOpen">{{ priceDetailsOpen ? '收起计费明细 −' : '查看计费明细 +' }}</view>
                    </view>
                    <view class="bill-value"><text class="bill-original" v-if="isOffpeakActive">¥{{ offpeakOriginalTotalText }}</text><text>¥{{ roomPrice }}</text></view>
                </view>
                <view class="bill-segments" v-if="priceDetailsOpen">
                    <view class="bill-segment" v-for="row in priceSegmentRows" :key="row.key">
                        <view><text>{{ row.timeText }} · {{ row.label }}</text><text class="bill-formula">{{ row.hours }}小时 × ¥{{ row.priceText }}</text></view>
                        <text>¥{{ row.amountText }}</text>
                    </view>
                </view>
                <view class="bill-row">
                    <view><text class="benefit-title">入场费 · {{ numOfPeople }}人</text><text class="benefit-desc">¥{{ personPriceText }}/人</text></view>
                    <text class="bill-value">¥{{ peoplePrice }}</text>
                </view>
                <view class="bill-row" v-if="overnightFeeFen > 0">
                    <view><text class="benefit-title">{{ overnightFeeInfo.label }} · {{ numOfPeople }}人</text><text class="benefit-desc">¥{{ overnightFeeInfo.feePerPersonText }}/人 · 单独计收</text></view>
                    <text class="bill-value">¥{{ overnightFeeText }}</text>
                </view>
                <view class="bill-row" v-if="selectedAddons.length">
                    <text class="benefit-title">可选加购 · {{ selectedAddons.length }}项</text><text class="bill-value">¥{{ addonsPrice }}</text>
                </view>
                <view class="order-amount-row">
                    <text class="benefit-title">费用小计</text><text class="order-amount">¥{{ originalPrice }}</text>
                </view>

                <!-- 次卡/月卡折抵 -->
                <view class="benefit-row clickable" @click="openSubscriptionPicker">
                    <view class="benefit-copy">
                        <text class="benefit-title">卡包抵扣</text>
                        <text class="benefit-desc">{{ subscriptionSummaryText }}</text>
                    </view>
                    <view class="benefit-right">
                        <text class="benefit-saving" v-if="hasSubscriptionDiscount">-¥{{ subscriptionDiscountText }}</text>
                        <text class="benefit-action">{{ hoursCardBlocked && availableSubscriptionCount === 0 ? '不适用' : subscriptionActionText + ' ›' }}</text>
                    </view>
                </view>
                <view class="room-card-upsell" v-if="recommendedRoomCardOffer" @click="goBuyRecommendedRoomCard">
                    <view class="room-upsell-main">
                        <view class="room-upsell-top">
                            <text class="room-upsell-badge">{{ recommendedRoomCardOffer.badgeText }}</text>
                            <text class="room-upsell-title">{{ recommendedRoomCardOffer.title }}</text>
                        </view>
                        <text class="room-upsell-desc">{{ recommendedRoomCardOffer.desc }}</text>
                    </view>
                    <text class="room-upsell-cta">{{ recommendedRoomCardOffer.ctaText }}</text>
                </view>
                <view class="subscription-breakdown" v-if="hasSubscriptionDiscount">
                    <view class="breakdown-row" v-if="subscriptionRoomDiscountFen > 0">
                        <text>抵扣 {{ subscriptionDeductedHours }}小时包厢费</text>
                        <text>-¥{{ subscriptionRoomDiscountText }}</text>
                    </view>
                    <view class="breakdown-row" v-if="selfEntryFeeDiscountFen > 0">
                        <text>大厅次卡抵本人入场费</text>
                        <text>-¥{{ selfEntryFeeDiscountText }}</text>
                    </view>
                </view>

                <!-- 会员折扣 -->
                <view class="benefit-row" v-if="memberDiscountAmountFen > 0">
                    <view class="benefit-copy">
                        <text class="benefit-title">会员折扣</text>
                        <text class="benefit-desc">{{ memberLevelName }}专享{{ memberDiscountText }}，已自动使用</text>
                    </view>
                    <text class="benefit-saving">-¥{{ memberDiscountAmount }}</text>
                </view>

                <!-- 优惠券 -->
                <view class="benefit-row" :class="offpeakBlocksCoupon ? '' : 'clickable'" @click="openCouponPicker">
                    <view class="benefit-copy">
                        <text class="benefit-title">优惠券</text>
                        <text class="benefit-desc" v-if="selectedCoupon">{{ selectedCoupon.name }}</text>
                        <text class="benefit-desc" v-else-if="offpeakBlocksCoupon">优惠价订单不可叠加优惠券</text>
                        <text class="benefit-desc" v-else-if="availableCoupons.length > 0">{{ availableCoupons.length }}张可用</text>
                        <text class="benefit-desc" v-else>本单暂无可用优惠券</text>
                    </view>
                    <view class="benefit-right">
                        <text class="benefit-saving" v-if="selectedCoupon">-¥{{ couponDiscount }}</text>
                        <text class="benefit-action">{{ offpeakBlocksCoupon ? '不适用' : (selectedCoupon ? '已选 ›' : (availableCoupons.length > 0 ? '选择 ›' : '查看 ›')) }}</text>
                    </view>
                </view>

                <!-- 积分兑换 -->
                <view class="benefit-row points-row" v-if="canUsePoints">
                    <view class="points-header">
                        <view class="benefit-copy">
                            <text class="benefit-title">积分抵扣</text>
                            <text class="points-balance">当前 {{ safeUserInfo.points }} 积分，最多抵 ¥{{ maxPointsConvertMoney }}</text>
                        </view>
                        <switch
                            color="#4F7652"
                            :checked="usePoints"
                            @change="togglePoints"
                            :disabled="!canUsePoints"
                        />
                    </view>
                    <view class="points-slider" v-if="usePoints && canUsePoints">
                        <view class="slider-wrap">
                            <view class="slider-labels">
                                <text class="slider-label">{{ pointsMinUse }}</text>
                                <text class="slider-label">{{ maxUsablePoints }}</text>
                            </view>
                            <slider
                                :value="pointsToUse"
                                :min="pointsMinUse"
                                :max="maxUsablePoints"
                                :step="pointsStep"
                                activeColor="#D96337"
                                backgroundColor="#DDD9D2"
                                block-size="18"
                                @change="onPointsChange"
                            />
                        </view>
                        <view class="points-result">
                            <text class="result-points">{{ pointsUsageLabel }}</text>
                            <text class="result-money">-¥{{ pointsConvertMoney }}</text>
                        </view>
                    </view>
                </view>

                <!-- 无积分时提示 -->
                <view class="benefit-row" v-else>
                    <view class="benefit-copy">
                        <text class="benefit-title">积分抵扣</text>
                        <text class="benefit-desc">{{ pointsUnavailableText }}</text>
                    </view>
                </view>

                <!-- 余额仅作下一步支付参考 -->
                <view class="benefit-row balance-row">
                    <view class="benefit-copy">
                        <text class="benefit-title">账户余额</text>
                        <text class="benefit-desc">余额 ¥{{ accountBalanceText }}，下一步可选择余额支付</text>
                    </view>
                    <text v-if="balanceEnough" class="balance-status enough">余额充足</text>
                    <text v-else class="balance-status short">还差 ¥{{ balanceShortfallText }}</text>
                </view>
                <view class="balance-hint" v-if="!balanceEnough" @click="goRecharge">
                    <text class="hint-text">余额不足不影响微信支付</text>
                    <text class="hint-link">{{ rechargeRecommendText }} ›</text>
                </view>

                <view class="final-row">
                    <view>
                        <text class="final-label">待支付</text>
                        <text class="final-desc">优惠与抵扣已计入</text>
                    </view>
                    <text class="final-price">¥{{ actualPrice }}</text>
                </view>
            </view>
        </view>

        <!-- 备注 -->
        <view class="remark-section">
            <view class="remark-copy">
                <text class="remark-label">订单备注</text>
                <text class="remark-hint">选填</text>
            </view>
            <input
                class="remark-input"
                v-model="desc"
                placeholder="例如需要儿童椅、晚到或其他需求"
                placeholder-class="placeholder"
            />
        </view>

        <!-- 预约须知 -->
        <view class="booking-notice">
            <view class="booking-notice-title">预约须知</view>
            <view class="booking-notice-row">
                <text class="booking-notice-dot"></text>
                <text class="booking-notice-text">包厢和主机按预约时段保留使用，超时需要按店内规则补时。</text>
            </view>
            <view class="booking-notice-row">
                <text class="booking-notice-dot"></text>
                <text class="booking-notice-text">距预约开始超过1小时可申请退款，临近时段建议先联系店员调整。</text>
            </view>
            <view class="booking-notice-row">
                <text class="booking-notice-dot"></text>
                <text class="booking-notice-text">入场按实际人数计费；设备损坏或缺件请及时联系店员处理。</text>
            </view>
        </view>

        <!-- 底部提交栏 -->
        <view class="bottom-bar">
            <view class="bottom-info">
                <text class="bottom-label">待支付</text>
                <text class="bottom-price">¥{{ actualPrice }}</text>
                <text class="bottom-points" v-if="totalDiscountFen > 0">已优惠 ¥{{ totalDiscountText }}</text>
            </view>
            <view class="submit-btn" :class="submitting ? 'btn-disabled' : ''" @click="submitOrder">
                <text v-if="!submitting">提交订单</text>
                <text v-else>提交中...</text>
            </view>
        </view>

        <!-- 优惠券选择面板 -->
        <view class="mask" :class="couponPickerOpen ? 'show' : 'hide'" @click="closeCouponPicker">
            <view class="coupon-picker" :class="couponPickerOpen ? 'show' : ''" @click.stop>
                <view class="picker-header">
                    <text class="picker-title">选择优惠券</text>
                    <text class="picker-close yticon icon-guanbi" @click="closeCouponPicker"></text>
                </view>
                <scroll-view scroll-y class="picker-body">
                    <!-- 不可用提示 -->
                    <view class="unavailable-hint" v-if="availableCoupons.length === 0 && unavailableCoupons.length === 0">
                        <text>暂无可用优惠券</text>
                    </view>
                    <!-- 可用券 -->
                    <view class="coupon-group-title" v-if="availableCoupons.length > 0">可用优惠券</view>
                    <view
                        class="coupon-card"
                        v-for="c in availableCoupons"
                        :key="c.object_id"
                        :class="selectedCoupon && selectedCoupon.object_id === c.object_id ? 'selected' : ''"
                        @click="selectCoupon(c)"
                    >
                        <view class="coupon-left">
                            <view class="coupon-price-wrap">
                                <text class="coupon-unit" v-if="c.displayPrefix">{{ c.displayPrefix }}</text>
                                <text class="coupon-price">{{ c.displayValue }}</text>
                            </view>
                            <text class="coupon-limit">{{ c.limitText }}</text>
                        </view>
                        <view class="coupon-right">
                            <view class="coupon-name">{{ c.name }}</view>
                            <view class="coupon-expire">有效期至 {{ c.expire_time }}</view>
                            <view class="coupon-check" v-if="selectedCoupon && selectedCoupon.object_id === c.object_id">✓</view>
                        </view>
                    </view>
                    <!-- 不可用券 -->
                    <view class="coupon-group-title" v-if="unavailableCoupons.length > 0">不可用优惠券</view>
                    <view
                        class="coupon-card disabled"
                        v-for="c in unavailableCoupons"
                        :key="c.object_id"
                    >
                        <view class="coupon-left">
                            <view class="coupon-price-wrap">
                                <text class="coupon-unit" v-if="c.displayPrefix">{{ c.displayPrefix }}</text>
                                <text class="coupon-price">{{ c.displayValue }}</text>
                            </view>
                            <text class="coupon-limit">{{ c.disable_reason }}</text>
                        </view>
                        <view class="coupon-right">
                            <view class="coupon-name">{{ c.name }}</view>
                            <view class="coupon-expire">有效期至 {{ c.expire_time }}</view>
                        </view>
                    </view>
                    <!-- 不使用优惠券选项 -->
                    <view class="no-coupon" :class="!selectedCoupon ? 'no-coupon-active' : ''" @click="selectCoupon(null)">
                        <text class="no-coupon-text">不使用优惠券</text>
                        <view class="coupon-check" v-if="!selectedCoupon">✓</view>
                    </view>
                </scroll-view>
            </view>
        </view>

        <!-- 次卡/月卡选择面板 -->
        <view class="mask" :class="subscriptionPickerOpen ? 'show' : 'hide'" @click="closeSubscriptionPicker">
            <view class="coupon-picker" :class="subscriptionPickerOpen ? 'show' : ''" @click.stop>
                <view class="picker-header">
                    <text class="picker-title">选择可用卡包</text>
                    <text class="picker-close yticon icon-guanbi" @click="closeSubscriptionPicker"></text>
                </view>
                <scroll-view scroll-y class="picker-body">
                    <view class="unavailable-hint" v-if="availableSubscriptionCount === 0">
                        <text>{{ hoursCardBlocked ? cardPolicyText : '本单暂无可用次卡或月卡' }}</text>
                    </view>
                    <view class="subscription-slot-group" v-for="slotView in subscriptionSlotViews" :key="slotView.key">
                        <view class="coupon-group-title">{{ slotView.title }}</view>
                        <view class="subscription-card"
                            v-for="sub in slotView.items"
                            :key="sub.view_key"
                            :class="sub.selectedClass"
                            @click.stop="selectSubscriptionForSlot(slotView.key, sub)"
                        >
                            <view class="subscription-meter" :class="slotView.meterClass">
                                <view class="meter-main">
                                    <text class="meter-num">{{ sub.remaining_limit }}</text>
                                    <text class="meter-unit">{{ slotView.unit }}</text>
                                </view>
                                <text class="meter-label">{{ slotView.meterLabel }}</text>
                            </view>
                            <view class="subscription-info">
                                <view class="subscription-head">
                                    <text class="subscription-name">{{ sub.card_template.name }}</text>
                                    <text class="subscription-picked" v-if="sub.selected">已选</text>
                                </view>
                                <view class="subscription-tags">
                                    <text class="subscription-tag strong">{{ sub.primary_tag }}</text>
                                    <text class="subscription-tag muted" v-if="sub.secondary_tag">{{ sub.secondary_tag }}</text>
                                </view>
                                <view class="subscription-saving">本次节省 ¥{{ sub.discountAmountText }}</view>
                                <view class="subscription-meta">
                                    使用后剩 {{ sub.remaining_after_use }}{{ slotView.unit }} · 有效期至 {{ sub.formatted_expire }}
                                </view>
                                <view class="subscription-check" v-if="sub.selected">✓</view>
                            </view>
                        </view>
                        <view class="no-coupon" :class="slotView.noCouponClass" @click.stop="selectSubscriptionForSlot(slotView.key, null)">
                            <text class="no-coupon-text">{{ slotView.noUseText }}</text>
                            <view class="coupon-check" v-if="slotView.noCouponSelected">✓</view>
                        </view>
                    </view>
                    <view class="picker-actions" v-if="availableSubscriptionCount > 0">
                        <view class="picker-done-btn" @click="closeSubscriptionPicker">完成</view>
                    </view>
                </scroll-view>
            </view>
        </view>
    </view>
</template>

<script>
import { mapState, mapActions } from 'vuex';
import AUTH from '../../utils/auth.js';
import COUPON from '../../utils/coupon.js';
import OFFPEAK from '../../utils/offpeak.js';
import SUBSCRIPTION from '../../utils/subscription.js';
import MALL_NAV from '../../utils/mallNavigation.js';

function getHourFromDateTime(value) {
    const text = String(value || '');
    const timeText = text.indexOf(' ') >= 0 ? text.split(' ')[1] : text;
    const hour = parseInt(timeText.split(':')[0], 10);
    return Number.isFinite(hour) ? hour : null;
}

function getSelectsTotalHours(selects) {
    if (!Array.isArray(selects)) return 0;
    return selects.reduce((total, item) => {
        if (!Array.isArray(item) || item.length < 2) return total;
        const begin = getHourFromDateTime(item[0]);
        let end = getHourFromDateTime(item[1]);
        if (begin !== null && end === 0 && begin > 0) end = 24;
        if (begin === null || end === null || end <= begin) return total;
        return total + (end - begin);
    }, 0);
}

export default {
    data() {
        return {
            currentProduct: null,
            currentSelectDate: null,
            selectTimes: [],
            numOfPeople: 2,
            singlePersonPrice: 0,
            desc: '',

            // 优惠券
            couponPickerOpen: false,
            myCoupons: [],       // {object_id, name, discount, min_consume, expire_time, status, status_text}
            selectedCoupon: null,
            couponManuallySelected: false,

            // 积分
            usePoints: false,
            pointsToUse: 0,

            // 增值服务
            roomAddons: [],
            selectedAddons: [],
            addonsOpen: false,

            // 提交状态
            submitting: false,

            // 次卡/月卡
            priceDetailsOpen: false,
            mySubscriptions: [],
            recommendedRoomCards: [],
            selectedSubscriptionBySlot: SUBSCRIPTION.createSelectedState(),
            subscriptionSkippedBySlot: SUBSCRIPTION.createSkippedState(),
            subscriptionPickerOpen: false,
        };
    },

    computed: {
        ...mapState(['hasLogin', 'token', 'userInfo', 'constance', 'rechargeTiers']),

        safeUserInfo() {
            return this.userInfo || { points: 0, account_balance: 0, points_config: {} };
        },

        selectDate() {
            return this.currentSelectDate || '';
        },

        selectTimesStr() {
            if (this.selectTimes.length === 0) return '';
            return this.selectTimes.join(', ');
        },

        selectedTimeSummary() {
            if (!this.selectTimes.length) return '请返回重新选择';
            const first = String(this.selectTimes[0] || '').split('~');
            const last = String(this.selectTimes[this.selectTimes.length - 1] || '').split('~');
            const begin = OFFPEAK.formatTimeText(first[0] || '', false);
            const end = OFFPEAK.formatTimeText(last[1] || first[1] || '', true);
            return begin + '-' + end + ' · ' + this.selectedRoomHours + '小时';
        },

        hasValidBooking() {
            const hasProduct = !!(this.currentProduct && this.currentProduct.object_id);
            const hasSelects = this.selectTimes.length > 0 || (this.currentProduct && Array.isArray(this.currentProduct.selects) && this.currentProduct.selects.length > 0);
            return hasProduct && hasSelects;
        },

        capacityText() {
            const seats = this.currentProduct && Number(this.currentProduct.seats_count || 0);
            return seats > 0 ? '最多' + seats + '人' : '按实际到店人数计费';
        },

        decPeopleBtnClass() {
            return this.numOfPeople <= 1 ? 'stepper-btn disabled' : 'stepper-btn';
        },

        incPeopleBtnClass() {
            const max = (this.currentProduct && this.currentProduct.seats_count) || 10;
            return this.numOfPeople >= max ? 'stepper-btn disabled' : 'stepper-btn';
        },

        selectedRoomHours() {
            const selects = this.currentProduct && this.currentProduct.selects;
            const hours = getSelectsTotalHours(selects);
            return hours > 0 ? hours : this.selectTimes.length;
        },

        // ===== 闲时价（分时定价）：规则取自房间 offpeak_rules，与后端 room_pricing.py 同源 =====
        offpeakTimeList() {
            const list = [];
            (this.selectTimes || []).forEach(function(item) {
                const parts = String(item || '').split('~');
                if (parts.length !== 2) return;
                const begin = parseInt(String(parts[0]).split(':')[0], 10);
                let end = parseInt(String(parts[1]).split(':')[0], 10);
                if (!isNaN(begin) && end === 0 && begin > 0) end = 24;
                if (!isNaN(begin) && !isNaN(end) && end > begin) list.push([begin, end]);
            });
            return list;
        },

        // 逐小时分段计价：跨闲时/门市价时各段各按各价，与后端 price_appointment 一致
        offpeakQuote() {
            return OFFPEAK.priceAppointment(this.currentProduct, this.currentSelectDate, this.offpeakTimeList);
        },

        // 本次预约的平均小时单价（分）；单价不唯一时只用于展示
        effectiveHourPriceFen() {
            const quote = this.offpeakQuote;
            if (quote && quote.hours) return Math.floor(quote.roomFee / quote.hours);
            return Number(this.currentProduct && this.currentProduct.price_per_hour) || 0;
        },

        priceSegmentRows() {
            return OFFPEAK.segmentViews(this.offpeakQuote.segments);
        },
        hoursCardBlocked() {
            return this.offpeakQuote.hours > 0 && this.offpeakQuote.hourPrices.every(item => !OFFPEAK.cardAllowed(item.rule));
        },
        cardPolicyText() {
            if (this.hoursCardBlocked) return '所选闲时段不可抵扣小时卡；入场次卡按权益使用';
            if (this.isOffpeakActive) return '小时卡仅抵扣允许用卡的时段，不扣闲时禁用时段的额度';
            return '独立包厢常约可用小时卡';
        },
        isOffpeakActive() {
            return !!(this.offpeakQuote && this.offpeakQuote.isOffpeak);
        },

        isMixedPrice() {
            return !!(this.offpeakQuote && this.offpeakQuote.mixed);
        },

        offpeakSegmentsText() {
            return this.isMixedPrice ? OFFPEAK.describeSegments(this.offpeakQuote.segments) : '';
        },

        offpeakTagText() {
            return (this.offpeakQuote && this.offpeakQuote.label) || '闲时特惠';
        },

        offpeakOriginalHourlyText() {
            return '¥' + OFFPEAK.formatYuan(this.currentProduct && this.currentProduct.price_per_hour);
        },

        offpeakHourlyText() {
            return '¥' + OFFPEAK.formatYuan(this.effectiveHourPriceFen);
        },

        offpeakSaveAmount() {
            return OFFPEAK.formatYuan(Math.max(0, this.roomBaseFen - this.roomPriceFen));
        },

        // 包厢费的门市原价（划线展示用）
        roomBaseFen() {
            const base = Number(this.currentProduct && this.currentProduct.price_per_hour) || 0;
            return base * this.selectedRoomHours;
        },

        offpeakOriginalTotalText() {
            return OFFPEAK.formatYuan(this.roomBaseFen);
        },

        isNightOffpeak() {
            return ((this.offpeakQuote && this.offpeakQuote.rules) || []).some(function(rule) {
                return OFFPEAK.isNightRule(rule);
            });
        },

        // 禁券规则（与后端 blocks_coupon 一致）：
        // 1) 房间规则显式 coupon_allowed=false（如双人引流价）；2) 全局工作日折扣且后台未放开叠加
        // 时段跨多条规则时，任一条禁券则整单禁券
        offpeakBlocksCoupon() {
            return OFFPEAK.rulesBlockCoupon(this.offpeakQuote && this.offpeakQuote.rules, this.constance);
        },

        // 禁券时券池置空：选择面板不展示、也不再自动挑最优券
        couponPool() {
            return this.offpeakBlocksCoupon ? [] : this.myCoupons;
        },

        // 包厢费(分) —— 逐小时分段合计
        roomPriceFen() {
            if (!this.currentProduct || !this.currentProduct.price_per_hour) return 0;
            const quote = this.offpeakQuote;
            if (quote && quote.hours === this.selectedRoomHours) return quote.roomFee;
            return this.effectiveHourPriceFen * this.selectedRoomHours;
        },

        peoplePriceFen() {
            return this.singlePersonPrice * this.numOfPeople;
        },

        overnightFeeInfo() {
            return OFFPEAK.calculateOvernightFee(
                this.currentProduct,
                this.currentSelectDate,
                this.offpeakTimeList,
                this.numOfPeople
            );
        },

        overnightFeeFen() {
            return this.overnightFeeInfo.totalFee || 0;
        },

        overnightFeeText() {
            return (this.overnightFeeFen / 100).toFixed(2);
        },

        addonsPriceFen() {
            return this.selectedAddons.reduce((sum, a) => sum + (a.price || 0), 0);
        },

        addonsPrice() {
            return (this.addonsPriceFen / 100).toFixed(2);
        },

        addonTitleSub() {
            if (this.isNightOffpeak) return '夜场特惠，加份小食更配';
            return this.roomAddons.length + '项可选，布置和补给可提前准备';
        },

        addonRecommendationMap() {
            const map = {};
            const drinkSupply = this.findAddonByAnyKeywords(['饮品零食', '饮品', '零食补给'], ['生日']);
            const partyFood = this.findAddonByAnyKeywords(['多人小食', '小食盘'], ['生日']);
            const birthdaySupply = this.findAddonByAnyKeywords(['生日补给'], []);
            const birthdayDecor = this.findAddonByAllKeywords(['生日', '布置']);
            const atmosphereDecor = this.findAddonByAnyKeywords(['氛围布置', '气球', '桌花'], ['生日']);
            const peopleCount = Number(this.numOfPeople || 0);

            const put = (addon, config) => {
                if (!addon || !addon.object_id) return;
                const old = map[addon.object_id];
                if (!old || config.priority > old.priority) {
                    map[addon.object_id] = config;
                }
            };

            if (peopleCount >= 4) {
                put(partyFood, {
                    priority: 100,
                    tag: peopleCount + '人推荐',
                    title: '多人小食盘',
                    reason: '当前' + peopleCount + '人，先备共享小食，减少中途出包厢加单。'
                });
                put(drinkSupply, {
                    priority: 80,
                    tag: '饮品补给',
                    title: '饮品零食补给',
                    reason: '多人局容易边玩边吃，饮品零食提前备好更省心。'
                });
            } else {
                put(drinkSupply, {
                    priority: 100,
                    tag: '小局推荐',
                    title: '饮品零食补给',
                    reason: '适合2-3人休闲小局，饮品和零食一次备好。'
                });
                put(partyFood, {
                    priority: 70,
                    tag: '多人可选',
                    title: '多人小食盘',
                    reason: '如果会待得久或边玩边吃，可以提前加选小食盘。'
                });
            }

            put(birthdaySupply, {
                priority: 60,
                tag: '庆生推荐',
                title: '生日补给包',
                reason: '适合生日和庆祝场景，布置和补给一次解决。'
            });
            put(birthdayDecor, {
                priority: 55,
                tag: '庆生布置',
                title: '生日布置',
                reason: '提前加选，到店前布置好，适合朋友生日小聚。'
            });
            put(atmosphereDecor, {
                priority: 45,
                tag: '拍照氛围',
                title: '氛围布置',
                reason: '适合约会、庆祝、拍照打卡，建议提前预约。'
            });

            return map;
        },

        displayRoomAddons() {
            const recommendationMap = this.addonRecommendationMap;
            return this.roomAddons.map(a => {
                const selected = this.isAddonSelected(a);
                const recommendation = recommendationMap[a.object_id] || {};
                return Object.assign({}, a, {
                    selected: selected,
                    selectedClass: selected ? 'checked' : '',
                    displayName: this.formatAddonName(a.name),
                    displayPrice: this.formatAddonPrice(a.price),
                    recommendPriority: recommendation.priority || 0,
                    recommendTag: recommendation.tag || '',
                    recommendTitle: recommendation.title || '',
                    recommendReason: recommendation.reason || '',
                });
            }).sort((a, b) => {
                if (b.recommendPriority !== a.recommendPriority) {
                    return b.recommendPriority - a.recommendPriority;
                }
                return 0;
            });
        },

        originalPriceFen() {
            return this.roomPriceFen + this.peoplePriceFen + this.addonsPriceFen + this.overnightFeeFen;
        },

        // 房间+人数小计（会员折扣基数，不含增值服务）
        roomSubtotalFen() {
            return this.roomPriceFen + this.peoplePriceFen;
        },

        roomSubtotal() {
            return (this.roomSubtotalFen / 100).toFixed(2);
        },

        originalPrice() {
            return (this.originalPriceFen / 100).toFixed(2);
        },

        roomPrice() {
            return (this.roomPriceFen / 100).toFixed(2);
        },

        roomHourlyPriceText() {
            const price = this.effectiveHourPriceFen;
            const amount = price / 100;
            return amount % 1 === 0 ? amount.toFixed(0) : amount.toFixed(1);
        },

        personPriceText() {
            const amount = Number(this.singlePersonPrice || 0) / 100;
            return amount % 1 === 0 ? amount.toFixed(0) : amount.toFixed(1);
        },

        peoplePrice() {
            return (this.peoplePriceFen / 100).toFixed(2);
        },

        memberLevelName() {
            return (this.userInfo && this.userInfo.member_level_name) || '';
        },

        userDiscount() {
            return (this.userInfo && this.userInfo.discount) || 100;
        },

        memberDiscountText() {
            const d = this.userDiscount;
            if (!d || d >= 100) return '';
            const val = d / 10;
            return (val % 1 === 0 ? val.toFixed(0) : val.toFixed(1)) + '折';
        },

        subscriptionContext() {
            return {
                mySubscriptions: this.mySubscriptions,
                selectedBySlot: this.selectedSubscriptionBySlot,
                skippedBySlot: this.subscriptionSkippedBySlot,
                currentProduct: this.currentProduct,
                hourPrices: this.offpeakQuote ? this.offpeakQuote.hourPrices : [],
                selectedRoomHours: this.selectedRoomHours,
                numOfPeople: this.numOfPeople,
                singlePersonPrice: this.singlePersonPrice,
            };
        },

        subscriptionSlotViews() {
            const selectedBySlot = this.selectedSubscriptionBySlot;
            return SUBSCRIPTION.buildSlotViews(this.subscriptionContext).map(slotView => {
                const selected = SUBSCRIPTION.getSelected(selectedBySlot, slotView.key);
                return Object.assign({}, slotView, {
                    noCouponClass: selected ? '' : 'no-coupon-active',
                    noCouponSelected: !selected,
                    items: slotView.items.map(sub => Object.assign({}, sub, {
                        selected: SUBSCRIPTION.isSelected(selectedBySlot, slotView.key, sub),
                        selectedClass: SUBSCRIPTION.isSelected(selectedBySlot, slotView.key, sub) ? 'selected' : '',
                        discountAmountText: this.formatMoney(sub.discount_amount_fen),
                    })),
                });
            });
        },

        availableSubscriptionCount() {
            return SUBSCRIPTION.getAvailableCount(this.subscriptionContext);
        },

        hasSubscriptionDiscount() {
            return this.subscriptionDiscountAmountFen > 0;
        },

        subscriptionSummaryText() {
            if (this.availableSubscriptionCount === 0) {
                return this.cardPolicyText;
            }
            return SUBSCRIPTION.getSummaryText(this.subscriptionContext);
        },

        subscriptionActionText() {
            return SUBSCRIPTION.getActionText(this.subscriptionContext);
        },

        subscriptionMetrics() {
            return SUBSCRIPTION.getMetrics(this.subscriptionContext);
        },

        subscriptionDeductedHours() {
            return this.subscriptionMetrics.deductedHours;
        },

        subscriptionEntryDeductedPeople() {
            return this.subscriptionMetrics.entryDeductedCount;
        },

        subscriptionRoomDiscountFen() {
            return this.subscriptionMetrics.roomDiscountFen;
        },

        selfEntryFeeDiscountFen() {
            return this.subscriptionMetrics.entryDiscountFen;
        },

        subscriptionDiscountAmountFen() {
            return this.subscriptionMetrics.totalDiscountFen;
        },

        subscriptionDiscountText() {
            return this.formatMoney(this.subscriptionDiscountAmountFen);
        },

        subscriptionRoomDiscountText() {
            return this.formatMoney(this.subscriptionRoomDiscountFen);
        },

        selfEntryFeeDiscountText() {
            return this.formatMoney(this.selfEntryFeeDiscountFen);
        },

        subscriptionUsagesPayload() {
            return SUBSCRIPTION.buildUsagesPayload(this.subscriptionContext);
        },

        // 会员折扣金额(分)
        // 和后端一致: int(price * (1 - rate)) 截断取整
        // 注意：会员折扣只应用于卡包抵扣后的房间+人数的剩余现金部分，不含增值服务
        memberDiscountAmountFen() {
            const d = this.userDiscount;
            if (!d || d >= 100 || !this.currentProduct || !this.currentProduct.price_per_hour) return 0;
            const remainingRoomFee = Math.max(0, this.roomPriceFen - this.subscriptionRoomDiscountFen);
            const remainingPeopleFee = Math.max(0, (this.numOfPeople - this.subscriptionEntryDeductedPeople) * this.singlePersonPrice);
            const memberDiscountBase = remainingRoomFee + remainingPeopleFee;
            // 与后端 PricingEngine 完全一致：折扣 = base - int(base * 折扣率 / 100)
            // 用 (1 - rate/100) 再取整在非整除时会与后端差 1 分
            return memberDiscountBase - Math.floor(memberDiscountBase * d / 100);
        },

        memberDiscountAmount() {
            return (this.memberDiscountAmountFen / 100).toFixed(2);
        },

        // 折后价格(分)
        afterMemberPriceFen() {
            return this.originalPriceFen - this.subscriptionDiscountAmountFen - this.memberDiscountAmountFen;
        },

        // 积分相关
        // 积分最大可用(整数,根据配置的步长和上限生成档位)
        pointsStep() {
            return this.safeUserInfo.points_config && this.safeUserInfo.points_config.points_step || 100;
        },
        pointsMaxUse() {
            return this.safeUserInfo.points_config && this.safeUserInfo.points_config.points_max_use || 10000;
        },
        pointsMinUse() {
            return this.safeUserInfo.points_config && this.safeUserInfo.points_config.points_min_use || 100;
        },

        pointsToFen() {
            return this.safeUserInfo.points_config && this.safeUserInfo.points_config.points_to_fen || 1;
        },
        pointsAmountLimit() {
            const rate = Number(this.pointsToFen) || 0;
            if (rate <= 0) return 0;
            return Math.floor(Math.max(0, this.afterMemberPriceFen - this.couponDiscountFen) / rate);
        },
        maxUsablePoints() {
            // 档位上限 = min(用户积分余额, 配置上限, 当前待支付现金额),并向下取整到步长的整数倍
            const step = Math.max(1, Number(this.pointsStep) || 1);
            const raw = Math.min(this.safeUserInfo.points || 0, this.pointsMaxUse, this.pointsAmountLimit);
            return Math.floor(raw / step) * step;
        },

        canUsePoints() {
            // 必须满配置的最低门槛，且向下取整后有可用积分才能用
            return this.safeUserInfo.points >= this.pointsMinUse
                && this.maxUsablePoints >= this.pointsMinUse
                && this.afterMemberPriceFen > 0;
        },

        pointsConvertMoney() {
            return (this.pointsToUse * this.pointsToFen / 100).toFixed(2);
        },
        maxPointsConvertMoney() {
            return (this.maxUsablePoints * this.pointsToFen / 100).toFixed(2);
        },
        pointsUsageLabel() {
            return '已选 ' + this.pointsToUse + ' 积分';
        },
        pointsUnavailableText() {
            const points = Number(this.safeUserInfo.points || 0);
            if (points <= 0) return '当前0积分，消费预约可获取积分';
            if (points < this.pointsMinUse) return '再攒 ' + (this.pointsMinUse - points) + ' 积分即可抵扣';
            const minAmount = (this.pointsMinUse * this.pointsToFen / 100).toFixed(2);
            if (this.maxUsablePoints < this.pointsMinUse) return '本单满 ¥' + minAmount + ' 可使用积分抵扣';
            return '当前积分暂不可用';
        },

        // 积分抵扣后剩余(分)
        afterPointsPriceFen() {
            if (!this.usePoints) return this.afterMemberPriceFen;
            return Math.max(0, this.afterMemberPriceFen - this.pointsToUse * this.pointsToFen);
        },

        // 优惠券预估优惠金额(分)
        // 折扣基数用 afterMemberPriceFen（会员折扣后、积分抵扣前的金额）
        couponDiscountFen() {
            return COUPON.calcCouponDiscount(this.selectedCoupon, this.afterMemberPriceFen);
        },

        // 优惠券相关
        couponDiscount() {
            if (!this.selectedCoupon) return '0.00';
            return (this.couponDiscountFen / 100).toFixed(2);
        },

        // 优惠券减免后(分)
        afterCouponPriceFen() {
            if (!this.selectedCoupon) return this.afterPointsPriceFen;
            return Math.max(0, this.afterPointsPriceFen - this.couponDiscountFen);
        },

        // 可用/不可用优惠券
        // 门槛判断基于 afterMemberPriceFen(会员折扣后),和后端一致
        availableCoupons() {
            return COUPON.getAvailableCoupons(this.couponPool, this.afterMemberPriceFen);
        },

        unavailableCoupons() {
            return COUPON.getUnavailableCoupons(this.couponPool, this.afterMemberPriceFen);
        },

        // 最终实付金额(分) — 仅含优惠(会员+优惠券+积分)，余额在支付页面处理
        finalPriceFen() {
            return this.afterCouponPriceFen;
        },

        actualPrice() {
            return (this.finalPriceFen / 100).toFixed(2);
        },

        totalDiscountFen() {
            return Math.max(0, this.originalPriceFen - this.finalPriceFen);
        },

        totalDiscountText() {
            return this.formatMoney(this.totalDiscountFen);
        },

        accountBalanceText() {
            return this.formatMoney(this.safeUserInfo.account_balance || 0);
        },

        // 余额是否足够支付优惠后金额（仅提示用，不在下单时抵扣）
        balanceEnough() {
            return (this.safeUserInfo.account_balance || 0) >= this.afterCouponPriceFen;
        },

        balanceShortfall() {
            return Math.max(0, this.afterCouponPriceFen - (this.safeUserInfo.account_balance || 0));
        },

        balanceShortfallText() {
            return this.formatMoney(this.balanceShortfall);
        },

        recommendedRoomCardOffer() {
            if (this.hasSubscriptionDiscount || this.availableSubscriptionCount > 0 || this.hoursCardBlocked) return null;
            if (!this.selectedRoomHours || !this.effectiveHourPriceFen || !this.recommendedRoomCards.length) return null;
            const roomId = this.currentProduct && this.currentProduct.object_id ? String(this.currentProduct.object_id) : '';
            const eligible = this.recommendedRoomCards.filter(c => {
                if (!c || c.can_purchase === false) return false;
                const t = SUBSCRIPTION.getCardTargetType ? SUBSCRIPTION.getCardTargetType(c) : Number(c.target_type);
                if (t !== 2 || Number(c.total_limit) <= 0 || Number(c.price) <= 0) return false;
                if (Array.isArray(c.usable_rooms) && c.usable_rooms.length > 0 && roomId) {
                    const ok = c.usable_rooms.some(r => String((r && typeof r === 'object') ? r.object_id : r) === roomId);
                    if (!ok) return false;
                }
                return true;
            });
            if (!eligible.length) return null;
            const withRate = eligible.map(c => ({
                card: c,
                unitHourFen: Math.round(Number(c.price) / Number(c.total_limit)),
            })).filter(x => x.unitHourFen < this.effectiveHourPriceFen)
               .sort((a, b) => Number(a.card.price) - Number(b.card.price));
            if (!withRate.length) return null;
            const pick = withRate[0];
            const c = pick.card;
            const rule = SUBSCRIPTION.getUsageRule ? SUBSCRIPTION.getUsageRule(c, SUBSCRIPTION.SLOT_ROOM_HOURS) : null;
            const maxPerOrder = rule ? (Number(rule.max_per_order) || 0) : 0;
            const covered = maxPerOrder > 0 ? Math.min(this.selectedRoomHours, maxPerOrder, Number(c.total_limit)) : Math.min(this.selectedRoomHours, Number(c.total_limit));
            const estSaveFen = Math.max(0, (this.effectiveHourPriceFen - pick.unitHourFen) * covered);
            if (estSaveFen <= 0) return null;
            const fmtYuan = fen => {
                const v = Math.max(0, Number(fen) || 0) / 100;
                return v % 1 === 0 ? v.toFixed(0) : v.toFixed(1);
            };
            return {
                card: c,
                badgeText: '本单约省¥' + fmtYuan(estSaveFen),
                title: '换「' + c.name + '」折合 ¥' + fmtYuan(pick.unitHourFen) + '/时',
                desc: '当前房费 ¥' + fmtYuan(this.effectiveHourPriceFen) + '/时 · 买完自动返回抵扣（入场费另计）',
                ctaText: '去看看 ›',
            };
        },

        rechargeRecommendTier() {
            const shortfallFen = this.balanceShortfall;
            if (shortfallFen <= 0) return null;
            const rawTiers = Array.isArray(this.rechargeTiers) && this.rechargeTiers.length > 0
                ? this.rechargeTiers
                : [
                    { amount: 200, present: 20, bonus: 0 },
                    { amount: 300, present: 50, bonus: 100 },
                    { amount: 500, present: 90, bonus: 300 },
                    { amount: 1000, present: 200, bonus: 1000 },
                ];
            const tiers = rawTiers
                .map(t => ({ amount: Number(t.amount) || 0, present: Number(t.present) || 0 }))
                .filter(t => t.amount > 0)
                .sort((a, b) => a.amount - b.amount);
            if (!tiers.length) return null;
            const currentFen = Number(this.safeUserInfo.account_balance || 0);
            const totalFen = this.afterCouponPriceFen;
            return tiers.find(t => currentFen + (t.amount + t.present) * 100 >= totalFen) || tiers[tiers.length - 1];
        },

        rechargeRecommendAmount() {
            return this.rechargeRecommendTier ? this.rechargeRecommendTier.amount : 0;
        },

        rechargeRecommendText() {
            const tier = this.rechargeRecommendTier;
            if (!tier) return '充值';
            const currentFen = Number(this.safeUserInfo.account_balance || 0);
            const remainFen = currentFen + (tier.amount + tier.present) * 100 - this.afterCouponPriceFen;
            if (tier.present > 0 && remainFen >= 0) {
                return '充¥' + tier.amount + '送¥' + tier.present + '，付完剩¥' + this.formatMoney(remainFen);
            }
            if (tier.present > 0) return '充¥' + tier.amount + '送¥' + tier.present;
            return '充' + tier.amount + '元更省心';
        },

        submitDisabled() {
            return this.submitting;
        },
    },

    watch: {
        offpeakQuote() {
            this.syncSubscriptionSelection();
            this.syncCouponSelection();
        },
        afterMemberPriceFen() {
            this.syncPointUsage();
            this.syncCouponSelection();
        },

        maxUsablePoints() {
            this.syncPointUsage();
        },

        selectedCoupon() {
            this.syncPointUsage();
        },

        myCoupons() {
            this.syncCouponSelection();
        },

        // 切到优惠价时段时清掉已选优惠券（券池置空不会自动清掉旧选择）
        offpeakBlocksCoupon(value) {
            if (value && this.selectedCoupon) {
                this.selectedCoupon = null;
                this.couponManuallySelected = false;
                this.couponPickerOpen = false;
            }
        },

        mySubscriptions() {
            this.syncSubscriptionSelection();
        },

        numOfPeople() {
            this.syncSubscriptionSelection();
        },
    },

    onLoad(option) {
        this._subscriptionPurchasedHandler = () => {
            this.loadMySubscriptions();
            setTimeout(() => this.loadMySubscriptions(), 1200);
        };
        uni.$on('subscriptionPurchased', this._subscriptionPurchasedHandler);
        const roomData = this.$store.state.currentRoom || {};
        const selectItem = this.$store.state.currentSelectItem || {};
        this.currentProduct = Object.keys(selectItem).length ? selectItem : roomData;

        // 日期兜底
        if (!this.currentSelectDate) {
            const d = new Date();
            this.currentSelectDate = d.getFullYear() + '-' + (d.getMonth() + 1).toString().padStart(2, '0') + '-' + d.getDate().toString().padStart(2, '0');
        }

        const selects = (selectItem.selects || roomData.selects || []).slice().sort((a, b) =>
            String((a && a[0]) || '').localeCompare(String((b && b[0]) || ''))
        );

        this.selectTimes = [];
        for (let i = 0; i < selects.length; i++) {
            const [begin_time = '', end_time = ''] = selects[i];
            if (!begin_time || !end_time) continue;
            const bParts = begin_time.split(' ');
            const eParts = end_time.split(' ');
            if (bParts.length < 2 || eParts.length < 2) continue;
            const [begin_date, pre_time] = bParts;
            const [end_date, next_time] = eParts;
            this.currentSelectDate = begin_date;
            const pre = pre_time.slice(0, -3);  // 去掉末尾 :00
            let next = next_time.slice(0, -3);
            if (next === '00:00' && pre !== '00:00') next = '24:00';
            this.selectTimes.push(`${pre}~${next}`);
        }

        // switchTab 会卸载结算页；仅恢复本地输入，优惠与卡包仍走正常校验。
        const checkoutDraft = MALL_NAV.takeCheckoutDraft('room_checkout', option && option.mall_return_id);
        const addonIds = this.restoreCheckoutDraft(checkoutDraft);
        this.singlePersonPrice = this.currentProduct.price_per_person || 0;
        // 夜场闲时价命中时默认展开增值服务，顺手引导加购小食
        if (this.isNightOffpeak) this.addonsOpen = true;
        // 禁券开关读自 constance，直接进本页时也要确保已加载（store 内有缓存）
        if (this.$store && typeof this.$store.dispatch === 'function') {
            this.$store.dispatch('getConstanceInfo').catch(() => {});
            this.$store.dispatch('getRechargeTiers').catch(() => {});
        }
        this.loadMyCoupons();
        this.loadMySubscriptions();
        this.loadRecommendedRoomCards();
        this.loadRoomAddons().then(() => {
            // 从最新服务目录恢复选择，不能复用购卡前的服务价格。
            if (addonIds.length) this.selectedAddons = this.roomAddons.filter(addon => addonIds.indexOf(addon.object_id) >= 0);
        });
    },

    onShow() {
        if (!this._hasShownOnce) {
            this._hasShownOnce = true;
            return;
        }
        if (this.token) {
            this.getUserInfo(true).catch(() => {});
            this.loadMyCoupons();
            this.loadMySubscriptions();
        }
    },

    onUnload() {
        if (this._subscriptionPurchasedHandler) {
            uni.$off('subscriptionPurchased', this._subscriptionPurchasedHandler);
        }
    },

    methods: {
        ...mapActions(['loginAndRegister', 'getUserInfo']),

        getBookingSignature() {
            const state = this.$store && this.$store.state || {};
            const selectItem = state.currentSelectItem || {};
            const room = state.currentRoom || {};
            const selects = this.currentProduct && this.currentProduct.selects || selectItem.selects || room.selects || [];
            return JSON.stringify(selects);
        },

        restoreCheckoutDraft(draft) {
            if (!draft || !this.currentProduct || draft.roomId !== this.currentProduct.object_id ||
                draft.bookingSignature !== this.getBookingSignature()) return [];
            const count = Number(draft.numOfPeople);
            const max = Number(this.currentProduct.seats_count) || 10;
            if (Number.isInteger(count) && count >= 1 && count <= max) this.numOfPeople = count;
            if (typeof draft.desc === 'string') this.desc = draft.desc;
            return Array.isArray(draft.selectedAddonIds) ? draft.selectedAddonIds : [];
        },

        // 加载我的优惠券
        async loadMyCoupons() {
            if (!this.token) return;
            try {
                const res = await AUTH.getMyCoupons(this.token, 0);
                if (res && res._status === 0) {
                    const coupons = res.data || [];
                    this.myCoupons = COUPON.normalizeCoupons(coupons);
                }
            } catch (e) {
                console.log('load coupons error:', e);
            }
        },

        // 加载我的次卡/月卡
        async loadMySubscriptions() {
            if (!this.token) return;
            try {
                const roomId = this.currentProduct && this.currentProduct.object_id;
                const res = await AUTH.getUserSubscriptions(this.token, 1, null, roomId);
                if (res && res._status === 0) {
                    this.mySubscriptions = res.data || [];
                    this.$nextTick(() => {
                        this.syncSubscriptionSelection();
                    });
                }
            } catch (e) {
                console.log('load subscriptions error:', e);
            }
        },

        getSelectedSubscription(slot) {
            return SUBSCRIPTION.getSelected(this.selectedSubscriptionBySlot, slot);
        },

        setSubscriptionState(slot, sub, skipped) {
            if (this.$set) {
                this.$set(this.subscriptionSkippedBySlot, slot, skipped);
                this.$set(this.selectedSubscriptionBySlot, slot, sub);
            } else {
                this.subscriptionSkippedBySlot[slot] = skipped;
                this.selectedSubscriptionBySlot[slot] = sub;
            }
        },

        setSelectedSubscription(slot, sub) {
            if (sub) {
                SUBSCRIPTION.SLOT_DEFS.forEach(def => {
                    if (def.key === slot) return;
                    const selected = SUBSCRIPTION.getSelected(this.selectedSubscriptionBySlot, def.key);
                    const shouldClear = selected && (
                        selected.object_id === sub.object_id ||
                        !SUBSCRIPTION.isStackable(selected) ||
                        !SUBSCRIPTION.isStackable(sub)
                    );
                    const shouldSkip = shouldClear || !SUBSCRIPTION.isStackable(sub);
                    if (shouldClear || shouldSkip) {
                        this.setSubscriptionState(
                            def.key,
                            shouldClear ? null : SUBSCRIPTION.getSelected(this.selectedSubscriptionBySlot, def.key),
                            shouldSkip
                        );
                    }
                });
            }
            this.setSubscriptionState(slot, sub, !sub);
        },

        isSubscriptionSelected(slot, sub) {
            return SUBSCRIPTION.isSelected(this.selectedSubscriptionBySlot, slot, sub);
        },

        syncSubscriptionSelection() {
            const nextBySlot = SUBSCRIPTION.resolveSelection(this.subscriptionContext);
            SUBSCRIPTION.SLOT_DEFS.forEach(def => {
                const next = nextBySlot[def.key] || null;
                if (this.$set) {
                    this.$set(this.selectedSubscriptionBySlot, def.key, next);
                } else {
                    this.selectedSubscriptionBySlot[def.key] = next;
                }
            });
        },

        openSubscriptionPicker() {
            if (this.availableSubscriptionCount === 0) {
                if (this.hoursCardBlocked) {
                    uni.showToast({ title: '所选闲时时段不可使用包厢小时卡', icon: 'none' });
                    return;
                }
                this.goBuySubscription();
                return;
            }
            this.subscriptionPickerOpen = true;
        },

        closeSubscriptionPicker() {
            this.subscriptionPickerOpen = false;
        },

        selectSubscriptionForSlot(slot, sub) {
            this.setSelectedSubscription(slot, sub);
            if (sub) this.syncSubscriptionSelection();
        },

        async loadRecommendedRoomCards() {
            if (typeof AUTH.getSubscriptionCards !== 'function') return;
            try {
                const res = await AUTH.getSubscriptionCards(this.token || undefined);
                if (res && res._status === 0 && Array.isArray(res.data)) {
                    this.recommendedRoomCards = res.data;
                }
            } catch (e) {}
        },

        goBuyRecommendedRoomCard() {
            const offer = this.recommendedRoomCardOffer;
            if (!offer || !offer.card || !offer.card.object_id) {
                this.goBuySubscription();
                return;
            }
            const amount = Math.ceil(this.roomPriceFen / 100);
            AUTH.trackEvent({
                event: 'subscription_entry_click',
                page_path: 'pages/order/createOrder',
                source: 'room_checkout',
                card_id: offer.card.object_id
            }, this.token).catch(function() {});
            const intent = {
                source: 'room_checkout', targetType: 2, amount, returnToCheckout: true,
                returnUrl: '/pages/order/createOrder',
                returnDraft: {
                    roomId: this.currentProduct && this.currentProduct.object_id,
                    bookingSignature: this.getBookingSignature(),
                    numOfPeople: this.numOfPeople,
                    desc: this.desc,
                    selectedAddonIds: this.selectedAddons.map(addon => addon.object_id)
                }
            };
            if (typeof MALL_NAV.openCardConfirm === 'function') {
                MALL_NAV.openCardConfirm(offer.card.object_id, intent);
            } else {
                MALL_NAV.openCardMall(intent);
            }
        },

        goBuySubscription() {
            const amount = Math.ceil(this.roomPriceFen / 100);
            AUTH.trackEvent({
                event: 'subscription_entry_click',
                page_path: 'pages/order/createOrder',
                source: 'room_checkout'
            }, this.token).catch(function() {});
            MALL_NAV.openCardMall({
                source: 'room_checkout', targetType: 2, amount, returnToCheckout: true,
                returnUrl: '/pages/order/createOrder',
                returnDraft: {
                    roomId: this.currentProduct && this.currentProduct.object_id,
                    bookingSignature: this.getBookingSignature(),
                    numOfPeople: this.numOfPeople,
                    desc: this.desc,
                    selectedAddonIds: this.selectedAddons.map(addon => addon.object_id)
                }
            });
        },

        // 打开优惠券选择面板
        openCouponPicker() {
            if (this.offpeakBlocksCoupon) {
                uni.showToast({ title: '本单已享优惠价，不可再叠加优惠券', icon: 'none' });
                return;
            }
            this.couponPickerOpen = true;
        },

        closeCouponPicker() {
            this.couponPickerOpen = false;
        },

        // 选择优惠券
        selectCoupon(coupon) {
            this.couponManuallySelected = true;
            this.selectedCoupon = coupon;
            this.couponPickerOpen = false;
        },

        syncCouponSelection() {
            if (this.offpeakBlocksCoupon) {
                const removed = !!this.selectedCoupon;
                this.selectedCoupon = null;
                this.couponPickerOpen = false;
                return !removed;
            }
            const result = COUPON.resolveCouponSelection(
                this.couponPool,
                this.selectedCoupon,
                this.afterMemberPriceFen,
                this.couponManuallySelected
            );
            this.selectedCoupon = result.selectedCoupon;
            this.couponManuallySelected = result.manuallySelected;
            return result.selectedAvailable;
        },

        syncPointUsage() {
            if (!this.canUsePoints) {
                this.usePoints = false;
                this.pointsToUse = 0;
                return;
            }
            if (!this.usePoints) {
                this.pointsToUse = 0;
                return;
            }
            const step = Math.max(1, Number(this.pointsStep) || 1);
            let val = Math.min(this.pointsToUse || this.maxUsablePoints, this.maxUsablePoints);
            val = Math.floor(val / step) * step;
            if (val < this.pointsMinUse) val = this.pointsMinUse;
            this.pointsToUse = Math.min(val, this.maxUsablePoints);
        },

        // 人数增减
        incPeople() {
            const max = this.currentProduct && this.currentProduct.seats_count || 10;
            if (this.numOfPeople < max) this.numOfPeople++;
        },
        decPeople() {
            if (this.numOfPeople > 1) this.numOfPeople--;
        },

        // 切换积分使用
        togglePoints(e) {
            const enabled = !!e.detail.value && this.canUsePoints;
            this.usePoints = enabled;
            if (!enabled) {
                this.pointsToUse = 0;
            } else {
                this.pointsToUse = this.maxUsablePoints;
            }
        },

        onPointsChange(e) {
            if (!this.canUsePoints) {
                this.pointsToUse = 0;
                return;
            }
            const step = Math.max(1, Number(this.pointsStep) || 1);
            let val = Math.floor(e.detail.value / step) * step;
            val = Math.max(this.pointsMinUse, Math.min(val, this.maxUsablePoints));
            this.pointsToUse = val;
        },



        // 提交订单
        async submitOrder() {
            if (!this.hasLogin) {
                uni.showModal({ title: '提示', content: '请先登录再提交订单', success: (res) => {
                    if (res.confirm) {
                        this.loginAndRegister().then(() => {
                            this.loadMyCoupons();
                            this.loadMySubscriptions();
                        }).catch(() => {});
                    }
                }});
                return;
            }
            if (this.submitDisabled) return;
            if (!this.hasValidBooking) {
                uni.showToast({ title: '预约时段已失效，请返回重新选择', icon: 'none' });
                return;
            }
            this.syncPointUsage();
            if (!this.syncCouponSelection()) {
                uni.showToast({ title: '已移除不可用优惠券，请确认金额', icon: 'none' });
                return;
            }
            const maxPeople = this.currentProduct && this.currentProduct.seats_count || 0;
            if (maxPeople > 0 && this.numOfPeople > maxPeople) {
                uni.showToast({ title: '预约人数不能超过房间容纳人数(' + maxPeople + '人)', icon: 'none' });
                this.submitting = false;
                return;
            }
            const bookingSelects = (
                this.currentProduct && this.currentProduct.selects || []
            ).slice().sort((a, b) => String(a && a[0] || '').localeCompare(String(b && b[0] || '')));
            if (!bookingSelects.length) {
                uni.showToast({ title: '预约时段已失效，请返回重新选择', icon: 'none' });
                return;
            }
            for (let i = 1; i < bookingSelects.length; i += 1) {
                if (bookingSelects[i - 1][1] !== bookingSelects[i][0]) {
                    uni.showToast({ title: '预约时段需连续，分开到店请分别下单', icon: 'none' });
                    return;
                }
            }
            this.currentProduct.selects = bookingSelects;
            this.submitting = true;

            // 非强制请求订阅消息（失败不影响下单）
            this.$store.dispatch('requestSubscribeMessage').catch(() => {});

            try {
                // 构建时间列表
                const timeList = [];
                this.currentProduct.selects.forEach(item => {
                    const interval = [];
                    const [, pre_time] = item[0].split(' ');
                    const [, next_time] = item[1].split(' ');
                    const pre = pre_time.slice(0, -3);
                    const next = next_time.slice(0, -3);
                    const beginHour = parseInt(pre, 10);
                    let endHour = parseInt(next, 10);
                    if (endHour === 0 && beginHour > 0) endHour = 24;
                    interval.push(beginHour);
                    interval.push(endHour);
                    timeList.push(interval);
                });

                const param = {
                    order_type: 1,
                    room_id: this.currentProduct.object_id,
                    contact_name: this.safeUserInfo.nickname || this.safeUserInfo.username || '',
                    user_count: this.numOfPeople,
                    date: this.currentSelectDate,
                    time_list: timeList,
                    remark: this.desc,
                    use_points: this.usePoints ? this.pointsToUse : 0,
                    coupon_id: this.selectedCoupon ? this.selectedCoupon.object_id : null,
                    addons: this.selectedAddons.map(a => a.object_id),
                    expected_amount: this.finalPriceFen,
                    subscription_usages: this.subscriptionUsagesPayload,
                };

                const res = await AUTH.checkout(this.token, param);
                if (!res) {
                    this.submitting = false;
                    return;
                }
                if (res._status !== undefined && res._status !== 0) {
                    uni.showToast({ title: res._reason || '创建订单失败', icon: 'none' });
                    return;
                }
                if (!res.data || !res.data.order_number) {
                    uni.showToast({ title: '创建订单失败，请重试', icon: 'none' });
                    return;
                }

                const orderNumber = res.data.order_number;
                const paymentUrl = `/pages/order/payment?parent_sn=${orderNumber}&entry=1&data=${encodeURIComponent(JSON.stringify(res.data))}`;

                // 交叉验证:前后端金额是否一致
                if (res.data._amount_mismatch) {
                    console.warn('金额不一致:', '前端预估=', res.data._expected_amount, '后端实际=', res.data._actual_amount);
                    const actualYuan = this.formatMoney(res.data._actual_amount !== undefined ? res.data._actual_amount : res.data.pay_amount);
                    uni.showModal({
                        title: '金额已按最新规则核定',
                        content: '本单实际应付金额为 ¥' + actualYuan + '，请在支付页核对后完成支付。',
                        showCancel: false,
                        confirmText: '去支付',
                        success: () => {
                            uni.redirectTo({ url: paymentUrl });
                        },
                    });
                    return;
                }

                // 有金额需支付,跳转支付页面(以后端返回的 pay_amount 为准)
                uni.redirectTo({ url: paymentUrl });
            } catch (e) {
                console.error('submit order error:', e);
                const msg = (e && (e._reason || (e.data && (e.data._reason || e.data.detail)) || e.message)) || '创建订单失败';
                uni.showToast({ title: msg, icon: 'none' });
            } finally {
                this.submitting = false;
            }
        },

        // 去充值
        goRecharge() {
            const amount = this.rechargeRecommendAmount || 300;
            uni.navigateTo({ url: '/pages/user/deposit/deposit?amount=' + amount });
        },

        goBackAppoint() {
            uni.switchTab({ url: '/pages/tabBar/appoint/appoint' });
        },

        changeTimeSlots() {
            uni.navigateBack({
                fail: () => {
                    this.goBackAppoint();
                }
            });
        },

        // 加载房间增值服务
        async loadRoomAddons() {
            if (!this.currentProduct || !this.currentProduct.object_id) return;
            try {
                const res = await AUTH.getRoomAddons(this.token, this.currentProduct.object_id);
                if (res && res._status === 0) {
                    this.roomAddons = res.data || [];
                }
            } catch (e) {
                console.log('load room addons error:', e);
            }
        },

        toggleAddons() {
            this.addonsOpen = !this.addonsOpen;
        },

        toggleAddon(addon) {
            const idx = this.selectedAddons.findIndex(a => a.object_id === addon.object_id);
            if (idx >= 0) {
                this.selectedAddons.splice(idx, 1);
            } else {
                this.selectedAddons.push(addon);
            }
        },

        isAddonSelected(addon) {
            return this.selectedAddons.some(a => a.object_id === addon.object_id);
        },

        findAddonByAllKeywords(include, exclude) {
            return this.findAddonByKeywords(include, exclude || [], true);
        },

        findAddonByAnyKeywords(include, exclude) {
            return this.findAddonByKeywords(include, exclude || [], false);
        },

        findAddonByKeywords(include, exclude, requireAll) {
            for (let i = 0; i < this.roomAddons.length; i++) {
                const addon = this.roomAddons[i];
                const text = String(addon.name || '') + String(addon.description || '');
                let includeCount = 0;
                for (let j = 0; j < include.length; j++) {
                    if (text.indexOf(include[j]) >= 0) {
                        includeCount++;
                    }
                }
                const hasInclude = requireAll ? includeCount === include.length : includeCount > 0;
                if (!hasInclude) continue;
                let hasExclude = false;
                for (let k = 0; k < exclude.length; k++) {
                    if (text.indexOf(exclude[k]) >= 0) {
                        hasExclude = true;
                        break;
                    }
                }
                if (!hasExclude) return addon;
            }
            return null;
        },

        formatAddonName(name) {
            return String(name || '').replace(/^[^\u4e00-\u9fa5A-Za-z0-9]+/g, '').trim();
        },

        formatAddonPrice(price) {
            const amount = (price || 0) / 100;
            return amount % 1 === 0 ? amount.toFixed(0) : amount.toFixed(1);
        },

        formatMoney(price) {
            return ((Number(price) || 0) / 100).toFixed(2);
        },
    }
};
</script>

<style lang="scss">
$page-color: #F8F6F2;
$primary: #E05A36;
$gold: #F2B94B;
$green: #2D8A74;
$dark: #221F1D;
$gray: #7D746D;
$light-gray: #EAE4DB;

page {
    background: $page-color;
    padding-bottom: 180rpx;
    padding-bottom: calc(150rpx + env(safe-area-inset-bottom));
}

.page {
    min-height: 100vh;
    background: $page-color;
    padding-top: 4rpx;
}

.step-strip {
    display: flex;
    align-items: center;
    justify-content: center;
    padding: 20rpx 36rpx 8rpx;
}

.step-node {
    display: flex;
    align-items: center;
    gap: 8rpx;
    .step-badge {
        width: 34rpx;
        height: 34rpx;
        border-radius: 50%;
        background: #E5DED5;
        color: #8B8178;
        font-size: 20rpx;
        font-weight: 700;
        display: flex;
        align-items: center;
        justify-content: center;
    }
    .step-label {
        font-size: 22rpx;
        color: #8B8178;
        font-weight: 500;
    }
    &.done {
        .step-badge { background: $green; color: #FFF; }
        .step-label { color: $green; font-weight: 600; }
    }
    &.active {
        .step-badge { background: $primary; color: #FFF; }
        .step-label { color: $dark; font-weight: 700; }
    }
}

.step-line {
    width: 48rpx;
    height: 2rpx;
    margin: 0 14rpx;
    background: #DDD5CB;
    &.done { background: $green; }
}

// 预约摘要
.room-card {
    margin: 14rpx 22rpx 0;
    padding: 28rpx;
    border-radius: 20rpx;
    border: 1rpx solid $light-gray;
    box-shadow: 0 4rpx 14rpx rgba(51, 45, 40, 0.04);
    background: #fff;

    .room-top {
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        gap: 20rpx;

        .summary-kicker {
            display: block;
            margin-bottom: 4rpx;
            font-size: 20rpx;
            font-weight: 700;
            color: #A64F2F;
        }

        .room-heading-copy {
            flex: 1;
            min-width: 0;
        }

        .room-name {
            display: block;
            font-size: 34rpx;
            font-weight: 750;
            line-height: 1.35;
            color: $dark;
        }

        .room-badge {
            flex-shrink: 0;
            font-size: 22rpx;
            color: #A64F2F;
            background: #FFF0EB;
            padding: 6rpx 10rpx;
            border-radius: 7rpx;
        }
    }

    .booking-meta {
        margin-top: 22rpx;
        padding: 16rpx 0;
        border-top: 1rpx solid $light-gray;
        border-bottom: 1rpx solid $light-gray;
    }

    .meta-row {
        display: flex;
        align-items: center;
        min-height: 48rpx;
    }

    .meta-label {
        width: 90rpx;
        flex-shrink: 0;
        font-size: 24rpx;
        color: $gray;
    }

    .meta-value {
        flex: 1;
        font-size: 27rpx;
        font-weight: 600;
        color: $dark;
        &.accent { color: #B95730; }
    }

    .meta-edit {
        flex-shrink: 0;
        margin-left: 12rpx;
        padding: 4rpx 12rpx;
        border-radius: 8rpx;
        background: #FAF6F0;
        color: $primary;
        font-size: 22rpx;
        font-weight: 600;
    }

    .people-modifier {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 20rpx 0 4rpx;

        .people-copy {
            display: flex;
            flex-direction: column;
        }

        .modifier-label { font-size: 27rpx; font-weight: 650; color: $dark; }
        .modifier-hint { margin-top: 4rpx; font-size: 21rpx; color: $gray; }

        .stepper {
            display: flex;
            align-items: center;
            gap: 0;
            border: 1rpx solid #DDD5CB;
            border-radius: 10rpx;
            overflow: hidden;
            .stepper-btn {
                width: 60rpx;
                height: 54rpx;
                line-height: 54rpx;
                text-align: center;
                font-size: 32rpx;
                color: $primary;
                background: #FFF;
                &.disabled {
                    color: #CBC3BA;
                    background: #FAF8F5;
                }
            }
            .stepper-num {
                min-width: 62rpx;
                height: 52rpx;
                line-height: 52rpx;
                text-align: center;
                font-size: 28rpx;
                color: $dark;
                font-weight: bold;
                border-left: 1rpx solid #E0E0E0;
                border-right: 1rpx solid #E0E0E0;
                padding: 0 8rpx;
                box-sizing: border-box;
            }
        }
    }

    .offpeak-banner {
        margin-bottom: 14rpx;
        padding: 14rpx 18rpx;
        background: linear-gradient(135deg, $offpeak-bg-start, $offpeak-bg-end);
        border-radius: 12rpx;
        display: flex;
        flex-direction: column;
    }
    .offpeak-banner-title { font-size: 23rpx; font-weight: 750; color: $offpeak-title; }
    .offpeak-banner-sub { margin-top: 6rpx; font-size: 21rpx; color: $offpeak-text; }
    .offpeak-banner-note { margin-top: 6rpx; font-size: 20rpx; color: $offpeak-text; }
    .offpeak-banner-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
    }
    .offpeak-banner-save {
        font-size: 20rpx;
        font-weight: 800;
        color: #fff;
        background: $offpeak-primary;
        border-radius: 999rpx;
        padding: 4rpx 16rpx;
    }
    .offpeak-banner-strike {
        color: $offpeak-strike;
        text-decoration: line-through;
    }
    .offpeak-banner-now {
        color: $offpeak-primary;
        font-weight: 800;
        font-size: 24rpx;
    }

    .room-prices {
        display: flex;
        align-items: center;
        padding: 18rpx 20rpx;
        background: #FAF7F2;
        border-left: 5rpx solid #D7A264;
    }

    .base-price-item {
        flex: 1;
        min-width: 0;
        display: flex;
        flex-direction: column;
    }

    .base-price-label { font-size: 21rpx; color: $gray; }
    .base-price-value { margin-top: 3rpx; font-size: 31rpx; font-weight: 750; color: $dark; }
    .base-price-strike {
        margin-left: 8rpx;
        font-size: 21rpx;
        font-weight: 400;
        color: $offpeak-strike;
        text-decoration: line-through;
    }
    .base-price-note { margin-top: 3rpx; font-size: 20rpx; color: #918A82; }
    .price-plus { flex-shrink: 0; padding: 0 22rpx; font-size: 28rpx; color: #B8AEA5; }
}

// 价格明细
.price-section {
    margin: 0 20rpx;
    background: #fff;
    border-radius: 20rpx;
    padding: 30rpx;
    margin-bottom: 20rpx;

    .section-title {
        font-size: 28rpx;
        font-weight: bold;
        color: $dark;
        margin-bottom: 24rpx;
    }

    .price-list {
        .price-group-title {
            font-size: 22rpx;
            color: #B0A7A0;
            margin: 4rpx 0 10rpx;
        }

        .price-row {
            display: flex;
            align-items: center;
            justify-content: space-between;
            min-height: 56rpx;
            margin-bottom: 16rpx;
            flex-wrap: wrap;

            .row-label {
                font-size: 28rpx;
                color: $gray;
                flex: 1;
                display: flex;
                align-items: center;
            }

            .row-value {
                font-size: 28rpx;
                color: $dark;
            }

            .discount { color: $primary; }
        }

        .detail-row {
            min-height: 42rpx;
            margin-bottom: 8rpx;
            .row-label,
            .row-value {
                font-size: 24rpx;
                color: #666;
            }
        }

        .subtotal-row {
            border-top: 1rpx dashed #EEE;
            padding-top: 12rpx;
            margin-bottom: 18rpx;
            .row-label,
            .row-value {
                color: $dark;
                font-weight: 600;
            }
        }

        .tag {
            display: inline-flex;
            align-items: center;
            justify-content: center;
            min-width: 40rpx;
            height: 36rpx;
            font-size: 20rpx;
            border-radius: 6rpx;
            margin-right: 8rpx;
            padding: 0 6rpx;
            box-sizing: border-box;
            &.tag-active { background: $primary; color: #fff; }
            &.tag-gray { background: #E0E0E0; color: $gray; }
        }

        .discount-row {
            background: #FFF8F6;
            border-radius: 10rpx;
            padding: 12rpx 16rpx;
        }

        // 积分区域
        .points-row {
            background: #FFFBF0;
            border-radius: 10rpx;
            padding: 16rpx;
            flex-direction: column;
            align-items: stretch;
            gap: 0;
            width: 100%;
            box-sizing: border-box;
        }
        .points-header {
            display: flex;
            align-items: center;
            justify-content: space-between;
            width: 100%;
            .points-info {
                display: flex;
                align-items: center;
                .points-balance {
                    font-size: 26rpx;
                    color: $gray;
                    margin-left: 8rpx;
                }
            }
            switch {
                transform: scale(0.92);
                transform-origin: right center;
            }
        }
        .points-slider {
            padding: 12rpx 0 0;
            border-top: 1rpx dashed #E8E0C0;
            margin-top: 12rpx;
            width: 100%;
            box-sizing: border-box;

            .slider-wrap {
                margin: 0;
                padding: 0 20rpx 0 18rpx;
            }

            .slider-labels {
                display: flex;
                justify-content: space-between;
                align-items: center;
                padding: 0 0 0 18rpx;
                margin-bottom: -4rpx;
                .slider-label {
                    font-size: 22rpx;
                    color: #C0B080;
                }
            }

            slider { width: 100%; }

            .points-result {
                display: flex;
                align-items: center;
                justify-content: space-between;
                margin-top: 10rpx;
                .result-points {
                    font-size: 26rpx;
                    color: $gray;
                }
                .result-money {
                    font-size: 28rpx;
                    color: $primary;
                    font-weight: bold;
                }
            }
        }

        // 优惠券行
        .coupon-row {
            cursor: pointer;
            .coupon-right {
                display: flex;
                align-items: center;
                .coupon-value { color: $primary; margin-right: 8rpx; font-weight: bold; }
            }
        }

        .subscription-price-row {
            background: #FFF8F4;
            border-radius: 10rpx;
            padding: 12rpx 16rpx;
            margin-bottom: 8rpx;
        }

        .subscription-breakdown {
            font-size: 24rpx;
            color: #A85D38;
            background: #FFF8F6;
            border-radius: 8rpx;
            padding: 8rpx 14rpx;
            margin: 0 0 12rpx;
            display: flex;
            flex-direction: column;
            gap: 6rpx;
            .breakdown-row {
                display: flex;
                align-items: center;
                justify-content: space-between;
                font-size: 22rpx;
            }
            .breakdown-note {
                font-size: 22rpx;
                line-height: 1.4;
            }
        }

        // 余额行
        .balance-row {
            .balance-status {
                font-size: 24rpx;
                font-weight: 500;
                &.enough { color: #07C160; }
                &.short { color: #FF4D4F; }
            }
        }

        .balance-hint {
            display: flex;
            align-items: center;
            padding: 8rpx 0 4rpx;
            .hint-text { font-size: 24rpx; color: $gray; }
            .hint-link { font-size: 24rpx; color: $primary; font-weight: bold; }
        }

        .divider {
            height: 1rpx;
            background: $light-gray;
            margin: 20rpx 0;
        }

        .final-row {
            .row-label { font-weight: bold; color: $dark; font-size: 30rpx; }
            .final-price {
                font-size: 40rpx;
                font-weight: bold;
                color: $primary;
            }
        }
    }
}

// 增值服务
.addons-section {
    margin: 0 20rpx;
    background: #fff;
    border-radius: 20rpx;
    padding: 30rpx;
    margin-bottom: 20rpx;

    .section-title {
        display: flex;
        align-items: center;
        justify-content: space-between;
        margin-bottom: 0;
        gap: 18rpx;

        .addon-title-main {
            flex: 1;
            display: flex;
            flex-direction: column;
        }
        .addon-title-text {
            font-size: 28rpx;
            font-weight: bold;
            color: $dark;
        }
        .addon-title-sub {
            font-size: 22rpx;
            color: $gray;
            margin-top: 6rpx;
            line-height: 1.35;
        }
        .title-right {
            display: flex;
            align-items: center;
            gap: 12rpx;
            flex-shrink: 0;
        }
        .addon-summary {
            font-size: 24rpx;
            color: $primary;
            font-weight: 500;
        }
        .addon-arrow {
            font-size: 24rpx;
            color: $gray;
        }
    }

    .addon-content {
        margin-top: 22rpx;
    }

    .addon-recommend-tag {
        display: inline-flex;
        align-items: center;
        height: 32rpx;
        padding: 0 10rpx;
        border-radius: 6rpx;
        background: #EAF7F1;
        color: #15945F;
        font-size: 20rpx;
        font-weight: bold;
    }

    .addon-item {
        display: flex;
        align-items: center;
        padding: 18rpx 0;
        border-bottom: 1rpx solid $light-gray;
        &:last-child { border-bottom: none; }
        &:active { background: #FAFAFA; }

        .addon-info {
            flex: 1;
            min-width: 0;
        }

        .addon-name-row {
            display: flex;
            align-items: center;
            flex-wrap: wrap;
            gap: 10rpx;
        }

        .addon-name {
            font-size: 27rpx;
            color: $dark;
            font-weight: 500;
            line-height: 1.35;
        }

        .addon-desc {
            display: block;
            font-size: 22rpx;
            color: $gray;
            margin-top: 5rpx;
            line-height: 1.38;
        }

        .addon-action {
            display: flex;
            align-items: center;
            flex-shrink: 0;
            margin-left: 16rpx;
        }

        .addon-price {
            font-size: 28rpx;
            color: $primary;
            font-weight: bold;
            margin-right: 14rpx;
        }

        .addon-check {
            width: 38rpx;
            height: 38rpx;
            border-radius: 50%;
            border: 2rpx solid #DDD;
            display: flex;
            align-items: center;
            justify-content: center;
            transition: all 0.2s;
            &.checked {
                background: $primary;
                border-color: $primary;
                color: #fff;
            }
        }
    }

}

.room-card-upsell {
    margin: 6rpx 0 14rpx;
    padding: 18rpx 20rpx;
    border-radius: 16rpx;
    background: linear-gradient(135deg, #FFF5EF 0%, #FFEBE0 100%);
    border: 2rpx solid #221F1D;
    box-shadow: 4rpx 4rpx 0 rgba(34, 31, 29, 0.08);
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 14rpx;

    .room-upsell-main {
        flex: 1;
        min-width: 0;
    }

    .room-upsell-top {
        display: flex;
        align-items: center;
        flex-wrap: wrap;
        gap: 8rpx;
        margin-bottom: 6rpx;
    }

    .room-upsell-badge {
        padding: 3rpx 12rpx;
        border-radius: 8rpx;
        background: $primary;
        color: #fff;
        font-size: 20rpx;
        font-weight: 700;
        flex-shrink: 0;
    }

    .room-upsell-title {
        font-size: 25rpx;
        font-weight: 700;
        color: $dark;
    }

    .room-upsell-desc {
        display: block;
        font-size: 22rpx;
        color: #6F594E;
        line-height: 1.45;
    }

    .room-upsell-cta {
        flex-shrink: 0;
        padding: 10rpx 16rpx;
        border-radius: 12rpx;
        background: $dark;
        color: #fff;
        font-size: 22rpx;
        font-weight: 700;
    }
}

// 备注
.remark-section {
    margin: 0 20rpx;
    background: #fff;
    border-radius: 20rpx;
    padding: 30rpx;
    display: flex;
    align-items: center;
    .remark-label {
        font-size: 28rpx;
        color: $gray;
        margin-right: 20rpx;
        flex-shrink: 0;
    }
    .remark-input {
        flex: 1;
        font-size: 28rpx;
        color: $dark;
    }
}

// 预约须知
.booking-notice {
    margin: 20rpx;
    background: #FFFDF8;
    border-radius: 20rpx;
    padding: 26rpx 28rpx;
    border: 2rpx solid rgba(255, 204, 51, 0.22);

    .booking-notice-title {
        font-size: 28rpx;
        font-weight: bold;
        color: $dark;
        margin-bottom: 18rpx;
    }

    .booking-notice-row {
        display: flex;
        align-items: flex-start;
        gap: 14rpx;
        margin-bottom: 14rpx;

        &:last-child { margin-bottom: 0; }
    }

    .booking-notice-dot {
        width: 10rpx;
        height: 10rpx;
        border-radius: 50%;
        background: $primary;
        margin-top: 14rpx;
        flex-shrink: 0;
    }

    .booking-notice-text {
        flex: 1;
        font-size: 24rpx;
        line-height: 1.55;
        color: #7A6A58;
    }
}

// 底部栏
.bottom-bar {
    position: fixed;
    left: 0;
    right: 0;
    bottom: 0;
    height: 100rpx;
    background: #fff;
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 0 30rpx;
    box-shadow: 0 -2rpx 10rpx rgba(0,0,0,0.05);
    z-index: 900;

    .bottom-info {
        display: flex;
        align-items: baseline;
        .bottom-label { font-size: 26rpx; color: $gray; }
        .bottom-price {
            font-size: 44rpx;
            font-weight: bold;
            color: $primary;
            margin-left: 8rpx;
        }
        .bottom-points {
            font-size: 22rpx;
            color: $gray;
            margin-left: 8rpx;
        }
    }

    .submit-btn {
        width: 220rpx;
        height: 80rpx;
        background: $primary;
        color: #fff;
        border-radius: 40rpx;
        display: flex;
        align-items: center;
        justify-content: center;
        font-size: 30rpx;
        font-weight: bold;
        &.btn-disabled { background: #CCC; }
    }
}

// 确认页信息层级
.price-section {
    margin: 16rpx 22rpx 0;
    padding: 28rpx;
    border-radius: 20rpx;
    border: 1rpx solid $light-gray;
    box-shadow: 0 4rpx 14rpx rgba(51, 45, 40, 0.04);
    background: #FFF;

    .price-heading {
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        gap: 18rpx;
        margin-bottom: 18rpx;
    }

    .price-heading-copy {
        flex: 1;
        min-width: 0;
    }

    .section-title {
        display: block;
        margin: 0;
        font-size: 30rpx;
        font-weight: 750;
        color: $dark;
    }

    .section-subtitle {
        display: block;
        margin-top: 4rpx;
        font-size: 21rpx;
        color: $gray;
    }

    .saving-total {
        flex-shrink: 0;
        padding-top: 4rpx;
        font-size: 23rpx;
        font-weight: 700;
        color: $primary;
    }

    .order-amount-row,
    .benefit-row,
    .final-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 20rpx;
        padding: 20rpx 0;
        border-bottom: 1rpx solid $light-gray;
    }

    .order-amount-row {
        padding-top: 16rpx;
        border-top: 1rpx solid $light-gray;
    }

    .order-amount {
        flex-shrink: 0;
        font-size: 30rpx;
        font-weight: 750;
        color: $dark;
    }

    .benefit-row.clickable:active { background: #FAF9F7; }

    .benefit-copy {
        flex: 1;
        min-width: 0;
        display: flex;
        flex-direction: column;
    }

    .benefit-title {
        font-size: 27rpx;
        font-weight: 650;
        line-height: 1.4;
        color: $dark;
    }

    .benefit-desc,
    .points-balance {
        display: block;
        margin-top: 5rpx;
        font-size: 21rpx;
        line-height: 1.45;
        color: $gray;
    }

    .benefit-right {
        flex-shrink: 0;
        display: flex;
        flex-direction: column;
        align-items: flex-end;
        gap: 4rpx;
    }

    .benefit-saving {
        font-size: 25rpx;
        font-weight: 700;
        color: $primary;
    }

    .benefit-action {
        font-size: 21rpx;
        color: #8A8179;
    }

    .subscription-breakdown {
        margin: -1rpx 0 0;
        padding: 12rpx 16rpx;
        border-radius: 0;
        background: #FAF7F2;
        color: #8A5A3C;
    }

    .points-row {
        width: 100%;
        margin: 0;
        padding: 20rpx 0;
        border-radius: 0;
        background: #FFF;
        box-sizing: border-box;
        flex-direction: column;
        align-items: stretch;
    }

    .points-header {
        width: 100%;
        display: flex;
        align-items: center;
        justify-content: space-between;
    }

    .points-slider {
        width: 100%;
        margin-top: 14rpx;
        padding-top: 14rpx;
        border-top: 1rpx solid $light-gray;
        box-sizing: border-box;
    }

    .balance-row {
        .balance-status {
            flex-shrink: 0;
            font-size: 22rpx;
            font-weight: 700;
            &.enough { color: $green; }
            &.short { color: #B5534F; }
        }
    }

    .balance-hint {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 13rpx 0 18rpx;

        .hint-text { font-size: 21rpx; color: $gray; }
        .hint-link { font-size: 22rpx; font-weight: 700; color: $primary; }
    }

    .final-row {
        padding: 24rpx 0 2rpx;
        border-bottom: none;

        .final-label {
            display: block;
            font-size: 28rpx;
            font-weight: 750;
            color: $dark;
        }

        .final-desc {
            display: block;
            margin-top: 4rpx;
            font-size: 20rpx;
            color: $gray;
        }

        .final-price {
            flex-shrink: 0;
            font-size: 40rpx;
            font-weight: 750;
            color: $primary;
        }
    }
}

.addons-section {
    margin: 16rpx 22rpx 0;
    padding: 28rpx;
    border-radius: 20rpx;
    border: 1rpx solid $light-gray;
    box-shadow: 0 4rpx 14rpx rgba(51, 45, 40, 0.04);

    .section-title {
        gap: 20rpx;
    }

    .addon-title-main {
        min-width: 0;
    }

    .addon-title-text {
        font-size: 30rpx;
        font-weight: 750;
    }

    .addon-title-sub {
        margin-top: 5rpx;
        font-size: 21rpx;
        line-height: 1.45;
    }

    .title-right { gap: 8rpx; }
    .addon-summary { font-size: 22rpx; font-weight: 700; }
    .addon-arrow { font-size: 21rpx; color: $green; }

    .addon-content {
        margin-top: 18rpx;
        border-top: 1rpx solid $light-gray;
    }

    .addon-item {
        padding: 20rpx 0;

        .addon-name { font-size: 27rpx; font-weight: 650; }
        .addon-desc { font-size: 21rpx; line-height: 1.45; }
        .addon-price { margin-right: 14rpx; font-size: 25rpx; }
        .addon-check {
            width: 36rpx;
            height: 36rpx;
            border-radius: 7rpx;
        }
        .addon-recommend-tag {
            height: 30rpx;
            padding: 0 8rpx;
            border-radius: 6rpx;
            background: #EEF3EC;
            color: $green;
            font-size: 19rpx;
        }
    }
}

.remark-section {
    margin: 16rpx 22rpx 0;
    padding: 24rpx 28rpx;
    border-radius: 20rpx;
    border: 1rpx solid $light-gray;
    box-shadow: 0 4rpx 14rpx rgba(51, 45, 40, 0.04);
    gap: 20rpx;

    .remark-copy {
        flex-shrink: 0;
        display: flex;
        flex-direction: column;
    }

    .remark-label {
        margin: 0;
        font-size: 27rpx;
        font-weight: 650;
        color: $dark;
    }

    .remark-hint { margin-top: 3rpx; font-size: 20rpx; color: $gray; }

    .remark-input {
        height: 68rpx;
        padding: 0 16rpx;
        border-radius: 8rpx;
        background: #F7F6F2;
        font-size: 24rpx;
    }
}

.booking-notice {
    margin: 16rpx 22rpx 24rpx;
    padding: 28rpx;
    border: 1rpx solid $light-gray;
    border-radius: 20rpx;
    box-shadow: 0 4rpx 14rpx rgba(51, 45, 40, 0.04);
    background: #FFF;

    .booking-notice-title {
        margin-bottom: 12rpx;
        font-size: 30rpx;
        font-weight: 750;
    }

    .booking-notice-row {
        gap: 14rpx;
        margin: 0;
        padding: 14rpx 0;
        border-bottom: 1rpx solid $light-gray;
        &:last-child { border-bottom: none; }
    }

    .booking-notice-dot {
        width: 5rpx;
        height: 32rpx;
        margin-top: 3rpx;
        border-radius: 3rpx;
        background: #D7A264;
    }

    .booking-notice-text {
        font-size: 23rpx;
        line-height: 1.55;
        color: #6D6760;
    }
}

.bottom-bar {
    height: auto;
    min-height: 104rpx;
    padding: 14rpx 28rpx calc(14rpx + env(safe-area-inset-bottom));
    box-sizing: border-box;

    .bottom-info {
        flex: 1;
        min-width: 0;
        display: flex;
        align-items: baseline;
        flex-wrap: wrap;
        padding-right: 18rpx;

        .bottom-label { font-size: 22rpx; }
        .bottom-price { margin-left: 7rpx; font-size: 40rpx; }
        .bottom-points {
            width: 100%;
            margin: 2rpx 0 0;
            font-size: 20rpx;
            color: $primary;
        }
    }

    .submit-btn {
        width: 250rpx;
        height: 76rpx;
        flex-shrink: 0;
        border-radius: 12rpx;
        font-size: 28rpx;
    }
}

// 优惠券面板
.mask {
    position: fixed;
    left: 0;
    right: 0;
    top: 0;
    bottom: 0;
    background: rgba(0,0,0,0);
    z-index: 9990;
    transition: background 0.3s;
    &.show { background: rgba(0,0,0,0.5); }
    &.hide { display: none; }
}

.coupon-picker {
    position: fixed;
    left: 0;
    right: 0;
    bottom: 0;
    max-height: 75vh;
    background: #fff;
    border-radius: 16rpx 16rpx 0 0;
    transform: translateY(100%);
    transition: transform 0.3s;
    z-index: 9991;
    display: flex;
    flex-direction: column;
    &.show { transform: translateY(0); }

    .picker-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 30rpx 40rpx;
        border-bottom: 1rpx solid $light-gray;
        .picker-title { font-size: 32rpx; font-weight: bold; color: $dark; }
        .picker-close { font-size: 40rpx; color: $gray; }
    }

    .picker-body {
        flex: 1;
        overflow-y: auto;
        padding: 20rpx 30rpx;
        max-height: 60vh;

        .unavailable-hint {
            text-align: center;
            padding: 40rpx;
            color: $gray;
            font-size: 28rpx;
        }

        .coupon-group-title {
            font-size: 24rpx;
            color: $gray;
            margin: 20rpx 0 12rpx;
            padding-left: 8rpx;
        }

        .coupon-card {
            display: flex;
            background: #FFF5F0;
            border-radius: 12rpx;
            margin-bottom: 16rpx;
            overflow: hidden;
            border: 2rpx solid transparent;
            &.selected { border-color: $primary; background: #FFF0EB; }
            &.disabled { opacity: 0.5; background: #F5F5F5; }

            .coupon-left {
                width: 200rpx;
                display: flex;
                flex-direction: column;
                align-items: center;
                justify-content: center;
                padding: 20rpx;
                background: $primary;
                color: #fff;
                .coupon-price-wrap {
                    display: flex;
                    align-items: baseline;
                    gap: 4rpx;
                    .coupon-unit { font-size: 24rpx; font-weight: bold; }
                    .coupon-price { font-size: 44rpx; font-weight: bold; }
                }
                .coupon-limit { font-size: 20rpx; opacity: 0.8; margin-top: 4rpx; }
            }

            .coupon-right {
                flex: 1;
                padding: 20rpx 24rpx;
                display: flex;
                flex-direction: column;
                justify-content: center;
                position: relative;
                .coupon-name { font-size: 28rpx; color: $dark; font-weight: bold; margin-bottom: 8rpx; }
                .coupon-expire { font-size: 22rpx; color: $gray; }
                .coupon-check {
                    position: absolute;
                    right: 20rpx;
                    top: 50%;
                    transform: translateY(-50%);
                    width: 40rpx;
                    height: 40rpx;
                    background: $primary;
                    color: #fff;
                    border-radius: 50%;
                    display: flex;
                    align-items: center;
                    justify-content: center;
                    font-size: 24rpx;
                }
            }
        }

        .subscription-card {
            display: flex;
            background: #FFF9F5;
            border: 2rpx solid #FFE1D2;
            border-radius: 12rpx;
            margin-bottom: 16rpx;
            overflow: hidden;
            position: relative;
            &.selected {
                border-color: $primary;
                background: #FFF2EC;
                box-shadow: 0 4rpx 12rpx rgba(112, 72, 52, 0.08);
            }

            .subscription-meter {
                width: 170rpx;
                flex-shrink: 0;
                background: #D96337;
                color: #FFF;
                display: flex;
                flex-direction: column;
                align-items: center;
                justify-content: center;
                padding: 22rpx 12rpx;
                box-sizing: border-box;
                &.entry {
                    background: #4F7652;
                }
            }
            .meter-main {
                display: flex;
                align-items: baseline;
                justify-content: center;
            }
            .meter-num {
                font-size: 56rpx;
                line-height: 1;
                font-weight: bold;
            }
            .meter-unit {
                font-size: 24rpx;
                font-weight: bold;
                margin-left: 4rpx;
            }
            .meter-label {
                font-size: 20rpx;
                color: rgba(255, 255, 255, 0.82);
                margin-top: 8rpx;
            }

            .subscription-info {
                flex: 1;
                min-width: 0;
                padding: 18rpx 22rpx;
                position: relative;
            }
            .subscription-head {
                display: flex;
                align-items: center;
                gap: 10rpx;
                padding-right: 42rpx;
            }
            .subscription-name {
                font-size: 27rpx;
                line-height: 1.35;
                color: $dark;
                font-weight: bold;
            }
            .subscription-picked {
                flex-shrink: 0;
                font-size: 20rpx;
                color: #FFF;
                background: $primary;
                border-radius: 6rpx;
                padding: 2rpx 8rpx;
            }
            .subscription-tags {
                display: flex;
                flex-wrap: wrap;
                gap: 8rpx;
                margin-top: 10rpx;
            }
            .subscription-tag {
                font-size: 20rpx;
                color: #9A5B36;
                background: #FFEDE4;
                border-radius: 6rpx;
                padding: 4rpx 8rpx;
                &.strong {
                    color: $primary;
                    background: #FFF0E8;
                    font-weight: bold;
                }
                &.muted {
                    color: #9A7B6A;
                    background: #F7EFEA;
                }
            }
            .subscription-saving {
                margin-top: 10rpx;
                font-size: 24rpx;
                color: $primary;
                font-weight: bold;
            }
            .subscription-meta {
                margin-top: 6rpx;
                font-size: 20rpx;
                line-height: 1.35;
                color: $gray;
                padding-right: 42rpx;
            }
            .subscription-check {
                position: absolute;
                right: 18rpx;
                top: 50%;
                transform: translateY(-50%);
                width: 40rpx;
                height: 40rpx;
                background: $primary;
                color: #fff;
                border-radius: 50%;
                display: flex;
                align-items: center;
                justify-content: center;
                font-size: 24rpx;
                font-weight: bold;
            }
        }

        .no-coupon {
            display: flex;
            align-items: center;
            justify-content: space-between;
            padding: 24rpx 30rpx;
            background: #F5F5F5;
            border-radius: 16rpx;
            margin-top: 16rpx;
            border: 2rpx dashed #D0D0D0;
            font-size: 28rpx;
            color: $gray;
            transition: all 0.2s;
            &.no-coupon-active {
                background: #FFF8F5;
                border-color: $primary;
                color: $primary;
                .no-coupon-text { font-weight: bold; }
            }
            .no-coupon-text { transition: all 0.2s; }
            .coupon-check {
                width: 40rpx;
                height: 40rpx;
                background: $gray;
                color: #fff;
                border-radius: 50%;
                display: flex;
                align-items: center;
                justify-content: center;
                font-size: 24rpx;
            }
        }

        .picker-actions {
            padding: 18rpx 0 10rpx;
            .picker-done-btn {
                height: 76rpx;
                line-height: 76rpx;
                border-radius: 10rpx;
                background: $primary;
                color: #fff;
                text-align: center;
                font-size: 28rpx;
                font-weight: bold;
            }
        }
    }
}

.bill-row { display: flex; align-items: center; justify-content: space-between; gap: 24rpx; padding: 22rpx 0; border-bottom: 1rpx solid #F0E8E0; }
.bill-value { flex-shrink: 0; color: #3E342C; font-size: 28rpx; font-weight: 700; }
.bill-original { margin-right: 12rpx; color: #897A6E; font-size: 22rpx; font-weight: 400; text-decoration: line-through; }
.bill-detail-toggle { padding: 14rpx 0 0; font-size: 23rpx; color: #A2512F; }
.bill-segments { padding: 10rpx 22rpx; background: #FAF6F1; border-radius: 14rpx; }
.bill-segment { display: flex; justify-content: space-between; gap: 20rpx; padding: 12rpx 0; font-size: 24rpx; color: #51463C; }
.bill-formula { display: block; margin-top: 4rpx; color: #7A6C60; font-size: 22rpx; }
.room-card .offpeak-banner { padding: 20rpx 24rpx; border: 1rpx solid #EFD8C5; background: #FFF7ED; border-radius: 16rpx; }
.room-card .offpeak-banner-title { font-size: 26rpx; }
.room-card .offpeak-banner-note { font-size: 23rpx; line-height: 1.6; color: #795B44; }
.room-card .overnight-banner { margin-top: 14rpx; padding: 20rpx 24rpx; border: 1rpx solid #C8B5F0; background: #F4F0FF; border-radius: 16rpx; display: flex; flex-direction: column; }
.room-card .overnight-banner-title { font-size: 25rpx; font-weight: 700; color: #462D86; }
.room-card .overnight-banner-note { margin-top: 6rpx; font-size: 22rpx; line-height: 1.55; color: #5B3FA6; }
</style>
