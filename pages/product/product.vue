<template>
    <view class="page">
        <!-- 轮播图 -->
        <view class="hero-section" @tap="previewImages">
            <swiper
                class="hero-swiper"
                indicator-dots
                circular
                duration="400"
                interval="3000"
                autoplay
                @change="onSwiperChange"
                indicator-color="rgba(255,255,255,0.4)"
                indicator-active-color="#fff"
            >
                <swiper-item v-for="(img, idx) in imgList" :key="idx">
                    <image :src="img.src" class="hero-img" mode="aspectFill" />
                </swiper-item>
            </swiper>

            <!-- 状态标签 -->
            <view class="hero-badge" :class="statusClass">
                <text>{{ statusText }}</text>
            </view>

            <button class="hero-share" open-type="share" hover-class="none" @tap.stop>
                <text class="yticon icon-fenxiang2"></text>
            </button>

            <view class="hero-info">
                <text class="hero-name">{{ room.name || '包厢详情' }}</text>
                <text class="hero-sub">{{ heroSummary }}</text>
            </view>

            <!-- 图片计数 -->
            <view class="img-counter">
                <text>{{ currentImgIndex + 1 }}/{{ imgList.length }}</text>
            </view>

            <!-- 底部渐变 -->
            <view class="hero-gradient"></view>
        </view>

        <!-- 核心价格与预约信息 -->
        <view class="price-card">
            <text class="price-context">{{ currentSelectDate }} · {{ panelPricing.valid ? '本次包厢费' : '所选日期小时价' }}</text>
            <view class="price-head">
                <view class="price-main">
                    <text class="price-yuan">¥</text>
                    <text class="price-num">{{ detailPrice.priceText }}</text>
                    <text class="price-unit">{{ detailPrice.unitText }}</text>
                    <text class="price-strike" v-if="detailPrice.discounted">¥{{ detailPrice.baseText }}</text>
                    <text class="price-discount-badge" v-if="detailPrice.discountText">{{ detailPrice.discountText }}</text>
                </view>
            </view>
            <view class="special-day-banner" v-if="specialDayNotice.visible">
                <text class="special-day-banner-tag">{{ specialDayNotice.tag }}</text>
                <text class="special-day-banner-text">{{ specialDayNotice.text }}</text>
            </view>
            <view class="offpeak-hint" v-if="dayCoupleDeal && !panelPricing.hasSelection">
                <text class="offpeak-hint-label">双人2小时 ¥{{ dayCoupleDeal.totalText }}起 · 含两人入场费</text>
                <text class="offpeak-hint-text">{{ dayCoupleDeal.windowText }} · 不含可选加购</text>
            </view>
            <text class="price-inclusion">包厢费按时长计算，另加 ¥{{ personPriceText }}/人入场费</text>

            <view class="tags-row" v-if="decoratedTags.length">
                <text :class="t.className" v-for="t in decoratedTags" :key="t.text">{{ t.text }}</text>
            </view>

            <view class="quick-info-row">
                <view class="quick-info-item">
                    <text class="qi-value">{{ seatCountText }}</text>
                    <text class="qi-label">建议人数</text>
                </view>
                <view class="quick-info-item">
                    <text class="qi-value accent">{{ availableSlotCount }}</text>
                    <text class="qi-label">可约时段</text>
                </view>
                <view class="quick-info-item">
                    <text class="qi-value">{{ openHoursText }}</text>
                    <text class="qi-label">营业时间</text>
                </view>
            </view>
        </view>

        <!-- 时段速览（与列表页色块语义完全统一，点任意区域直达选时段） -->
        <view class="slots-card">
            <view class="card-title">
                <text>可选时段</text>
                <text class="slots-date">{{ currentSelectDate }}</text>
                <text class="slots-action" @tap="goToAppoint">{{ isFullyBooked ? '换个日期 ›' : '选时段 / 换日期 ›' }}</text>
            </view>
            <view class="slots-summary-row">
                <text class="slots-summary-text">{{ slotsSummary }}</text>
                <view class="slots-legend">
                    <view class="legend-item">
                        <view class="legend-dot available"></view>
                        <text>可约</text>
                    </view>
                    <view class="legend-item" v-if="currentOffpeakHours.length > 0">
                        <view class="legend-dot offpeak"></view>
                        <text>闲时</text>
                    </view>
                    <view class="legend-item">
                        <view class="legend-dot booked"></view>
                        <text>已约</text>
                    </view>
                </view>
            </view>

            <view class="slots-grid" v-if="displaySlots.length > 0" @tap="goToAppoint">
                <view
                    v-for="(slot, si) in displaySlots"
                    :key="si"
                    class="slot-item"
                    :class="slot.slotClass"
                >
                    <text class="slot-time">{{ slot.shortHour }}</text>
                </view>
            </view>
            <view class="slots-empty" v-else>
                <text>该日期暂未开放预约时段</text>
            </view>
        </view>

        <!-- 配置与房间介绍（合并设施、介绍与轻预览升级条，告别堆砌） -->
        <view class="bundle-card" v-if="facilities.length || descSections.length || descLegacyHtml || roomAddonPreview.length > 0">
            <view class="bundle-block" v-if="facilities.length">
                <view class="card-title">
                    <text>房内配置</text>
                </view>
                <view class="facility-grid">
                    <view class="facility-item" v-for="f in facilities" :key="f.name">
                        <text class="facility-icon">{{ f.icon }}</text>
                        <text class="facility-name">{{ f.name }}</text>
                    </view>
                </view>
            </view>

            <view class="bundle-block" v-if="descSections.length || descLegacyHtml">
                <view class="card-title">
                    <text>房间介绍</text>
                </view>
                <view class="desc-legacy" v-if="descLegacyHtml"><rich-text :nodes="descLegacyHtml"></rich-text></view>
                <view class="desc-section" v-for="(section, si) in descSections" :key="si">
                    <view class="desc-section-title" v-if="section.title">
                        <view class="desc-section-bar"></view>
                        <text>{{ section.title }}</text>
                    </view>
                    <view class="desc-item" v-for="(item, ii) in section.items" :key="ii">
                        <text class="desc-num" v-if="section.ordered">{{ ii + 1 }}</text>
                        <view class="desc-dot" v-else></view>
                        <text class="desc-item-text">{{ item }}</text>
                    </view>
                </view>
            </view>

            <view class="addon-inline-strip" v-if="roomAddonPreview.length > 0">
                <text class="addon-inline-badge">下单可选</text>
                <text class="addon-inline-text">{{ addonPreviewText }}（共{{ roomAddons.length }}项）</text>
            </view>
        </view>

        <!-- 门店位置 -->
        <view class="store-card">
            <view class="store-header">
                <text class="store-title">门店位置</text>
            </view>
            <view class="store-row">
                <text class="store-label">店铺</text>
                <text class="store-value">{{ storeName }}</text>
            </view>
            <view class="store-row" v-if="storeAddress">
                <text class="store-label">地址</text>
                <text class="store-value addr">{{ storeAddress }}</text>
            </view>
            <view class="store-row" v-if="wifiInfo">
                <text class="store-label">WiFi</text>
                <text class="store-value">{{ wifiInfo }}</text>
            </view>
            <view class="store-actions" v-if="canOpenMap || canCallStore">
                <view class="action-btn nav-btn" v-if="canOpenMap" @tap="openMap">
                    <text class="yticon icon-ditu"></text>
                    <text>导航去店</text>
                </view>
                <view class="action-btn call-btn" v-if="canCallStore" @tap="callPhone">
                    <text class="yticon icon-dianhua"></text>
                    <text>电话咨询</text>
                </view>
            </view>
        </view>

        <!-- 费用与预约须知合并卡片（核心2条常显，细则按需展开，页面清爽 1/3） -->
        <view class="rate-policy-card">
            <view class="card-title">费用与预约须知</view>
            <view class="policy-row" v-for="row in dayPricing.rows" :key="row.key">
                <text>{{ row.timeText }} · {{ row.label }}</text>
                <text class="policy-row-price">¥{{ row.priceText }}/小时</text>
            </view>
            <view class="policy-core-tip">
                <text>距开始超1小时可退 · 跨时段分段计费 · 入场费按人数另计</text>
            </view>
            <view class="policy-toggle" @tap="policyExpanded = !policyExpanded">
                <text>{{ policyExpanded ? '收起完整须知 −' : '展开完整预约须知 +' }}</text>
            </view>
            <view class="policy-more" v-if="policyExpanded">
                <text class="policy-note" v-if="room.hasOffpeak">· 优惠券、小时卡能否使用以所选时段规则为准，下单前可查看。</text>
                <text class="policy-note" v-if="!dayPricing.hasOffpeak && room.hasOffpeak">· 本日按常规价；其他优惠日期：{{ room.offpeakText }}</text>
                <text class="policy-note">· 到店核销：请在预约时段开始前到店，凭预约手机号或核销码入场。</text>
                <text class="policy-note">· 取消退款：距开始超1小时可申请退款，不足1小时请联系店员协助。</text>
                <text class="policy-note">· 设备爱护：主机手柄与桌游道具请爱护使用，如有异常及时告知店员。</text>
            </view>
        </view>

        <!-- 底部占位 -->
        <view class="bottom-placeholder"></view>


        <!-- 底部操作栏 -->
        <view class="bottom-bar">
            <view class="price-info">
                <view class="pi-main-line">
                    <text class="pi-label">包厢</text>
                    <text class="pi-price">¥{{ detailPrice.priceText }}</text>
                    <text class="pi-unit">{{ detailPrice.unitText }}</text>
                </view>
                <text class="pi-sub">{{ personFeeHint }}</text>
            </view>
            <view
                class="book-btn"
                :class="isFullyBooked ? 'change-date' : ''"
                @tap="goToAppoint"
            >
                <text>{{ bottomButtonText }}</text>
            </view>
        </view>

        <!-- 时间选择弹窗 -->
        <view class="time-popup" :class="specClass" @tap="closePopup">
            <view class="mask" @touchmove.stop.prevent></view>
            <view class="panel" @tap.stop>
                <view class="panel-header" @touchmove.stop.prevent>
                    <view class="panel-room-info">
                        <image class="panel-thumb" :src="room.image1" mode="aspectFill" />
                        <view class="panel-meta">
                            <text class="panel-name">{{ room.name }}</text>
                            <text class="panel-price">{{ currentSelectDate }} · 先选时段，再确认人数</text>
                        </view>
                    </view>
                    <text class="panel-close yticon icon-guanbi" @tap="closePopup"></text>
                </view>
                <scroll-view class="panel-times" :scroll-y="true" :show-scrollbar="false">
                    <view class="panel-scroll-content">
                        <times
                            ref="timesComponent"
                            @change="getTime"
                            @selected-date-change="handleTimesSelectDateChange"
                            :isMultiple="true"
                            :isQuantum="true"
                            :timeInterval="1"
                            :disableTimeSlot="disableTimeSlot"
                            :offpeakHours="currentOffpeakHours"
                            :overnightStartHour="currentOvernightStartHour"
                            :overnightFeePerPerson="currentOvernightFeePerPerson"
                            :overnightFeeLabel="currentOvernightFeeLabel"
                            :beginTime="currentBeginTime"
                            :endTime="currentEndTime"
                            :selectedDate="currentSelectDate"
                            :showSubmitButton="false"
                        ></times>
                        <booking-price :room="room" :date="currentSelectDate" :selects="specSelected" />
                    </view>
                </scroll-view>

                <!-- 底部操作栏 -->
                <view class="panel-footer" @touchmove.stop.prevent>
                    <view class="pf-info">
                        <text class="pf-label">{{ panelPricing.valid ? panelPricing.label : '请选择连续时段' }}</text>
                        <text class="pf-count" v-if="panelPricing.valid">包厢费 ¥{{ panelPricing.roomText }}</text>
                        <text class="pf-entry" v-if="panelPricing.valid">{{ panelEntryHintText }}</text>
                    </view>
                    <view class="pf-btns">
                        <view class="pf-btn group" :class="panelPricing.valid ? '' : 'disabled'" @tap="panelPricing.valid && handleCreateGroup()">
                            <text>找搭子</text>
                        </view>
                        <view class="pf-btn book" :class="panelPricing.valid ? '' : 'disabled'" @tap="panelPricing.valid && handleDirectBook()">
                            <text>下一步</text>
                        </view>
                    </view>
                </view>
            </view>
        </view>
    </view>
</template>

<script>
import { mapActions, mapState } from 'vuex';
import AUTH from '../../utils/auth.js';
import OFFPEAK from '../../utils/offpeak.js';
import ROOM_DESC from '../../utils/roomDesc.js';
import times from '@/components/pretty-times/pretty-times.vue';
import BookingPrice from '../../components/booking-price/booking-price.vue';

export default {
    components: { times, BookingPrice },

    data() {
        return {
            roomAddons: [],
            specClass: 'none',
            imgList: [],
            descSections: [],
            descLegacyHtml: '',
            room: {},
            availabilityByDate: {},
            scheduleByDate: {},
            roomDate: '',
            currentSelectDate: '',
            currentBeginTime: '',
            currentEndTime: '',
            disableTimeSlot: [],
            specSelected: [],
            currentImgIndex: 0,
            storeName: '摸鱼划水吧',
            storeAddress: '',
            wifiInfo: '',
            storePhone: '',
            storeLatitude: null,
            storeLongitude: null,
            facilities: [],
            policyExpanded: false,
        };
    },

    computed: {
        ...mapState(['hasLogin', 'token', 'constance']),
        currentOffpeakHours() {
            if (!this.room || !this.currentSelectDate) return [];
            const hours = [];
            (OFFPEAK.rulesForWeekday(this.room, this.currentSelectDate) || []).forEach(function(r) {
                for (let h = r.hour_start; h < r.hour_end; h++) {
                    if (hours.indexOf(h) === -1) hours.push(h);
                }
            });
            return hours;
        },
        activeDaySchedule() {
            const cached = this.scheduleByDate[this.currentSelectDate];
            if (cached) return cached;
            return OFFPEAK.resolveDaySchedule(this.room, this.currentSelectDate);
        },
        currentOvernightStartHour() {
            return this.activeDaySchedule.overnight_start_hour || 24;
        },
        currentOvernightFeePerPerson() {
            return this.activeDaySchedule.overnight_fee_per_person || 0;
        },
        currentOvernightFeeLabel() {
            return this.activeDaySchedule.overnight_fee_label || '跨夜费';
        },
        specialDayNotice() {
            const sc = this.activeDaySchedule;
            if (!sc || !sc.is_special) return { visible: false };
            const tag = sc.special_name || '特殊营业';
            if (sc.note) return { visible: true, tag, text: sc.note };
            const parts = ['当日营业至 ' + OFFPEAK.formatBusinessHour(sc.opening_hours_end, true)];
            if (Number(sc.overnight_fee_per_person) > 0) {
                parts.push('结束满 ' + OFFPEAK.formatBusinessHour(sc.overnight_start_hour, true) + ' 另收 ¥' + OFFPEAK.formatYuan(sc.overnight_fee_per_person) + '/人' + (sc.overnight_fee_label || '跨夜费'));
            }
            return { visible: true, tag, text: parts.join(' · ') };
        },
        panelEntryHintText() {
            const p = this.panelPricing;
            let text = '另加 ¥' + p.personText + '/人入场费';
            if (p.overnight && p.overnight.slotTriggered) {
                text += ' + ¥' + p.overnight.feePerPersonText + '/人' + p.overnight.label;
            }
            return text;
        },
        displaySlots() {
            const blocked = this.availabilityByDate[this.currentSelectDate];
            if (!Array.isArray(blocked)) return [];
            const offpeakHours = this.currentOffpeakHours;
            const sc = this.activeDaySchedule;
            const hasOv = Number(sc.overnight_fee_per_person) > 0;
            const ovStart = Number(sc.overnight_start_hour || 24);
            const slots = [];
            const today = this.currentSelectDate === OFFPEAK.dateKey(new Date());
            const currentHour = today ? new Date().getHours() : -1;
            for (let h = this.room.opening_hours_start; h < this.room.opening_hours_end; h++) {
                const status = h <= currentHour ? 2 : blocked.indexOf(h) !== -1 ? 3 : 1;
                const isOffpeak = status === 1 && offpeakHours.indexOf(h) !== -1;
                const isOvernight = status === 1 && hasOv && (h + 1) >= ovStart;
                const statusClass = this._getSlotClass(status);
                const slotClass = [statusClass, isOvernight ? 'overnight' : (isOffpeak ? 'offpeak' : '')].filter(Boolean).join(' ');
                slots.push({ start: h, end: h + 1, status: status,
                    isOffpeak: isOffpeak,
                    isOvernight: isOvernight,
                    statusClass: statusClass,
                    slotClass: slotClass,
                    shortHour: OFFPEAK.formatCompactHour(h),
                    displayTime: this.formatDisplayHour(h) });
            }
            return slots;
        },
        decoratedTags() {
            const arr = this.room && Array.isArray(this.room.tagsArr) ? this.room.tagsArr : [];
            return arr.map(t => {
                const isGaming = /ps5|ps4|switch|ns|xbox|主机|游戏|投影|漫画|拼豆|桌游/i.test(String(t));
                return { text: t, className: isGaming ? 'tag gaming' : 'tag' };
            });
        },
        isFullyBooked() {
            return this.displaySlots.length > 0 && this.displaySlots.every(s => s.status !== 1);
        },
        statusClass() {
            if (this.isFullyBooked) return 'full';
            const hasBooked = this.displaySlots.some(s => s.status === 3);
            return hasBooked ? 'partial' : 'available';
        },
        statusText() {
            if (this.isFullyBooked) return '已约满';
            const hasBooked = this.displaySlots.some(s => s.status === 3);
            return hasBooked ? '部分可约' : '可预约';
        },
        pricePerHourText() {
            return this.formatMoney(this.room.price_per_hour || 0);
        },
        personPriceText() {
            return this.formatMoney(this.room.price_per_person || 0);
        },
        personFeeHint() {
            if (!this.room.price_per_person) return '人数费用确认页显示';
            return '另加 ¥' + this.personPriceText + '/人入场费';
        },
        dayPricing() {
            return OFFPEAK.dayPriceView(this.room, this.currentSelectDate);
        },
        dayCoupleDeal() {
            const unavailable = this.availabilityByDate[this.currentSelectDate];
            if (!Array.isArray(unavailable)) return null;
            return OFFPEAK.bestCoupleDeal(this.room, this.currentSelectDate, { unavailableHours: unavailable });
        },
        detailPrice() {
            const view = this.panelPricing;
            if (view.valid) return { priceText: view.roomText, baseText: view.baseText,
                unitText: '/' + view.hours + '小时', discounted: view.quote.saveFee > 0, discountText: '' };
            return { priceText: this.dayPricing.priceText, baseText: this.dayPricing.baseText,
                unitText: this.dayPricing.unitText, discounted: this.dayPricing.hasOffpeak,
                discountText: this.dayPricing.discountText };
        },
        seatCountText() {
            return this.room.seats_count ? this.room.seats_count + '人' : '--';
        },
        openHoursText() {
            if (this.room.opening_hours_start === undefined || this.room.opening_hours_end === undefined) return '--';
            return OFFPEAK.formatHourRange(this.room.opening_hours_start, this.room.opening_hours_end, '-');
        },
        availableSlotCount() {
            return this.displaySlots.filter(function(slot) { return slot.status === 1; }).length;
        },
        bookedSlotCount() {
            return this.displaySlots.filter(function(slot) { return slot.status === 3; }).length;
        },
        roomAddonPreview() {
            return this.roomAddons.slice(0, 3);
        },
        addonPreviewText() {
            const names = this.roomAddonPreview.map(item => item.displayName).filter(Boolean);
            if (!names.length) return '下单时可按需加选布置、补给等服务';
            return names.join('、') + (this.roomAddons.length > names.length ? '等可选服务' : '');
        },
        canCallStore() {
            return !!String(this.storePhone || '').replace(/[^\d+]/g, '');
        },
        canOpenMap() {
            return isFinite(this.storeLatitude) && isFinite(this.storeLongitude)
                && this.storeLatitude !== null && this.storeLongitude !== null;
        },
        heroSummary() {
            const parts = [];
            if (this.room.seats_count) parts.push('适合' + this.room.seats_count + '人');
            if (this.openHoursText !== '--') parts.push(this.openHoursText + '营业');
            if (this.availableSlotCount > 0) parts.push('余' + this.availableSlotCount + '段可约');
            return parts.length ? parts.join(' · ') : '桌游、聚会、休闲包厢';
        },
        slotsSummary() {
            if (this.displaySlots.length === 0) return '暂未开放预约时段';
            if (this.availableSlotCount > 0) return '还有 ' + this.availableSlotCount + ' 个时段可预约';
            if (this.bookedSlotCount > 0) return '所选日期的可用时段已被约满';
            return '所选日期暂无可预约时段';
        },
        bottomButtonText() {
            if (this.isFullyBooked) return '换个日期看看';
            if (this.availableSlotCount > 0) return '选择时段预约';
            return '查看可选时段';
        },
        panelPricing() {
            return OFFPEAK.selectionView(this.room, this.currentSelectDate, this.specSelected);
        },
    },

    onLoad(option) {
        const today = new Date();
        const todayStr = today.getFullYear() + '-' + (today.getMonth() + 1).toString().padStart(2, '0') + '-' + today.getDate().toString().padStart(2, '0');
        this.roomDate = option.date || todayStr;
        this.currentSelectDate = option.date || todayStr;
        // 优先从 Vuex 取 room 数据（appoint.vue 已经存了整个 room 对象）
        const roomData = this.$store.state.currentRoom;
        if (roomData && roomData.object_id && (!option.id || String(roomData.object_id) === String(option.id))) {
            this.rebuildRoom(roomData);
            this.loadRoomAddons(roomData.object_id);
        } else if (option.id) {
            // 若从拼团详情等页面直接跳转，通过 ID 拉取房间数据
            this._loadRoomById(option.id);
        }
    },

    onShareAppMessage() {
        return this.buildSharePayload();
    },

    onShareTimeline() {
        const payload = this.buildSharePayload();
        return {
            title: payload.title,
            query: payload.path.split('?')[1] || '',
            imageUrl: payload.imageUrl,
        };
    },

    methods: {
        ...mapActions(['loginAndRegister', 'getConstanceInfo']),

        buildSharePayload() {
            const roomId = this.room && this.room.object_id ? this.room.object_id : '';
            const date = this.currentSelectDate || this.roomDate || '';
            let path = '/pages/product/product';
            const query = [];
            if (roomId) query.push('id=' + encodeURIComponent(roomId));
            if (date) query.push('date=' + encodeURIComponent(date));
            if (query.length) path += '?' + query.join('&');
            let title = this.storeName + ' · ' + ((this.room && this.room.name) || '包厢详情');
            const deal = this.dayCoupleDeal;
            if (deal) title += ' · ' + this.currentSelectDate + ' 双人2小时 ¥' + deal.totalText + '起（含入场费）';
            return {
                title: title,
                path: path,
                imageUrl: (this.room && this.room.image1) || '/static/logo_small.jpg',
            };
        },
        _findAppoint(appointments, roomId, hour) {
            for (const appt of appointments) {
                if (appt.room == roomId) {
                    for (const interval of appt.time_list) {
                        if (hour >= interval[0] && hour < interval[1]) return true;
                    }
                }
            }
            return false;
        },
        rebuildRoom(roomData) {
            // 用响应式方式赋值，确保 Vue 能追踪动态属性
            const r = {};
            for (const key in roomData) { r[key] = roomData[key]; }
            // 若 tags 是字符串但未转 tagsArr，则自动转换（兼容直接从接口加载的数据）
            if (r.tags && typeof r.tags === 'string' && !r.tagsArr) {
                r.tagsArr = r.tags.split('$').map(t => t.trim()).filter(Boolean);
            }
            r.originalPriceText = this.formatMoney(r.original_price_per_hour || 0);
            r.hasOffpeak = OFFPEAK.hasOffpeak(r);
            r.offpeakText = OFFPEAK.describeRules(r);
            this.room = r;
            this.currentImgIndex = 0;
            this.buildImages();
            this.buildDesc();
            this.buildFacilities();
            this.buildStoreInfo();
            this.initTimeConfig();
            if (r.availabilityDate === this.currentSelectDate && Array.isArray(r.appoints)) {
                this.$set(this.availabilityByDate, this.currentSelectDate,
                    r.appoints.filter(slot => slot.status !== 1).map(slot => slot.start));
            }
            this._fetchDisableTimeSlot(this.currentSelectDate);
            
            // 从 room.appoints 重建 disableTimeSlot（status 3 = 已预约）
            if (this.room.appoints && this.room.appoints.length) {
                this.disableTimeSlot = [];
                for (let i = 0; i < this.room.appoints.length; i++) {
                    if (this.room.appoints[i].status === 3) {
                        this.disableTimeSlot.push([
                            this.currentSelectDate + ' ' + this._padHour(this.room.appoints[i].start) + ':00:00',
                            this.currentSelectDate + ' ' + this._padHour(this.room.appoints[i].end) + ':00:00'
                        ]);
                    }
                }
            }
        },

        buildImages() {
            const r = this.room;
            this.imgList = [];
            if (r.image1) this.imgList.push({ src: r.image1 });
            if (r.image2) this.imgList.push({ src: r.image2 });
            if (r.image3) this.imgList.push({ src: r.image3 });
            if (r.image4) this.imgList.push({ src: r.image4 });
            if (r.image5) this.imgList.push({ src: r.image5 });
            if (!this.imgList.length) {
                this.imgList.push({ src: '/static/logo_small.jpg' });
            }
        },

        buildDesc() {
            const content = ROOM_DESC.parseContent(this.room.description);
            this.descSections = content.sections;
            this.descLegacyHtml = content.legacyHtml;
        },

        buildFacilities() {
            const tagMap = {
                'wifi': { icon: '📶', name: 'WiFi' },
                '空调': { icon: '❄️', name: '空调' },
                '麻将': { icon: '🀄', name: '麻将' },
                '桌游': { icon: '🎲', name: '桌游' },
                '投影': { icon: '🎬', name: '投影' },
                '音响': { icon: '🔊', name: '音响' },
                '电视': { icon: '📺', name: '电视' },
                '茶室': { icon: '🍵', name: '茶室' },
                'ktv': { icon: '🎤', name: 'KTV' },
                '棋牌': { icon: '♠️', name: '棋牌' },
                'ps5': { icon: '🎮', name: 'PS5' },
                'switch': { icon: '🎯', name: 'Switch' },
            };
            const tags = this.room.tagsArr || [];
            this.facilities = [];
            this.facilities = tags
                .filter(t => tagMap[t.toLowerCase()])
                .map(t => tagMap[t.toLowerCase()]);
        },

        buildStoreInfo() {
            if (this.constance) this.applyStoreConfig(this.constance);
            this.getConstanceInfo().then(res => {
                if (res && res._status === 0 && res.data) this.applyStoreConfig(res.data);
            }).catch(() => {});
        },

        applyStoreConfig(cfg) {
            if (!cfg) return;
            const address = String(cfg.store_address || '') + String(cfg.store_area || '');
            const latitude = parseFloat(cfg.store_latitude);
            const longitude = parseFloat(cfg.store_longitude);
            if (cfg.store_name) this.storeName = String(cfg.store_name);
            if (address) this.storeAddress = address;
            if (cfg.wifi_name) {
                this.wifiInfo = String(cfg.wifi_name) + (cfg.wifi_password ? ' / ' + cfg.wifi_password : '');
                if (!this.facilities.find(item => item.name === 'WiFi')) {
                    this.facilities = [{ icon: '📶', name: 'WiFi' }].concat(this.facilities);
                }
            }
            if (cfg.phone_number) this.storePhone = String(cfg.phone_number);
            this.storeLatitude = isFinite(latitude) ? latitude : null;
            this.storeLongitude = isFinite(longitude) ? longitude : null;
        },

        initTimeConfig() {
            this.currentBeginTime = this.formatTimeValue(this.room.opening_hours_start || 0);
            this.currentEndTime = this.formatTimeValue(this.room.opening_hours_end || 24);
            this.disableTimeSlot = [];
            if (this.room.appoints) {
                for (const slot of this.room.appoints) {
                    slot.statusClass = this._getSlotClass(slot.status);
                    slot.displayTime = this.formatDisplayHour(slot.start);
                    if (slot.status === 3) {
                        this.disableTimeSlot.push([
                            this.currentSelectDate + ' ' + this._padHour(slot.start) + ':00:00',
                            this.currentSelectDate + ' ' + this._padHour(slot.end) + ':00:00',
                        ]);
                    }
                }
            }
        },

        _getSlotClass(status) {
            if (status === 1) return 'available';
            if (status === 2) return 'past';
            return 'booked';
        },

        onSwiperChange(e) {
            const current = e && e.detail ? e.detail.current : 0;
            this.currentImgIndex = current || 0;
        },

        previewImages() {
            if (!this.imgList.length) return;
            uni.previewImage({
                urls: this.imgList.map(i => i.src),
                current: this.currentImgIndex,
            });
        },

        // 通过 ID 加载房间数据（用于拼团详情等直接跳转场景）
        _loadRoomById(roomId) {
            uni.showLoading({ title: '加载中...' });
            AUTH.getRoomDetail(this.token, roomId, this.currentSelectDate).then(res => {
                uni.hideLoading();
                if (res && res._status === 0 && res.data) {
                    // 后端返回的 tags 是 $ 分隔字符串，转为 tagsArr 供模板使用
                    const room = res.data;
                    if (room.tags && typeof room.tags === 'string') {
                        room.tagsArr = room.tags.split('$').map(t => t.trim()).filter(Boolean);
                    }
                    if (!room.appoints || !room.appoints.length) {
                        room.appoints = this.buildSlotsFromAppointments(room, res.data.appointments || []);
                    }
                    this.rebuildRoom(room);
                    this.loadRoomAddons(room.object_id);
                } else {
                    const reason = (res && res._reason) || '加载失败';
                    // 404 或接口不存在时引导用户返回
                    if (String(res && res._status) === '404' || reason.indexOf('Not Found') !== -1) {
                        uni.showModal({
                            title: '房间信息暂不可用',
                            content: '该房间详情无法直接加载，建议从房间列表重新进入。',
                            showCancel: false,
                            confirmText: '知道了',
                        });
                    } else {
                        uni.showToast({ title: reason, icon: 'none' });
                    }
                }
            }).catch((err) => {
                uni.hideLoading();
                const status = err && err.statusCode;
                if (status === 404) {
                    uni.showModal({
                        title: '房间信息暂不可用',
                        content: '该房间详情无法直接加载，建议从房间列表重新进入。',
                        showCancel: false,
                        confirmText: '知道了',
                    });
                } else {
                    uni.showToast({ title: '加载失败', icon: 'none' });
                }
            });
        },

        // 时间补零辅助：确保小时是两位数，如 9 -> "09"
        _padHour(h) {
            const hour = parseInt(h, 10);
            return hour < 10 ? '0' + hour : String(hour);
        },

        buildSlotsFromAppointments(room, appointments) {
            const slots = [];
            const start = parseInt(room.opening_hours_start || 0, 10);
            const end = parseInt(room.opening_hours_end || 24, 10);
            const today = new Date();
            const isToday = this.currentSelectDate === this.formatDate(today);
            const currentHour = isToday ? today.getHours() : -1;
            for (let h = start; h < end; h++) {
                const booked = this._findAppoint(appointments || [], room.object_id, h);
                const status = h <= currentHour ? 2 : (booked ? 3 : 1);
                slots.push({
                    start: h,
                    end: h + 1,
                    status: status,
                    statusClass: this._getSlotClass(status),
                    displayTime: this.formatDisplayHour(h),
                });
            }
            return slots;
        },

        formatDate(date) {
            const y = date.getFullYear();
            const m = String(date.getMonth() + 1).padStart(2, '0');
            const d = String(date.getDate()).padStart(2, '0');
            return y + '-' + m + '-' + d;
        },

        formatDisplayHour(h) {
            return OFFPEAK.formatBusinessHour(h || 0, true);
        },

        formatTimeValue(h) {
            return this._padHour(h || 0) + ':00:00';
        },

        formatMoney(fen) {
            const amount = (fen || 0) / 100;
            return amount % 1 === 0 ? amount.toFixed(0) : amount.toFixed(2);
        },

        // 价格宣传和时段选择共用同一份日期占用信息。
        _fetchDisableTimeSlot(date) {
            if (!date || !this.room.object_id) return;
            return AUTH.getRoomAppointments(this.token, this.room.object_id, date).then(res => {
                if (!res || !res.data || !res.data.time_list) return;
                if (res.data.day_schedule) {
                    const sc = res.data.day_schedule;
                    this.$set(this.scheduleByDate, date, sc);
                    if (this.currentSelectDate === date) {
                        this.$set(this.room, 'day_schedule', sc);
                        this.$set(this.room, 'opening_hours_start', sc.opening_hours_start);
                        this.$set(this.room, 'opening_hours_end', sc.opening_hours_end);
                        this.currentBeginTime = this.formatTimeValue(sc.opening_hours_start);
                        this.currentEndTime = this.formatTimeValue(sc.opening_hours_end);
                    }
                }
                const blocked = [];
                const disabled = [];
                for (const key in res.data.time_list) {
                    if (res.data.time_list[key]) continue;
                    let pair;
                    try { pair = JSON.parse(key); } catch (e) { continue; }
                    if (!Array.isArray(pair) || pair.length !== 2) continue;
                    for (let hour = Number(pair[0]); hour < Number(pair[1]); hour++) blocked.push(hour);
                    disabled.push([date + ' ' + this._padHour(pair[0]) + ':00:00', date + ' ' + this._padHour(pair[1]) + ':00:00']);
                }
                this.$set(this.availabilityByDate, date, blocked);
                if (this.currentSelectDate === date) this.disableTimeSlot = disabled;
            }).catch(() => {});
        },

        async loadRoomAddons(roomId) {
            if (!roomId) return;
            try {
                const res = await AUTH.getRoomAddons(this.token, roomId);
                if (res && res._status === 0) {
                    this.roomAddons = (res.data || []).map(item => Object.assign({}, item, {
                        displayName: this.formatAddonName(item.name),
                        displayPrice: this.formatAddonPrice(item.price),
                    }));
                }
            } catch (e) {
                this.roomAddons = [];
            }
        },

        formatAddonName(name) {
            return String(name || '').replace(/^[^\u4e00-\u9fa5A-Za-z0-9]+/g, '').trim();
        },

        formatAddonPrice(price) {
            return this.formatMoney(price || 0);
        },

        goToAppoint() {
            if (this.specClass === 'show') {
                this.specClass = 'hide';
                setTimeout(() => { this.specClass = 'none'; }, 250);
            } else {
                // 打开弹窗时，先清空之前选中的时段，再拉取当天的 appointments
                this.$refs.timesComponent && this.$refs.timesComponent.reset();
                this.disableTimeSlot = [];
                this._fetchDisableTimeSlot(this.currentSelectDate);
                this.specClass = 'show';
            }
        },

        closePopup() {
            if (this.specClass === 'show') {
                this.specClass = 'hide';
                setTimeout(() => { this.specClass = 'none'; }, 250);
                this.specSelected = [];
            }
        },

        getTime(times) {
            // times: [{ date: '2026-04-16', item: ['2026-04-16 11:00:00', '2026-04-16 12:00:00'] }, ...]
            const selects = times.map(t => [t.item[0], t.item[1]]);
            this.specSelected = selects;
        },

        getContinuousBookingTimes(times) {
            const sorted = (times || []).slice().sort((a, b) => {
                return String(a && a.item && a.item[0] || '').localeCompare(
                    String(b && b.item && b.item[0] || '')
                );
            });
            for (let i = 0; i < sorted.length; i += 1) {
                const item = sorted[i] && sorted[i].item;
                if (!item || item.length < 2 || !item[0] || !item[1]) {
                    uni.showToast({ title: '预约时段信息有误，请重新选择', icon: 'none' });
                    return null;
                }
                if (i > 0 && sorted[i - 1].item[1] !== item[0]) {
                    uni.showToast({ title: '预约时段需连续，分开到店请分别下单', icon: 'none' });
                    return null;
                }
            }
            return sorted;
        },

        handleDirectBook() {
            if (!this.hasLogin) {
                uni.showModal({ title: '提示', content: '请先登录再预约', success: (res) => {
                    if (res.confirm) this.loginAndRegister();
                }});
                return;
            }
            const selectedTimes = this.$refs.timesComponent && this.$refs.timesComponent.getSelection();
            const times = this.getContinuousBookingTimes(selectedTimes);
            if (!times || !times.length) {
                if (!selectedTimes || !selectedTimes.length) {
                    uni.showToast({ title: '请先选择预约时段', icon: 'none' });
                }
                return;
            }
            const selects = times.map(t => [t.item[0], t.item[1]]);
            this.specSelected = selects;
            this.room.selects = this.specSelected;
            this.$store.commit('setCurrentSelectItem', this.room);
            uni.navigateTo({ url: '/pages/order/createOrder' });
        },

        handleCreateGroup() {
            if (!this.hasLogin) {
                uni.showModal({ title: '提示', content: '请先登录再发起组局', success: (res) => {
                    if (res.confirm) this.loginAndRegister();
                }});
                return;
            }
            const selectedTimes = this.$refs.timesComponent && this.$refs.timesComponent.getSelection();
            const times = this.getContinuousBookingTimes(selectedTimes);
            if (!times || !times.length) {
                if (!selectedTimes || !selectedTimes.length) {
                    uni.showToast({ title: '请先选择预约时段', icon: 'none' });
                }
                return;
            }
            const first = times[0];
            const last = times[times.length - 1];
            const beginTime = first.item[0].split(' ')[1].substring(0, 5);
            let endTime = last.item[1].split(' ')[1].substring(0, 5);
            const beginHour = parseInt(beginTime.split(':')[0], 10);
            let endHour = parseInt(endTime.split(':')[0], 10);
            if (endHour === 0 && beginHour > 0) {
                endHour = 24;
                endTime = '24:00';
            }
            const room = this.room;
            const duration = Math.max(1, endHour - beginHour);
            const timeList = times.map(t => t.item[0].split(' ')[1].substring(0, 5) + '~' + t.item[1].split(' ')[1].substring(0, 5));
            AUTH.trackEvent({
                event: 'group_create_entry_click',
                page_path: 'pages/product/product',
                source: 'product_panel',
                room_id: room.object_id,
                date: this.currentSelectDate,
                begin_time: beginTime,
            }, this.token).catch(() => {});
            const groupQuote = OFFPEAK.priceAppointment(room, this.currentSelectDate,
                [[beginHour, endHour]]);
            const query = 'room_id=' + room.object_id
                + '&room_name=' + encodeURIComponent(room.name || '')
                + '&room_image=' + encodeURIComponent(room.image1 || '')
                + '&date=' + this.currentSelectDate
                + '&begin_time=' + beginTime
                + '&end_time=' + endTime
                + '&duration=' + duration
                + '&price_per_person=' + (room.price_per_person || 0)
                + '&price_per_hour=' + (room.price_per_hour || 0)
                + '&offpeak_room_fee=' + (groupQuote.isOffpeak ? groupQuote.roomFee : 0)
                + '&offpeak_label=' + encodeURIComponent(groupQuote.isOffpeak ? groupQuote.label : '')
                + '&offpeak_segments=' + encodeURIComponent(groupQuote.mixed ? OFFPEAK.describeSegments(groupQuote.segments) : '')
                + '&time_list=' + encodeURIComponent(JSON.stringify(timeList))
                + '&source=product_panel';
            uni.navigateTo({ url: '/pages/group/create?' + query });
        },

        handleTimesSelectDateChange(date) {
            // 切换日期时，先同步 currentSelectDate，再清空旧数据，拉取新日期的 appointments
            this.specSelected = [];
            this.currentSelectDate = date;
            this.disableTimeSlot = [];
            this._fetchDisableTimeSlot(date);
        },

        callPhone() {
            const phone = String(this.storePhone || '').replace(/[^\d+]/g, '');
            if (!phone) {
                uni.showToast({ title: '门店电话暂未配置', icon: 'none' });
                return;
            }
            uni.makePhoneCall({ phoneNumber: phone });
        },

        openMap() {
            if (!this.canOpenMap) {
                uni.showToast({ title: '门店位置暂未配置', icon: 'none' });
                return;
            }
            uni.openLocation({
                latitude: this.storeLatitude,
                longitude: this.storeLongitude,
                name: this.storeName,
                address: this.storeAddress,
            });
        },
    },
};
</script>

<style lang="scss">
$primary: #E05A36;
$gold: #F2B94B;
$green: #2D8A74;
$red: #C84B4B;
$dark: #221F1D;
$gray: #7D746D;
$light-gray: #EAE4DB;
$bg: #F8F6F2;
$card-bg: #FFFFFF;

page { background: $bg; padding-bottom: 120rpx; }

// 轮播图
.hero-section {
    position: relative;
    height: 500rpx;
    overflow: hidden;

    .hero-swiper { height: 100%; }
    .hero-img { width: 100%; height: 100%; }

    .hero-badge {
        position: absolute;
        top: 24rpx; left: 24rpx;
        z-index: 3;
        padding: 8rpx 16rpx;
        border-radius: 10rpx;
        font-size: 24rpx;
        font-weight: bold;
        color: #fff;
        &.available { background: rgba($green, 0.9); }
        &.partial { background: rgba($gold, 0.9); }
        &.full { background: rgba($red, 0.9); }
    }

    .hero-share {
        position: absolute;
        top: 18rpx;
        right: 20rpx;
        z-index: 4;
        display: flex;
        align-items: center;
        justify-content: center;
        width: 68rpx;
        height: 68rpx;
        padding: 0;
        margin: 0;
        border: none;
        border-radius: 50%;
        background: rgba(255, 255, 255, 0.92);
        color: $dark;
        font-size: 34rpx;
        line-height: 1;
        &::after { border: none; }
    }

    .hero-info {
        position: absolute;
        left: 28rpx;
        right: 120rpx;
        bottom: 34rpx;
        z-index: 2;
        display: flex;
        flex-direction: column;
    }

    .hero-name {
        font-size: 42rpx;
        color: #FFF;
        font-weight: bold;
        line-height: 1.25;
        text-shadow: 0 4rpx 14rpx rgba(0,0,0,0.32);
    }

    .hero-sub {
        margin-top: 10rpx;
        font-size: 24rpx;
        color: rgba(255,255,255,0.9);
        line-height: 1.4;
        text-shadow: 0 2rpx 10rpx rgba(0,0,0,0.28);
    }

    .img-counter {
        position: absolute;
        z-index: 3;
        bottom: 24rpx; right: 24rpx;
        background: rgba(0,0,0,0.38);
        color: #fff;
        font-size: 24rpx;
        padding: 6rpx 16rpx;
        border-radius: 20rpx;
    }

    .hero-gradient {
        position: absolute;
        z-index: 1;
        bottom: 0; left: 0; right: 0;
        height: 220rpx;
        background: linear-gradient(to bottom, transparent, rgba(0,0,0,0.54));
    }
}

// 价格卡片
.price-card {
    background: #fff;
    margin: -18rpx 20rpx 18rpx;
    border: 1rpx solid #E5E0D9;
    border-radius: 14rpx;
    padding: 28rpx;
    box-shadow: 0 4rpx 16rpx rgba(63, 50, 38, 0.06);
    position: relative;
    z-index: 1;

    .price-head {
        display: flex;
        align-items: baseline;
        gap: 14rpx;
    }

    .price-main {
        display: flex;
        align-items: baseline;
        .price-yuan { font-size: 28rpx; color: $primary; font-weight: bold; }
        .price-num { font-size: 52rpx; font-weight: bold; color: $primary; line-height: 1; }
        .price-unit { font-size: 26rpx; color: $gray; margin-left: 4rpx; }
        .price-yuan.offpeak,
        .price-num.offpeak { color: $offpeak-primary; }
        .price-strike {
            margin-left: 12rpx;
            font-size: 26rpx;
            color: $offpeak-strike;
            text-decoration: line-through;
        }
        .price-discount-badge {
            margin-left: 14rpx;
            font-size: 20rpx;
            font-weight: 800;
            color: #fff;
            background: $offpeak-badge-gradient;
            border-radius: 8rpx;
            padding: 4rpx 12rpx;
            align-self: center;
        }
    }

    .original-price {
        margin-left: 16rpx;
        font-size: 28rpx;
        color: $gray;
        text-decoration: line-through;
    }

    .special-day-banner {
        display: flex;
        align-items: center;
        gap: 12rpx;
        margin-top: 14rpx;
        padding: 12rpx 16rpx;
        border-radius: 14rpx;
        background: #F4F0FF;
        border: 2rpx solid #C8B5F0;
        .special-day-banner-tag {
            flex-shrink: 0;
            padding: 4rpx 12rpx;
            border-radius: 10rpx;
            background: #5B3FA6;
            color: #FFFFFF;
            font-size: 20rpx;
            font-weight: 700;
        }
        .special-day-banner-text {
            flex: 1;
            font-size: 22rpx;
            font-weight: 600;
            color: #462D86;
            line-height: 1.45;
        }
    }

    .offpeak-hint {
        display: flex;
        flex-direction: column;
        margin-top: 20rpx;
        padding: 16rpx 18rpx;
        border-radius: 14rpx;
        background: linear-gradient(135deg, $offpeak-bg-start, $offpeak-bg-end);
    }
    .offpeak-hint-label { font-size: 25rpx; font-weight: 750; color: $offpeak-title; }
    .offpeak-hint-text { margin-top: 6rpx; font-size: 22rpx; line-height: 1.45; color: $offpeak-text; }

    .pricing-explain {
        display: flex;
        align-items: flex-start;
        gap: 16rpx;
        margin-top: 20rpx;
        padding: 16rpx 18rpx;
        border-left: 5rpx solid #D7A264;
        background: #FAF7F2;
    }

    .pricing-title {
        flex-shrink: 0;
        font-size: 22rpx;
        font-weight: 700;
        color: #6C5141;
    }

    .pricing-copy {
        font-size: 22rpx;
        line-height: 1.55;
        color: #6D6760;
    }

    .tags-row {
        display: flex;
        flex-wrap: wrap;
        gap: 8rpx;
        margin-top: 16rpx;
    }

    .tag {
        font-size: 22rpx;
        color: #5E564F;
        background: #F4F1EC;
        padding: 5rpx 14rpx;
        border-radius: 8rpx;
        font-weight: 600;
        &.gaming {
            color: #4F5CAE;
            background: #EEF0FB;
        }
    }

    .quick-info-row {
        display: flex;
        margin-top: 24rpx;
        padding-top: 22rpx;
        border-top: 1rpx solid #F2E8DF;
    }

    .quick-info-item {
        flex: 1;
        min-width: 0;
        display: flex;
        flex-direction: column;
        align-items: center;
        border-right: 1rpx solid #F2E8DF;
        &:last-child { border-right: none; }
    }

    .qi-value {
        max-width: 180rpx;
        font-size: 27rpx;
        color: $dark;
        font-weight: bold;
        line-height: 1.25;
        white-space: nowrap;
        overflow: hidden;
        text-overflow: ellipsis;
    }

    .qi-value.accent { color: $green; }

    .qi-label {
        font-size: 21rpx;
        color: $gray;
        margin-top: 8rpx;
    }
}

// 时段卡片
.slots-card {
    background: #fff;
    margin: 0 20rpx 18rpx;
    border-radius: 20rpx;
    border: 1rpx solid #EAE3DA;
    box-shadow: 0 4rpx 14rpx rgba(51, 45, 40, 0.04);
    padding: 28rpx;

    .card-title {
        font-size: 30rpx;
        font-weight: bold;
        color: $dark;
        margin-bottom: 20rpx;
        display: flex;
        align-items: center;
        gap: 14rpx;

        .slots-date {
            font-size: 24rpx;
            color: $gray;
            font-weight: normal;
        }

        .slots-action {
            margin-left: auto;
            font-size: 24rpx;
            font-weight: 700;
            color: $primary;
        }
    }

    .slots-summary-row {
        display: flex;
        align-items: center;
        justify-content: space-between;
        flex-wrap: wrap;
        gap: 10rpx;
        margin-bottom: 18rpx;
    }

    .slots-summary-text {
        font-size: 23rpx;
        font-weight: 600;
        color: #5E564F;
    }

    .slots-grid {
        display: flex;
        flex-wrap: wrap;
        gap: 10rpx;
    }

    .slot-item {
        display: flex;
        align-items: center;
        justify-content: center;
        width: 50rpx;
        height: 42rpx;
        border-radius: 10rpx;
        box-sizing: border-box;

        .slot-time { font-size: 21rpx; font-weight: 700; line-height: 1; }

        &.available { background: #EAF6F2; color: #2D8A74; }
        &.offpeak.available { background: #FFF3D6; color: #C94B27; }
        &.overnight.available { background: #F4F0FF; color: #5B3FA6; }
        &.booked { background: #F5ECEC; color: #BA8282; }
        &.past { background: #F2F0EC; color: #C4BDB5; }
    }

    .slots-empty {
        padding: 36rpx 20rpx;
        text-align: center;
        color: $gray;
        font-size: 24rpx;
        background: #F8F6F2;
        border-radius: 14rpx;
    }

    .slots-legend {
        display: flex;
        flex-wrap: wrap;
        gap: 14rpx;

        .legend-item {
            display: flex;
            align-items: center;
            gap: 6rpx;
            font-size: 20rpx;
            color: $gray;

            .legend-dot {
                width: 14rpx; height: 14rpx;
                border-radius: 4rpx;
                &.available { background: #EAF6F2; border: 1rpx solid #9ED4C6; }
                &.offpeak { background: #FFF3D6; border: 1rpx solid #EAC27A; }
                &.booked { background: #F5ECEC; border: 1rpx solid #DFC1C1; }
            }
        }
    }
}

// 合并后的配置与介绍卡片
.bundle-card {
    background: #fff;
    margin: 0 20rpx 18rpx;
    border-radius: 20rpx;
    border: 1rpx solid #EAE4DB;
    box-shadow: 0 4rpx 14rpx rgba(34, 31, 29, 0.04);
    padding: 26rpx 28rpx;

    .bundle-block + .bundle-block {
        margin-top: 24rpx;
        padding-top: 24rpx;
        border-top: 1rpx solid #F1ECE5;
    }

    .card-title {
        font-size: 29rpx;
        font-weight: 800;
        color: $dark;
        margin-bottom: 16rpx;
    }

    .facility-grid {
        display: flex;
        flex-wrap: wrap;
        gap: 12rpx;

        .facility-item {
            display: flex;
            flex-direction: row;
            align-items: center;
            gap: 8rpx;
            width: calc(33.333% - 8rpx);
            min-width: 0;
            padding: 12rpx 14rpx;
            box-sizing: border-box;
            background: #F7F5F1;
            border-radius: 10rpx;

            .facility-icon { font-size: 28rpx; }
            .facility-name { font-size: 22rpx; color: $dark; font-weight: 600; }
        }
    }

    .desc-section {
        padding: 18rpx 20rpx;
        border-radius: 14rpx;
        background: $bg;
        & + .desc-section { margin-top: 12rpx; }
    }

    .desc-section-title {
        display: flex;
        align-items: center;
        gap: 10rpx;
        margin-bottom: 8rpx;
        font-size: 26rpx;
        font-weight: 700;
        color: $dark;
    }

    .desc-section-bar {
        width: 6rpx;
        height: 26rpx;
        border-radius: 3rpx;
        background: $primary;
    }

    .desc-item {
        display: flex;
        align-items: flex-start;
        gap: 14rpx;
        padding: 5rpx 0;
    }

    .desc-dot {
        flex-shrink: 0;
        width: 9rpx;
        height: 9rpx;
        margin-top: 16rpx;
        border-radius: 50%;
        background: $primary;
    }

    .desc-num {
        flex-shrink: 0;
        width: 34rpx;
        height: 34rpx;
        margin-top: 4rpx;
        border-radius: 50%;
        background: #FFF2EC;
        color: $primary;
        font-size: 21rpx;
        font-weight: 700;
        line-height: 34rpx;
        text-align: center;
    }

    .desc-item-text {
        flex: 1;
        min-width: 0;
        font-size: 25rpx;
        color: #4A443F;
        line-height: 1.65;
    }

    .addon-inline-strip {
        margin-top: 20rpx;
        padding: 14rpx 16rpx;
        border-radius: 12rpx;
        background: #F4F5FB;
        display: flex;
        align-items: center;
        gap: 10rpx;
    }

    .addon-inline-badge {
        flex-shrink: 0;
        padding: 3rpx 10rpx;
        border-radius: 6rpx;
        background: #EEF0FB;
        color: #4F5CAE;
        font-size: 20rpx;
        font-weight: 700;
    }

    .addon-inline-text {
        flex: 1;
        min-width: 0;
        font-size: 22rpx;
        color: #545A7A;
        line-height: 1.45;
    }
}

// 设施卡片（兼容）
.facility-card {
    background: #fff;
    margin: 0 20rpx 18rpx;
    border-radius: 20rpx;
    border: 1rpx solid #EAE3DA;
    box-shadow: 0 4rpx 14rpx rgba(51, 45, 40, 0.04);
    padding: 28rpx;

    .card-title {
        font-size: 30rpx;
        font-weight: bold;
        color: $dark;
        margin-bottom: 20rpx;
        display: flex;
        align-items: center;
        gap: 12rpx;
    }

    .facility-grid {
        display: flex;
        flex-wrap: wrap;
        gap: 12rpx;

        .facility-item {
            display: flex;
            flex-direction: row;
            align-items: center;
            gap: 8rpx;
            width: calc(33.333% - 8rpx);
            min-width: 0;
            padding: 14rpx;
            box-sizing: border-box;
            background: #F7F6F2;
            border-radius: 8rpx;

            .facility-icon { font-size: 32rpx; }
            .facility-name { font-size: 22rpx; color: $dark; }
        }
    }
}

// 门店卡片
.store-card {
    background: #fff;
    margin: 0 20rpx 18rpx;
    border-radius: 20rpx;
    border: 1rpx solid #EAE3DA;
    box-shadow: 0 4rpx 14rpx rgba(51, 45, 40, 0.04);
    padding: 28rpx;

    .store-header {
        display: flex;
        align-items: center;
        margin-bottom: 20rpx;

        .store-title { font-size: 30rpx; font-weight: bold; color: $dark; }
    }

    .store-row {
        display: flex;
        align-items: flex-start;
        padding: 12rpx 0;
        border-bottom: 1rpx solid $light-gray;

        .store-label {
            width: 80rpx;
            font-size: 26rpx;
            color: $gray;
            flex-shrink: 0;
        }

        .store-value {
            flex: 1;
            font-size: 26rpx;
            color: $dark;
            &.addr { font-size: 24rpx; }
        }
    }

    .store-actions {
        display: flex;
        gap: 12rpx;
        margin-top: 20rpx;

        .action-btn {
            flex: 1;
            display: flex;
            align-items: center;
            justify-content: center;
            gap: 8rpx;
            padding: 16rpx;
            border: 1rpx solid #DDD9D2;
            border-radius: 10rpx;
            background: #FAF9F7;
            font-size: 26rpx;
            font-weight: 700;

            .yticon { font-size: 32rpx; }
        }

        .nav-btn {
            color: $green;
        }

        .call-btn {
            color: $primary;
        }
    }
}

// 介绍卡片
.desc-card {
    background: #fff;
    margin: 0 20rpx 18rpx;
    border-radius: 20rpx;
    border: 1rpx solid #EAE3DA;
    box-shadow: 0 4rpx 14rpx rgba(51, 45, 40, 0.04);
    padding: 28rpx;

    .card-title {
        font-size: 30rpx;
        font-weight: bold;
        color: $dark;
        margin-bottom: 20rpx;
        display: flex;
        align-items: center;
        gap: 12rpx;
    }

    .desc-section {
        padding: 22rpx 24rpx;
        border-radius: 12rpx;
        background: $bg;

        & + .desc-section { margin-top: 16rpx; }
    }

    .desc-section-title {
        display: flex;
        align-items: center;
        gap: 12rpx;
        margin-bottom: 10rpx;
        font-size: 28rpx;
        font-weight: bold;
        color: $dark;
    }

    .desc-section-bar {
        width: 6rpx;
        height: 28rpx;
        border-radius: 3rpx;
        background: $primary;
    }

    .desc-item {
        display: flex;
        align-items: flex-start;
        gap: 16rpx;
        padding: 6rpx 0;
    }

    .desc-dot {
        flex-shrink: 0;
        width: 10rpx;
        height: 10rpx;
        margin-top: 17rpx;
        border-radius: 50%;
        background: #D7A264;
    }

    .desc-num {
        flex-shrink: 0;
        width: 36rpx;
        height: 36rpx;
        margin-top: 4rpx;
        border-radius: 50%;
        background: #FBE7DD;
        color: $primary;
        font-size: 22rpx;
        font-weight: bold;
        line-height: 36rpx;
        text-align: center;
    }

    .desc-item-text {
        flex: 1;
        min-width: 0;
        font-size: 26rpx;
        color: #4A4642;
        line-height: 1.7;
    }
}

// 预约说明卡片
.notice-card {
    background: #fff;
    margin: 0 20rpx 18rpx;
    border-radius: 20rpx;
    border: 1rpx solid #EAE3DA;
    box-shadow: 0 4rpx 14rpx rgba(51, 45, 40, 0.04);
    padding: 28rpx;

    .notice-section-title {
        display: block;
        margin-bottom: 4rpx;
        font-size: 30rpx;
        font-weight: 700;
        color: $dark;
    }

    .notice-item {
        display: flex;
        gap: 16rpx;
        padding: 20rpx 0;
        border-bottom: 1rpx solid $light-gray;

        &:last-child { border-bottom: none; }

        .notice-line {
            flex-shrink: 0;
            width: 5rpx;
            height: 38rpx;
            margin-top: 3rpx;
            border-radius: 3rpx;
            background: #D7A264;
        }

        .notice-content {
            flex: 1;
            .notice-title {
                font-size: 28rpx;
                font-weight: bold;
                color: $dark;
                display: block;
                margin-bottom: 6rpx;
            }
            .notice-body {
                font-size: 24rpx;
                color: $gray;
                line-height: 1.6;
            }
        }
    }
}

// 增值服务卡片
.addon-card {
    margin: 0 20rpx 18rpx;
    border-radius: 20rpx;
    border: 1rpx solid #EAE3DA;
    box-shadow: 0 4rpx 14rpx rgba(51, 45, 40, 0.04);
    padding: 28rpx;
    background: #FFF;

    .addon-head {
        display: flex;
        align-items: flex-start;
        justify-content: space-between;
        gap: 18rpx;
    }

    .addon-title {
        display: block;
        font-size: 30rpx;
        font-weight: 700;
        color: $dark;
    }

    .addon-copy {
        flex: 1;
        min-width: 0;
    }

    .addon-sub {
        display: block;
        margin-top: 5rpx;
        font-size: 22rpx;
        line-height: 1.5;
        color: $gray;
    }

    .addon-side {
        flex-shrink: 0;
        display: flex;
        flex-direction: column;
        align-items: flex-end;
        gap: 4rpx;
    }

    .addon-count {
        font-size: 23rpx;
        font-weight: 700;
        color: #56514B;
    }

    .addon-stage {
        font-size: 20rpx;
        color: $green;
    }
}

// 底部占位
.bottom-placeholder { height: 168rpx; }


// 底部操作栏
.bottom-bar {
    position: fixed;
    left: 0; right: 0; bottom: 0;
    min-height: 112rpx;
    background: #fff;
    display: flex;
    align-items: center;
    justify-content: space-between;
    padding: 16rpx 30rpx calc(16rpx + env(safe-area-inset-bottom));
    box-shadow: 0 -2rpx 12rpx rgba(0,0,0,0.06);
    z-index: 95;

    .price-info {
        display: flex;
        flex-direction: column;
        min-width: 0;
        padding-right: 18rpx;

        .pi-main-line { display: flex; align-items: baseline; }
        .pi-label { margin-right: 7rpx; font-size: 21rpx; color: $gray; }
        .pi-price { font-size: 36rpx; font-weight: bold; color: $primary; line-height: 1.1; }
        .pi-unit { margin-left: 3rpx; font-size: 21rpx; color: $gray; }
        .pi-sub {
            margin-top: 2rpx;
            font-size: 20rpx;
            color: #8E857D;
            white-space: nowrap;
        }
    }

    .book-btn {
        width: 320rpx;
        flex-shrink: 0;
        height: 82rpx;
        background: $primary;
        border: 2rpx solid $dark;
        box-shadow: 0 4rpx 0 rgba(34, 31, 29, 0.14);
        color: #fff;
        border-radius: 16rpx;
        display: flex;
        align-items: center;
        justify-content: center;
        font-size: 29rpx;
        font-weight: 800;

        &.change-date {
            background: $dark;
            color: #FFF;
        }

        &.disabled { background: #CCC; border-color: #BDBDBD; box-shadow: none; }
    }
}

// 时间选择弹窗
.time-popup {
    position: fixed;
    left: 0; right: 0; top: 0; bottom: 0;
    z-index: 10001;

    &.show { display: flex; }
    &.hide { display: flex; }
    &.none { display: none; }

    .mask {
        position: absolute;
        top: 0; width: 100%; height: 100%;
        background: rgba(0,0,0,0.5);
        animation: fadeIn 0.25s linear both;
    }

    .panel {
        position: absolute;
        left: 0; right: 0; bottom: 0;
        background: #fff;
        border-radius: 16rpx 16rpx 0 0;
        height: 82vh;
        max-height: calc(100vh - 80rpx);
        box-sizing: border-box;
        overflow: hidden;
        display: flex;
        flex-direction: column;
    }

    &.show .panel { animation: slideUp 0.3s cubic-bezier(0.16,1,0.3,1) both; }
    &.hide .panel { animation: slideDown 0.25s linear both; }

    .panel-header {
        flex-shrink: 0;
        box-sizing: border-box;
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 30rpx 30rpx 24rpx;
        border-bottom: 1rpx solid $light-gray;

        .panel-room-info { display: flex; align-items: center; }
        .panel-thumb { width: 80rpx; height: 80rpx; border-radius: 12rpx; margin-right: 16rpx; }
        .panel-meta {
            .panel-name { font-size: 30rpx; font-weight: bold; color: $dark; display: block; margin-bottom: 4rpx; }
            .panel-price {
                font-size: 26rpx;
                color: $primary;
                font-weight: bold;
                display: flex;
                align-items: baseline;
                flex-wrap: wrap;

                .panel-price-num { font-size: 30rpx; color: $offpeak-primary; font-weight: 800; }
                .panel-price-unit { font-size: 20rpx; color: $gray; font-weight: normal; margin-left: 2rpx; }
                .panel-price-strike { margin-left: 10rpx; font-size: 20rpx; color: $offpeak-strike; font-weight: normal; text-decoration: line-through; }
                .panel-price-badge {
                    margin-left: 10rpx;
                    font-size: 18rpx;
                    font-weight: 800;
                    color: #fff;
                    background: $offpeak-badge-gradient;
                    border-radius: 6rpx;
                    padding: 2rpx 8rpx;
                    align-self: center;
                }
                .panel-price-window { margin-left: 12rpx; font-size: 20rpx; color: $offpeak-muted; font-weight: normal; }
            }
        }
        .panel-close { font-size: 44rpx; color: $gray; padding: 10rpx; }
    }

    .panel-times { flex: 1; height: 0; min-height: 0; width: 100%; box-sizing: border-box; }
    .panel-scroll-content { padding-top: 20rpx; padding-bottom: 20rpx; }

    .panel-footer {
        flex-shrink: 0;
        box-sizing: border-box;
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 20rpx 30rpx;
        padding-bottom: calc(20rpx + env(safe-area-inset-bottom));
        background: #fff;
        border-top: 1rpx solid #EEEEEE;
        box-shadow: 0 -2rpx 12rpx rgba(0,0,0,0.04);

        .pf-info {
            flex: 1;
            display: flex;
            flex-direction: column;

            .pf-label {
                font-size: 22rpx;
                color: #999;
                margin-bottom: 4rpx;
            }

            .pf-count {
                font-size: 28rpx;
                font-weight: bold;
                color: $primary;
                &.zero { color: #999; font-weight: normal; }
            }

            .pf-estimate {
                display: flex;
                align-items: baseline;
                font-size: 22rpx;
                color: $offpeak-text;
                margin-top: 4rpx;

                .pf-estimate-strike {
                    margin-left: 8rpx;
                    font-size: 20rpx;
                    color: $offpeak-strike;
                    text-decoration: line-through;
                }
                .pf-estimate-save {
                    margin-left: 10rpx;
                    font-size: 20rpx;
                    font-weight: 800;
                    color: $offpeak-primary;
                }
            }

            .pf-estimate-segments {
                display: block;
                font-size: 20rpx;
                color: $offpeak-muted;
                margin-top: 2rpx;
                line-height: 1.35;
            }
        }

        .pf-btns {
            display: flex;
            align-items: center;
            gap: 16rpx;
        }

        .pf-btn {
            height: 76rpx;
            border-radius: 10rpx;
            display: flex;
            align-items: center;
            justify-content: center;
            font-size: 28rpx;
            font-weight: bold;
            color: #fff;
            padding: 0 32rpx;
            transition: background 0.2s;

            &.group {
                border: 1rpx solid #D7A264;
                background: #FFF;
                color: #8A5A3C;
                &.disabled {
                    border-color: #DDD;
                    background: #F4F4F4;
                    color: #AAA;
                }
            }

            &.book {
                background: $primary;
                min-width: 190rpx;
                &.disabled {
                    background: #CCC;
                }
            }
        }
    }
}

@keyframes fadeIn { from { opacity: 0; } to { opacity: 1; } }
@keyframes slideUp { from { transform: translateY(100%); } to { transform: translateY(0); } }
@keyframes slideDown { from { transform: translateY(0); } to { transform: translateY(100%); } }

.price-card { border-radius: 22rpx; border: 1rpx solid #EAE4DB; }
.price-context { display: block; color: #7D746D; font-size: 23rpx; margin-bottom: 10rpx; }
.price-card .price-main { flex-wrap: wrap; row-gap: 10rpx; }
.price-card .price-main .price-discount-badge { background: #FFF2EC; color: #E05A36; font-weight: 700; }
.price-inclusion { display: block; margin-top: 14rpx; color: #7D746D; font-size: 23rpx; line-height: 1.55; }
.price-card .offpeak-hint { background: $offpeak-bg-start; border: 1rpx solid $offpeak-border; }
.price-card .offpeak-hint-text { font-size: 22rpx; color: $offpeak-muted; }
.rate-policy-card { margin: 0 20rpx 18rpx; border-radius: 20rpx; border: 1rpx solid #EAE4DB; box-shadow: 0 4rpx 14rpx rgba(34, 31, 29, 0.04); padding: 26rpx 28rpx; background: #fff; }
.rate-policy-card .card-title { font-size: 29rpx; font-weight: 800; color: $dark; margin-bottom: 12rpx; }
.policy-row { display: flex; justify-content: space-between; gap: 16rpx; padding: 14rpx 0; font-size: 24rpx; color: #4A443F; border-bottom: 1rpx solid #F1ECE5; }
.policy-row-price { font-weight: 700; color: $dark; }
.policy-core-tip { margin-top: 14rpx; padding: 12rpx 16rpx; border-radius: 10rpx; background: #F8F6F2; font-size: 22rpx; color: #5E564F; font-weight: 600; line-height: 1.5; }
.policy-toggle { margin-top: 14rpx; padding: 10rpx 0 2rpx; font-size: 24rpx; font-weight: 700; color: $primary; text-align: center; }
.policy-more { margin-top: 10rpx; padding-top: 12rpx; border-top: 1rpx dashed #EAE4DB; }
.policy-note { display: block; margin-top: 8rpx; color: #7D746D; font-size: 23rpx; line-height: 1.65; }
.desc-legacy { max-width: 100%; overflow-x: auto; font-size: 25rpx; line-height: 1.7; }
.time-popup .panel-header .panel-room-info { min-width: 0; flex: 1; }
.time-popup .panel-header .panel-meta { min-width: 0; }
.time-popup .panel-header .panel-meta .panel-price { font-size: 22rpx; color: #7D746D; font-weight: 400; }
.time-popup .panel-footer { flex-direction: column; align-items: stretch; gap: 18rpx; }
.time-popup .panel-footer .pf-info .pf-count { font-size: 32rpx; color: #E05A36; }
.time-popup .panel-footer .pf-entry { display: block; font-size: 22rpx; color: #7D746D; margin-top: 4rpx; }
.time-popup .panel-footer .pf-btns { display: flex; width: 100%; gap: 16rpx; }
.time-popup .panel-footer .pf-btn { flex: 1; min-width: 0; box-sizing: border-box; margin: 0; padding: 0 12rpx; text-align: center; border-radius: 14rpx; }
.time-popup .panel-footer .pf-btn.book { min-width: 0; }
.time-popup .panel-footer .pf-btn.group { background: #EBF7F4; color: #2D8A74; border: 2rpx solid #2D8A74; }
.time-popup .panel-footer .pf-btn.group.disabled { background: #F4F2EF; color: #B4ACA4; border-color: #E2DDD6; }
.time-popup .panel-footer .pf-btn.book { background: #E05A36; color: #FFF; border: 2rpx solid #221F1D; box-shadow: 0 4rpx 0 rgba(34, 31, 29, 0.14); }
.time-popup .panel-footer .pf-btn.book.disabled { background: #D6CFC7; border-color: #C4BDB5; box-shadow: none; }
</style>
