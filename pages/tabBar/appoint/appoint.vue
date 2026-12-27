<template>
    <view :class="pageThemeClass">
        <!-- 顶部自定义导航栏（精确适配状态栏与胶囊） -->
        <view class="custom-nav-wrap" :style="navBarStyle">
            <text class="nav-title">预约包厢</text>
            <text class="nav-festival-tag" v-if="isNewYearTheme">🐑 2027</text>
        </view>

        <!-- 节日轻量顶栏挂饰（非节日自动隐藏） -->
        <festival-decor :theme="siteTheme" variant="header" />

        <!-- 周日历 -->
        <view class="week-strip">
            <view class="week-inner">
                <view
                    v-for="(day, idx) in weekDays"
                    :key="idx"
                    class="day-item"
                    :class="selectedDayIndex === idx ? 'active' : ''"
                    @click="selectDay(idx)"
                >
                    <text class="day-week">{{ day.week }}</text>
                    <text class="day-date">{{ day.date }}</text>
                    <text class="day-promo" v-if="day.isPromo">{{ day.promoText }}</text>
                    <view class="day-dot" v-if="day.isToday"></view>
                </view>
            </view>
        </view>

        <!-- 特殊营业日提示条（如跨年夜延长营业 + 跨夜费说明） -->
        <view class="special-day-strip" v-if="selectedDaySpecial.visible">
            <text class="special-day-tag">{{ selectedDaySpecial.tag }}</text>
            <text class="special-day-text">{{ selectedDaySpecial.text }}</text>
        </view>

        <!-- 优惠日提示条：所选日期命中闲时规则时展示 -->
        <view class="promo-strip" v-if="selectedDayPromo.visible">
            <text class="promo-strip-tag">闲时特惠</text>
            <text class="promo-strip-text">{{ selectedDayPromo.text }}</text>
        </view>

        <!-- 加载中 -->
        <view class="loading-section" v-if="loading">
            <view class="loading-cards">
                <view class="skeleton-card" v-for="i in 3" :key="i">
                    <view class="skeleton-img"></view>
                    <view class="skeleton-info">
                        <view class="skeleton-title"></view>
                        <view class="skeleton-tags"></view>
                        <view class="skeleton-price"></view>
                    </view>
                </view>
            </view>
        </view>

        <!-- 单行横向滑动筛选栏（永不折行，首屏空间更充裕） -->
        <scroll-view class="filter-bar" scroll-x :show-scrollbar="false" v-if="!loading && roomList.length > 0">
            <view class="filter-pills">
                <view
                    v-for="tab in roomFilterTabs"
                    :key="tab.key"
                    class="filter-pill"
                    :class="roomFilter === tab.key ? 'active' : ''"
                    @click="roomFilter = tab.key"
                >
                    <text>{{ tab.label }}</text>
                </view>
            </view>
        </scroll-view>

        <view class="group-intent-card" v-if="groupIntentVisible && !loading">
            <view class="group-intent-copy">
                <text class="group-intent-title">准备发起组局</text>
                <text class="group-intent-sub">本次选择将用于创建组局，其他玩家可以加入并分摊费用。</text>
            </view>
            <view class="group-intent-close" @click="closeGroupIntent">知道了</view>
        </view>

        <view class="room-list" v-if="!loading">
            <!-- 精简一行：包厢数 + 极简时段图例合并 -->
            <view class="list-header">
                <view class="list-meta-left">
                    <text class="list-count">{{ visibleRoomList.length }} 间包厢</text>
                    <text class="list-past-note" v-if="selectedDayInfo.isToday">{{ currentHour }}点前已过</text>
                </view>
                <view class="inline-legend">
                    <view class="legend-item">
                        <view class="legend-dot available"></view>
                        <text>可约</text>
                    </view>
                    <view class="legend-item" v-if="hasOffpeakToday">
                        <view class="legend-dot offpeak"></view>
                        <text>闲时</text>
                    </view>
                    <view class="legend-item">
                        <view class="legend-dot booked"></view>
                        <text>已约</text>
                    </view>
                </view>
            </view>

            <!-- 房间卡片 -->
            <view
                class="room-card"
                :class="room.isPreferredPromo ? 'is-preferred' : ''"
                v-for="room in visibleRoomList"
                :key="room.object_id"
                @click="goDetail(room)"
            >
                <!-- 封面图 -->
                <view class="card-img-wrap">
                    <image
                        class="card-img"
                        :src="room.image1"
                        mode="aspectFill"
                        lazy-load
                    />
                    <view class="card-img-overlay"></view>
                    <view class="status-badge" :class="room.statusClass">
                        <text v-if="room.statusClass === 'full'">已约满</text>
                        <text v-else-if="room.statusClass === 'partial'">部分可约</text>
                        <text v-else>可预约</text>
                    </view>
                    <view class="preferred-badge" v-if="room.isPreferredPromo">
                        <text>推荐特惠</text>
                    </view>
                </view>

                <!-- 信息区：先看房名与设备 -> 再扫空闲时段 -> 最后价格与行动 -->
                <view class="card-info">
                    <view class="card-header">
                        <text class="card-name">{{ room.name }}</text>
                        <text class="seats-badge" v-if="room.seats_count">{{ room.seats_count }}人</text>
                    </view>

                    <!-- 设备与场景标签置顶，一眼认准主机和房型 -->
                    <view class="card-tags" v-if="room.decoratedTags && room.decoratedTags.length">
                        <text :class="tag.className" v-for="tag in room.decoratedTags" :key="tag.text">{{ tag.text }}</text>
                    </view>

                    <!-- 降噪营业时段条 -->
                    <view class="time-slots" v-if="room.appoints && room.appoints.length">
                        <view
                            v-for="(slot, si) in room.appoints"
                            :key="si"
                            class="slot-block"
                            :class="slot.blockClass"
                        >
                            <text class="slot-hour">{{ slot.shortHour }}</text>
                        </view>
                    </view>

                    <!-- 闲时双人到手价收归价格上方，不再在按钮底下拖尾巴 -->
                    <view class="offpeak-deal-bar" v-if="room.offpeakDayText && room.offpeakDayCoupleText">
                        <text class="deal-bar-main">双人2小时 ¥{{ room.offpeakDayCoupleText }}起 · 含入场费</text>
                        <text class="deal-bar-win" v-if="room.offpeakDayWindow">{{ room.offpeakDayWindow }}</text>
                    </view>

                    <!-- 价格与主按钮统一基线收口 -->
                    <view class="card-footer">
                        <view class="card-price">
                            <view class="price-now" v-if="room.offpeakDayText">
                                <text class="price-yuan offpeak">¥</text>
                                <text class="price-num offpeak">{{ room.offpeakDayPriceText }}</text>
                                <text class="price-unit">/时起</text>
                                <text class="price-strike">¥{{ room.price_per_hour / 100 }}</text>
                                <text class="discount-badge" v-if="room.offpeakDiscountText">{{ room.offpeakDiscountText }}</text>
                            </view>
                            <view class="price-now" v-else>
                                <text class="price-yuan">¥</text>
                                <text class="price-num">{{ room.price_per_hour / 100 }}</text>
                                <text class="price-unit">/小时</text>
                            </view>
                            <text class="price-person-hint" v-if="room.personPriceText">另加 ¥{{ room.personPriceText }}/人入场费</text>
                        </view>
                        <view
                            class="book-btn"
                            :class="room.isFullyBooked ? 'disabled' : 'ready'"
                            @click.stop="handleAppointButtonClick(room)"
                        >
                            <text>{{ room.isFullyBooked ? '已满' : (groupIntentVisible ? '选时段组局' : '选时段') }}</text>
                        </view>
                    </view>
                </view>
            </view>

            <!-- 空状态 -->
            <view class="empty-section" v-if="visibleRoomList.length === 0">
                <text class="empty-icon">空</text>
                <text class="empty-title">{{ roomFilter === 'all' ? '当天暂无可预约的包厢' : '当前筛选下暂无包厢' }}</text>
                <text class="empty-sub">{{ roomFilter === 'all' ? '换个日期看看其他空档' : '点击下方查看当天全部包厢' }}</text>
                <view class="empty-reset-btn" v-if="roomFilter !== 'all'" @click="roomFilter = 'all'">查看全部包厢</view>
            </view>
        </view>

        <!-- 时间选择弹窗 -->
        <view class="time-popup" :class="specClass" @click="closePopup">
            <view class="mask" @touchmove.stop.prevent="stopPrevent"></view>
            <view class="panel" @click.stop="stopPrevent">
                <!-- 头部 -->
                <view class="panel-header" @touchmove.stop.prevent="stopPrevent">
                    <view class="panel-room-info">
                        <image class="panel-thumb" :src="currentSelectItem ? currentSelectItem.image1 : ''" mode="aspectFill" />
                        <view class="panel-meta">
                            <text class="panel-name">{{ currentSelectItem ? currentSelectItem.name : '' }}</text>
                            <text class="panel-price">{{ currentSelectDate }} · 先选时段，再确认人数</text>
                        </view>
                    </view>
                    <text class="panel-close yticon icon-guanbi" @click="closePopup"></text>
                </view>

                <!-- 时间选择器组件 -->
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
                        <booking-price :room="currentSelectItem" :date="currentSelectDate" :selects="specSelected" />
                    </view>
                </scroll-view>

                <!-- 底部操作栏 -->
                <view class="panel-footer" @touchmove.stop.prevent="stopPrevent">
                    <view class="pf-info">
                        <text class="pf-label">{{ panelPricing.valid ? panelPricing.label : '请选择连续时段' }}</text>
                        <text class="pf-count" v-if="panelPricing.valid">包厢费 ¥{{ panelPricing.roomText }}</text>
                        <text class="pf-entry" v-if="panelPricing.valid">{{ panelEntryHintText }}</text>
                    </view>
                    <view class="pf-btns">
                        <view :class="groupButtonClass" @click="panelPricing.valid && handleCreateGroup()">
                            <text>找搭子</text>
                        </view>
                        <view :class="bookButtonClass" @click="panelPricing.valid && handleDirectBook()">
                            <text>下一步</text>
                        </view>
                    </view>
                </view>
            </view>
        </view>

    </view>
</template>

<script>
import { mapState, mapActions } from 'vuex';
import AUTH from '../../../utils/auth.js';
import OFFPEAK from '../../../utils/offpeak.js';
import THEME from '../../../utils/theme.js';
import times from '@/components/pretty-times/pretty-times.vue';
import BookingPrice from '../../../components/booking-price/booking-price.vue';
import FestivalDecor from '../../../components/festival-decor/festival-decor.vue';

export default {
    components: { times, BookingPrice, FestivalDecor },

    data() {
        return {
            navBarStyle: '',
            specClass: 'none',
            roomList: [],
            roomFilter: 'all',
            preferredRoomId: '',
            selectedDayIndex: 0,
            weekDays: [],
            currentSelectDate: '',
            currentSelectItem: null,
            currentBeginTime: '',
            currentEndTime: '',
            disableTimeSlot: [],
            specSelected: [],
            loading: false,
            roomLoading: false,
            roomLoadingKey: '',
            roomDataKey: '',
            roomLastLoadedAt: 0,
            roomRequestSeq: 0,
            groupIntentVisible: false,
            groupIntentSource: '',
        };
    },

    computed: {
        ...mapState(['hasLogin', 'token', 'userInfo', 'constance', 'siteTheme']),
        pageThemeClass() {
            const cls = this.siteTheme && this.siteTheme.rootClass;
            return cls ? ('page ' + cls) : 'page';
        },
        isNewYearTheme() {
            return !!(this.siteTheme && this.siteTheme.key === 'new_year');
        },
        currentHour() { return new Date().getHours(); },
        selectedDayInfo() {
            return this.weekDays[this.selectedDayIndex] || {};
        },
        selectedDaySpecial() {
            if (this.roomDataKey !== this.currentSelectDate) return { visible: false };
            const specialRoom = (this.roomList || []).find(r => r && r.day_schedule && r.day_schedule.is_special);
            if (!specialRoom) return { visible: false };
            const sc = specialRoom.day_schedule;
            const tag = sc.special_name || '特殊营业';
            if (sc.note) return { visible: true, tag, text: sc.note };
            const parts = ['营业至 ' + OFFPEAK.formatBusinessHour(sc.opening_hours_end, true)];
            if (Number(sc.overnight_fee_per_person) > 0) {
                parts.push('结束满 ' + OFFPEAK.formatBusinessHour(sc.overnight_start_hour, true) + ' 另收 ¥' + OFFPEAK.formatYuan(sc.overnight_fee_per_person) + '/人' + (sc.overnight_fee_label || '跨夜费'));
            }
            return { visible: true, tag, text: parts.join(' · ') };
        },
        selectedDayPromo() {
            if (this.roomDataKey !== this.currentSelectDate) return { visible: false };
            let deal = null;
            this.roomList.forEach(room => {
                const candidate = OFFPEAK.bestCoupleDeal(room, this.currentSelectDate, {
                    unavailableHours: (room.appoints || []).filter(slot => slot.status !== 1).map(slot => slot.start),
                });
                if (candidate && (!deal || candidate.total < deal.total)) deal = candidate;
            });
            return deal ? { visible: true, text: deal.room.name + ' · 双人2小时 ¥' + deal.totalText
                + '起（含两人入场费） · ' + deal.windowText } : { visible: false };
        },
        panelPricing() {
            return OFFPEAK.selectionView(this.currentSelectItem, this.currentSelectDate, this.specSelected);
        },
        currentPopupSchedule() {
            return OFFPEAK.resolveDaySchedule(this.currentSelectItem, this.currentSelectDate);
        },
        currentOvernightStartHour() {
            return this.currentPopupSchedule.overnight_start_hour || 24;
        },
        currentOvernightFeePerPerson() {
            return this.currentPopupSchedule.overnight_fee_per_person || 0;
        },
        currentOvernightFeeLabel() {
            return this.currentPopupSchedule.overnight_fee_label || '跨夜费';
        },
        panelEntryHintText() {
            const p = this.panelPricing;
            let text = '另加 ¥' + p.personText + '/人入场费';
            if (p.overnight && p.overnight.slotTriggered) {
                text += ' + ¥' + p.overnight.feePerPersonText + '/人' + p.overnight.label;
            }
            return text;
        },
        currentOffpeakHours() {
            if (!this.currentSelectItem || !this.currentSelectDate) return [];
            const hours = [];
            (OFFPEAK.rulesForWeekday(this.currentSelectItem, this.currentSelectDate) || []).forEach(function(r) {
                for (let h = r.hour_start; h < r.hour_end; h++) {
                    if (hours.indexOf(h) === -1) hours.push(h);
                }
            });
            return hours;
        },
        roomFilterTabs() {
            const list = this.roomList || [];
            const availCount = list.filter(r => !r.isFullyBooked).length;
            const offpeakCount = list.filter(r => !!r.offpeakDayText).length;
            const consoleCount = list.filter(r => this.isConsoleRoom(r)).length;
            const smallCount = list.filter(r => Number(r.seats_count) > 0 && Number(r.seats_count) <= 4).length;
            const partyCount = list.filter(r => Number(r.seats_count) >= 5).length;
            const tabs = [
                { key: 'all', label: '全部 ' + list.length },
                { key: 'available', label: '可约 ' + availCount },
            ];
            if (offpeakCount > 0) {
                tabs.push({ key: 'offpeak', label: '闲时特惠 ' + offpeakCount });
            }
            if (consoleCount > 0 && consoleCount < list.length) {
                tabs.push({ key: 'console', label: '主机开黑 ' + consoleCount });
            }
            if (smallCount > 0 && partyCount > 0) {
                tabs.push({ key: 'small', label: '2-4人小窝' });
                tabs.push({ key: 'party', label: '多人开黑' });
            }
            return tabs;
        },
        visibleRoomList() {
            const list = (this.roomList || []).map(room => Object.assign({}, room, {
                isPreferredPromo: !!this.preferredRoomId && String(room.object_id) === String(this.preferredRoomId),
                decoratedTags: this.buildDecoratedTags(room.tagsArr),
            }));
            let filtered = list;
            if (this.roomFilter === 'available') {
                filtered = list.filter(r => !r.isFullyBooked);
            } else if (this.roomFilter === 'offpeak') {
                filtered = list.filter(r => !!r.offpeakDayText);
            } else if (this.roomFilter === 'console') {
                filtered = list.filter(r => this.isConsoleRoom(r));
            } else if (this.roomFilter === 'small') {
                filtered = list.filter(r => Number(r.seats_count) > 0 && Number(r.seats_count) <= 4);
            } else if (this.roomFilter === 'party') {
                filtered = list.filter(r => Number(r.seats_count) >= 5);
            }
            if (this.preferredRoomId) {
                filtered = filtered.slice().sort((a, b) => (b.isPreferredPromo ? 1 : 0) - (a.isPreferredPromo ? 1 : 0));
            }
            return filtered;
        },
        // 当天任一房间有闲时规则时，时段图例展示"闲时优惠"
        hasOffpeakToday() {
            return (this.roomList || []).some(function(r) { return !!r.offpeakDayText; });
        },
        groupButtonClass() {
            return this.panelPricing.valid ? 'pf-btn group' : 'pf-btn group disabled';
        },
        bookButtonClass() {
            return this.panelPricing.valid ? 'pf-btn book' : 'pf-btn book disabled';
        },
        appointmentEntrySource() {
            return this.groupIntentSource || 'appointment_panel';
        },
    },
    onLoad() {
        this.initNavBar();
        this.buildWeekDays();
        this.fetchRoomList({ force: true, initial: true });
    },

    onShow() {
        this.syncThemeChrome();
        this.loadGroupCreateIntent();
        // pages.json 中预约已前移为第 2 个 tab（index 1）
        uni.removeTabBarBadge({ index: 1, fail: function() {} });
        uni.removeTabBarBadge({ index: 2, fail: function() {} });
        const intent = uni.getStorageSync('offpeak_reserve_intent');
        if (intent) {
            uni.removeStorageSync('offpeak_reserve_intent');
            if (Date.now() - intent.createdAt < 5 * 60 * 1000) {
                const idx = this.weekDays.findIndex(day => this.formatDate(day.fullDate) === intent.date);
                if (idx >= 0) { this.selectedDayIndex = idx; this.currentSelectDate = intent.date; }
                this.preferredRoomId = intent.roomId ? String(intent.roomId) : '';
                this.roomFilter = 'all';
            }
        }
        // 优惠日当天给本 tab 挂角标（pages.json 里预约是第 3 个 tab）

        // 房间列表无需登录即可浏览
        if (this.weekDays && this.weekDays.length > 0) {
            this.fetchRoomList();
        }
        if (this.hasLogin && !this.userInfo) {
            this.getUserInfo();
        }
    },

    watch: {
        siteTheme() {
            this.syncThemeChrome();
        },
        // constance 异步加载完成后补打日期标记和角标
        constance(value) {
            this.markPromoDays();

        },
    },

    methods: {
        ...mapActions(['loginAndRegister', 'getUserInfo']),

        syncThemeChrome() {
            if (typeof THEME !== 'undefined' && THEME && typeof THEME.applyChromeTheme === 'function') {
                THEME.applyChromeTheme(this.siteTheme, {
                    setNavBar: true,
                    defaultNavBar: { frontColor: '#000000', backgroundColor: '#FFFFFF' },
                });
            }
        },

        initNavBar() {
            try {
                const info = uni.getSystemInfoSync();
                const statusHeight = Math.max(0, Number(info.statusBarHeight) || 0);
                let height = statusHeight + 44;
                if (typeof uni.getMenuButtonBoundingClientRect === 'function') {
                    const menu = uni.getMenuButtonBoundingClientRect();
                    if (menu && menu.height > 0 && menu.top >= statusHeight && menu.bottom > menu.top) {
                        height = menu.bottom + Math.max(4, menu.top - statusHeight);
                    }
                }
                this.navBarStyle = 'padding-top:' + statusHeight + 'px;height:' + height + 'px;';
            } catch (e) {
                this.navBarStyle = '';
            }
        },

        loadGroupCreateIntent() {
            let intent = null;
            try {
                intent = uni.getStorageSync('group_create_intent');
            } catch (e) {}
            if (!intent || !intent.created_at || Date.now() - intent.created_at > 5 * 60 * 1000) {
                this.groupIntentVisible = false;
                this.groupIntentSource = '';
                try { uni.removeStorageSync('group_create_intent'); } catch (e) {}
                return;
            }
            this.groupIntentVisible = true;
            this.groupIntentSource = intent.source || 'group_square';
        },

        closeGroupIntent() {
            this.clearGroupCreateIntent();
        },

        clearGroupCreateIntent() {
            this.groupIntentVisible = false;
            this.groupIntentSource = '';
            try { uni.removeStorageSync('group_create_intent'); } catch (e) {}
        },

        // 时间补零辅助：确保小时是两位数
        _padHour(h) {
            const hour = parseInt(h, 10);
            return hour < 10 ? '0' + hour : String(hour);
        },

        buildWeekDays() {
            const days = [];
            const weekLabels = ['周日', '周一', '周二', '周三', '周四', '周五', '周六'];
            const today = new Date();
            for (let i = 0; i < 7; i++) {
                const d = new Date(today);
                d.setDate(today.getDate() + i);
                const isToday = i === 0;
                days.push({
                    date: d.getDate(),
                    month: d.getMonth() + 1,
                    week: weekLabels[d.getDay()],
                    isToday,
                    // 优惠日标记（constance 加载后由 markPromoDays 回填）
                    isPromo: false,
                    promoText: '',
                    fullDate: d,
                });
            }
            this.weekDays = days;
            this.selectedDayIndex = 0;
            this.currentSelectDate = this.formatDate(days[0].fullDate);
            this.markPromoDays();
        },

        // 按房间闲时规则 + 全局配置给日期栏打「特惠」标记
        markPromoDays() {
            this.weekDays.forEach(d => {
                const key = this.formatDate(d.fullDate);
                d.isPromo = this.roomList.some(room => OFFPEAK.dayPriceView(room, key).hasOffpeak);
                d.promoText = '特惠';
            });
        },

        selectDay(idx) {
            if (this.selectedDayIndex === idx) return;
            this.selectedDayIndex = idx;
            this.currentSelectDate = this.formatDate(this.weekDays[idx].fullDate);
            this.preferredRoomId = '';
            this.fetchRoomList({ force: true, initial: !this.roomList.length });
        },

        fetchRoomList(options) {
            options = options || {};
            const dayInfo = this.selectedDayInfo;
            if (!dayInfo || !dayInfo.fullDate) return;
            const day = dayInfo.fullDate;
            const dateKey = this.formatDate(day);
            const now = Date.now();
            if (this.roomLoading && this.roomLoadingKey === dateKey) return;
            if (!options.force && this.roomDataKey === dateKey && now - this.roomLastLoadedAt < 8 * 1000) {
                return;
            }
            this.roomLoading = true;
            this.roomLoadingKey = dateKey;
            const requestSeq = ++this.roomRequestSeq;
            const shouldShowSkeleton = options.initial || !this.roomList.length;
            if (shouldShowSkeleton) this.loading = true;
            AUTH.getRoomDataList(this.token, dateKey).then(res => {
                if (requestSeq !== this.roomRequestSeq) return;
                if (!res || !res.data) return;
                const data = res.data;
                if (!data.rooms) {
                    this.roomList = [];
                    return;
                }
                const today = new Date();
                const isToday = this.selectedDayInfo.isToday;
                const currentHour = isToday ? today.getHours() : -1;
                const bookedSlots = this.buildBookedSlotMap(data.appointments || []);

                data.rooms.forEach(item => {
                    item.appoints = [];
                    if (item.tags) {
                        item.tagsArr = item.tags.split('$').filter(t => t.trim());
                    } else {
                        item.tagsArr = [];
                    }
                    // 闲时段小时集合：卡片时段块高亮用
                    const offpeakHours = {};
                    (OFFPEAK.rulesForWeekday(item, dateKey) || []).forEach(function(r) {
                        for (let h = r.hour_start; h < r.hour_end; h++) offpeakHours[h] = 1;
                    });
                    const daySchedule = OFFPEAK.resolveDaySchedule(item, dateKey);
                    const hasOvFee = Number(daySchedule.overnight_fee_per_person) > 0;
                    const ovStartHour = Number(daySchedule.overnight_start_hour || 24);
                    for (let i = item.opening_hours_start; i < item.opening_hours_end; i++) {
                        const status = i <= currentHour ? 2 : (this.isBookedSlot(bookedSlots, item.object_id, i) ? 3 : 1);
                        const statusClass = status === 1 ? 'available' : status === 2 ? 'past' : 'booked';
                        const isOvernight = status === 1 && hasOvFee && (i + 1) >= ovStartHour;
                        const isOffpeak = !!offpeakHours[i];
                        const blockClass = [statusClass, isOvernight ? 'overnight' : (isOffpeak ? 'offpeak' : '')].filter(Boolean).join(' ');
                        item.appoints.push({
                            start: i,
                            end: i + 1,
                            status,
                            statusClass,
                            isOffpeak,
                            isOvernight,
                            blockClass,
                            shortHour: OFFPEAK.formatCompactHour(i),
                        });
                    }
                    // Room-level status properties
                    const hasAppointments = item.appoints.some(s => s.status === 3);
                    const allBooked = item.appoints.length > 0 && item.appoints.every(s => s.status !== 1);
                    if (allBooked) {
                        item.statusClass = 'full';
                        item.statusText = '已约满';
                    } else if (hasAppointments) {
                        item.statusClass = 'partial';
                        item.statusText = '部分可约';
                    } else {
                        item.statusClass = 'available';
                        item.statusText = '可预约';
                    }
                    item.isFullyBooked = allBooked;
                    const view = OFFPEAK.dayPriceView(item, dateKey);
                    const deal = OFFPEAK.bestCoupleDeal(item, dateKey, {
                        unavailableHours: item.appoints.filter(slot => slot.status !== 1).map(slot => slot.start),
                    });
                    item.availabilityDate = dateKey;
                    item.offpeakDayText = view.hasOffpeak;
                    item.offpeakDayPriceText = view.priceText;
                    item.basePriceText = view.baseText;
                    item.personPriceText = item.price_per_person ? OFFPEAK.formatYuan(item.price_per_person) : '';
                    item.offpeakDayCoupleText = deal ? deal.totalText : '';
                    item.offpeakDiscountText = view.discountText;
                    item.offpeakDayWindow = deal ? deal.windowText : '按所选时段计价';
                });
                this.roomList = data.rooms || [];
                this.roomDataKey = dateKey;
                this.roomLastLoadedAt = Date.now();
                // 房间规则到位：补打日期标记和角标
                this.markPromoDays();

            }).catch((err) => {
            }).then(() => {
                if (requestSeq === this.roomRequestSeq) {
                    this.roomLoading = false;
                    this.roomLoadingKey = '';
                    this.loading = false;
                }
            });
        },

        buildBookedSlotMap(appointments) {
            const map = {};
            (appointments || []).forEach(function(appt) {
                if (!appt || !appt.room || !appt.time_list) return;
                const roomId = String(appt.room);
                if (!map[roomId]) map[roomId] = {};
                (appt.time_list || []).forEach(function(interval) {
                    if (!interval || interval.length < 2) return;
                    const start = parseInt(interval[0], 10);
                    const end = parseInt(interval[1], 10);
                    if (!isFinite(start) || !isFinite(end) || start >= end) return;
                    for (let hour = start; hour < end; hour++) {
                        map[roomId][hour] = true;
                    }
                });
            });
            return map;
        },

        isBookedSlot(bookedSlots, roomId, hour) {
            const roomSlots = bookedSlots && bookedSlots[String(roomId)];
            return !!(roomSlots && roomSlots[hour]);
        },

        findAppoint(appointments, roomId, hour) {
            const bookedSlots = this.buildBookedSlotMap(appointments);
            return this.isBookedSlot(bookedSlots, roomId, hour);
        },

        isRoomFullyBooked(room) {
            if (!room.appoints || !room.appoints.length) return false;
            return room.appoints.every(s => s.status !== 1);
        },

        goDetail(roomOrIdx) {
            const room = typeof roomOrIdx === 'number' ? this.roomList[roomOrIdx] : roomOrIdx;
            if (!room) return;
            this.$store.commit('setCurrentRoom', room);
            uni.navigateTo({
                url: `/pages/product/product?date=${this.currentSelectDate}`
            });
        },

        handleAppointButtonClick(roomOrIdx) {
            const room = typeof roomOrIdx === 'number' ? this.roomList[roomOrIdx] : roomOrIdx;
            if (!room) {
                return;
            }
            if (!room.appoints || !room.appoints.length) {
                room.appoints = [];
            }
            if (this.isRoomFullyBooked(room)) return;
            this.currentSelectItem = room;
            this.$store.commit('setCurrentRoom', room);
            this.currentBeginTime = this._padHour(room.opening_hours_start) + ':00:00';
            this.currentEndTime = this._padHour(room.opening_hours_end) + ':00:00';
            this.disableTimeSlot = [];

            // Disable already booked slots
            for (let i = 0; i < room.appoints.length; i++) {
                if (room.appoints[i].status === 3) {
                    this.disableTimeSlot.push([
                        this.currentSelectDate + ' ' + this._padHour(room.appoints[i].start) + ':00:00',
                        this.currentSelectDate + ' ' + this._padHour(room.appoints[i].end) + ':00:00'
                    ]);
                }
            }
            this.goToAppoint();
        },

        handleTimesSelectDateChange(date) {
            this.specSelected = [];
            this.currentSelectDate = date;
            if (!this.currentSelectItem || !this.currentSelectItem.object_id) return;
            AUTH.getRoomAppointments(this.token, this.currentSelectItem.object_id, date).then(res => {
                if (!res || !res.data || this.currentSelectDate !== date) return;
                if (res.data.day_schedule) {
                    const sc = res.data.day_schedule;
                    this.$set(this.currentSelectItem, 'day_schedule', sc);
                    this.$set(this.currentSelectItem, 'opening_hours_start', sc.opening_hours_start);
                    this.$set(this.currentSelectItem, 'opening_hours_end', sc.opening_hours_end);
                    this.currentBeginTime = this._padHour(sc.opening_hours_start) + ':00:00';
                    this.currentEndTime = this._padHour(sc.opening_hours_end) + ':00:00';
                }
                const nextDisabled = [];
                for (const propStr in (res.data.time_list || {})) {
                    if (!res.data.time_list[propStr]) {
                        const prop = JSON.parse(propStr);
                        nextDisabled.push([
                            date + ' ' + this._padHour(prop[0]) + ':00:00',
                            date + ' ' + this._padHour(prop[1]) + ':00:00'
                        ]);
                    }
                }
                this.disableTimeSlot = nextDisabled;
            });
        },

        checkDateHasAdded(date) {
            if (!this.disableTimeSlot || !this.disableTimeSlot.length) return false;
            for (const time of this.disableTimeSlot) {
                const [begin] = time;
                const [dateItem] = begin.split(' ');
                if (dateItem === date) return true;
            }
            return false;
        },

        goToAppoint() {
            if (this.specClass === 'show') {
                this.specClass = 'hide';
                setTimeout(() => { this.specClass = 'none'; }, 250);
            } else if (this.specClass === 'none') {
                this.$refs.timesComponent && this.$refs.timesComponent.reset();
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
            // times: [{ date: '2026-04-15', item: ['2026-04-15 09:00:00', '2026-04-15 10:00:00'] }, ...]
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
            this.currentSelectItem.selects = this.specSelected;
            this.$store.commit('setCurrentSelectItem', this.currentSelectItem);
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
            const room = this.currentSelectItem;
            const duration = Math.max(1, endHour - beginHour);
            const timeList = times.map(t => t.item[0].split(' ')[1].substring(0, 5) + '~' + t.item[1].split(' ')[1].substring(0, 5));
            AUTH.trackEvent({
                event: 'group_create_entry_click',
                page_path: 'pages/tabBar/appoint/appoint',
                source: this.appointmentEntrySource,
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
                + '&source=' + encodeURIComponent(this.appointmentEntrySource);
            this.clearGroupCreateIntent();
            uni.navigateTo({ url: '/pages/group/create?' + query });
        },

        formatDate(d) {
            return d.getFullYear() + '-' + (d.getMonth() + 1).toString().padStart(2, '0') + '-' + d.getDate().toString().padStart(2, '0');
        },

        isConsoleRoom(room) {
            if (!room) return false;
            const hay = [room.name, room.tags, room.description].filter(Boolean).join(' ');
            return /ps5|ps4|switch|ns|xbox|主机|游戏机|手柄|体感|投影/i.test(hay);
        },

        buildDecoratedTags(tagsArr) {
            if (!Array.isArray(tagsArr) || !tagsArr.length) return [];
            return tagsArr.slice(0, 4).map(t => {
                const isGaming = /ps5|ps4|switch|ns|xbox|主机|游戏|投影|漫画|拼豆|桌游/i.test(String(t));
                return { text: t, className: isGaming ? 'tag gaming' : 'tag' };
            });
        },

        stopPrevent() {},
    },
};
</script>

<style lang="scss">
$primary: #E05A36;
$gold: #F2B94B;
$green: #2D8A74;
$indigo: #5663B8;
$red: #C84B4B;
$dark: #221F1D;
$gray: #7D746D;
$light-gray: #EAE4DB;
$bg: #F8F6F2;
$card-bg: #FFFFFF;

page {
    background: $bg;
    min-height: 100vh;
}

.custom-nav-wrap {
    display: flex;
    align-items: center;
    justify-content: center;
    padding-top: env(safe-area-inset-top);
    height: calc(env(safe-area-inset-top) + 88rpx);
    box-sizing: border-box;
    background: #FFFFFF;
    border-bottom: 1rpx solid #EFE9E2;

    .nav-title {
        font-size: 32rpx;
        font-weight: 800;
        color: $dark;
        letter-spacing: 0;
    }
}

.filter-bar {
    width: 100%;
    white-space: nowrap;
    padding: 14rpx 0 6rpx;
    box-sizing: border-box;
}

.filter-pills {
    display: inline-flex;
    align-items: center;
    gap: 12rpx;
    padding: 0 24rpx;
}

.filter-pill {
    flex-shrink: 0;
    padding: 10rpx 22rpx;
    border-radius: 999rpx;
    background: #FFFFFF;
    border: 1rpx solid #E5DFD6;
    font-size: 23rpx;
    font-weight: 600;
    color: #6E655E;

    &.active {
        background: #FFF2EC;
        border: 2rpx solid $dark;
        color: $primary;
        font-weight: 700;
        box-shadow: 2rpx 2rpx 0 rgba(34, 31, 29, 0.08);
    }
}

// 周日历（更紧凑，让首屏房卡尽早露出）
.week-strip {
    background: #fff;
    padding: 10rpx 0 14rpx;
    border-bottom: 1rpx solid #EFE9E2;
    position: relative;
    z-index: 1;

    .week-inner {
        display: flex;
        justify-content: space-around;
        padding: 0 16rpx;
    }

    .day-item {
        display: flex;
        flex-direction: column;
        align-items: center;
        padding: 10rpx 14rpx;
        border-radius: 14rpx;
        transition: all 0.2s;
        position: relative;
        min-width: 84rpx;
        background: #FFF;
        border: 2rpx solid transparent;

        &.active {
            background: #FFF2EC;
            border-color: $dark;
            box-shadow: 2rpx 2rpx 0 rgba(34, 31, 29, 0.08);

            .day-week, .day-date {
                color: $primary;
            }

            .day-dot {
                background: $primary;
            }

            .day-promo {
                background: #FFE5A8;
                color: #9E3A1C;
            }
        }

        &:active {
            transform: scale(0.95);
        }

        .day-week {
            font-size: 21rpx;
            color: $gray;
            margin-bottom: 2rpx;
        }

        .day-date {
            font-size: 32rpx;
            font-weight: 800;
            color: $dark;
            line-height: 1.15;
        }

        .day-promo {
            margin-top: 4rpx;
            font-size: 17rpx;
            font-weight: 700;
            line-height: 1.25;
            color: $offpeak-title;
            background: #FFF3D6;
            border-radius: 6rpx;
            padding: 1rpx 8rpx;
        }

        .day-dot {
            width: 8rpx;
            height: 8rpx;
            border-radius: 50%;
            background: $primary;
            position: absolute;
            top: 8rpx;
            right: 8rpx;
        }
    }
}

// 特殊营业日提示条
.special-day-strip {
    display: flex;
    align-items: center;
    gap: 12rpx;
    margin: 14rpx 24rpx 0;
    padding: 14rpx 18rpx;
    border-radius: 16rpx;
    background: #F4F0FF;
    border: 2rpx solid #C8B5F0;
    .special-day-tag {
        flex-shrink: 0;
        padding: 4rpx 12rpx;
        border-radius: 10rpx;
        background: #5B3FA6;
        color: #FFFFFF;
        font-size: 20rpx;
        font-weight: 700;
    }
    .special-day-text {
        flex: 1;
        font-size: 22rpx;
        font-weight: 600;
        color: #462D86;
        line-height: 1.45;
    }
}

// 优惠日提示条（柔暖黄单行，不刺眼）
.promo-strip {
    display: flex;
    align-items: center;
    gap: 10rpx;
    margin: 12rpx 24rpx 0;
    padding: 10rpx 16rpx;
    border-radius: 12rpx;
    background: $offpeak-bg-start;
    border: 1rpx solid $offpeak-border;
}

.promo-strip-tag {
    flex-shrink: 0;
    padding: 2rpx 10rpx;
    border-radius: 6rpx;
    background: $gold;
    color: $dark;
    font-size: 19rpx;
    font-weight: 800;
}

.promo-strip-text {
    flex: 1;
    min-width: 0;
    font-size: 22rpx;
    font-weight: 600;
    line-height: 1.4;
    color: $offpeak-title;
}

// 加载骨架
.loading-section {
    padding: 20rpx;

    .skeleton-card {
        background: #fff;
        border-radius: 20rpx;
        overflow: hidden;
        margin-bottom: 20rpx;
        display: block;

        .skeleton-img {
            width: 100%;
            height: 260rpx;
            border-radius: 20rpx 20rpx 0 0;
            background: linear-gradient(90deg, #f0f0f0 25%, #e0e0e0 50%, #f0f0f0 75%);
            background-size: 200% 100%;
            animation: shimmer 1.2s infinite;
        }

        .skeleton-info {
            padding: 16rpx 24rpx 20rpx;
        }

        .skeleton-title {
            height: 36rpx;
            background: #f0f0f0;
            border-radius: 8rpx;
            width: 60%;
            margin-bottom: 16rpx;
        }

        .skeleton-tags {
            height: 28rpx;
            background: #f0f0f0;
            border-radius: 8rpx;
            width: 40%;
            margin-bottom: 16rpx;
        }

        .skeleton-price {
            height: 32rpx;
            background: #f0f0f0;
            border-radius: 8rpx;
            width: 30%;
        }
    }
}

@keyframes shimmer {
    0% { background-position: -200% 0; }
    100% { background-position: 200% 0; }
}

// 精简一行头部（包厢数 + 极简图例）
.list-header {
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 12rpx;
    padding: 8rpx 4rpx 14rpx;

    .list-meta-left {
        display: flex;
        align-items: baseline;
        gap: 10rpx;
    }

    .list-count {
        font-size: 24rpx;
        color: $dark;
        font-weight: 700;
    }

    .list-past-note {
        font-size: 20rpx;
        color: #9A9189;
    }

    .inline-legend {
        display: flex;
        align-items: center;
        gap: 16rpx;
    }

    .legend-item {
        display: flex;
        align-items: center;
        gap: 6rpx;
        font-size: 20rpx;
        color: $gray;
    }

    .legend-dot {
        width: 16rpx;
        height: 16rpx;
        border-radius: 5rpx;
        &.available { background: #EAF6F2; border: 1rpx solid #9ED4C6; }
        &.offpeak { background: #FFF3D6; border: 1rpx solid #EAC27A; }
        &.booked { background: #F5ECEC; border: 1rpx solid #DFC1C1; }
    }
}

// 房间卡片
.room-list {
    padding: 0 24rpx calc(28rpx + env(safe-area-inset-bottom));
}

.room-card {
    background: $card-bg;
    border-radius: 22rpx;
    overflow: hidden;
    margin-bottom: 22rpx;
    display: block;
    box-shadow: 0 6rpx 18rpx rgba(34, 31, 29, 0.045);
    transition: transform 0.2s, box-shadow 0.2s;
    border: 1rpx solid #EAE4DB;
    position: relative;

    &.is-preferred {
        border: 2rpx solid $dark;
        box-shadow: 4rpx 4rpx 0 rgba(34, 31, 29, 0.10);
    }

    &:active {
        transform: scale(0.99);
    }

    .card-img-wrap {
        width: 100%;
        height: 276rpx;
        position: relative;
        overflow: hidden;
    }

    .card-img {
        width: 100%;
        height: 100%;
    }

    .card-img-overlay {
        position: absolute;
        bottom: 0;
        left: 0;
        right: 0;
        height: 76rpx;
        background: linear-gradient(to top, rgba(24, 21, 19, 0.30), transparent);
        pointer-events: none;
    }

    .status-badge {
        position: absolute;
        top: 16rpx;
        left: 16rpx;
        padding: 6rpx 14rpx;
        border-radius: 10rpx;
        font-size: 21rpx;
        font-weight: 700;
        color: #fff;

        &.available {
            background: rgba(45, 138, 116, 0.92);
        }

        &.partial {
            background: rgba(34, 31, 29, 0.78);
        }

        &.full {
            background: rgba(164, 78, 78, 0.90);
        }
    }

    .preferred-badge {
        position: absolute;
        top: 16rpx;
        right: 16rpx;
        padding: 6rpx 14rpx;
        border-radius: 10rpx;
        background: $primary;
        color: #FFF;
        font-size: 21rpx;
        font-weight: 700;
    }

    .card-info {
        width: 100%;
        padding: 20rpx 22rpx 22rpx;
        display: flex;
        flex-direction: column;
        box-sizing: border-box;
    }

    .card-header {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 12rpx;

        .card-name {
            font-size: 32rpx;
            font-weight: 800;
            color: $dark;
            line-height: 1.3;
        }

        .seats-badge {
            flex-shrink: 0;
            font-size: 21rpx;
            color: #5E564F;
            background: #F4F1EC;
            padding: 4rpx 14rpx;
            border-radius: 8rpx;
            font-weight: 600;
        }
    }

    .card-tags {
        display: flex;
        flex-wrap: wrap;
        gap: 8rpx;
        margin-top: 12rpx;

        .tag {
            font-size: 21rpx;
            color: #5E564F;
            background: #F4F1EC;
            padding: 4rpx 12rpx;
            border-radius: 8rpx;
            font-weight: 600;
            &.gaming {
                color: #4F5CAE;
                background: #EEF0FB;
            }
        }
    }

    // 降噪营业时段块：去掉重边框，柔和低饱和一眼扫空档
    .time-slots {
        display: flex;
        align-items: center;
        flex-wrap: wrap;
        gap: 8rpx;
        margin-top: 14rpx;

        .slot-block {
            width: 42rpx;
            height: 36rpx;
            border-radius: 8rpx;
            overflow: hidden;
            display: flex;
            align-items: center;
            justify-content: center;

            &.available {
                background: #EAF6F2;
                color: #2D8A74;
            }
            &.offpeak.available {
                background: #FFF3D6;
                color: #C94B27;
            }
            &.overnight.available {
                background: #F4F0FF;
                color: #5B3FA6;
            }
            &.past {
                background: #F2F0EC;
                color: #C4BDB5;
            }
            &.booked {
                background: #F5ECEC;
                color: #BA8282;
            }

            .slot-hour {
                font-size: 19rpx;
                font-weight: 700;
            }
        }
    }

    .offpeak-deal-bar {
        display: flex;
        align-items: center;
        justify-content: space-between;
        gap: 10rpx;
        margin-top: 14rpx;
        padding: 10rpx 14rpx;
        border-radius: 10rpx;
        background: $offpeak-bg-start;
        border: 1rpx solid $offpeak-border;

        .deal-bar-main {
            font-size: 22rpx;
            font-weight: 700;
            color: $offpeak-title;
        }

        .deal-bar-win {
            flex-shrink: 0;
            font-size: 20rpx;
            color: $offpeak-muted;
        }
    }

    .price-person-hint {
        margin-top: 4rpx;
        font-size: 21rpx;
        color: $gray;
    }

    .card-footer {
        display: flex;
        align-items: center;
        justify-content: space-between;
        margin-top: 16rpx;
        padding-top: 16rpx;
        border-top: 1rpx solid #F1ECE5;
    }

    .offpeak-tag {
        display: flex;
        align-items: center;
        margin-top: 10rpx;
    }

    .offpeak-tag-deal {
        font-size: 20rpx;
        font-weight: 800;
        color: $offpeak-title;
        background: linear-gradient(120deg, $offpeak-bg-start, $offpeak-bg-end);
        border: 1rpx solid $offpeak-border;
        border-radius: 8rpx;
        padding: 5rpx 12rpx;
    }

    .offpeak-tag-window {
        margin-left: 12rpx;
        font-size: 19rpx;
        font-weight: 500;
        color: $offpeak-muted;
    }

    .card-price {
        display: flex;
        flex-direction: column;
        align-items: flex-start;

        .price-now {
            display: flex;
            align-items: baseline;
        }

        .price-yuan {
            font-size: 24rpx;
            color: $primary;
            font-weight: bold;
            margin-right: 2rpx;
        }

        .price-yuan.offpeak,
        .price-num.offpeak {
            color: $offpeak-primary;
        }

        .price-num.offpeak {
            font-size: 48rpx;
        }

        .price-strike {
            margin-left: 12rpx;
            font-size: 22rpx;
            color: $offpeak-strike;
            text-decoration: line-through;
        }

        .discount-badge {
            margin-left: 14rpx;
            font-size: 20rpx;
            font-weight: 800;
            color: #fff;
            background: $offpeak-badge-gradient;
            border-radius: 8rpx;
            padding: 4rpx 10rpx;
            align-self: center;
        }

        .price-icon {
            font-size: 22rpx;
            margin-right: 4rpx;
        }

        .price-num {
            font-size: 40rpx;
            font-weight: bold;
            color: $primary;
            line-height: 1;
        }

        .price-unit {
            font-size: 22rpx;
            color: $gray;
            margin-left: 2rpx;
        }
    }

    .book-btn {
        font-size: 26rpx;
        font-weight: bold;
        padding: 12rpx 32rpx;
        border-radius: 12rpx;
        transition: all 0.2s;

        &.ready {
            background: $primary;
            border: 2rpx solid $dark;
            color: #fff;
            box-shadow: 0 4rpx 0 rgba(34, 31, 29, 0.14);
        }

        &.disabled {
            background: #F0F0F0;
            color: #AAA;
        }

        &:active:not(.disabled) {
            transform: scale(0.95);
            box-shadow: 0 2rpx 8rpx rgba(232, 120, 74, 0.25);
        }
    }
}

// 空状态
.empty-section {
    display: flex;
    flex-direction: column;
    align-items: center;
    padding: 100rpx 40rpx;

    .empty-icon {
        width: 76rpx;
        height: 76rpx;
        border-radius: 16rpx;
        background: #F2E6DE;
        color: $primary;
        font-size: 30rpx;
        font-weight: bold;
        display: flex;
        align-items: center;
        justify-content: center;
        margin-bottom: 24rpx;
    }

    .empty-title {
        font-size: 32rpx;
        font-weight: bold;
        color: $dark;
        margin-bottom: 12rpx;
    }

    .empty-sub {
        font-size: 26rpx;
        color: $gray;
    }

    .empty-reset-btn {
        margin-top: 28rpx;
        padding: 14rpx 36rpx;
        border-radius: 12rpx;
        background: $primary;
        color: #FFF;
        font-size: 25rpx;
        font-weight: 700;
    }
}



// 时段图例
.slot-legend {
    display: flex;
    justify-content: center;
    gap: 32rpx;
    padding: 8rpx 0 16rpx;
    .legend-item {
        display: flex;
        align-items: center;
        gap: 8rpx;
        font-size: 22rpx;
        color: $gray;
    }
    .legend-dot {
        width: 20rpx;
        height: 20rpx;
        border-radius: 6rpx;
        &.available { background: #E8F5E9; border: 1rpx solid rgba(124,179,66,0.15); }
        &.booked { background: #FFEBEE; border: 1rpx solid rgba(229,57,53,0.1); }
        &.past { background: #F5F5F5; }
        &.offpeak { background: $offpeak-bg-end; border: 1rpx solid $offpeak-border; }
    }
}

.group-intent-card {
    margin: 0 24rpx 20rpx;
    padding: 22rpx 24rpx;
    background: #FFFFFF;
    border: 1rpx solid #DDE7DE;
    border-left: 6rpx solid $green;
    border-radius: 14rpx;
    display: flex;
    align-items: center;
    justify-content: space-between;
    gap: 18rpx;
    box-shadow: 0 4rpx 14rpx rgba(62,45,32,0.05);
}
.group-intent-copy {
    flex: 1;
    min-width: 0;
    display: flex;
    flex-direction: column;
    gap: 8rpx;
}
.group-intent-title {
    font-size: 28rpx;
    color: $dark;
    font-weight: bold;
}
.group-intent-sub {
    font-size: 23rpx;
    color: #7C6A58;
    line-height: 1.45;
}
.group-intent-close {
    flex-shrink: 0;
    color: $primary;
    font-size: 24rpx;
    font-weight: bold;
    background: #FFF3E8;
    border-radius: 10rpx;
    padding: 10rpx 18rpx;
}

// 时间选择弹窗
.time-popup {
    position: fixed;
    left: 0;
    right: 0;
    top: 0;
    bottom: 0;
    z-index: 10001;

    &.show {
        .mask { animation: fadeIn 0.25s linear both; }
        .panel { animation: slideUp 0.3s cubic-bezier(0.16, 1, 0.3, 1) both; }
    }

    &.hide {
        .mask { animation: fadeOut 0.25s linear both; }
        .panel { animation: slideDown 0.25s linear both; }
    }

    &.none { display: none; }

    .mask {
        position: fixed;
        top: 0;
        width: 100%;
        height: 100%;
        background: rgba(0, 0, 0, 0.5);
    }

    .panel {
        position: fixed;
        left: 0;
        right: 0;
        bottom: 0;
        background: #fff;
        border-radius: 30rpx 30rpx 0 0;
        height: 82vh;
        max-height: calc(100vh - 80rpx);
        box-sizing: border-box;
        overflow: hidden;
        display: flex;
        flex-direction: column;
    }

    .panel-header {
        flex-shrink: 0;
        box-sizing: border-box;
        display: flex;
        align-items: center;
        justify-content: space-between;
        padding: 30rpx 30rpx 24rpx;
        border-bottom: 1rpx solid $light-gray;
    }

    .panel-room-info {
        display: flex;
        align-items: center;

        .panel-thumb {
            width: 80rpx;
            height: 80rpx;
            border-radius: 12rpx;
            margin-right: 16rpx;
        }

        .panel-meta {
            .panel-name {
                font-size: 30rpx;
                font-weight: bold;
                color: $dark;
                display: block;
                margin-bottom: 4rpx;
            }

            .panel-price {
                font-size: 26rpx;
                color: $primary;
                font-weight: bold;
                display: flex;
                align-items: baseline;
                flex-wrap: wrap;

                .panel-price-num {
                    font-size: 30rpx;
                    color: $offpeak-primary;
                    font-weight: 800;
                }
                .panel-price-unit {
                    font-size: 20rpx;
                    color: $gray;
                    font-weight: normal;
                    margin-left: 2rpx;
                }
                .panel-price-strike {
                    margin-left: 10rpx;
                    font-size: 20rpx;
                    color: $offpeak-strike;
                    font-weight: normal;
                    text-decoration: line-through;
                }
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
                .panel-price-window {
                    margin-left: 12rpx;
                    font-size: 20rpx;
                    color: $offpeak-muted;
                    font-weight: normal;
                }
            }
        }
    }

    .panel-close {
        font-size: 44rpx;
        color: $gray;
        padding: 10rpx;
    }

    .panel-times {
        flex: 1;
        height: 0;
        min-height: 0;
        width: 100%;
        box-sizing: border-box;
    }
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

            .pf-social-tip {
                display: block;
                font-size: 21rpx;
                color: $green;
                margin-top: 4rpx;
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
            border-radius: 12rpx;
            display: flex;
            align-items: center;
            justify-content: center;
            font-size: 28rpx;
            font-weight: bold;
            color: #fff;
            padding: 0 32rpx;
            transition: background 0.2s;

            &.group {
                border: 1rpx solid #B8CEBC;
                background: #F2F8F3;
                color: $green;
                &.disabled {
                    border-color: #E2DDD6;
                    background: #F4F2EF;
                    color: #B4ACA4;
                }
            }

            &.book {
                background: $primary;
                &.disabled {
                    background: #D6CFC7;
                }
            }
        }
    }
}

@keyframes fadeIn {
    from { opacity: 0; }
    to { opacity: 1; }
}

@keyframes fadeOut {
    from { opacity: 1; }
    to { opacity: 0; }
}

@keyframes slideUp {
    from { transform: translateY(100%); }
    to { transform: translateY(0); }
}

@keyframes slideDown {
    from { transform: translateY(0); }
    to { transform: translateY(100%); }
}

.card-footer { gap: 18rpx; }
.card-price { min-width: 0; flex: 1; }
.card-price .price-now { flex-wrap: wrap; row-gap: 8rpx; }
.card-price .price-strike { color: #ACA39A; }
.card-price .discount-badge { background: #FFF2EC; color: #E05A36; font-weight: 700; }
.book-btn { flex-shrink: 0; white-space: nowrap; }
.time-popup .panel-room-info, .time-popup .panel-meta { min-width: 0; }
.time-popup .panel-room-info { flex: 1; }
.time-popup .panel-meta .panel-name { font-size: 28rpx; }
.time-popup .panel-room-info .panel-meta .panel-price { font-size: 22rpx; color: #7D746D; font-weight: 400; }
.time-popup .panel-times { min-height: 0; }
.time-popup .panel-footer { flex-direction: column; align-items: stretch; gap: 18rpx; }
.time-popup .panel-footer .pf-info { position: relative; }
.time-popup .panel-footer .pf-info .pf-count { font-size: 32rpx; color: #E05A36; }
.time-popup .panel-footer .pf-entry { font-size: 22rpx; color: #7D746D; margin-top: 4rpx; }
.time-popup .panel-footer .pf-btns { display: flex; width: 100%; gap: 16rpx; }
.time-popup .panel-footer .pf-btn { flex: 1; min-width: 0; box-sizing: border-box; margin: 0; padding: 0 12rpx; text-align: center; border-radius: 14rpx; }
.time-popup .panel-footer .pf-btn.group { background: #EBF7F4; color: #2D8A74; border: 2rpx solid #2D8A74; }
.time-popup .panel-footer .pf-btn.group.disabled { background: #F4F2EF; color: #B4ACA4; border-color: #E2DDD6; }
.time-popup .panel-footer .pf-btn.book { background: #E05A36; color: #FFF; border: 2rpx solid #221F1D; box-shadow: 0 4rpx 0 rgba(34, 31, 29, 0.14); }
.time-popup .panel-footer .pf-btn.book.disabled { background: #D6CFC7; border-color: #C4BDB5; box-shadow: none; }

/* ===== 2027 元旦新年红金皮肤 ===== */
.custom-nav-wrap .nav-festival-tag {
    margin-left: 10rpx;
    padding: 2rpx 10rpx;
    border-radius: 999rpx;
    background: #F7D37A;
    border: 2rpx solid #7A1418;
    color: #7A1418;
    font-size: 18rpx;
    font-weight: 800;
    line-height: 1.3;
}

.page.theme-new-year {
    background: #FFF8F3;
}

.page.theme-new-year .custom-nav-wrap {
    background: linear-gradient(135deg, #B51D24 0%, #C82829 100%);
    border-bottom-color: #F4C457;
}

.page.theme-new-year .custom-nav-wrap .nav-title {
    color: #FFF6DF;
}

.page.theme-new-year .week-strip {
    background: #FFFDF9;
    border-bottom-color: #F2DFD6;
}

.page.theme-new-year .week-strip .day-item.active {
    background: #FFF0EC;
    border-color: #C82829;
}

.page.theme-new-year .week-strip .day-item.active .day-week,
.page.theme-new-year .week-strip .day-item.active .day-date,
.page.theme-new-year .filter-pill.active,
.page.theme-new-year .card-price .price-yuan,
.page.theme-new-year .card-price .price-num,
.page.theme-new-year .card-price .discount-badge,
.page.theme-new-year .time-popup .panel-footer .pf-info .pf-count {
    color: #C82829;
}

.page.theme-new-year .week-strip .day-item.active .day-dot {
    background: #C82829;
}

.page.theme-new-year .filter-pill.active {
    background: #FFF0EC;
    border-color: #C82829;
}

.page.theme-new-year .book-btn.ready {
    background: #C82829;
    border-color: #221F1D;
}

.page.theme-new-year .time-popup .panel-footer .pf-btn.book {
    background: #C82829;
}

.page.theme-new-year .time-popup .panel-footer .pf-btn.book.disabled {
    background: #D6CFC7;
}
</style>
