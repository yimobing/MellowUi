(function (factory) {
    typeof define === 'function' && define.amd ? define(factory) :
    factory();
})((function () { 'use strict';

    /**
     * @File    index.js
     * @Desc    MelUi DatePicker 日期选择器：面板形态可配、单/双面板、范围选择、时间列、农历干支
     * @Version 2.3.5
     * @Date    2026-11-23
     * @PubDate 2026-11-26 17:53:29
     * @Author  ChenMufeng
     *
     * ── 文件职责 ────────────────────────────────────────────
     * 组件层：只做日期控件的渲染与交互，不提供页面布局、不提供按钮外观。
     * 基础样式（字体、行高、语义色、禁用态）来自 core.css，本文件不复制。
     *
     * 【调用】melDate({ el: '#x', format: 'yyyy-MM-dd' })
     *         new MelUi.DatePicker(opts) / MelUi.DatePicker(opts) / melDate(opts)
     *         兼容双参写法 melDate('#x', { format: 'yyyy-MM-dd' })
     *
     * 【形态】面板形态由 type 决定，不看 format：
     *         type:'date'（默认）-> 日历      type:'month' -> 年月网格
     *         type:'year'        -> 年份网格   type:'time'  -> 纯时间列
     *         日历下方是否出现时间列，由 showTime 决定（默认 false）；
     *         时间列显示哪几列、写进输入框的是什么格式，仍由 format 的 token 决定：
     *         format 含 ss 显示「时/分/秒」，含 hh 与 mm 显示「时/分」，一个时间 token 都不含则三列都显示。
     *         不传 type 时按 format 推断（兼容旧写法），建议显式传 type。
     *         token 规则：yyyy(YYYY) 年、MM 月、dd(DD) 日、hh 时、mm 分、ss 秒
     *                     mm 永远是分钟，月必须大写 MM
     *
     * 【绑定】el 支持 #id / .class / 标签 / Element / NodeList。
     *         弹层模式（isShow:true）下多元素共用一个面板，currentEl 记录当前触发目标；
     *         内嵌模式（isShow:false）下面板要插在页面里，一个面板只陪一个宿主，
     *         所以多元素会按元素拆成多个子实例，各自独立取值与选中态。
     *         输入框加 data-trigger="按钮id"，则由该按钮打开该输入框的面板；
     *         inputTrigger 控制按钮模式下输入框本身是否也能触发。
     *
     * 【空值】打开面板时输入框为空，默认预选「今天」（时间取当前时分秒），
     *         此时直接点确定即可写入当天；若今天被 disabledDate 禁掉则不预选，
     *         点确定在网格内弹气泡提示「请选择日期」。
     *
     * 【范围】只选了一端就点确定，不写值也不关闭，在左面板网格内弹气泡提示缺哪一端。
     *
     * 【农历/干支口径】农历月日按朔望；干支年与生肖默认按春节（正月初一）换年，
     *         可传 ganzhiYearBy:'lichun' 改为按立春换年；干支月默认按十二「节」分界
     *         （立春=寅月 … 小寒=丑月），可传 ganzhiMonthBy:'lunar' 改为按农历月分界。
     *         农历数据覆盖 1900-2049，超出范围不显示农历小字，也不报错。
     *
     * 【兼容】IE9 / IE10 / IE11 / Edge / Chrome / Firefox / Safari / iOS / 华为浏览器
     *         纯原生 ES5，无第三方依赖；不用 flex，不用 CSS 变量、不用 classList
     *
     * 【层级】组件自有 zIndex 种子（3000 起，每次 +5），可传数字覆盖，不接 core
     * ──────────────────────────────────────────────────────
     */
     (function (window, document) {

        window.MelUi || (window.MelUi = {});

        var HAS_OWN = Object.prototype.hasOwnProperty;
        var INST_KEY = '__melDatePicker__';
        var Z_SEED = 3000;
        var OPEN_LIST = [];     // 当前打开着的弹层实例：同一页面只允许一个面板展开
        var PANE_W = 288;      // 单面板宽度：7 列日期格横向铺满，头部蓝条也按这个宽度贴边
        var MENU_W = 84;       // 左侧快捷菜单宽度

        /* ==================== 通用工具 ==================== */

        function trim(s) {
            return ('' + (s == null ? '' : s)).replace(/^[\s\uFEFF\xA0]+|[\s\uFEFF\xA0]+$/g, '');
        }

        function isArray(o) {
            return Object.prototype.toString.call(o) === '[object Array]';
        }

        function isEl(o) {
            return !!(o && o.nodeType === 1);
        }

        function isFn(o) {
            return typeof o === 'function';
        }

        function isPlainObj(o) {
            return Object.prototype.toString.call(o) === '[object Object]';
        }

        function extend(target, src) {
            if (!src) return target;
            for (var k in src) {
                if (HAS_OWN.call(src, k)) target[k] = src[k];
            }
            return target;
        }

        function toArray(list) {
            if (!list) return [];
            if (isArray(list)) return list.slice();
            if (isEl(list)) return [list];
            try {
                return Array.prototype.slice.call(list);
            } catch (e) {
                var out = [];
                for (var i = 0; i < list.length; i++) out.push(list[i]);
                return out;
            }
        }

        function addEvent(el, type, fn, capture) {
            if (!el) return;
            if (el.addEventListener) {
                el.addEventListener(type, fn, !!capture);
            } else if (el.attachEvent) {
                el.attachEvent('on' + type, fn);
            } else {
                el['on' + type] = fn;
            }
        }

        function removeEvent(el, type, fn, capture) {
            if (!el) return;
            if (el.removeEventListener) {
                el.removeEventListener(type, fn, !!capture);
            } else if (el.detachEvent) {
                el.detachEvent('on' + type, fn);
            } else {
                el['on' + type] = null;
            }
        }

        function prevent(e) {
            if (e.preventDefault) e.preventDefault();
            else e.returnValue = false;
        }

        function stop(e) {
            if (e.stopPropagation) e.stopPropagation();
            else e.cancelBubble = true;
        }

        function addClass(el, cls) {
            if (!el || !cls) return;
            var cur = el.className || '';
            if ((' ' + cur + ' ').indexOf(' ' + cls + ' ') < 0) {
                el.className = trim(cur + ' ' + cls);
            }
        }

        function removeClass(el, cls) {
            if (!el || !cls) return;
            var arr = (el.className || '').split(/\s+/);
            var out = [];
            for (var i = 0; i < arr.length; i++) {
                if (arr[i] && arr[i] !== cls) out.push(arr[i]);
            }
            el.className = out.join(' ');
        }

        function hasClass(el, cls) {
            if (!el) return false;
            return (' ' + (el.className || '') + ' ').indexOf(' ' + cls + ' ') > -1;
        }

        function closest(node, cls, root) {
            while (node && node.nodeType === 1) {
                if (hasClass(node, cls)) return node;
                if (node === root) return null;
                node = node.parentNode;
            }
            return null;
        }

        function findAct(node, root) {
            while (node && node.nodeType === 1) {
                if (node.getAttribute && node.getAttribute('data-act')) return node;
                if (node === root) return null;
                node = node.parentNode;
            }
            return null;
        }

        function paneOf(node, root) {
            var p = closest(node, 'mel-datepicker-pane', root);
            if (!p) return 0;
            var idx = parseInt(p.getAttribute('data-pane'), 10);
            return isNaN(idx) ? 0 : idx;
        }

        function scrollTop() {
            return document.documentElement.scrollTop || document.body.scrollTop || 0;
        }

        function scrollLeft() {
            return document.documentElement.scrollLeft || document.body.scrollLeft || 0;
        }

        function viewW() {
            return document.documentElement.clientWidth || document.body.clientWidth || 0;
        }

        function viewH() {
            return document.documentElement.clientHeight || document.body.clientHeight || 0;
        }

        function bodyNode() {
            return document.body || document.documentElement;
        }

        function hasTouch() {
            return ('ontouchstart' in window) || (window.DocumentTouch && document instanceof window.DocumentTouch);
        }

        function nowTs() {
            return new Date().getTime();
        }

        /** 读写元素文本：input/textarea 走 value，其它元素走 textContent */
        function textGet(el) {
            if (!el) return '';
            if ('value' in el && (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA')) return el.value;
            return el.textContent != null ? el.textContent : (el.innerText || '');
        }

        function textSet(el, val) {
            if (!el) return;
            val = val == null ? '' : '' + val;
            if (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA') {
                el.value = val;
            } else if (el.textContent != null) {
                el.textContent = val;
            } else {
                el.innerText = val;
            }
        }

        /** 触发原生 change 事件（兼容 IE9） */
        function fireChange(el) {
            if (!el) return;
            var ev;
            if (document.createEvent) {
                ev = document.createEvent('HTMLEvents');
                ev.initEvent('change', true, true);
                el.dispatchEvent(ev);
            } else if (document.createEventObject) {
                ev = document.createEventObject();
                el.fireEvent('onchange', ev);
            }
        }

        function randId() {
            var s = '', arr = '0123456789abcdef', i;
            for (i = 0; i < 6; i++) s += arr.charAt(Math.floor(Math.random() * 16));
            return s;
        }

        /* ==================== 日期工具 ==================== */

        var WEEK_CN = ['日', '一', '二', '三', '四', '五', '六'];

        function pad2(n) {
            return n < 10 ? '0' + n : '' + n;
        }

        function isLeapYear(y) {
            return (y % 4 === 0 && y % 100 !== 0) || (y % 400 === 0);
        }

        function daysInMonth(y, m) {
            if (m === 2) return isLeapYear(y) ? 29 : 28;
            if (m === 4 || m === 6 || m === 9 || m === 11) return 30;
            return 31;
        }

        function dateOf(y, m, d, h, mi, s) {
            return new Date(y, m - 1, d, h || 0, mi || 0, s || 0);
        }

        /** yyyy-MM-dd 形式的日键，用于比较 */
        function ymd(d) {
            return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
        }

        function dayNum(d) {
            return d.getFullYear() * 10000 + (d.getMonth() + 1) * 100 + d.getDate();
        }

        /** 真实“第几天”：算跨度只能用这个，dayNum 是 YYYYMMDD，跨月相减会得出 75 这种假天数 */
        function dayOrd(d) {
            return Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 86400000);
        }

        /** 只按月移动，先归一到 1 号，避免 31 号翻月溢出（3/31 上月变 3/2 的经典坑） */
        function shiftMonth(y, m, delta) {
            var d = new Date(y, m - 1, 1, 12, 0, 0);
            d.setMonth(d.getMonth() + delta);
            return { year: d.getFullYear(), month: d.getMonth() + 1 };
        }

        function addMonths(d, n) {
            var y = d.getFullYear(), m = d.getMonth() + 1 + n, day = d.getDate();
            var ny = y + Math.floor((m - 1) / 12);
            var nm = (m - 1) % 12 + 1;
            var dd = Math.min(day, daysInMonth(ny, nm));
            return new Date(ny, nm - 1, dd, d.getHours(), d.getMinutes(), d.getSeconds());
        }

        function copyDate(d) {
            return new Date(d.getFullYear(), d.getMonth(), d.getDate(), d.getHours(), d.getMinutes(), d.getSeconds());
        }

        /** 儒略日（纯整数运算，不受本地时区与夏令时影响） */
        function jdn(y, m, d) {
            var a = Math.floor((14 - m) / 12);
            var yy = y + 4800 - a;
            var mm = m + 12 * a - 3;
            return d + Math.floor((153 * mm + 2) / 5) + 365 * yy +
                Math.floor(yy / 4) - Math.floor(yy / 100) + Math.floor(yy / 400) - 32045;
        }

        var TOKEN_RE = /(yyyy|YYYY|MM|dd|DD|hh|mm|ss|ww|w|q)/g;

        /** 格式里的 token 清单 */
        function tokenList(fmt) {
            var out = [], m;
            var re = new RegExp(TOKEN_RE.source, 'g');
            while ((m = re.exec(fmt))) {
                out.push({ raw: m[0], index: m.index });
            }
            return out;
        }

        function tokenKey(raw) {
            if (raw === 'yyyy' || raw === 'YYYY') return 'year';
            if (raw === 'MM') return 'month';
            if (raw === 'dd' || raw === 'DD') return 'day';
            if (raw === 'hh') return 'hour';
            if (raw === 'mm') return 'minute';
            if (raw === 'ss') return 'second';
            if (raw === 'w' || raw === 'ww') return 'week';
            if (raw === 'q') return 'quarter';
            return '';
        }

        function tokenLen(key) {
            if (key === 'year') return 4;
            if (key === 'quarter') return 1;
            return 2;
        }

        /** ISO 8601 周号（周一为一周第一天，跨年归属按 ISO 规则） */
        function isoWeek(d) {
            var t = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 12, 0, 0);
            var day = (t.getDay() + 6) % 7;            // 周一 = 0
            t.setDate(t.getDate() - day + 3);          // 移到本周周四
            var first = new Date(t.getFullYear(), 0, 4, 12, 0, 0);
            var fday = (first.getDay() + 6) % 7;
            first.setDate(first.getDate() - fday + 3);
            return 1 + Math.round((t.getTime() - first.getTime()) / 604800000);
        }

        /** 取某天所在周的第一天；start=1 周一（默认） / 0 周日 */
        function weekStartOf(d, start) {
            var t = copyDate(d);
            var day = t.getDay();                      // 0=周日
            var diff = (start === 0) ? day : ((day + 6) % 7);
            t.setDate(t.getDate() - diff);
            t.setHours(12, 0, 0, 0);
            return t;
        }

        /** ISO 周 → 该周周一 */
        function isoWeekDate(y, w) {
            var jan4 = new Date(y, 0, 4, 12, 0, 0);
            var day = (jan4.getDay() + 6) % 7;
            var monday = new Date(y, 0, 4, 12, 0, 0);
            monday.setDate(jan4.getDate() - day + (w - 1) * 7);
            return monday;
        }

        function formatDate(d, fmt) {
            if (!d) return '';
            return fmt.replace(TOKEN_RE, function (raw) {
                var k = tokenKey(raw);
                if (k === 'year') return '' + d.getFullYear();
                if (k === 'month') return pad2(d.getMonth() + 1);
                if (k === 'day') return pad2(d.getDate());
                if (k === 'hour') return pad2(d.getHours());
                if (k === 'minute') return pad2(d.getMinutes());
                if (k === 'second') return pad2(d.getSeconds());
                if (k === 'week') return pad2(isoWeek(d));
                if (k === 'quarter') return '' + (Math.floor(d.getMonth() / 3) + 1);
                return raw;
            });
        }

        function escapeRe(s) {
            return s.replace(/[-[\]{}()*+?.,\\^$|#\s]/g, '\\$&');
        }

        /**
         * 按 format 解析字符串；严格失败后退化为「按数字顺序取值」
         * 返回 Date，非法返回 null
         */
        function parseDate(str, fmt) {
            str = trim(str);
            if (!str) return null;

            var i = 0, pattern = '', keys = [], part;
            while (i < fmt.length) {
                fmt.substr(i, 4);
                var hit = null;
                var candidates = ['yyyy', 'YYYY', 'MM', 'dd', 'DD', 'hh', 'mm', 'ss', 'ww', 'w', 'q'];
                for (var c = 0; c < candidates.length; c++) {
                    if (fmt.substr(i, candidates[c].length) === candidates[c]) { hit = candidates[c]; break; }
                }
                if (hit) {
                    var key = tokenKey(hit);
                    pattern += '(\\d{1,' + tokenLen(key) + '})';
                    keys.push(key);
                    i += hit.length;
                } else {
                    pattern += escapeRe(fmt.charAt(i));
                    i += 1;
                }
            }
            if (!keys.length) return null;

            var re = new RegExp('^\\s*' + pattern + '\\s*$');
            var m = re.exec(str);
            var obj = {};
            if (m) {
                for (part = 0; part < keys.length; part++) obj[keys[part]] = parseInt(m[part + 1], 10);
            } else {
                var nums = str.match(/\d+/g) || [];
                if (!nums.length) return null;
                for (part = 0; part < keys.length && part < nums.length; part++) {
                    obj[keys[part]] = parseInt(nums[part], 10);
                }
            }

            if (!obj.year && !obj.month && !obj.day) {
                // 纯时间格式：日期部分取今天
                if (obj.hour == null && obj.minute == null && obj.second == null) return null;
                clampTime(obj);
                var t = new Date();
                return new Date(t.getFullYear(), t.getMonth(), t.getDate(),
                    obj.hour, obj.minute, obj.second);
            }

            clampTime(obj);

            var y0 = obj.year, mo = obj.month || 1, da = obj.day || 1;

            // 「周」「季度」格式：先还原成该周第一天 / 该季度首日，再走普通日期校验
            if (obj.week != null && !obj.day) {
                var wy = (y0 == null) ? new Date().getFullYear() : y0;
                if (wy < 100) wy += 1900;
                if (obj.week < 1 || obj.week > 53) return null;
                var wd = isoWeekDate(wy, obj.week);
                wd.setHours(obj.hour || 0, obj.minute || 0, obj.second || 0, 0);
                return wd;
            }
            if (obj.quarter != null && !obj.day) {
                var qy = (y0 == null) ? new Date().getFullYear() : y0;
                if (qy < 100) qy += 1900;
                if (obj.quarter < 1 || obj.quarter > 4) return null;
                return new Date(qy, (obj.quarter - 1) * 3, 1, obj.hour || 0, obj.minute || 0, obj.second || 0);
            }

            var y = obj.year, mo = obj.month || 1, da = obj.day || 1;
            if (y == null) { var n0 = new Date(); y = n0.getFullYear(); }
            if (y < 100) y += 1900;   // IE9 对 0-99 年份会加 1900，这里显式纠正

            if (mo < 1 || mo > 12 || da < 1 || da > 31) return null;

            var dt = new Date(y, mo - 1, da, obj.hour, obj.minute, obj.second);
            if (dt.getFullYear() !== y || dt.getMonth() !== mo - 1 || dt.getDate() !== da) return null;
            return dt;
        }

        /** 时分秒夹紧到合法范围，防止解析串位后得到 2026 点 */
        function clampTime(obj) {
            obj.hour = Math.min(23, Math.max(0, obj.hour || 0));
            obj.minute = Math.min(59, Math.max(0, obj.minute || 0));
            obj.second = Math.min(59, Math.max(0, obj.second || 0));
        }

        function isDate(v) {
            return Object.prototype.toString.call(v) === '[object Date]';
        }

        /** 宽松解析：'2026-11-13'、'2026/11/13 10:20'、Date 都吃 */
        function parseFlexible(v) {
            if (!v) return null;
            if (isDate(v)) return isNaN(v.getTime()) ? null : copyDate(v);
            var s = trim(v);
            if (!s) return null;
            var nums = s.match(/\d+/g);
            if (!nums || nums.length < 3) return null;
            var y = parseInt(nums[0], 10);
            if (y < 100) y += 1900;
            var mo = parseInt(nums[1], 10) || 1;
            var da = parseInt(nums[2], 10) || 1;
            var h = nums.length > 3 ? parseInt(nums[3], 10) : 0;
            var mi = nums.length > 4 ? parseInt(nums[4], 10) : 0;
            var se = nums.length > 5 ? parseInt(nums[5], 10) : 0;
            var d = new Date(y, mo - 1, da, h, mi, se);
            if (d.getFullYear() !== y || d.getMonth() !== mo - 1 || d.getDate() !== da) return null;
            return d;
        }

        /** 判断传入的边界值是否带四位年份（纯时间面板用它区分 hh:mm 与 yyyy-MM-dd） */
        function isYearBound(v) {
            if (!v) return false;
            if (isDate(v)) return true;
            return /\d{4}\s*[-/.年]/.test('' + v);
        }

        /** 时间部分宽松解析：'09:30' -> {hour:9, minute:30, second:0} */
        function parseTimePart(v) {
            var nums = ('' + (v == null ? '' : v)).match(/\d+/g);
            if (!nums) return null;
            return {
                hour: parseInt(nums[0], 10) || 0,
                minute: nums.length > 1 ? parseInt(nums[1], 10) : 0,
                second: nums.length > 2 ? parseInt(nums[2], 10) : 0
            };
        }

        /* ==================== 农历 / 节气 / 干支 ==================== */

        var Lunar = (function () {
            var lunarInfo = [
                19416, 19168, 42352, 21717, 53856, 55632, 91476, 22176, 39632, 21970,
                19168, 42422, 42192, 53840, 119381, 46400, 54944, 44450, 38320, 84343,
                18800, 42160, 46261, 27216, 27968, 109396, 11104, 38256, 21234, 18800,
                25958, 54432, 59984, 28309, 23248, 11104, 100067, 37600, 116951, 51536,
                54432, 120998, 46416, 22176, 107956, 9680, 37584, 53938, 43344, 46423,
                27808, 46416, 86869, 19872, 42448, 83315, 21200, 43432, 59728, 27296,
                44710, 43856, 19296, 43748, 42352, 21088, 62051, 55632, 23383, 22176,
                38608, 19925, 19152, 42192, 54484, 53840, 54616, 46400, 46496, 103846,
                38320, 18864, 43380, 42160, 45690, 27216, 27968, 44870, 43872, 38256,
                19189, 18800, 25776, 29859, 59984, 27480, 21952, 43872, 38613, 37600,
                51552, 55636, 54432, 55888, 30034, 22176, 43959, 9680, 37584, 51893,
                43344, 46240, 47780, 44368, 21977, 19360, 42416, 86390, 21168, 43312,
                31060, 27296, 44368, 23378, 19296, 42726, 42208, 53856, 60005, 54576,
                23200, 30371, 38608, 19415, 19152, 42192, 118966, 53840, 54560, 56645,
                46496, 22224, 21938, 18864, 42359, 42160, 43600, 111189, 27936, 44448
            ];
            var sTermInfo = [0, 21208, 43467, 63836, 85337, 107014, 128867, 150921, 173149, 195551, 218072, 240693, 263343, 285989, 308563, 331033, 353350, 375494, 397447, 419210, 440795, 462224, 483532, 504758];

            var GAN = '甲乙丙丁戊己庚辛壬癸';
            var ZHI = '子丑寅卯辰巳午未申酉戌亥';
            var ANIMALS = '鼠牛虎兔龙蛇马羊猴鸡狗猪';
            var MONTH_CN = ['正', '二', '三', '四', '五', '六', '七', '八', '九', '十', '十一', '十二'];
            var TERMS = ['小寒', '大寒', '立春', '雨水', '惊蛰', '春分', '清明', '谷雨',
                '立夏', '小满', '芒种', '夏至', '小暑', '大暑', '立秋', '处暑',
                '白露', '秋分', '寒露', '霜降', '立冬', '小雪', '大雪', '冬至'];

            var SOLAR_FESTIVAL = {
                '0101': '元旦', '0214': '情人节', '0308': '妇女节', '0401': '愚人节',
                '0501': '劳动节', '0504': '青年节', '0601': '儿童节', '0701': '建党节',
                '0801': '建军节', '0910': '教师节', '1001': '国庆节', '1224': '平安夜',
                '1225': '圣诞节'
            };
            var LUNAR_FESTIVAL = {
                '0101': '春节', '0115': '元宵节', '0505': '端午节',
                '0707': '七夕节', '0815': '中秋节', '0909': '重阳节'
            };

            function leapMonth(y) { return lunarInfo[y - 1900] & 0xf; }
            function leapDays(y) { return leapMonth(y) ? ((lunarInfo[y - 1900] & 0x10000) ? 30 : 29) : 0; }
            function monthDays(y, m) { return (lunarInfo[y - 1900] & (0x10000 >> m)) ? 30 : 29; }

            function yearDays(y) {
                var i, sum = 348;
                for (i = 0x8000; i > 0x8; i >>= 1) {
                    sum += (lunarInfo[y - 1900] & i) ? 1 : 0;
                }
                return sum + leapDays(y);
            }

            function dayName(d) {
                if (d === 10) return '初十';
                if (d === 20) return '二十';
                if (d === 30) return '三十';
                return '初十廿卅'.charAt(Math.floor(d / 10)) + '日一二三四五六七八九十'.charAt(d % 10);
            }

            /** 节气：返回该年第 n 个节气落在几日（n: 0=小寒 … 23=冬至） */
            function termDay(y, n) {
                var ms = 31556925974.7 * (y - 1900) + sTermInfo[n] * 60000 + Date.UTC(1900, 0, 6, 2, 5);
                return new Date(ms).getUTCDate();
            }

            function mod(n, m) {
                return ((n % m) + m) % m;
            }

            /**
             * 干支月序：0=寅月 … 11=丑月
             * 以十二「节」为界：立春(2)→寅、惊蛰(4)→卯 … 大雪(22)→子、小寒(0)→丑
             */
            function jieOrder(y, m, d) {
                var jie = [2, 4, 6, 8, 10, 12, 14, 16, 18, 20, 22, 0];
                var target = Date.UTC(y, m - 1, d);
                var bestT = -1e18, bestOrder = 0;

                for (var yy = y - 1; yy <= y; yy++) {
                    for (var i = 0; i < jie.length; i++) {
                        var n = jie[i];
                        var mon = (n === 0) ? 1 : Math.floor(n / 2) + 1;
                        var t = Date.UTC(yy, mon - 1, termDay(yy, n));
                        if (t <= target && t > bestT) {
                            bestT = t;
                            bestOrder = (n === 0 ? 11 : n / 2 - 1);
                        }
                    }
                }
                return bestOrder;
            }

            /** 公历转农历；超出表范围返回 null。opt: {yearBy:'spring'|'lichun', monthBy:'term'|'lunar'} */
            function solarToLunar(y, m, d, opt) {
                if (y < 1900 || y > 2049) return null;

                var offset = Math.floor((Date.UTC(y, m - 1, d) - Date.UTC(1900, 0, 31)) / 86400000);
                if (offset < 0) return null;

                var i, temp = 0, lunarYear = 1900;
                for (i = 1900; i < 2049 && offset > 0; i++) {
                    temp = yearDays(i);
                    offset -= temp;
                }
                if (offset < 0) { offset += temp; i--; }
                lunarYear = i;

                var leap = leapMonth(lunarYear), isLeap = false;
                for (i = 1; i < 13 && offset > 0; i++) {
                    if (leap > 0 && i === leap + 1 && !isLeap) {
                        --i; isLeap = true; temp = leapDays(lunarYear);
                    } else {
                        temp = monthDays(lunarYear, i);
                    }
                    if (isLeap && i === leap + 1) isLeap = false;
                    offset -= temp;
                }
                if (offset === 0 && leap > 0 && i === leap + 1) {
                    if (isLeap) { isLeap = false; } else { isLeap = true; --i; }
                }
                if (offset < 0) { offset += temp; --i; }

                var lunarMonth = i, lunarDay = offset + 1;

                // 干支年与生肖：默认按春节（正月初一）换年，opt.yearBy:'lichun' 则按立春换年
                opt = opt || {};
                var yearBy = opt.yearBy === 'lichun' ? 'lichun' : 'spring';
                var monthBy = opt.monthBy === 'lunar' ? 'lunar' : 'term';

                var gzYear = lunarYear;
                if (yearBy === 'lichun') {
                    var lichunDay = termDay(y, 2);   // n=2 即立春
                    gzYear = (m < 2 || (m === 2 && d < lichunDay)) ? y - 1 : y;
                }

                var yGan = mod(gzYear - 4, 10);
                var yZhi = mod(gzYear - 4, 12);

                // 干支月：默认以「节」为界（立春=寅月、惊蛰=卯月 … 小寒=丑月），
                // opt.monthBy:'lunar' 则按农历月分界（正月=寅月、十二月=丑月）。
                // 月干由上面算出的年干起算，保证年、月同源不打架
                var order = (monthBy === 'lunar') ? (lunarMonth - 1) % 12 : jieOrder(y, m, d);
                var mGan = (yGan * 2 + 2 + order) % 10;
                var mZhi = (order + 2) % 12;

                var dIdx = (jdn(y, m, d) + 49) % 60;

                var term = '';
                var n1 = (m - 1) * 2;
                if (termDay(y, n1) === d) term = TERMS[n1];
                if (termDay(y, n1 + 1) === d) term = TERMS[n1 + 1];

                var solarKey = pad2(m) + pad2(d);
                var lunarKey = pad2(lunarMonth) + pad2(lunarDay);

                var lunarFestival = LUNAR_FESTIVAL[lunarKey] || '';
                if (isLeap) lunarFestival = '';

                var cellText = '';
                if (term) cellText = term;
                else if (lunarFestival) cellText = lunarFestival;
                else if (SOLAR_FESTIVAL[solarKey]) cellText = SOLAR_FESTIVAL[solarKey];
                else if (lunarDay === 1) cellText = (isLeap ? '闰' : '') + MONTH_CN[lunarMonth - 1] + '月';
                else cellText = dayName(lunarDay);

                return {
                    lunarYear: lunarYear,
                    lunarMonth: lunarMonth,
                    lunarDay: lunarDay,
                    isLeap: isLeap,
                    monthName: (isLeap ? '闰' : '') + MONTH_CN[lunarMonth - 1] + '月',
                    dayName: dayName(lunarDay),
                    cellText: cellText,
                    animal: ANIMALS.charAt(yZhi),
                    ganZhiYear: GAN.charAt(yGan) + ZHI.charAt(yZhi),
                    ganZhiMonth: GAN.charAt(mGan) + ZHI.charAt(mZhi),
                    ganZhiDay: GAN.charAt(dIdx % 10) + ZHI.charAt(dIdx % 12),
                    week: WEEK_CN[new Date(y, m - 1, d).getDay()],
                    term: term,
                    solarFestival: SOLAR_FESTIVAL[solarKey] || '',
                    lunarFestival: lunarFestival
                };
            }

            return {
                get: solarToLunar,
                dayName: dayName
            };
        })();

        /* ==================== 语言 ==================== */

        var LANGS = {
            cn: {
                name: 'cn',
                year: '年',
                month: '月',
                week: ['日', '一', '二', '三', '四', '五', '六'],
                monthNames: ['1月', '2月', '3月', '4月', '5月', '6月',
                    '7月', '8月', '9月', '10月', '11月', '12月'],
                clear: '清空',
                today: '今天',
                ok: '确定',
                start: '开始',
                end: '结束',
                time: '时间',
                timeTitle: '时间选择',
                times: ['小时', '分钟', '秒'],
                pickDate: '请选择日期',
                needStart: '未选开始日期',
                needEnd: '未选结束日期',
                badDate: '日期格式不正确',
                outOfRange: '日期超出可选范围',
                spanMax: function (n) { return '最多选择 ' + n + ' 天'; },
                spanMin: function (n) { return '最少选择 ' + n + ' 天'; },
                timeFixed: function (t) { return '原时间不可选，已调整为 ' + t; },
                timeFixedSide: function (side, t) { return side + '时间不可选，已调整为 ' + t; },
                timeNone: '这一天没有可选的时间',
                weekNo: '周',
                holidays: {
                    newYear: '元旦', spring: '春节', qingming: '清明节', labor: '劳动节',
                    dragon: '端午节', midAutumn: '中秋节', national: '国庆节'
                },
                workdayTag: '班',
                weekPrefix: '星期',
                lunarPrefix: '农历：',
                title: function (y, m) { return y + '年' + m + '月'; },
                yearTitle: function (y) { return y + '年'; }
            },
            en: {
                name: 'en',
                year: '',
                month: '',
                week: ['S', 'M', 'T', 'W', 'T', 'F', 'S'],
                monthNames: ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun',
                    'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'],
                clear: 'Clear',
                today: 'Today',
                ok: 'OK',
                start: 'Start',
                end: 'End',
                time: 'Time',
                timeTitle: 'Select time',
                times: ['Hour', 'Minute', 'Second'],
                pickDate: 'Pick a date',
                needStart: 'Start date missing',
                needEnd: 'End date missing',
                badDate: 'Invalid date',
                outOfRange: 'Date out of range',
                spanMax: function (n) { return 'Up to ' + n + ' days'; },
                spanMin: function (n) { return 'At least ' + n + ' days'; },
                timeFixed: function (t) { return 'Original time not available, adjusted to ' + t; },
                timeFixedSide: function (side, t) { return side + ' time not available, adjusted to ' + t; },
                timeNone: 'No selectable time on this day',
                weekNo: 'Wk',
                holidays: {
                    newYear: 'New Year', spring: 'Spring Festival', qingming: 'Qingming',
                    labor: 'Labor Day', dragon: 'Dragon Boat', midAutumn: 'Mid-Autumn', national: 'National Day'
                },
                workdayTag: 'W',
                weekPrefix: 'Week ',
                lunarPrefix: 'Lunar: ',
                title: function (y, m) { return (LANGS.en.monthNames[m - 1] || m) + ' ' + y; },
                yearTitle: function (y) { return '' + y; }
            }
        };

        /* 内置快捷项：name 取当前语言，val 在点击时按“今天”实时算 */
        var PRESETS = {
            today: { cn: '今天', en: 'Today', range: false },
            yesterday: { cn: '昨天', en: 'Yesterday', range: false },
            tomorrow: { cn: '明天', en: 'Tomorrow', range: false },
            dayAfterTomorrow: { cn: '后天', en: 'Day after tomorrow', range: false },
            last7: { cn: '近 7 天', en: 'Last 7 days', range: true },
            last30: { cn: '近 30 天', en: 'Last 30 days', range: true },
            thisMonth: { cn: '本月', en: 'This month', range: true },
            lastMonth: { cn: '上月', en: 'Last month', range: true },
            thisQuarter: { cn: '本季度', en: 'This quarter', range: true },
            thisYear: { cn: '本年', en: 'This year', range: true },
            lastYear: { cn: '上一年', en: 'Last year', range: true }
        };

        function presetName(key, lang) {
            var p = PRESETS[key];
            if (!p) return key;
            return (lang && lang.name === 'en') ? p.en : p.cn;
        }

        /** 内置快捷项取值：返回 Date 或 [起, 止] */
        function presetValue(key, inst) {
            var now = new Date();
            var t0 = dateOf(now.getFullYear(), now.getMonth() + 1, now.getDate());
            var t = copyDate(t0);
            var day = function (d, n) { var o = copyDate(d); o.setDate(o.getDate() + n); return o; };

            switch (key) {
                case 'today': return copyDate(now);
                case 'yesterday': return day(t, -1);
                case 'tomorrow': return day(t, 1);
                case 'dayAfterTomorrow': return day(t, 2);
                case 'last7': return [day(t, -6), t];
                case 'last30': return [day(t, -29), t];
                case 'thisMonth': return [dateOf(t.getFullYear(), t.getMonth() + 1, 1), t];
                case 'lastMonth':
                    return [addMonths(dateOf(t.getFullYear(), t.getMonth() + 1, 1), -1),
                        day(dateOf(t.getFullYear(), t.getMonth() + 1, 1), -1)];
                case 'thisQuarter': {
                    var qs = Math.floor(t.getMonth() / 3) * 3 + 1;
                    return [dateOf(t.getFullYear(), qs, 1), t];
                }
                case 'thisYear': return [dateOf(t.getFullYear(), 1, 1), t];
                case 'lastYear': return [dateOf(t.getFullYear() - 1, 1, 1), dateOf(t.getFullYear() - 1, 12, 31)];
            }
            return null;
        }

        function resolveLang(v) {
            if (!v) return LANGS.cn;
            if (typeof v === 'string') return LANGS[v] || LANGS.cn;
            if (isPlainObj(v)) {
                var base = LANGS[v.name] || LANGS.cn;
                var out = extend({}, base);
                return extend(out, v);
            }
            return LANGS.cn;
        }

        /* ==================== 主题 ==================== */

        function hexMix(hex, ratio) {
            hex = ('' + hex).replace('#', '');
            if (hex.length === 3) hex = hex.charAt(0) + hex.charAt(0) + hex.charAt(1) + hex.charAt(1) + hex.charAt(2) + hex.charAt(2);
            var r = parseInt(hex.substr(0, 2), 16), g = parseInt(hex.substr(2, 2), 16), b = parseInt(hex.substr(4, 2), 16);
            r = Math.round(r + (255 - r) * ratio);
            g = Math.round(g + (255 - g) * ratio);
            b = Math.round(b + (255 - b) * ratio);
            return '#' + pad2hex(r) + pad2hex(g) + pad2hex(b);
        }

        function pad2hex(n) {
            var s = n.toString(16);
            return s.length < 2 ? '0' + s : s;
        }

        function themeColor(theme) {
            if (theme === 'green') return { main: '#67c23a', deep: '#5daf34', light: '#f0f9eb' };
            if (theme === 'red') return { main: '#f56c6c', deep: '#dd6161', light: '#fef0f0' };
            if (theme === 'dark') return { main: '#3d6cb3', deep: '#345d9b', light: '#243145' };
            if (isPlainObj(theme)) {
                var main = theme.bgColor || theme.main || '#409eff';
                return {
                    main: main,
                    deep: theme.accentColor || theme.deep || main,
                    light: theme.lightColor || hexMix(main, 0.9)
                };
            }
            return { main: '#409eff', deep: '#3a8ee6', light: '#ecf5ff' };
        }

        /* ==================== 默认配置 ==================== */

        var TYPES = { date: 1, month: 1, year: 1, time: 1, week: 1, quarter: 1 };

        var DEFAULTS = {
            el: null,
            type: null,             // 面板形态：date / month / year / time / week / quarter；不传则按 format 推断
            format: 'yyyy-MM-dd',
            showTime: false,        // 日历下方是否出现时间列
            isShow: true,
            trigger: 'click',
            inputTrigger: false,
            range: false,
            doubleCalendar: true,   // 范围模式是否双面板：false = 单面板（移动端更常用）
            fixed: false,           // true = 弹层固定在屏幕底部、宽度占满
            rangeSeparator: ' ~ ',
            confirmToClose: true,
            defaultDate: '',
            minDate: null,
            maxDate: null,
            disabledDate: null,
            shortcut: null,
            // 内置快捷项（v2.2.0）：shortcut 里可以直接写字符串键，如 ['yesterday','last7','thisMonth']
            festival: false,
            // 法定节假日（v2.2.0）：true 或 'cn' 开启内置规则；holidays 可覆盖/补充，workdays 传调休上班日
            holiday: false,
            holidays: null,
            workdays: null,
            // 周选择（v2.2.0）：一周从哪天开始，1=周一（默认，国内习惯） 0=周日
            weekStart: 1,
            // 时间粒度与时段限制（v2.2.0）
            minuteStep: 1,          // 分钟列步长：1 / 5 / 10 / 15 / 30
            timeRange: null,        // ['09:00','18:00'] 每天可选的时段（不支持跨天）
            disabledTime: null,     // function (date, pos) 返回 {hour:[],minute:[],second:[]}
            // 小屏自适应（v2.2.0）：装不下面板就单面板，视口比控件还窄就贴底
            autoFit: true,
            ganzhiYearBy: 'spring', // spring=春节换干支年  lichun=立春换干支年
            ganzhiMonthBy: 'term',  // term=按节气分月      lunar=按农历月分月
            theme: 'blue',
            zIndex: null,
            language: 'cn',
            readOnly: true,
            showClear: true,
            showToday: true,
            showConfirm: true,
            // 显示格式与存储格式分离（v2.1.0）：displayFormat 只改「输入框看起来什么样」，
            // getValue()/onChange 仍然返回 format 标准值。支持数组 [起, 止] 两端用不同格式。
            displayFormat: null,
            displaySeparator: ' 至 ',
            // 双框联动（v2.1.0）：link 指向另一端的实例 / 元素 / 选择器，linkRole 声明自己是起点还是终点
            link: null,
            linkRole: 'start',      // start=起点（最大值受终点约束）  end=终点（最小值受起点约束）
            autoCorrect: 'clear',   // 对方值越界时：clear=清空 / clamp=钳制到边界 / none=不处理
            minSpan: null,          // 范围模式最短跨度（天），如请假最少 2 天
            maxSpan: null,          // 范围模式最长跨度（天），如酒店最多 31 晚
            // 手输/校验（v2.1.0）
            validate: null,         // function (value, date, el) 返回非空字符串即为错误文案
            onError: null,          // function (msg, value, el) 手输解析失败或校验不通过
            syncOnChange: true,     // 元素值被外部改动（含表单 reset）时自动同步面板
            onOpen: null,
            onClose: null,
            onChange: null,
            onClear: null,
            toggle: null
        };

        /** 显示格式：null 表示不分离（输入框里就是 format 标准值） */
        function resolveDisplay(o) {
            var f = o.displayFormat;
            if (!f) return { on: false, single: o.format, pair: [o.format, o.format], sep: o.rangeSeparator };
            var sep = o.displaySeparator || ' 至 ';
            if (isArray(f)) {
                var a = f[0] || o.format;
                var b = f[1] || a;
                return { on: true, single: a, pair: [a, b], sep: sep };
            }
            return { on: true, single: f, pair: [f, f], sep: sep };
        }

        /**
         * 手输串归一化：'20261125'、'2026/11/25'、'2026年11月25日 10:20' 都收。
         * 只在 readOnly:false 且用户真的手输/粘贴时使用，不影响 format 的严格解析。
         */
        function normalizeTyped(s) {
            s = trim(s);
            if (!s) return '';
            s = s.replace(/[年月]/g, '-').replace(/日/g, '').replace(/\//g, '-').replace(/\./g, '-');
            s = s.replace(/\s*-\s*/g, '-');
            if (/^\d{8}$/.test(s)) {
                s = s.substr(0, 4) + '-' + s.substr(4, 2) + '-' + s.substr(6, 2);
            } else if (/^\d{12}$/.test(s)) {
                s = s.substr(0, 4) + '-' + s.substr(4, 2) + '-' + s.substr(6, 2) + ' ' +
                    s.substr(8, 2) + ':' + s.substr(10, 2);
            } else if (/^\d{14}$/.test(s)) {
                s = s.substr(0, 4) + '-' + s.substr(4, 2) + '-' + s.substr(6, 2) + ' ' +
                    s.substr(8, 2) + ':' + s.substr(10, 2) + ':' + s.substr(12, 2);
            }
            return s;
        }

        /** format 里出现的 token */
        function formatParts(fmt) {
            var parts = { year: false, month: false, day: false, hour: false, minute: false, second: false, week: false, quarter: false };
            var list = tokenList(fmt), i, k;
            for (i = 0; i < list.length; i++) {
                k = tokenKey(list[i].raw);
                if (k) parts[k] = true;
            }
            return parts;
        }

        /** 不传 type 时按 format 推断面板形态（只为兼容旧的「format 决定形态」写法） */
        function inferType(parts) {
            var hasTime = parts.hour || parts.minute || parts.second;
            if (parts.week && !hasTime) return 'week';
            if (parts.quarter && !hasTime) return 'quarter';
            if (hasTime && !parts.year && !parts.month && !parts.day) return 'time';
            if (parts.year && !parts.month && !parts.day) return 'year';
            if (parts.month && !parts.day) return 'month';
            return 'date';
        }

        /**
         * 解析面板语法：
         * type 决定形态；showTime 决定日历下方是否有时间列；format 只决定输出与回读。
         * timeCols 为 null 表示不显示时间列。
         */
        function resolveGrammar(o) {
            var parts = formatParts(o.format);
            var type = o.type;
            if (!TYPES[type]) type = inferType(parts);
            if (type === 'time') type = 'time';     // 纯时间面板必须有时分秒列

            // 季度面板带时间没有现实语义，强制不显示时间列
            var needTime = (type === 'time') || (o.showTime === true && type !== 'quarter');
            var anyTime = parts.hour || parts.minute || parts.second;

            var cols = null;
            if (needTime) {
                cols = anyTime
                    ? { hour: parts.hour, minute: parts.minute, second: parts.second }
                    : { hour: true, minute: true, second: true };
                // 只写了 ss 没写 hh/mm 这类奇怪格式，也保证至少有一列可点
                if (!cols.hour && !cols.minute && !cols.second) {
                    cols = { hour: true, minute: true, second: true };
                }
            }

            return { type: type, parts: parts, timeCols: cols };
        }

        function normalizeShortcut(sc) {
            if (!sc) return [];
            var out = [], i;
            if (isArray(sc)) {
                for (i = 0; i < sc.length; i++) {
                    if (typeof sc[i] === 'string' && PRESETS[sc[i]]) {
                        out.push({ preset: sc[i] });
                    } else if (isPlainObj(sc[i]) && sc[i].name != null) {
                        out.push(sc[i]);
                    } else if (isPlainObj(sc[i]) && PRESETS[sc[i].preset]) {
                        out.push({ preset: sc[i].preset, name: sc[i].name });
                    }
                }
                return out;
            }
            if (isPlainObj(sc)) {
                for (var k in sc) {
                    if (HAS_OWN.call(sc, k)) out.push({ name: k, val: sc[k] });
                }
            }
            return out;
        }

        function resolveEls(sel) {
            if (!sel) return [];
            if (isEl(sel)) return [sel];
            if (typeof sel === 'string') {
                var s = trim(sel);
                if (!s) return [];
                if (s.charAt(0) === '#') {
                    var one = document.getElementById(s.substring(1));
                    return one ? [one] : [];
                }
                try {
                    return toArray(document.querySelectorAll(s));
                } catch (e) {
                    return [];
                }
            }
            if (sel.length) return toArray(sel);
            return [];
        }

        /* ==================== 主构造 ==================== */

        function DatePicker(a, b) {
            if (!(this instanceof DatePicker)) return new DatePicker(a, b);

            var opts = {};
            if (isEl(a) || typeof a === 'string' || (a && typeof a.length === 'number' && !isPlainObj(a) && !isEl(a))) {
                opts.el = a;
                if (b) extend(opts, b);
            } else if (a) {
                extend(opts, a);
            }

            this.opts = extend(extend({}, DEFAULTS), opts);
            this.opts.shortcut = normalizeShortcut(this.opts.shortcut);
            this.lang = resolveLang(this.opts.language);
            this.grammar = resolveGrammar(this.opts);
            this.range = !!this.opts.range;
            this.paneCount = this.range ? (this.opts.doubleCalendar === false ? 1 : 2) : 1;
            this.inline = this.opts.isShow === false;
            this.color = themeColor(this.opts.theme);
            this.dark = this.opts.theme === 'dark';
            this.minuteStep = Math.min(30, Math.max(1, parseInt(this.opts.minuteStep, 10) || 1));
            this.timeFrom = null;
            this.timeTo = null;
            if (this.opts.timeRange && this.opts.timeRange.length === 2) {
                var tr1 = parseTimePart(this.opts.timeRange[0]), tr2 = parseTimePart(this.opts.timeRange[1]);
                if (tr1 && tr2) {
                    this.timeFrom = tr1.hour * 60 + tr1.minute;
                    this.timeTo = tr2.hour * 60 + tr2.minute;
                    if (this.timeTo < this.timeFrom) { var tsw = this.timeFrom; this.timeFrom = this.timeTo; this.timeTo = tsw; }
                }
            }
            this.holidayOn = !!this.opts.holiday || !!this.opts.holidays || !!this.opts.workdays;
            this.holidayMap = this.opts.holidays || null;
            this.workdayList = this.opts.workdays || null;
            this._paneBase = this.range ? (this.opts.doubleCalendar === false ? 1 : 2) : 1;
            this.autoFixed = false;
            this.displayer = resolveDisplay(this.opts);   // 显示格式（未配置时 on=false，行为与旧版一致）
            this._writing = false;      // 组件自己写值时置位，避免 change 监听被自己触发
            this._errMsg = '';
            this._errTip = null;
            this._errPos = null;
            this._linkInst = null;
            this._linkResolved = false;

            this.zIndex = (typeof this.opts.zIndex === 'number' && this.opts.zIndex > 0)
                ? this.opts.zIndex : (Z_SEED += 5);

            this.panel = null;
            this.isOpen = false;
            this.curEl = null;
            this.views = [];
            this.sel = [];
            this.times = [];
            this.binds = [];
            this.children = null;   // 内嵌多元素时按元素拆出的子实例
            this.stack = false;
            this.tipMsg = null;     // 网格内气泡提示（范围未选全 / 请选择日期）
            this.picked = false;    // 用户是否真的挑过值（空值打开时的「预选今天」不算）
            this._docBound = false;
            this._touchTs = 0;
            this._triggerTs = 0;

            this.elements = resolveEls(this.opts.el);
            if (!this.elements.length) {
                throw new Error('[MelUi.DatePicker] 未找到绑定元素：' + this.opts.el);
            }

            // 内嵌模式（isShow:false）的面板要真的插进页面 DOM，一个面板只能陪一个宿主，
            // 所以多元素时按元素拆分实例，各管各的面板、各管各的值
            if (this.inline && this.elements.length > 1) {
                this.children = [];
                for (var ci = 0; ci < this.elements.length; ci++) {
                    var copts = extend({}, this.opts);
                    copts.el = this.elements[ci];
                    this.children.push(new DatePicker(copts));
                }
                return;
            }

            this.init();
        }

        DatePicker.prototype = {
            constructor: DatePicker,

            /* ---------- 初始化 ---------- */

            init: function () {
                this.resolveBounds();
                for (var i = 0; i < this.elements.length; i++) {
                    this.bindElement(this.elements[i]);
                }
                if (this.inline) {
                    this.panel = this.createPanel(true);
                    this.syncState();
                    this.sanitizeTimes();
                    this.render();
                }
            },

            /** 解析 minDate / maxDate（支持函数） */
            resolveBounds: function () {
                var o = this.opts;
                var mn = isFn(o.minDate) ? o.minDate(this) : o.minDate;
                var mx = isFn(o.maxDate) ? o.maxDate(this) : o.maxDate;

                if (this.grammar.type === 'time') {
                    // 纯时间面板：minDate/maxDate 应传 'hh:mm:ss'，带四位年份的一律忽略
                    this.minTime = isYearBound(mn) ? null : parseTimePart(mn);
                    this.maxTime = isYearBound(mx) ? null : parseTimePart(mx);
                    this.min = null;
                    this.max = null;
                } else {
                    this.min = mn ? parseFlexible(mn) : dateOf(1900, 1, 1);
                    if (this.min) this.min.setHours(0, 0, 0, 0);

                    this.max = mx ? parseFlexible(mx) : dateOf(2099, 12, 31);
                    if (this.max) this.max.setHours(23, 59, 59, 999);

                    this.minTime = null;
                    this.maxTime = null;
                }

                if (this.min && this.max && this.min.getTime() > this.max.getTime()) {
                    var t = this.min;
                    this.min = this.max;
                    this.max = t;
                }

                // 双框联动：起点取终点为上限，终点取起点为下限。
                // 和用户自己写的 minDate/maxDate 取交集（更严的那个生效），不覆盖业务配置。
                var link = this.resolveLink();
                if (link && this.grammar.type !== 'time' && !link.range) {
                    var lv = link.getValue();
                    var ld = lv ? (parseDate(lv, link.opts.format) || parseFlexible(lv)) : null;
                    if (ld) {
                        var lo = copyDate(ld);
                        if (this.opts.linkRole === 'end') {
                            lo.setHours(0, 0, 0, 0);
                            if (!this.min || lo.getTime() > this.min.getTime()) this.min = lo;
                        } else {
                            lo.setHours(23, 59, 59, 999);
                            if (!this.max || lo.getTime() < this.max.getTime()) this.max = lo;
                        }
                    }
                }
            },

            bindElement: function (el) {
                var self = this;

                if (el[INST_KEY]) el[INST_KEY].destroy();
                el[INST_KEY] = this;

                var rec = { el: el, events: [], std: null };
                var btnId = el.getAttribute ? el.getAttribute('data-trigger') : null;
                var btn = btnId ? document.getElementById(btnId) : null;

                // readOnly 只对能输入的控件有意义；显式 readOnly:false 时要把旧的 readonly 摘掉，
                // 否则同一个元素被重建过一次之后，手输永远打不开
                if (el.tagName === 'INPUT' || el.tagName === 'TEXTAREA') {
                    if (this.opts.readOnly) {
                        el.setAttribute('readonly', 'readonly');
                    } else if (el.getAttribute && el.getAttribute('readonly') != null) {
                        el.removeAttribute('readonly');
                    }
                }

                // 分离显示格式时，元素里原本的文案要还原成标准值，否则打开面板读不到值
                if (this.displayer.on) {
                    var initRaw = trim(textGet(el));
                    if (initRaw) rec.std = this.stdStringOf(initRaw);
                }

                if (btn) {
                    rec.btn = btn;
                    var bfn = function (e) {
                        e = e || window.event;
                        if (!self.canTrigger(el) || !self.canTrigger(btn)) return;
                        prevent(e); stop(e);
                        self.toggle(el);
                    };
                    addEvent(btn, 'click', bfn);
                    rec.events.push({ target: btn, type: 'click', fn: bfn });

                    if (this.opts.inputTrigger) this.bindTrigger(el, rec, self);
                } else {
                    this.bindTrigger(el, rec, self);
                }

                // 手输：只在 readOnly:false 时才挂，失焦/回车解析，非法就回滚
                if (!this.opts.readOnly) this.bindTyping(el, rec);

                // 外部改值 / 表单 reset 同步（内嵌常显模式最需要，弹层模式顺带也生效）
                if (this.opts.syncOnChange !== false) this.bindSync(el, rec);

                this.binds.push(rec);

                // 默认值：只在元素为空时写入
                if (this.opts.defaultDate) {
                    var cur = trim(textGet(el));
                    if (!cur) {
                        var dd = parseFlexible(this.opts.defaultDate);
                        if (dd) {
                            var dv = formatDate(dd, this.opts.format);
                            rec.std = dv;
                            textSet(el, this.displayer.on ? formatDate(dd, this.displayer.single) : dv);
                        }
                    }
                }
            },

            bindTrigger: function (el, rec, self) {
                var type = this.opts.trigger || 'click';
                if (type !== 'click' && type !== 'dblclick' && type !== 'focus') type = 'click';

                var fn = function (e) {
                    e = e || window.event;
                    if (!self.canTrigger(el)) return;
                    if (type !== 'focus') { prevent(e); stop(e); }
                    self.toggle(el);
                };
                addEvent(el, type, fn);
                rec.events.push({ target: el, type: type, fn: fn });

                if (type === 'click' && hasTouch()) {
                    var tfn = function (e) {
                        if (!self.canTrigger(el)) return;
                        prevent(e); stop(e);
                        self.toggle(el);
                    };
                    addEvent(el, 'touchend', tfn);
                    rec.events.push({ target: el, type: 'touchend', fn: tfn });
                }
            },

            /** 元素是否还能响应（disabled / data-disabled 时不打开，动态启停用也能立刻生效） */
            canTrigger: function (el) {
                if (!el) return false;
                if (el.disabled === true) return false;
                if (el.getAttribute && el.getAttribute('data-disabled') === 'true') return false;
                return true;
            },

            /* ---------- 值模型：标准值 / 显示值 ---------- */

            recOf: function (el) {
                for (var i = 0; i < this.binds.length; i++) {
                    if (this.binds[i].el === el) return this.binds[i];
                }
                return null;
            },

            /** 读“标准值”：配了 displayFormat 就从内部记录读，否则直接读元素文本（与旧版一致） */
            readValue: function (el) {
                if (this.displayer.on) {
                    var rec = this.recOf(el);
                    return (rec && rec.std != null) ? rec.std : '';
                }
                return el ? trim(textGet(el)) : '';
            },

            /** 标准值字符串：range 用 rangeSeparator 拼接 */
            stdString: function (a, b) {
                var f = this.opts.format;
                if (this.range) {
                    if (!a && !b) return '';
                    return (a ? formatDate(a, f) : '') + (this.opts.rangeSeparator || ' ~ ') +
                        (b ? formatDate(b, f) : '');
                }
                return a ? formatDate(a, f) : '';
            },

            /** 显示文案：配了 displayFormat 时按显示格式拼，否则等同标准值 */
            displayTextOf: function (a, b) {
                var p = this.displayer;
                if (!p.on) return this.stdString(a, b);
                if (this.range) {
                    if (!a && !b) return '';
                    return (a ? formatDate(a, p.pair[0]) : '') + p.sep +
                        (b ? formatDate(b, p.pair[1]) : '');
                }
                return a ? formatDate(a, p.single) : '';
            },

            /** 标准值 -> 显示文案（setValue 用得到） */
            displayTextFromStd: function (std) {
                if (!std) return '';
                var res = this.parseStdText(std);
                if (!res) return std;
                return this.displayTextOf(res.a, res.b);
            },

            /** 把一段文本解析成标准值字符串（用于 displayFormat 场景下反推内部值） */
            stdStringOf: function (raw) {
                var res = this.parseStdText(raw);
                if (!res) return '';
                if (this.range && !(res.a && res.b)) return '';
                return this.stdString(res.a, res.b);
            },

            /** 从单段文本解析一个日期：先按 format，再按显示格式，最后宽松解析 */
            parseOne: function (raw, fmt) {
                var s = normalizeTyped(raw);
                if (!s) return null;
                var d = fmt ? parseDate(s, fmt) : parseDate(s, this.opts.format);
                if (d) return d;
                if (this.displayer.on) {
                    d = parseDate(s, fmt && fmt !== this.opts.format ? fmt : this.displayer.single);
                    if (d) return d;
                }
                return parseFlexible(s);
            },

            /** 解析一段（可能是范围）文本，返回 {a, b} */
            parseStdText: function (raw) {
                raw = trim(raw);
                if (!raw) return null;

                if (!this.range) {
                    var one = this.parseOne(raw);
                    return one ? { a: one, b: null } : null;
                }

                // 范围串的分隔符：先按配置，再按显示分隔符，最后容错常见写法
                var seps = [this.opts.rangeSeparator || ' ~ ', this.displayer.sep, ' ~ ', '～', '至', '到'];
                var hit = '', idx = -1, i;
                for (i = 0; i < seps.length; i++) {
                    if (!seps[i]) continue;
                    idx = raw.indexOf(seps[i]);
                    if (idx > -1) { hit = seps[i]; break; }
                }
                if (idx < 0) {
                    var only = this.parseOne(raw);
                    // 只填了一段：当作“起点已填、终点未填”，交给提交校验去拦
                    return only ? { a: only, b: null } : null;
                }
                var sa = trim(raw.substring(0, idx)), sb = trim(raw.substring(idx + hit.length));
                var a = sa ? this.parseOne(sa) : null;
                var b = sb ? this.parseOne(sb) : null;

                // 两端显示格式不同（如 ['yyyy-MM-dd','MM-dd']）时，结束端可能只有月日，
                // 手输回来时借用起点的年份；顺带处理跨年
                if (sb && !b && this.displayer.on && this.displayer.pair[1] !== this.opts.format) {
                    var b2 = this.parseOne(sb, this.displayer.pair[1]);
                    if (b2) {
                        if (a) {
                            var ny = a.getFullYear();
                            var cand = new Date(ny, b2.getMonth(), b2.getDate(),
                                b2.getHours(), b2.getMinutes(), b2.getSeconds());
                            if (cand.getTime() < a.getTime()) {
                                cand = new Date(ny + 1, b2.getMonth(), b2.getDate(),
                                    b2.getHours(), b2.getMinutes(), b2.getSeconds());
                            }
                            b = cand;
                        } else {
                            b = b2;
                        }
                    }
                }

                if (!a && !b) return null;
                return { a: a, b: b };
            },

            /** 手输得到的日期补时间：format 有时间 token 但用户没敲时间，就跟面板一样取当前时分秒 */
            fillTypedTime: function (d, raw) {
                var parts = this.grammar.parts || {};
                var hasTime = parts.hour || parts.minute || parts.second;
                if (hasTime && raw.indexOf(':') < 0) {
                    return this.applyTime(d, this.clock || this.timeOf(new Date()));
                }
                return d;
            },

            /** 写值：内部标准值 + 元素显示文案 + 原生 change 事件 */
            writeValue: function (el, std, disp) {
                var rec = this.recOf(el);
                this._writing = true;
                if (rec) rec.std = std;
                textSet(el, disp == null ? std : disp);
                if (el) fireChange(el);
                this._writing = false;
            },

            /* ---------- 手输解析 ---------- */

            bindTyping: function (el, rec) {
                var self = this;

                var onBlur = function () { self.applyTyped(el); };
                addEvent(el, 'blur', onBlur);
                rec.events.push({ target: el, type: 'blur', fn: onBlur });

                var onKey = function (e) {
                    e = e || window.event;
                    var k = e.keyCode || e.which;
                    if (k === 13) {
                        prevent(e);
                        var ok = self.applyTyped(el);
                        if (!ok) return;
                        if (self.isOpen) self.close();
                        else if (!self.inline) self.open(el);
                    } else if (k === 27 && self.isOpen) {
                        prevent(e);
                        self.close();
                    }
                };
                addEvent(el, 'keydown', onKey);
                rec.events.push({ target: el, type: 'keydown', fn: onKey });
            },

            /** 解析并写值；成功返回 true，失败回滚并给错误提示 */
            applyTyped: function (el) {
                if (!this.canTrigger(el)) return false;

                var raw = trim(textGet(el));
                var rec = this.recOf(el);

                // 清空输入框 = 清空值，不报错
                if (!raw) {
                    if (rec) rec.std = '';
                    this.clearError();
                    if (this.inline || this.isOpen) {
                        this.curEl = el;
                        this.syncState();
                        this.render();
                    }
                    return true;
                }

                var res = this.parseStdText(raw);
                if (!res || !res.a || (this.range && !res.b)) {
                    this.rejectTyped(el, this.lang.badDate);
                    return false;
                }

                var a = this.fillTypedTime(res.a, raw);
                var b = this.range ? this.fillTypedTime(res.b, raw) : null;

                if (this.isDisabled(a) || (b && this.isDisabled(b))) {
                    this.rejectTyped(el, this.lang.outOfRange);
                    return false;
                }

                if (b) {
                    var diff = Math.abs(dayOrd(b) - dayOrd(a));
                    if (this.opts.maxSpan && diff > this.opts.maxSpan) {
                        this.rejectTyped(el, this.lang.spanMax(this.opts.maxSpan));
                        return false;
                    }
                    if (this.opts.minSpan && diff < this.opts.minSpan) {
                        this.rejectTyped(el, this.lang.spanMin(this.opts.minSpan));
                        return false;
                    }
                }

                var val = this.stdString(a, b);
                if (isFn(this.opts.validate)) {
                    var msg = '';
                    try { msg = this.opts.validate(val, this.range ? [a, b] : a, el) || ''; } catch (e) { msg = ''; }
                    if (msg) {
                        this.rejectTyped(el, msg);
                        return false;
                    }
                }

                this.clearError();
                this.writeValue(el, val, this.displayTextOf(a, b));
                if (isFn(this.opts.onChange)) this.opts.onChange(val, this.range ? [a, b] : a, el);
                this.notifyLink();

                if (this.inline || this.isOpen) {
                    this.curEl = el;
                    this.syncState();
                    this.render();
                }
                return true;
            },

            rejectTyped: function (el, msg) {
                var rec = this.recOf(el);
                var std = (rec && rec.std != null) ? rec.std : '';
                var res = std ? this.parseStdText(std) : null;

                this._writing = true;
                textSet(el, this.displayer.on ? this.displayTextOf(res && res.a, res && res.b) : std);
                this._writing = false;

                this.setError(msg, el);
                if (isFn(this.opts.onError)) this.opts.onError(msg, std, el);
            },

            /* ---------- 错误态 ---------- */

            /** 显示错误提示：元素描红 + 下方红字，不需要外部再加任何 DOM */
            setError: function (msg, el, noTip) {
                if (this.children) return this;
                el = el || this.curEl || this.elements[0];
                this._errMsg = msg || '';
                for (var i = 0; i < this.binds.length; i++) addClass(this.binds[i].el, 'mel-dp-invalid');
                if (el) addClass(el, 'mel-dp-invalid');
                // 面板开着的由网格气泡说，关掉面板再在输入框下面补红字，免得两块字压在一起
                if (!noTip) this.showErrTip(el, msg);
                return this;
            },

            clearError: function () {
                this._errMsg = '';
                for (var i = 0; i < this.binds.length; i++) removeClass(this.binds[i].el, 'mel-dp-invalid');
                if (this._errTip && this._errTip.parentNode) this._errTip.parentNode.removeChild(this._errTip);
                this._errTip = null;
                if (this._errPos) {
                    removeEvent(window, 'scroll', this._errPos, true);
                    removeEvent(window, 'resize', this._errPos);
                    this._errPos = null;
                }
                return this;
            },

            showErrTip: function (el, msg) {
                if (!el) return;
                var self = this;
                if (!this._errTip) {
                    var tip = document.createElement('div');
                    tip.className = 'mel-datepicker-errtip';
                    tip.style.zIndex = this.zIndex + 10;
                    bodyNode().appendChild(tip);
                    this._errTip = tip;

                    this._errPos = function () { self.positionErrTip(el); };
                    addEvent(window, 'scroll', this._errPos, true);
                    addEvent(window, 'resize', this._errPos);
                }
                this._errTip.innerHTML = escapeHtml(msg || '');
                this.positionErrTip(el);
            },

            positionErrTip: function (el) {
                if (!this._errTip || !el) return;
                var rect = el.getBoundingClientRect();
                var st = scrollTop(), sl = scrollLeft();
                var w = this._errTip.offsetWidth;
                var left = rect.left + sl;
                var top = rect.bottom + st + 4;

                if (left + w > sl + viewW() - 8) left = sl + viewW() - w - 8;
                if (left < sl + 8) left = sl + 8;

                this._errTip.style.left = Math.round(left) + 'px';
                this._errTip.style.top = Math.round(top) + 'px';
            },

            /* ---------- 外部改值同步 ---------- */

            bindSync: function (el, rec) {
                var self = this;

                var onCh = function () {
                    if (self._writing) return;      // 组件自己写值触发的 change，忽略
                    self.syncFromEl(el);
                };
                addEvent(el, 'change', onCh);
                rec.events.push({ target: el, type: 'change', fn: onCh });

                // 表单 reset 不会触发 change，只能挂 reset 再延后一拍读
                var form = el.form;
                if (form && form.nodeName === 'FORM') {
                    var onReset = function () {
                        setTimeout(function () { self.syncFromEl(el); }, 0);
                    };
                    addEvent(form, 'reset', onReset);
                    rec.events.push({ target: form, type: 'reset', fn: onReset });
                }
            },

            syncFromEl: function (el) {
                if (this.displayer.on) {
                    var rec = this.recOf(el);
                    if (rec) rec.std = this.stdStringOf(trim(textGet(el)));
                }
                if (this.inline || (this.isOpen && (this.curEl === el || !this.curEl))) {
                    this.curEl = el;
                    this.syncState();
                    this.render();
                }
            },

            /* ---------- 双框联动 ---------- */

            resolveLink: function () {
                if (this._linkResolved && this._linkInst) return this._linkInst;

                var v = this.opts.link;
                if (!v) return null;

                var inst = null, el = null;
                if (v instanceof DatePicker) inst = v;
                else if (isEl(v)) el = v;
                else if (typeof v === 'string') {
                    var s = trim(v);
                    if (s.charAt(0) === '#') el = document.getElementById(s.substring(1));
                    if (!el) { try { el = document.querySelector(s); } catch (e) { el = null; } }
                }

                if (!inst && el && el[INST_KEY]) inst = el[INST_KEY];
                if (!inst) return null;          // 对方还没创建，下次再找（不在启动顺序上卡死）

                this._linkInst = inst;
                this._linkEl = el;
                this._linkResolved = true;
                return inst;
            },

            notifyLink: function () {
                if (this._inLink) return;
                var link = this.resolveLink();
                if (!link) return;

                this._inLink = true;
                try {
                    link.resolveBounds();
                    if (link.isOpen || link.inline) link.refresh();
                    link._inLink = true;
                    link.correctAgainstLink();
                    link._inLink = false;
                } catch (e) { /* 联动只是便利功能，出错不影响主流程 */ }
                this._inLink = false;
            },

            /** 值被对方约束到界外时的处理：clear 清空 / clamp 钳制 / none 不管 */
            correctAgainstLink: function () {
                var v = this.getValue();
                if (!v) return;
                var d = parseDate(v, this.opts.format) || parseFlexible(v);
                if (!d || !this.isDisabled(d)) return;

                if (this.opts.autoCorrect === 'none') return;
                if (this.opts.autoCorrect === 'clamp') {
                    var c = this.clampToBounds(d);
                    var nv = formatDate(c, this.opts.format);
                    if (isFn(this.opts.onChange)) this.opts.onChange(nv, c, this.elements[0]);
                    this.setValue(nv);
                    return;
                }
                this.clearValue();
            },

            /* ---------- 打开 / 关闭 ---------- */

            toggle: function (el) {
                if (this.inline) return;
                var ts = nowTs();
                if (ts - this._triggerTs < 400) return;   // 触摸点击与 click 双触发去抖
                this._triggerTs = ts;

                if (this.isOpen && this.curEl === el) {
                    this.close();
                    return;
                }
                if (this.isOpen) this.close();
                this.open(el);
            },

            /** 小屏自适应：装不下面板就单面板；视口比控件还窄就贴底 */
            applyAutoFit: function () {
                this.paneCount = this._paneBase;
                this.autoFixed = false;
                if (this.opts.autoFit === false) return;

                var vw = viewW();
                if (this.range && this.opts.doubleCalendar !== false && vw < 520) this.paneCount = 1;
                if (vw < 360) this.autoFixed = true;
            },

            open: function (el) {
                if (this.inline) return;
                if (!el) el = this.elements[0];
                if (!this.canTrigger(el)) return;

                // 同一页面只展开一个弹层：先把其它还开着的面板关掉，
                // 否则表单里两个日期框都点一下，两层面板会叠在一起。
                for (var oi = 0; oi < OPEN_LIST.length; oi++) {
                    var other = OPEN_LIST[oi];
                    if (other !== this && other.isOpen && !other.inline) other.close();
                }

                this.curEl = el;
                this.tipMsg = null;
                this.clearError();
                this.applyAutoFit();
                this.resolveBounds();
                this.syncState();
                this.sanitizeTimes();

                if (!this.panel) this.panel = this.createPanel(false);
                this.render();
                this.position();
                this.isOpen = true;
                this.bindDoc();
                if (OPEN_LIST.indexOf(this) < 0) OPEN_LIST.push(this);

                if (isFn(this.opts.onOpen)) this.opts.onOpen(this);
            },

            close: function () {
                if (!this.isOpen && !this.inline) return;
                if (this.inline) return;

                this.isOpen = false;
                this.tipMsg = null;
                this.destroyPanel();
                this.unbindDoc();

                var oi = OPEN_LIST.indexOf(this);
                if (oi > -1) OPEN_LIST.splice(oi, 1);

                // 面板里校验失败关掉面板后，把红字补到输入框下面（开着时由气泡代替）
                if (this._errMsg) this.showErrTip(this.curEl || this.elements[0], this._errMsg);

                if (isFn(this.opts.onClose)) this.opts.onClose(this);
            },

            createPanel: function (isInline) {
                var p = document.createElement('div');
                p.className = 'mel-datepicker';
                p.id = 'mel-datepicker-' + randId();

                if (isInline) {
                    p.className += ' is-inline';
                    // 内嵌面板紧跟在绑定元素后面插入（输入框不能 appendChild，元素自身也不该被面板撑变形）
                    var host = this.elements[0];
                    var parent = (host && host.parentNode) || bodyNode();

                    if (host && host.nextSibling) {
                        parent.insertBefore(p, host.nextSibling);
                    } else {
                        parent.appendChild(p);
                    }
                } else if (this.opts.fixed || this.autoFixed) {
                    // 底部固定：定位交给 CSS（贴底、占满宽度），JS 不再算 left/top
                    p.className += ' is-fixed';
                    p.style.zIndex = this.zIndex;
                    bodyNode().appendChild(p);
                } else {
                    p.style.position = 'absolute';
                    p.style.left = '-9999px';
                    p.style.top = '0px';
                    p.style.zIndex = this.zIndex;
                    bodyNode().appendChild(p);
                }

                this.bindPanel(p);
                return p;
            },

            destroyPanel: function () {
                this.destroyTip();
                if (this.panel) {
                    if (this.panel.parentNode) this.panel.parentNode.removeChild(this.panel);
                    this.panel = null;
                }
            },

            bindPanel: function (p) {
                var self = this;

                this._panelClick = function (e) {
                    e = e || window.event;
                    var ts = nowTs();
                    if (ts - self._touchTs < 500) return;   // touchend 已经处理过
                    var node = findAct(e.target || e.srcElement, p);
                    if (!node) return;
                    self.handle(node);
                };
                addEvent(p, 'click', this._panelClick);

                if (hasTouch()) {
                    this._panelTouchStart = function (e) {
                        var t = e.touches && e.touches[0];
                        if (!t) return;
                        self._tx = t.pageX || t.clientX;
                        self._ty = t.pageY || t.clientY;
                    };
                    this._panelTouchEnd = function (e) {
                        var t = e.changedTouches && e.changedTouches[0];
                        if (!t) return;
                        var dx = Math.abs((t.pageX || t.clientX) - (self._tx || 0));
                        var dy = Math.abs((t.pageY || t.clientY) - (self._ty || 0));
                        if (dx > 7 || dy > 7) return;        // 滑动，不当作点击（时间列滑动不能选中）
                        var node = findAct(e.target || e.srcElement, p);
                        if (!node) return;
                        prevent(e);
                        self._touchTs = nowTs();
                        self.handle(node);
                    };
                    addEvent(p, 'touchstart', this._panelTouchStart);
                    addEvent(p, 'touchend', this._panelTouchEnd);
                }

                // 农历提示：festival 打开时要显示农历信息；只开 holiday 时也要显示，
                // 因为日格里“公司年会”这类长名字会被省略号截断，悬停要能看到全称。
                if (this.opts.festival || this.holidayOn) {
                    this._panelOver = function (e) {
                        e = e || window.event;
                        var t = e.target || e.srcElement;
                        var cell = closest(t, 'mel-datepicker-cell', p);
                        if (!cell || hasClass(cell, 'is-other')) { self.destroyTip(); return; }
                        var ds = cell.getAttribute('data-date');
                        if (ds) self.showTip(cell, ds);
                    };
                    this._panelOut = function (e) {
                        e = e || window.event;
                        var t = e.target || e.srcElement;
                        var to = e.relatedTarget || e.toElement;
                        var cell = closest(t, 'mel-datepicker-cell', p);
                        // 在同一个格子里从数字移到农历小字，不算离开，避免提示闪烁
                        if (cell && to && isChild(to, cell)) return;
                        if (to && self.tip && (to === self.tip || (self.tip.contains && self.tip.contains(to)))) return;
                        self.destroyTip();
                    };
                    addEvent(p, 'mouseover', this._panelOver);
                    addEvent(p, 'mouseout', this._panelOut);
                }
            },

            bindDoc: function () {
                if (this._docBound) return;
                var self = this;

                this._onDocDown = function (e) {
                    if (!self.isOpen) return;
                    e = e || window.event;
                    var t = e.target || e.srcElement;
                    if (self.panel && (t === self.panel || closest(t, 'mel-datepicker', null) === self.panel)) return;
                    if (self.curEl && (t === self.curEl || isChild(t, self.curEl))) return;
                    var rec = self.curRec;
                    if (rec && rec.btn && (t === rec.btn || isChild(t, rec.btn))) return;
                    self.close();
                };
                this._onScroll = function () {
                    if (self.isOpen && !self.inline) self.position();
                };
                this._onResize = function () {
                    if (self.isOpen && !self.inline) self.position();
                };
                this._onKey = function (e) {
                    e = e || window.event;
                    if ((e.keyCode || e.which) === 27) self.close();
                };

                addEvent(document, 'mousedown', this._onDocDown);
                if (hasTouch()) addEvent(document, 'touchstart', this._onDocDown);
                addEvent(window, 'resize', this._onResize);
                addEvent(document, 'scroll', this._onScroll, true);
                addEvent(document, 'keydown', this._onKey);

                this._docBound = true;
            },

            unbindDoc: function () {
                if (!this._docBound) return;
                removeEvent(document, 'mousedown', this._onDocDown);
                if (hasTouch()) removeEvent(document, 'touchstart', this._onDocDown);
                removeEvent(window, 'resize', this._onResize);
                removeEvent(document, 'scroll', this._onScroll, true);
                removeEvent(document, 'keydown', this._onKey);
                this._docBound = false;
            },

            /* ---------- 状态同步 ---------- */

            viewOf: function (d) {
                var mode = 'day';
                if (this.grammar.type === 'year') mode = 'year';
                if (this.grammar.type === 'month') mode = 'month';
                if (this.grammar.type === 'time') mode = 'time';
                return { year: d.getFullYear(), month: d.getMonth() + 1, mode: mode };
            },

            timeOf: function (d) {
                return { hour: d.getHours(), minute: d.getMinutes(), second: d.getSeconds() };
            },

            /** 农历干支口径（供 Lunar.get 使用） */
            ganzhiOpt: function () {
                return { yearBy: this.opts.ganzhiYearBy, monthBy: this.opts.ganzhiMonthBy };
            },

            /** 把日期夹到 minDate / maxDate 之间（只换日，时分秒保持传入值） */
            clampToBounds: function (d) {
                var out = copyDate(d);
                if (this.min && out.getTime() < this.min.getTime()) {
                    out = new Date(this.min.getFullYear(), this.min.getMonth(), this.min.getDate(),
                        out.getHours(), out.getMinutes(), out.getSeconds());
                }
                if (this.max && out.getTime() > this.max.getTime()) {
                    out = new Date(this.max.getFullYear(), this.max.getMonth(), this.max.getDate(),
                        out.getHours(), out.getMinutes(), out.getSeconds());
                }
                return out;
            },

            /** 纯时间面板：把时分秒夹到 minDate / maxDate 的时间段里 */
            clampTimeBound: function (d) {
                var out = copyDate(d);
                if (this.minTime) {
                    var mn = this.minTime.hour * 3600 + this.minTime.minute * 60 + this.minTime.second;
                    var cur = out.getHours() * 3600 + out.getMinutes() * 60 + out.getSeconds();
                    if (cur < mn) out.setHours(this.minTime.hour, this.minTime.minute, this.minTime.second, 0);
                }
                if (this.maxTime) {
                    var mx = this.maxTime.hour * 3600 + this.maxTime.minute * 60 + this.maxTime.second;
                    var cur2 = out.getHours() * 3600 + out.getMinutes() * 60 + out.getSeconds();
                    if (cur2 > mx) out.setHours(this.maxTime.hour, this.maxTime.minute, this.maxTime.second, 0);
                }
                return out;
            },

            syncState: function () {
                var o = this.opts, el = this.curEl || this.elements[0];
                this._disCache = null;      // 日期一变，disabledTime 的结果就不能复用
                var raw = this.readValue(el);
                var d1 = null, d2 = null;

                if (this.range) {
                    var parts = this.splitRange(raw);
                    d1 = parseDate(parts[0], o.format);
                    d2 = parseDate(parts[1], o.format);
                } else {
                    d1 = parseDate(raw, o.format);
                }

                // 记住「元素里本来就有值」这件事，后面预选今天会改写 d1，别混用
                var hadValue = this.range ? !!(d1 || d2) : !!d1;

                var now = new Date();
                var base = d1 || (o.defaultDate ? parseFlexible(o.defaultDate) : null) || now;

                // 空值预选「今天」，时间取当前时分秒：打开面板就能直接点确定写入当天。
                // 今天被 disabledDate 禁掉时不预选，点确定在网格内弹气泡让用户自己挑。
                // 范围模式不预选：一预选就有了起点，用户点第一下会被当成「终点」，
                // 直接凑出一段「今天 ~ 某天」，看起来像凭空多了个起点。
                if (!d1 && !this.range) {
                    var cand = copyDate(base);
                    cand.setHours(now.getHours(), now.getMinutes(), now.getSeconds(), 0);

                    if (this.grammar.type === 'time') {
                        cand = this.clampTimeBound(cand);
                        d1 = cand;                       // 纯时间面板：默认就是此刻
                    } else {
                        cand = this.clampToBounds(cand);
                        d1 = this.isDisabled(cand) ? null : cand;
                    }
                }

                this.sel = this.range ? [d1, d2] : [d1];

                // 纯时间面板没有日期格可点：日期只当载体，缺就补今天，
                // 否则范围模式点「确定」会被判成「未选结束日期」，既不写值也不关面板
                if (this.grammar.type === 'time') {
                    if (!this.sel[0]) this.sel[0] = copyDate(base);
                    if (this.range && !this.sel[1]) this.sel[1] = copyDate(base);
                }

                var v1 = this.viewOf(d1 || base);
                this.views = [v1];
                if (this.range && this.paneCount > 1) {
                    var v2;
                    if (this.grammar.type === 'month') {
                        // 月面板一屏 12 个月，右面板往后推一年才有对比意义
                        v2 = { year: d2 ? d2.getFullYear() : v1.year + 1, month: 1, mode: 'month' };
                    } else if (this.grammar.type === 'year') {
                        // 年面板一屏 12 年，右面板往后推一格（12 年）
                        v2 = { year: d2 ? d2.getFullYear() : v1.year + 12, month: 1, mode: 'year' };
                    } else {
                        v2 = this.viewOf(d2 || addMonths(d1 || base, 1));
                    }
                    this.views.push(v2);
                }

                // 时间初值：跟随已选值；没有值就跟当前时分秒，不再归零到 00:00:00
                // 注意：t2 必须另建对象，不能直接引用 t1，否则范围两端会共用一份时分秒，
                // 拨完终点后起点跟着变，提交出来两端时间就一样了。
                this.clock = this.timeOf(now);
                // 时间初值：输入框有值就取它自己的时分秒；没有值才取当前系统时间。
                // 这样底栏显示的就是输入框里的时间，不会“有值还显示现在几点”。
                var t1 = d1 ? this.timeOf(d1) : this.clock;
                var t2 = d2 ? this.timeOf(d2) : { hour: t1.hour, minute: t1.minute, second: t1.second };
                this.times = [t1, t2];
                // 单面板范围：时间列只有一套，用「开始 / 结束」切片切换当前编辑端
                this.timeSide = (this.range && this.paneCount === 1 && this.sel[0] && !this.sel[1]) ? 1 : 0;
                this.timeScrollMem = { 0: {}, 1: {} };
                this.curRec = null;
                for (var i = 0; i < this.binds.length; i++) {
                    if (this.binds[i].el === el) { this.curRec = this.binds[i]; break; }
                }

                // 只有元素里原本就有值才算「挑过」，空值预选今天只是便捷默认，不作数
                this.picked = hadValue;
            },

            splitRange: function (str) {
                str = trim(str);
                if (!str) return ['', ''];
                var sep = this.opts.rangeSeparator || ' ~ ';
                var idx = str.indexOf(sep);
                if (idx > -1) {
                    return [trim(str.substring(0, idx)), trim(str.substring(idx + sep.length))];
                }
                var m = str.match(/^([\s\S]*?)\s*(?:~|～|至|到)\s*([\s\S]*)$/);
                if (m) return [trim(m[1]), trim(m[2])];
                return [str, ''];
            },

            /* ---------- 渲染 ---------- */

            render: function () {
                if (!this.panel) return;

                this.todayStr = ymd(new Date());
                this.stack = (this.paneCount * PANE_W + (this.opts.shortcut.length ? MENU_W : 0) + 2) > (viewW() - 16);

                if (this.opts.shortcut.length) addClass(this.panel, 'has-menu');
                else removeClass(this.panel, 'has-menu');

                if (this.dark) addClass(this.panel, 'is-dark');
                else removeClass(this.panel, 'is-dark');

                // 单面板 + 范围 + 时间列：底栏已选值特别长，改成两行，别让 52% 宽度把时分截掉
                var showsTime = this.grammar.timeCols &&
                    (this.grammar.type === 'date' || this.grammar.type === 'week' || this.grammar.type === 'time');

                if (this.range && showsTime && this.paneCount === 1) addClass(this.panel, 'has-compact-foot');
                else removeClass(this.panel, 'has-compact-foot');

                // 单面板范围：时间列改成「开始 / 结束」切片
                if (this.range && showsTime && this.paneCount === 1 && this.grammar.type !== 'time') addClass(this.panel, 'has-time-slice');
                else removeClass(this.panel, 'has-time-slice');

                var scrolls = this.captureScroll();
                this.panel.innerHTML = this.html();
                this.restoreScroll(scrolls);
                this.placeBubble();

                // 宽度两种模式都要写：弹层靠它定位，内嵌靠它别被父容器拉成满宽
                this.panel.style.width = this.panelWidth() + 'px';
                this.panel.style.maxWidth = '100%';

                if (this.isOpen && !this.inline) this.position();
            },

            panelWidth: function () {
                if (this.stack) return Math.max(280, Math.min(viewW() - 16, 340));
                return this.paneCount * PANE_W + (this.opts.shortcut.length ? MENU_W : 0) + 2;
            },

            html: function () {
                var h = '';
                if (this.opts.shortcut.length) {
                    h += '<div class="mel-datepicker-menu">';
                    for (var i = 0; i < this.opts.shortcut.length; i++) {
                        var sc = this.opts.shortcut[i];
                        var scName = sc.name != null ? sc.name : presetName(sc.preset, this.lang);
                        h += '<div class="mel-datepicker-menu-item" data-act="shortcut" data-idx="' + i + '">' +
                            escapeHtml(scName) + '</div>';
                    }
                    h += '</div>';
                }

                h += '<div class="mel-datepicker-main">';
                // 纯时间面板没有年月头，单独给一条灰色标题，视觉上有“这是时间选择”的锚点
                if (this.grammar.type === 'time' && !this.range) {
                    h += '<div class="mel-datepicker-caption">' + escapeHtml(this.lang.timeTitle) + '</div>';
                }
                h += '<div class="mel-datepicker-panes' + (this.stack ? ' is-stack' : '') + '">';
                for (var p = 0; p < this.paneCount; p++) h += this.paneHtml(p);
                h += '</div>';
                h += this.footerHtml();
                h += '</div>';
                return h;
            },

            paneHtml: function (p) {
                var kind = this.grammar.type;
                var v = this.views[p];
                var h = '<div class="mel-datepicker-pane" data-pane="' + p + '">';

                if (kind !== 'time') h += this.headHtml(p);

                if (kind === 'time') {
                    // 纯时间 + 范围 + 单面板：同样用「开始 / 结束」切片，别只剩开始那一组
                    var tInner = (this.range && this.paneCount === 1) ? this.timeSliceHtml() : this.timeHtml(p);
                    h += '<div class="mel-datepicker-time-wrap' + (p === 0 && this.tipMsg ? ' is-tip-host' : '') + '">' +
                        tInner + ((p === 0 && this.tipMsg) ? this.tipHtml() : '') + '</div>';
                } else if (kind === 'quarter') {
                    h += '<div class="mel-datepicker-body">' + this.quarterGridHtml(p) + '</div>';
                } else if (kind === 'week') {
                    h += '<div class="mel-datepicker-body' + (this.tipMsg ? ' is-tip-host' : '') + '">';
                    h += this.weekTableHtml(p);
                    h += (p === 0 && this.tipMsg) ? this.tipHtml() : '';
                    h += '</div>';
                    if (this.grammar.timeCols) h += this.timeBlock(p);
                } else if (v.mode === 'year') {
                    h += '<div class="mel-datepicker-body">' + this.yearGridHtml(p) + '</div>';
                } else if (v.mode === 'month') {
                    h += '<div class="mel-datepicker-body">' + this.monthGridHtml(p) + '</div>';
                } else {
                    h += '<div class="mel-datepicker-body' + (this.tipMsg ? ' is-tip-host' : '') + '">';
                    h += this.weeksHtml();
                    h += '<table class="mel-datepicker-cells"><tbody>' + this.cellsHtml(p) + '</tbody></table>';
                    h += (p === 0 && this.tipMsg) ? this.tipHtml() : '';
                    h += '</div>';
                    if (this.grammar.timeCols) {
                        h += this.timeBlock(p);
                    }
                }

                h += '</div>';
                return h;
            },

            headHtml: function (p) {
                var v = this.views[p], kind = this.grammar.type, l = this.lang;
                var title, navs;

                var btn = function (act, cls, text) {
                    return '<span class="mel-datepicker-nav ' + cls + '" data-act="' + act + '">' + text + '</span>';
                };

                if (kind === 'quarter') {
                    title = '<span class="mel-datepicker-title">' + l.yearTitle(v.year) + '</span>';
                    navs = btn('prev', 'is-prev', '‹') + btn('next', 'is-next', '›');
                } else if (kind === 'year' || v.mode === 'year') {
                    var start = Math.floor(v.year / 12) * 12;
                    title = '<span class="mel-datepicker-title">' + l.yearTitle(start) + ' - ' + l.yearTitle(start + 11) + '</span>';
                    navs = btn('prev', 'is-prev', '‹') + btn('next', 'is-next', '›');
                } else if (kind === 'month' || v.mode === 'month') {
                    title = '<span class="mel-datepicker-title">' + l.yearTitle(v.year) + '</span>';
                    navs = btn('prev', 'is-prev', '‹') + btn('next', 'is-next', '›');
                } else {
                    title = '<span class="mel-datepicker-title">' +
                        '<span class="mel-datepicker-title-btn" data-act="title-year">' + l.yearTitle(v.year) + '</span>' +
                        '<span class="mel-datepicker-title-btn" data-act="title-month">' +
                        l.monthNames[v.month - 1] + '</span></span>';
                    navs =
                        btn('prev-year', 'is-prev-year', '«') +
                        btn('prev-month', 'is-prev-month', '‹') +
                        btn('next-month', 'is-next-month', '›') +
                        btn('next-year', 'is-next-year', '»');
                }

                return '<div class="mel-datepicker-head" style="background-color:' + this.color.main + '">' +
                    navs + title + '</div>';
            },

            weeksHtml: function () {
                var l = this.lang;
                var h = '<table class="mel-datepicker-weeks"><tbody><tr>';
                for (var i = 0; i < 7; i++) {
                    h += '<td class="mel-datepicker-week' + (i === 0 || i === 6 ? ' is-weekend' : '') + '">' + l.week[i] + '</td>';
                }
                h += '</tr></tbody></table>';
                return h;
            },

            cellsHtml: function (p) {
                var v = this.views[p];
                var first = new Date(v.year, v.month - 1, 1, 12, 0, 0);
                var lead = first.getDay();
                var start = new Date(v.year, v.month - 1, 1 - lead, 12, 0, 0);

                var h = '', r, c, d;
                for (r = 0; r < 6; r++) {
                    h += '<tr>';
                    for (c = 0; c < 7; c++) {
                        d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + r * 7 + c, 12, 0, 0);
                        h += this.cellHtml(d, v);
                    }
                    h += '</tr>';
                }
                return h;
            },

            /** 节假日 / 调休判定：返回 {text, workday}；没有就返回 null */
            holidayOf: function (d, lun) {
                var key = ymd(d);
                var i;

                if (this.workdayList && isArray(this.workdayList)) {
                    for (i = 0; i < this.workdayList.length; i++) {
                        if (this.workdayList[i] === key) {
                            return { text: this.lang.workdayTag || '班', workday: true };
                        }
                    }
                }
                if (this.holidayMap && this.holidayMap[key]) {
                    return { text: '' + this.holidayMap[key] };
                }
                if (!this.opts.holiday) return null;

                var h = this.lang.holidays || {};
                var m = d.getMonth() + 1, dd = d.getDate();
                if (m === 1 && dd === 1) return { text: h.newYear || '元旦' };
                if (m === 5 && dd === 1) return { text: h.labor || '劳动节' };
                if (m === 10 && dd <= 3) return { text: h.national || '国庆节' };

                if (!lun) {
                    try { lun = Lunar.get(d.getFullYear(), m, dd, this.ganzhiOpt()); } catch (e) { lun = null; }
                }
                if (!lun) return null;
                if (lun.term === '清明') return { text: h.qingming || '清明节' };
                if (!lun.isLeap && lun.lunarMonth === 1 && lun.lunarDay <= 3) return { text: h.spring || '春节' };
                if (!lun.isLeap && lun.lunarMonth === 5 && lun.lunarDay === 5) return { text: h.dragon || '端午节' };
                if (!lun.isLeap && lun.lunarMonth === 8 && lun.lunarDay === 15) return { text: h.midAutumn || '中秋节' };
                return null;
            },

            cellHtml: function (d, v) {
                var ds = ymd(d);
                var other = (d.getMonth() + 1 !== v.month || d.getFullYear() !== v.year);
                var disabled = this.isDisabled(d);
                var cls = 'mel-datepicker-cell';
                var style = '';
                var numStyle = '';

                if (other) cls += ' is-other';
                if (d.getDay() === 0 || d.getDay() === 6) cls += ' is-weekend';
                if (ds === this.todayStr) cls += ' is-today';
                if (disabled) cls += ' is-disabled';

                var state = this.cellState(d);
                if (state === 1) {
                    cls += ' is-selected';
                    style = 'background-color:' + this.color.main + ';color:#fff;';
                } else if (state === 2) {
                    cls += ' is-in-range';
                    style = 'background-color:' + this.color.light + ';';
                }

                if (ds === this.todayStr && state !== 1) numStyle = 'color:' + this.color.main + ';';

                var inner = '<span class="mel-datepicker-num"' + (numStyle ? ' style="' + numStyle + '"' : '') + '>' +
                    d.getDate() + '</span>';

                var lun = null, holi = null, txt = '';
                if (this.opts.festival || this.holidayOn) {
                    lun = Lunar.get(d.getFullYear(), d.getMonth() + 1, d.getDate(), this.ganzhiOpt());
                }
                if (this.holidayOn) holi = this.holidayOf(d, lun);

                if (holi && holi.text) txt = holi.text;
                else if (this.opts.festival && lun && lun.cellText) txt = lun.cellText;

                if (txt) {
                    var lcls = 'mel-datepicker-lunar';
                    if (holi) lcls += holi.workday ? ' is-workday' : ' is-holiday';
                    inner += '<span class="' + lcls + '"' +
                        (state === 1 ? ' style="color:#fff;"' : '') + '>' + txt + '</span>';
                }

                return '<td class="' + cls + '"' +
                    (style ? ' style="' + style + '"' : '') +
                    ' data-act="day" data-date="' + ds + '">' + inner + '</td>';
            },

            /** 0 普通 / 1 选中（范围端点）/ 2 区间内 */
            cellState: function (d) {
                var n = dayNum(d);
                var s0 = this.sel[0], s1 = this.sel[1];

                if (this.grammar.type === 'week') {
                    var ws = this.opts.weekStart === 0 ? 0 : 1;
                    var k = weekStartOf(d, ws).getTime();
                    if (s0 && weekStartOf(s0, ws).getTime() === k) return 1;
                    if (this.range) {
                        if (s1 && weekStartOf(s1, ws).getTime() === k) return 1;
                        if (s0 && s1 && k > weekStartOf(s0, ws).getTime() && k < weekStartOf(s1, ws).getTime()) return 2;
                    }
                    return 0;
                }

                if (!this.range) {
                    return (s0 && dayNum(s0) === n) ? 1 : 0;
                }
                if (s0 && dayNum(s0) === n) return 1;
                if (s1 && dayNum(s1) === n) return 1;
                if (s0 && s1 && n > dayNum(s0) && n < dayNum(s1)) return 2;
                return 0;
            },

            /** 周选择：左侧周号列 + 7 天，点任一天选中整周 */
            weekTableHtml: function (p) {
                var v = this.views[p], l = this.lang;
                var start = this.opts.weekStart === 0 ? 0 : 1;
                var first = new Date(v.year, v.month - 1, 1, 12, 0, 0);
                var lead = start === 0 ? first.getDay() : ((first.getDay() + 6) % 7);
                var cell0 = new Date(v.year, v.month - 1, 1 - lead, 12, 0, 0);

                var h = '<table class="mel-datepicker-weeks is-week"><tbody><tr>';
                h += '<td class="mel-datepicker-wnum">' + (l.weekNo || '周') + '</td>';
                for (var i = 0; i < 7; i++) {
                    var wi = (start + i) % 7;
                    h += '<td class="mel-datepicker-week' + (wi === 0 || wi === 6 ? ' is-weekend' : '') + '">' +
                        l.week[wi] + '</td>';
                }
                h += '</tr></tbody></table>';

                h += '<table class="mel-datepicker-cells is-week"><tbody>';
                for (var r = 0; r < 6; r++) {
                    var rowStart = new Date(cell0.getFullYear(), cell0.getMonth(), cell0.getDate() + r * 7, 12, 0, 0);
                    var wn = isoWeek(rowStart);
                    h += '<tr><td class="mel-datepicker-wnum" data-act="day" data-date="' + ymd(rowStart) + '">' +
                        pad2(wn) + '</td>';
                    for (var c = 0; c < 7; c++) {
                        var d = new Date(rowStart.getFullYear(), rowStart.getMonth(), rowStart.getDate() + c, 12, 0, 0);
                        h += this.cellHtml(d, v);
                    }
                    h += '</tr>';
                }
                h += '</tbody></table>';
                return h;
            },

            /** 季度选择：Q1~Q4 四块 */
            quarterGridHtml: function (p) {
                var v = this.views[p], l = this.lang;
                var sel = (this.range && p === 1 && this.sel[1]) ? this.sel[1] : this.sel[0];
                var selY = sel ? sel.getFullYear() : null;
                var selQ = sel ? (Math.floor(sel.getMonth() / 3) + 1) : null;
                var h = '<table class="mel-datepicker-grid is-quarter"><tbody><tr>';

                for (var i = 1; i <= 4; i++) {
                    var on = (selY === v.year && selQ === i);
                    h += '<td class="mel-datepicker-grid-cell is-quarter-cell' + (on ? ' is-selected' : '') + '"' +
                        (on ? ' style="background-color:' + this.color.main + ';color:#fff;"' : '') +
                        ' data-act="pick-quarter" data-q="' + i + '">' +
                        '<span class="mel-datepicker-q">Q' + i + '</span>' +
                        '<span class="mel-datepicker-q-range">' + (i * 3 - 2) + '-' + (i * 3) + (l.month || '月') + '</span>' +
                        '</td>';
                }
                h += '</tr></tbody></table>';
                return h;
            },

            yearGridHtml: function (p) {
                var v = this.views[p];
                var l = this.lang;
                var start = Math.floor(v.year / 12) * 12;
                var selCell = (this.range && p === 1 && this.sel[1]) ? this.sel[1] : this.sel[0];
                var selYear = selCell ? selCell.getFullYear() : null;
                var h = '<table class="mel-datepicker-grid"><tbody>';

                for (var r = 0; r < 3; r++) {
                    h += '<tr>';
                    for (var c = 0; c < 4; c++) {
                        var y = start + r * 4 + c;
                        var on = (y === selYear);
                        h += '<td class="mel-datepicker-grid-cell' + (on ? ' is-selected' : '') + '"' +
                            (on ? ' style="background-color:' + this.color.main + ';color:#fff;"' : '') +
                            ' data-act="pick-year" data-y="' + y + '">' + y + (l.year || '') + '</td>';
                    }
                    h += '</tr>';
                }
                h += '</tbody></table>';
                return h;
            },

            monthGridHtml: function (p) {
                var v = this.views[p];
                var l = this.lang;
                // 范围模式：左面板标起点、右面板标终点，不能两个都标起点
                var sel = (this.range && p === 1 && this.sel[1]) ? this.sel[1] : this.sel[0];
                var selY = sel ? sel.getFullYear() : null;
                var selM = sel ? sel.getMonth() + 1 : null;
                var h = '<table class="mel-datepicker-grid"><tbody>';

                for (var r = 0; r < 3; r++) {
                    h += '<tr>';
                    for (var c = 0; c < 4; c++) {
                        var m = r * 4 + c + 1;
                        var on = (selY === v.year && selM === m);
                        h += '<td class="mel-datepicker-grid-cell' + (on ? ' is-selected' : '') + '"' +
                            (on ? ' style="background-color:' + this.color.main + ';color:#fff;"' : '') +
                            ' data-act="pick-month" data-m="' + m + '">' + l.monthNames[m - 1] + '</td>';
                    }
                    h += '</tr>';
                }
                h += '</tbody></table>';
                return h;
            },

            /** 单面板范围（doubleCalendar:false / 小屏自动单面板）：一套时间列 + 开始/结束切片 */
            timeBlock: function () {
                if (this.range && this.paneCount === 1 && this.grammar.type !== 'time') {
                    return this.timeSliceHtml();
                }
                return this.timeHtml(arguments[0]);
            },

            /** 切片上的时间预览：hh:mm(:ss)，跟着 format 里的秒位走 */
            timeLabelOf: function (s) {
                var t = this.times[s];
                if (!t) return '--:--';
                var str = pad2(t.hour) + ':' + pad2(t.minute);
                var cols = this.grammar.timeCols || {};
                if (cols.second) str += ':' + pad2(t.second);
                return str;
            },

            timeSliceHtml: function () {
                var l = this.lang;
                var side = this.timeSide === 1 ? 1 : 0;
                var cols = this.grammar.timeCols || { hour: true, minute: true, second: true };
                var t = this.times[side] || { hour: 0, minute: 0, second: 0 };

                var h = '<div class="mel-datepicker-time is-slice" data-pane="' + side + '">';
                h += '<div class="mel-datepicker-timeseg">';
                for (var s = 0; s < 2; s++) {
                    var on = s === side;
                    h += '<span class="mel-datepicker-timeseg-item' + (on ? ' is-on' : '') +
                        '" data-act="timeside" data-side="' + s + '"' +
                        (on ? ' style="background-color:' + this.color.main + ';border-color:' + this.color.main + '"' : '') +
                        '>' + (s === 0 ? l.start : l.end) + '<i>' + this.timeLabelOf(s) + '</i></span>';
                }
                h += '</div>';

                h += '<table class="mel-datepicker-time-table"><tbody><tr>';
                if (cols.hour) h += this.timeColHtml(side, 'hour', 24, t.hour, l.times[0]);
                if (cols.minute) h += this.timeColHtml(side, 'minute', 60, t.minute, l.times[1]);
                if (cols.second) h += this.timeColHtml(side, 'second', 60, t.second, l.times[2]);
                h += '</tr></tbody></table></div>';
                return h;
            },

            /** 切到另一端：记住上一端的滚动位置，切回时还原 */
            setTimeSide: function (s) {
                s = s === 1 ? 1 : 0;
                if (s === this.timeSide) return;
                this.saveTimeScroll();
                this.timeSide = s;
                this.render();
                this.restoreTimeSideScroll();
            },

            saveTimeScroll: function () {
                if (!this.panel || !this.timeScrollMem) return;
                var mem = this.timeScrollMem[this.timeSide] || (this.timeScrollMem[this.timeSide] = {});
                var cols = this.panel.getElementsByTagName('ul');
                for (var i = 0; i < cols.length; i++) {
                    if (!hasClass(cols[i], 'mel-datepicker-time-col')) continue;
                    if (cols[i].getAttribute('data-pane') !== '' + this.timeSide) continue;
                    mem[cols[i].getAttribute('data-u')] = cols[i].scrollTop;
                }
            },

            restoreTimeSideScroll: function () {
                if (!this.panel || !this.timeScrollMem) return;
                var mem = this.timeScrollMem[this.timeSide] || {};
                var cols = this.panel.getElementsByTagName('ul'), hit = 0;
                for (var i = 0; i < cols.length; i++) {
                    if (!hasClass(cols[i], 'mel-datepicker-time-col')) continue;
                    var u = cols[i].getAttribute('data-u');
                    if (mem[u] != null) { cols[i].scrollTop = mem[u]; hit++; }
                }
                if (!hit) this.scrollTimes();
            },

            /** 该端日期还没选：不拿别的日期去过滤它的 disabledTime */
            timeLoose: function (p) {
                return this.range && this.paneCount === 1 && this.grammar.type !== 'time' &&
                    p === 1 && !this.sel[1];
            },

            timeHtml: function (p) {
                var cols = this.grammar.timeCols || { hour: true, minute: true, second: true };
                var l = this.lang;
                var t = this.times[p] || { hour: 0, minute: 0, second: 0 };
                var h = '<div class="mel-datepicker-time" data-pane="' + p + '">';

                if (this.range) {
                    h += '<div class="mel-datepicker-time-title">' +
                        (p === 0 ? l.start : l.end) + '</div>';
                }

                h += '<table class="mel-datepicker-time-table"><tbody><tr>';

                if (cols.hour) h += this.timeColHtml(p, 'hour', 24, t.hour, l.times[0]);
                if (cols.minute) h += this.timeColHtml(p, 'minute', 60, t.minute, l.times[1]);
                if (cols.second) h += this.timeColHtml(p, 'second', 60, t.second, l.times[2]);

                h += '</tr></tbody></table></div>';
                return h;
            },

            timeColHtml: function (p, unit, count, active, label) {
                var h = '<td class="mel-datepicker-time-cell">' +
                    '<div class="mel-datepicker-time-label">' + (label || '') + '</div>' +
                    '<ul class="mel-datepicker-time-col" data-u="' + unit + '" data-pane="' + p + '">';

                // 分钟列支持步长（15 分钟一档等）；小时/秒仍是逐项
                var step = (unit === 'minute') ? this.minuteStep : 1;
                if (step < 1) step = 1;

                // 步长分钟列：当前值可能不在 00/15/30/45 里（如 12:17），
                // 补一项进去，否则整列没有选中项，看着像「没选上」
                var list = [];
                for (var i = 0; i < count; i += step) list.push(i);
                if (active >= 0 && active < count && list.indexOf(active) < 0) {
                    list.push(active);
                    list.sort(function (a, b) { return a - b; });
                }

                for (var k = 0; k < list.length; k++) {
                    var v = list[k];
                    var off = this.isTimeDisabled(p, unit, v);
                    var cls = 'mel-datepicker-time-item';
                    if (v === active) cls += ' is-active';
                    if (off) cls += ' is-disabled';
                    var style = v === active ? ' style="background-color:' + this.color.main + ';color:#fff;"' : '';
                    // data-u 必须挂在每一项上：点击命中的是 li，不是外层 ul
                    h += '<li class="' + cls + '"' + style + (off ? '' : ' data-act="time"') + ' data-u="' + unit +
                        '" data-v="' + v + '">' + pad2(v) + '</li>';
                }

                h += '</ul></td>';
                return h;
            },

            /* ---------- 时间的整点校验 / 自动吸附 ---------- */

            /** 该端点当前参照的日期（范围终点还没选时退回起点） */
            timeDay: function (p) {
                // 单面板范围时只有一个 view，p=1 没有自己的面板，退回 pane 0
                var view = this.views[p] || this.views[0] || null;
                if (!view) {
                    var now = new Date();
                    view = { year: now.getFullYear(), month: now.getMonth() + 1 };
                }
                return this.sel[p] || this.sel[0] || dateOf(view.year, view.month, 1);
            },

            /** disabledTime 返回的三列，按 端点+日期 缓存，别在吸附循环里反复调用户函数 */
            disabledList: function (p, day, unit) {
                // 单面板范围：结束端还没选日期，禁用规则无参照，先不过滤
                if (this.timeLoose(p)) return [];
                var cache = this._disCache || (this._disCache = {});
                var key = p + '|' + day.getFullYear() + '-' + (day.getMonth() + 1) + '-' + day.getDate();

                if (!cache[key]) {
                    var r = null;
                    if (isFn(this.opts.disabledTime)) {
                        try { r = this.opts.disabledTime(day, p); } catch (e) { r = null; }
                    }
                    var out = { hour: [], minute: [], second: [] };
                    if (r) {
                        if (isArray(r.hour)) out.hour = r.hour;
                        if (isArray(r.minute)) out.minute = r.minute;
                        if (isArray(r.second)) out.second = r.second;
                    }
                    cache[key] = out;
                }
                return cache[key][unit] || [];
            },

            hourOff: function (p, day, v) {
                if (this.disabledList(p, day, 'hour').indexOf(v) > -1) return true;
                if (this.grammar.type === 'time') {
                    if (this.minTime && v < this.minTime.hour) return true;
                    if (this.maxTime && v > this.maxTime.hour) return true;
                }
                return false;
            },

            minuteOff: function (p, day, h, m) {
                if (this.disabledList(p, day, 'minute').indexOf(m) > -1) return true;
                if (this.timeFrom != null && this.timeTo != null) {
                    var total = h * 60 + m;
                    if (total < this.timeFrom || total > this.timeTo) return true;
                }
                if (this.grammar.type === 'time') {
                    var sec = h * 3600 + m * 60;
                    if (this.minTime && sec < this.minTime.hour * 3600 + this.minTime.minute * 60) return true;
                    if (this.maxTime && sec > this.maxTime.hour * 3600 + this.maxTime.minute * 60) return true;
                }
                return false;
            },

            secondOff: function (p, day, h, m, v) {
                if (this.disabledList(p, day, 'second').indexOf(v) > -1) return true;
                if (this.grammar.type === 'time') {
                    var sec = h * 3600 + m * 60 + v;
                    if (this.minTime) {
                        var mn = this.minTime.hour * 3600 + this.minTime.minute * 60 + this.minTime.second;
                        if (sec < mn) return true;
                    }
                    if (this.maxTime) {
                        var mx = this.maxTime.hour * 3600 + this.maxTime.minute * 60 + this.maxTime.second;
                        if (sec > mx) return true;
                    }
                }
                return false;
            },

            /** 时、分、秒一起判，任何一位落在禁用集合里就算整点非法 */
            timeOff: function (p, day, t) {
                if (!t) return true;
                if (this.hourOff(p, day, t.hour)) return true;
                if (this.minuteOff(p, day, t.hour, t.minute)) return true;
                if (this.secondOff(p, day, t.hour, t.minute, t.second)) return true;
                return false;
            },

            /** 找离当前值最近的合法时刻；整天都禁掉返回 null */
            nearestTime: function (p, day, t) {
                var best = null, bd = 1e9;
                var base = t.hour * 3600 + t.minute * 60 + t.second;

                for (var h = 0; h < 24; h++) {
                    if (this.hourOff(p, day, h)) continue;
                    for (var m = 0; m < 60; m++) {
                        if (this.minuteOff(p, day, h, m)) continue;

                        var sb = t.second, sbd = 999;
                        for (var s2 = 0; s2 < 60; s2++) {
                            if (this.secondOff(p, day, h, m, s2)) continue;
                            var sd = Math.abs(s2 - t.second);
                            if (sd < sbd) { sbd = sd; sb = s2; }
                        }
                        if (sbd === 999) continue;

                        var dist = Math.abs(h * 3600 + m * 60 + sb - base);
                        if (dist < bd) { bd = dist; best = { hour: h, minute: m, second: sb }; }
                    }
                }
                return best;
            },

            /** 打开 / 换日期 / 提交前都跑一遍：非法就吸附到最近合法时刻 */
            sanitizeTimes: function (silent) {
                if (!this.grammar.timeCols || !this.times || !this.times.length) return null;

                var n = this.range ? 2 : 1;
                var fixed = null, fixedSide = '', dead = false;

                for (var p = 0; p < n; p++) {
                    var t = this.times[p];
                    if (!t) continue;
                    var day = this.timeDay(p);
                    if (!this.timeOff(p, day, t)) continue;

                    var nb = this.nearestTime(p, day, t);
                    if (!nb) { dead = true; continue; }

                    t.hour = nb.hour;
                    t.minute = nb.minute;
                    t.second = nb.second;
                    fixed = pad2(nb.hour) + ':' + pad2(nb.minute);
                    fixedSide = (this.range && this.paneCount === 1) ? (p === 0 ? this.lang.start : this.lang.end) : '';
                    this.timeAdjusted = true;
                }

                this.timeDead = dead;
                if (fixed && !silent) {
                    this.showBubble(fixedSide ? this.lang.timeFixedSide(fixedSide, fixed) : this.lang.timeFixed(fixed));
                }
                return fixed;
            },

            /** 这一档时间是否不可选（时段限制 / disabledTime） */
            isTimeDisabled: function (p, unit, v) {
                var view = this.views[p] || this.views[0];
                if (!view) {
                    var nv = new Date();
                    view = { year: nv.getFullYear(), month: nv.getMonth() + 1 };
                }
                var day = this.sel[p] || this.sel[0] || dateOf(view.year, view.month, 1);
                var t = this.times[p] || { hour: 0, minute: 0, second: 0 };

                // 每天固定可选时段，如 ['09:00','18:00']
                if (this.timeFrom != null && this.timeTo != null) {
                    var total;
                    if (unit === 'hour') {
                        // 整点都在窗口外才禁，跨窗口边界的那个小时保持可选
                        if (v * 60 > this.timeTo) return true;
                        if ((v + 1) * 60 - 1 < this.timeFrom) return true;
                    } else if (unit === 'minute') {
                        total = t.hour * 60 + v;
                        if (total < this.timeFrom || total > this.timeTo) return true;
                    }
                }

                // 纯时间面板的 minTime / maxTime
                if (this.grammar.type === 'time') {
                    if (unit === 'hour') {
                        if (this.minTime && v < this.minTime.hour) return true;
                        if (this.maxTime && v > this.maxTime.hour) return true;
                    } else if (unit === 'minute' && this.minTime && t.hour === this.minTime.hour) {
                        if (v < this.minTime.minute) return true;
                    } else if (unit === 'minute' && this.maxTime && t.hour === this.maxTime.hour) {
                        if (v > this.maxTime.minute) return true;
                    } else if (unit === 'second' && this.minTime &&
                        t.hour === this.minTime.hour && t.minute === this.minTime.minute) {
                        if (v < this.minTime.second) return true;
                    } else if (unit === 'second' && this.maxTime &&
                        t.hour === this.maxTime.hour && t.minute === this.maxTime.minute) {
                        if (v > this.maxTime.second) return true;
                    }
                }

                if (isFn(this.opts.disabledTime) && !this.timeLoose(p)) {
                    var r = null;
                    try { r = this.opts.disabledTime(day, p); } catch (e) { r = null; }
                    if (r) {
                        var list = r[unit];
                        if (isArray(list) && list.indexOf(v) > -1) return true;
                    }
                }
                return false;
            },

            footerHtml: function () {
                if (this.inline) return '';

                var l = this.lang, o = this.opts;
                var h = '<div class="mel-datepicker-footer">';

                h += '<div class="mel-datepicker-foot-value">' + this.footValueText() + '</div>';
                h += '<div class="mel-datepicker-foot-right">';

                if (o.showClear) h += '<span class="mel-datepicker-btn is-plain" data-act="clear">' + l.clear + '</span>';
                if (o.showToday) h += '<span class="mel-datepicker-btn is-plain" data-act="today">' + l.today + '</span>';

                if (o.showConfirm) {
                    h += '<span class="mel-datepicker-btn is-primary" data-act="ok" style="background-color:' +
                        this.color.main + ';border-color:' + this.color.main + '">' + l.ok + '</span>';
                }

                h += '</div></div>';
                return h;
            },

            /** 底栏左侧的已选值文字（没有选中就是空白，不占视觉噪音） */
            footValueText: function () {
                var a = this.sel[0], b = this.sel[1];
                var da = a ? this.applyTime(a, this.times[0]) : null;
                var db = b ? this.applyTime(b, this.times[1]) : null;

                if (this.displayer.on) return this.displayTextOf(da, db);

                var sa = da ? formatDate(da, this.opts.format) : '';
                var sb = db ? formatDate(db, this.opts.format) : '';
                if (this.range) {
                    if (!sa && !sb) return '';
                    return sa + ' ~ ' + sb;
                }
                return sa;
            },

            /* ---------- 网格内气泡提示 ---------- */

            tipHtml: function () {
                return '<div class="mel-datepicker-bubble">' + escapeHtml(this.tipMsg) + '</div>';
            },

            /** 弹提示：不写值、不关闭，等用户补齐或改选 */
            showBubble: function (msg) {
                this.tipMsg = msg;
                this.render();
            },

            placeBubble: function () {
                if (!this.panel || !this.tipMsg) return;
                var b = null;
                try { b = this.panel.querySelector('.mel-datepicker-bubble'); } catch (e) { b = null; }
                if (!b) return;

                var w = b.offsetWidth, hh = b.offsetHeight;
                b.style.marginLeft = Math.round(-w / 2) + 'px';
                b.style.marginTop = Math.round(-hh / 2) + 'px';
            },

            /* ---------- 滚动保留 ---------- */

            captureScroll: function () {
                var out = [];
                if (!this.panel) return out;
                var cols = this.panel.getElementsByTagName('ul');
                for (var i = 0; i < cols.length; i++) {
                    if (hasClass(cols[i], 'mel-datepicker-time-col')) {
                        out.push({
                            pane: cols[i].getAttribute('data-pane'),
                            unit: cols[i].getAttribute('data-u'),
                            top: cols[i].scrollTop
                        });
                    }
                }
                return out;
            },

            /** 面板重绘后按 data-pane/data-u 找回归属列，恢复滚动位置；没有记录就滚到选中项 */
            restoreScroll: function (list) {
                if (!this.panel) return;
                var cols = this.panel.getElementsByTagName('ul');
                var used = 0;

                for (var i = 0; i < cols.length; i++) {
                    if (!hasClass(cols[i], 'mel-datepicker-time-col')) continue;
                    var pane = cols[i].getAttribute('data-pane');
                    var unit = cols[i].getAttribute('data-u');
                    var hit = null;

                    for (var j = 0; j < list.length; j++) {
                        if (list[j].pane === pane && list[j].unit === unit) { hit = list[j]; break; }
                    }
                    if (hit) {
                        cols[i].scrollTop = hit.top;
                        used++;
                    }
                }

                if (!used) this.scrollTimes();
            },

            scrollTimes: function () {
                if (!this.panel) return;
                var cols = this.panel.getElementsByTagName('ul');
                for (var i = 0; i < cols.length; i++) {
                    if (!hasClass(cols[i], 'mel-datepicker-time-col')) continue;
                    var act = null;
                    for (var j = 0; j < cols[i].childNodes.length; j++) {
                        var n = cols[i].childNodes[j];
                        if (n.nodeType === 1 && hasClass(n, 'is-active')) { act = n; break; }
                    }
                    if (act) this.alignCol(cols[i], act, true);
                }
            },

            /**
             * 时间列滚动对齐。
             * center=true（打开面板时）把选中项摆到列中间；
             * center=false（用户点某一项时）只在它被滚出视野才动，且走最小位移——
             * 以前每次都强制居中，点一下整列就跳，看起来像“数字自己跑了”。
             */
            alignCol: function (col, act, center) {
                if (!col || !act) return;
                var rowH = act.offsetHeight || 24;
                var view = col.clientHeight;
                var top = col.scrollTop;
                var max = (col.scrollHeight || 0) - view;
                var target;

                if (center) {
                    var rows = Math.floor(view / rowH);
                    if (rows < 1) rows = 1;
                    var idx = Math.round(act.offsetTop / rowH);
                    target = (idx - Math.floor(rows / 2)) * rowH;
                } else {
                    var itemTop = act.offsetTop;
                    var itemBottom = itemTop + rowH;
                    if (itemTop < top) {
                        target = itemTop;
                    } else if (itemBottom > top + view) {
                        target = itemBottom - view;
                    } else {
                        return;             // 完整可见就不动
                    }
                    target = Math.round(target / rowH) * rowH;
                }

                if (target < 0) target = 0;
                if (max > 0 && target > max) target = max;

                if (target !== col.scrollTop) col.scrollTop = target;
            },

            /* ---------- 定位 ---------- */

            position: function () {
                if (!this.panel || !this.curEl || this.inline) return;
                if (this.opts.fixed || this.autoFixed) return;   // 固定底部由 CSS 定位

                var panel = this.panel;
                var rect = this.curEl.getBoundingClientRect();
                var st = scrollTop(), sl = scrollLeft();
                var vw = viewW(), vh = viewH();

                var pw = panel.offsetWidth;
                var ph = panel.offsetHeight;

                var gap = 4;
                var left = rect.left + sl;
                var top = rect.bottom + st + gap;

                // 水平夹紧
                var maxLeft = sl + vw - pw - 8;
                if (left > maxLeft) left = maxLeft;
                var minLeft = sl + 8;
                if (left < minLeft) left = minLeft;

                // 垂直翻转：优先下方，下方放不下且上方更宽裕时翻到上方（底边贴输入框上边框）
                var below = vh - rect.bottom - 8;
                var above = rect.top - 8;
                if (ph > below && above > below) {
                    top = rect.top + st - ph - gap;
                }

                var bottomLimit = st + vh - 8;
                if (top + ph > bottomLimit) {
                    var avail = vh - 16;
                    panel.style.maxHeight = Math.max(200, avail) + 'px';
                    panel.style.overflowY = 'auto';
                    top = st + 8;
                } else {
                    panel.style.maxHeight = '';
                    panel.style.overflowY = '';
                }

                if (top < st + 8) top = st + 8;

                panel.style.left = Math.round(left) + 'px';
                panel.style.top = Math.round(top) + 'px';
            },

            /* ---------- 交互 ---------- */

            handle: function (node) {
                var act = node.getAttribute('data-act');
                var p = paneOf(node, this.panel);

                switch (act) {
                    case 'prev-year': this.shift(p, 0, -1); break;
                    case 'next-year': this.shift(p, 0, 1); break;
                    case 'prev-month': this.shift(p, -1, 0); break;
                    case 'next-month': this.shift(p, 1, 0); break;
                    case 'prev': this.shiftGrid(p, -1); break;
                    case 'next': this.shiftGrid(p, 1); break;
                    case 'title-year': this.setMode(p, 'year'); break;
                    case 'title-month': this.setMode(p, 'month'); break;
                    case 'pick-year': this.pickYear(p, parseInt(node.getAttribute('data-y'), 10)); break;
                    case 'pick-month': this.pickMonth(p, parseInt(node.getAttribute('data-m'), 10)); break;
                    case 'pick-quarter': this.pickQuarter(p, parseInt(node.getAttribute('data-q'), 10)); break;
                    case 'day': this.pickDay(p, node.getAttribute('data-date')); break;
                    case 'time': this.pickTime(this.colSide(node, p), node.getAttribute('data-u'), parseInt(node.getAttribute('data-v'), 10)); break;
                    case 'timeside': this.setTimeSide(parseInt(node.getAttribute('data-side'), 10)); break;
                    case 'clear': this.clearValue(); break;
                    case 'today': this.pickToday(); break;
                    case 'ok': this.commit(); break;
                    case 'shortcut': this.pickShortcut(parseInt(node.getAttribute('data-idx'), 10)); break;
                }
            },

            /** 时间条目实际归属哪一端：单面板范围下只能从所在列读 data-pane，不能靠外层面板 */
            colSide: function (node, p) {
                var n = node;
                while (n && n !== this.panel) {
                    if (n.tagName === 'UL' && hasClass(n, 'mel-datepicker-time-col')) {
                        var v = parseInt(n.getAttribute('data-pane'), 10);
                        if (!isNaN(v)) return v;
                        break;
                    }
                    n = n.parentNode;
                }
                return p;
            },

            shift: function (p, dm, dy) {
                var v = this.views[p];

                if (this.grammar.type === 'year' || v.mode === 'year') {
                    v.year += (dy || (dm > 0 ? 12 : -12));
                } else if (this.grammar.type === 'month' || v.mode === 'month') {
                    v.year += (dm > 0 ? 1 : -1);
                } else {
                    if (dm) {
                        var ym = shiftMonth(v.year, v.month, dm);
                        v.year = ym.year; v.month = ym.month;
                    }
                    if (dy) v.year += dy;
                }

                if (this.range) this.keepPaneOrder(p);
                this.render();
                this.emitToggle();
            },

            shiftGrid: function (p, dir) {
                var v = this.views[p];
                if (this.grammar.type === 'quarter') {
                    v.year += dir;
                } else if (this.grammar.type === 'year' || v.mode === 'year') {
                    v.year += dir * 12;
                } else {
                    v.year += dir;
                }
                this.render();
                this.emitToggle();
            },

            /** 双面板：保证左面板始终早于右面板 */
            keepPaneOrder: function (moved) {
                if (this.paneCount < 2) return;
                var a = this.views[0], b = this.views[1];
                var an = a.year * 12 + a.month;
                var bn = b.year * 12 + b.month;
                if (an > bn) {
                    if (moved === 0) {
                        b.year = a.year; b.month = a.month;
                    } else {
                        a.year = b.year; a.month = b.month;
                    }
                }
            },

            setMode: function (p, mode) {
                var v = this.views[p];
                v.mode = mode;
                this.render();
                this.emitToggle();
            },

            pickYear: function (p, y) {
                if (isNaN(y)) return;
                var v = this.views[p];
                v.year = y;

                if (this.grammar.type === 'year') {
                    this.tipMsg = null;
                    this.applyPick(dateOf(y, 1, 1));
                    this.afterPick();
                    return;
                }
                v.mode = 'day';
                this.render();
                this.emitToggle();
            },

            pickMonth: function (p, m) {
                if (isNaN(m)) return;
                var v = this.views[p];
                v.month = m;

                if (this.grammar.type === 'month') {
                    this.tipMsg = null;
                    this.applyPick(dateOf(v.year, m, 1));
                    this.afterPick();
                    return;
                }
                v.mode = 'day';
                this.render();
                this.emitToggle();
            },

            pickQuarter: function (p, q) {
                if (isNaN(q) || q < 1 || q > 4) return;
                var v = this.views[p];
                this.tipMsg = null;
                this.applyPick(dateOf(v.year, (q - 1) * 3 + 1, 1));
                this.afterPick();
            },

            pickDay: function (p, ds) {
                var d = parseFlexible(ds);
                if (!d) return;
                if (this.isDisabled(d)) return;

                this.tipMsg = null;     // 重新选日期，气泡立刻消失
                var v = this.views[p];

                // 周选择：点周内任意一天都按整周处理，存的是这周的第一天（终点存最后一天）
                var isWeek = this.grammar.type === 'week';
                if (isWeek) {
                    var wsStart = this.opts.weekStart === 0 ? 0 : 1;
                    var wk = weekStartOf(d, wsStart);
                    if (this.range && this.sel[0] && !this.sel[1]) {
                        d = copyDate(wk);
                        d.setDate(d.getDate() + 6);       // 第二下点的是终点：取这周最后一天
                    } else {
                        d = wk;
                    }
                }

                this.applyPick(d);

                // 范围周：两端都归到「周起点 / 周末」，避免出现 23 号 ~ 25 号这种半周
                if (isWeek && this.range && this.sel[1]) {
                    var wsa = this.opts.weekStart === 0 ? 0 : 1;
                    var a0 = weekStartOf(this.sel[0], wsa);
                    var b0 = weekStartOf(this.sel[1], wsa);
                    b0.setDate(b0.getDate() + 6);
                    this.sel[0] = a0;
                    this.sel[1] = b0;
                }

                // 右面板选完后，若等于起点，重复点击视为重选
                if (this.range && this.sel[0] && this.sel[1] &&
                    dayNum(this.sel[0]) === dayNum(this.sel[1]) && p === 0) {
                    this.sel[1] = null;
                }

                if (d.getMonth() + 1 !== v.month || d.getFullYear() !== v.year) {
                    v.year = d.getFullYear();
                    v.month = d.getMonth() + 1;
                }

                if (this.range && p === 1) {
                    // 从右面板起始选择时，把左面板退到上一个月，保持「左早右晚」
                    if (!this.sel[1]) {
                        this.views[0] = this.viewOf(addMonths(d, -1));
                        this.views[1] = this.viewOf(d);
                    } else {
                        this.views[1].year = d.getFullYear();
                        this.views[1].month = d.getMonth() + 1;
                    }
                }

                // 单面板范围：点完哪一端，时间切片就跟到哪一端
                if (this.range && this.paneCount === 1 && this.grammar.type !== 'time') {
                    this.timeSide = this.sel[1] ? 1 : 0;
                }

                // 日期变了，disabledTime 也可能变了：立刻吸附并提示，
                // 别等到点确定才悄悄改掉用户选的时间
                if (this.grammar.timeCols) this.sanitizeTimes();

                this.afterPick();
            },

            /** 选中一个日期（单值直接替换；范围模式按先后收两端，倒序自动对调） */
            applyPick: function (d) {
                this.picked = true;
                if (!this.range) {
                    this.sel[0] = d;
                    return;
                }
                if (!this.sel[0] || this.sel[1]) {
                    this.sel[0] = d;
                    this.sel[1] = null;
                    return;
                }
                var a = this.sel[0];
                if (dayNum(d) < dayNum(a)) {
                    this.sel[1] = a;
                    this.sel[0] = d;
                } else {
                    this.sel[1] = d;
                }
            },

            /** 选完一天后的统一收尾 */
            afterPick: function () {
                this.render();

                if (this.inline) {
                    this.commit(true);
                    this.emitToggle();
                    return;
                }

                if (this.opts.confirmToClose) {
                    // 点日期也算联动，但要先把写值/关面板收完再通知，
                    // 否则回调里读到的是旧值
                    this.emitToggle();
                    return;
                }

                // 免确认模式：点日期就写值并关闭，有时间列也一样——
                // 想连时分秒一起调，就先拨时间、再点日期（或改用 confirmToClose:true 等“确定”）
                this.commit(false);
                this.emitToggle();
            },

            pickTime: function (p, unit, val) {
                if (isNaN(val)) return;
                if (this.isTimeDisabled(p, unit, val)) return;
                var t = this.times[p];
                if (!t) return;

                if (unit === 'hour') t.hour = val;
                else if (unit === 'minute') t.minute = val;
                else if (unit === 'second') t.second = val;

                this.tipMsg = null;
                this.picked = true;

                // 只刷这一列，不整块重绘：否则滚动位置会被拉回顶部，看起来像「点了没反应」
                this.updateTimeCol(p, unit, val);

                if (this.grammar.type === 'time') {
                    if (!this.sel[0]) this.sel[0] = copyDate(new Date());
                }
                // 只拨时间不要往输入框反写：用户可能只想看看、并不打算改值；
                // 日期面板里真正写值要等他点某一天（或点“确定”）。
                // 纯时间面板没有日期可选，时间是唯一选择，免确认模式下仍然即时写值、面板不关。
                if (this.grammar.type === 'time' && !this.opts.confirmToClose && this.sel[0]) {
                    this.commit(true);
                }
                // 内嵌没有底栏和「确定」，拨完时间不写值就永远提交不了；
                // 日期齐了就直接写（keepOpen=true，面板不动）
                else if (this.inline && this.sel[0] && (!this.range || this.sel[1])) {
                    this.commit(true);
                }
                this.emitToggle();
            },

            /** 只更新某一列的选中项与滚动位置 */
            updateTimeCol: function (p, unit, val) {
                if (!this.panel) { this.render(); return; }

                var cols = this.panel.getElementsByTagName('ul');
                var col = null, i, n;
                for (i = 0; i < cols.length; i++) {
                    if (!hasClass(cols[i], 'mel-datepicker-time-col')) continue;
                    if (cols[i].getAttribute('data-pane') === '' + p && cols[i].getAttribute('data-u') === unit) {
                        col = cols[i];
                        break;
                    }
                }
                if (!col) { this.render(); return; }

                var act = null;
                for (i = 0; i < col.childNodes.length; i++) {
                    n = col.childNodes[i];
                    if (n.nodeType !== 1) continue;
                    if (n.getAttribute('data-v') === '' + val) {
                        addClass(n, 'is-active');
                        n.style.backgroundColor = this.color.main;
                        n.style.color = '#fff';
                        act = n;
                    } else {
                        removeClass(n, 'is-active');
                        n.style.backgroundColor = '';
                        n.style.color = '';
                    }
                }

                // 选中项滚到列中间，别让它停在视口外
                if (act) this.alignCol(col, act);

                // 只改了时间没重绘面板，底栏左侧的已选值文字、切片上的时间预览都要跟着刷新
                this.refreshFootValue();
                this.refreshTimeSeg();
            },

            /** 切片上的时间预览（拨了时分秒后局部刷新，不重绘面板） */
            refreshTimeSeg: function () {
                if (!this.panel || this.paneCount !== 1) return;
                var items = this.panel.getElementsByTagName('span');
                for (var i = 0; i < items.length; i++) {
                    var s = parseInt(items[i].getAttribute('data-side'), 10);
                    if (isNaN(s)) continue;
                    if (!items[i].getAttribute('data-act') || items[i].getAttribute('data-act') !== 'timeside') continue;
                    items[i].innerHTML = (s === 0 ? this.lang.start : this.lang.end) + '<i>' + this.timeLabelOf(s) + '</i>';
                }
            },

            /** 底栏左侧已选值文字：不整块重绘，只更新这一段 */
            refreshFootValue: function () {
                if (!this.panel || this.inline) return;
                var box = null;
                try { box = this.panel.querySelector('.mel-datepicker-foot-value'); } catch (e) { box = null; }
                if (!box) return;
                box.innerHTML = this.footValueText() || '&nbsp;';
            },

            pickToday: function () {
                var d = new Date();

                if (this.min && d.getTime() < this.min.getTime()) d = copyDate(this.min);
                if (this.max && d.getTime() > this.max.getTime()) d = copyDate(this.max);

                if (this.grammar.type === 'week') d = weekStartOf(d, this.opts.weekStart === 0 ? 0 : 1);
                if (this.grammar.type === 'quarter') d = dateOf(d.getFullYear(), Math.floor(d.getMonth() / 3) * 3 + 1, 1);

                this.tipMsg = null;
                this.picked = true;
                this.times = [this.timeOf(d), this.timeOf(d)];
                this.sel = this.range ? [copyDate(d), copyDate(d)] : [copyDate(d)];

                var v = this.viewOf(d);
                this.views = [v];
                if (this.range && this.paneCount > 1) this.views.push(this.viewOf(addMonths(d, 1)));

                this.render();

                // 「今天」是快捷提交：立即按 format 写值（带时间就连当前时分秒一起写），
                // 弹层写完直接关，不再受 confirmToClose 的「等确定」拖住；
                // 内嵌模式没有弹层概念，写完继续留在面板上。
                if (this.inline) this.commit(true);
                else this.commit(false);
                this.emitToggle();
            },

            pickShortcut: function (idx) {
                var item = this.opts.shortcut[idx];
                if (!item) return;

                var val = item.preset ? presetValue(item.preset) : item.val;
                if (isFn(val)) val = val(this);

                var a = null, b = null;

                if (isArray(val)) {
                    if (this.range) {
                        a = val[0] ? this.parseByFormat(val[0]) : null;
                        b = val[1] ? this.parseByFormat(val[1]) : null;
                    } else {
                        // 非范围模式只认第一个值，避免 [起,止] 两个日期互相覆盖
                        a = val[0] ? this.parseByFormat(val[0]) : null;
                    }
                } else {
                    a = this.parseByFormat(val);
                }

                if (!a) return;
                this.picked = true;

                if (this.range) {
                    if (!b) b = a;
                    this.sel = [copyDate(a), copyDate(b)];
                    this.times = [this.timeOf(a), this.timeOf(b)];
                    var v1 = this.viewOf(a);
                    this.views = [v1];
                    if (this.paneCount > 1) this.views.push(this.viewOf(b));
                } else {
                    this.sel = [copyDate(a)];
                    this.times = [this.timeOf(a), this.timeOf(a)];
                    this.views = [this.viewOf(a)];
                }

                this.commit();
                this.emitToggle();
            },

            parseByFormat: function (v) {
                if (!v) return null;
                if (isDate(v)) return copyDate(v);
                var d = parseDate(v, this.opts.format);
                if (!d) d = parseFlexible(v);
                return d;
            },

            clearValue: function () {
                var el = this.curEl || this.elements[0];
                if (!el) return;

                this.tipMsg = null;
                this.picked = false;
                this.clearError();
                this.writeValue(el, '', '');

                if (isFn(this.opts.onClear)) this.opts.onClear(el);
                if (isFn(this.opts.onChange)) {
                    this.opts.onChange('', this.range ? [null, null] : null, el);
                }

                if (this.inline) {
                    this.sel = this.range ? [null, null] : [null];
                    this.render();
                } else {
                    this.close();
                }

                this.notifyLink();
            },

            /** 提交当前选择；范围没选全就在网格内弹气泡，不写值也不关闭 */
            commit: function (keepOpen) {
                var el = this.curEl || this.elements[0];
                if (!el) return;

                // 时间合法性兜底：打开时已吸附过一次，这里再兜一次（换日期后 disabledTime 可能变了）
                if (this.grammar.timeCols) {
                    this.sanitizeTimes(true);
                    var np = this.range ? 2 : 1;
                    for (var ti = 0; ti < np; ti++) {
                        if (this.times[ti] && this.timeOff(ti, this.timeDay(ti), this.times[ti])) {
                            this.showBubble(this.lang.timeNone);
                            return;
                        }
                    }
                }

                this.opts.format;
                var l = this.lang;
                var val, outDate, disp;

                if (this.range) {
                    var a = this.sel[0], b = this.sel[1];

                    if (!a && !b) { this.showBubble(l.pickDate); return; }
                    if (a && !b) { this.showBubble(l.needEnd); return; }
                    if (!a && b) { this.showBubble(l.needStart); return; }

                    var da = this.applyTime(a, this.times[0]);
                    var db = this.applyTime(b, this.times[1]);

                    // 跨度限制：超出就在网格里弹提示，不写值也不关
                    var diff = Math.abs(dayOrd(db) - dayOrd(da));
                    // 纯时间的两端是同一天，天数差恒为 0，跨度限制对它没有意义
                    if (this.grammar.type !== 'time') {
                        if (this.opts.maxSpan && diff > this.opts.maxSpan) {
                            this.showBubble(l.spanMax(this.opts.maxSpan));
                            return;
                        }
                        if (this.opts.minSpan && diff < this.opts.minSpan) {
                            this.showBubble(l.spanMin(this.opts.minSpan));
                            return;
                        }
                    }

                    val = this.stdString(da, db);
                    outDate = [da, db];
                    disp = this.displayTextOf(da, db);
                } else {
                    if (!this.sel[0]) { this.showBubble(l.pickDate); return; }

                    var d = this.applyTime(this.sel[0], this.times[0]);
                    val = this.stdString(d, null);
                    outDate = d;
                    disp = this.displayTextOf(d, null);
                }

                // 业务校验钩子：返回非空文案就只报错、不写值、不关面板
                if (isFn(this.opts.validate)) {
                    var msg = '';
                    try { msg = this.opts.validate(val, outDate, el) || ''; } catch (e) { msg = ''; }
                    if (msg) {
                        this.setError(msg, el, true);
                        // 面板还开着，输入框下面的红字会被面板盖住，所以网格里给一句同样的提示
                        this.showBubble(msg);
                        return;
                    }
                }

                this.tipMsg = null;
                this.clearError();
                this.writeValue(el, val, disp);

                if (isFn(this.opts.onChange)) this.opts.onChange(val, outDate, el);

                // 写完通知另一端：重算边界，必要时纠正（清空 / 钳制）
                this.notifyLink();

                if (!keepOpen && !this.inline) this.close();
            },

            applyTime: function (d, t) {
                if (!t) return copyDate(d);

                // 没有时间列时：format 里写了时分秒，就默认用“当前系统时分秒”补齐；
                // format 里没有时间 token，才是当天 00:00:00。
                // 这样 { format:'yyyy-MM-dd hh:mm:ss' } 不配 showTime 也能写出真实时间，
                // 而不是永远 00:00:00。
                if (!this.grammar.timeCols) {
                    var parts = this.grammar.parts || {};
                    var hasTime = parts.hour || parts.minute || parts.second;
                    var c = hasTime
                        ? (t || this.clock || this.timeOf(new Date()))
                        : { hour: 0, minute: 0, second: 0 };
                    return new Date(d.getFullYear(), d.getMonth(), d.getDate(),
                        c.hour, c.minute, c.second);
                }

                return new Date(d.getFullYear(), d.getMonth(), d.getDate(), t.hour, t.minute, t.second);
            },

            isDisabled: function (d) {
                var o = this.opts;

                // 范围模式：选好起点、还没选终点时，按 minSpan/maxSpan 把不合规的日子置灰
                if (this.range && this.sel && this.sel[0] && !this.sel[1]) {
                    var df = Math.abs(dayOrd(d) - dayOrd(this.sel[0]));
                    if (o.maxSpan && df > o.maxSpan) return true;
                    if (o.minSpan && df < o.minSpan) return true;
                }

                if (this.grammar.type === 'time') {
                    var mins = d.getHours() * 3600 + d.getMinutes() * 60 + d.getSeconds();
                    if (this.minTime) {
                        var mn = this.minTime.hour * 3600 + this.minTime.minute * 60 + this.minTime.second;
                        if (mins < mn) return true;
                    }
                    if (this.maxTime) {
                        var mx = this.maxTime.hour * 3600 + this.maxTime.minute * 60 + this.maxTime.second;
                        if (mins > mx) return true;
                    }
                } else {
                    var t = d.getTime();
                    if (this.min && t < this.min.getTime()) return true;
                    if (this.max && t > this.max.getTime()) return true;
                }

                if (isFn(o.disabledDate)) {
                    var r = false;
                    try {
                        r = o.disabledDate(formatDate(d, o.format), d);
                    } catch (e) {
                        r = false;
                    }
                    if (r === true) return true;
                }
                return false;
            },

            /**
             * 联动回调：翻月 / 翻年 / 切网格 / 选值之后都发一次。
             * 一次给两段信息，免得「面板翻到哪」和「真正选了哪天」被挤进同一个字段：
             *   view      {year, month, mode} 面板当前停在哪（翻月翻年就变，跟选没选无关）
             *   selected  真正选中的值（未选中是空串；范围时另有 selectedEnd）
             * value/date 跟随 view：选中日就在当前这月里就用选中日，否则取该月 1 日。
             * 只想要真实选值，读 selected 或直接调 getValue()。
             */
            emitToggle: function () {
                if (!isFn(this.opts.toggle)) return;
                if (!this.views.length) return;

                var v = this.views[0];
                var mode = v.mode || 'day';
                var sel = this.sel[0];
                var end = this.sel[1];
                var base = dateOf(v.year, v.month, 1);

                if (mode === 'day' && sel && sel.getFullYear() === v.year && sel.getMonth() + 1 === v.month) {
                    base = dateOf(sel.getFullYear(), sel.getMonth() + 1, sel.getDate());
                }

                var d = this.applyTime(base, this.times[0]);

                this.opts.toggle({
                    elem: this.curEl,
                    value: formatDate(d, this.opts.format),
                    date: {
                        year: d.getFullYear(),
                        month: d.getMonth() + 1,
                        day: d.getDate(),
                        hour: d.getHours(),
                        minute: d.getMinutes(),
                        second: d.getSeconds()
                    },
                    selected: (this.picked && sel) ? formatDate(this.applyTime(sel, this.times[0]), this.opts.format) : '',
                    selectedEnd: (this.picked && end) ? formatDate(this.applyTime(end, this.times[1]), this.opts.format) : '',
                    view: { year: v.year, month: v.month, mode: mode }
                });
            },

            /* ---------- 农历提示 ---------- */

            showTip: function (cell, ds) {
                if (this.tip && this.tipDate === ds) return;   // 同一格重复移入不重建

                var parts = ds.split('-');
                var y = parseInt(parts[0], 10), m = parseInt(parts[1], 10), d = parseInt(parts[2], 10);
                var lun = Lunar.get(y, m, d, this.ganzhiOpt());
                if (!lun) return;

                var l = this.lang;
                var html = '<div class="mel-datepicker-tip-line">' +
                    y + '年' + m + '月' + this.day2(d) + '日 · ' + l.weekPrefix + lun.week +
                    '</div><div class="mel-datepicker-tip-line is-lunar">' +
                    l.lunarPrefix + lun.animal + '年' + lun.monthName + lun.dayName +
                    '</div><div class="mel-datepicker-tip-line">' +
                    lun.ganZhiYear + '年 ' + lun.ganZhiMonth + '月 ' + lun.ganZhiDay + '日</div>';

                var extra = [];
                var holi = this.holidayOn ? this.holidayOf(new Date(y, m - 1, d, 12), lun) : null;
                if (holi && holi.text) extra.push((holi.workday ? '调休上班：' : '节假日：') + holi.text);
                if (lun.term) extra.push('节气：' + lun.term);
                if (lun.solarFestival) extra.push('节日：' + lun.solarFestival);
                if (lun.lunarFestival) extra.push('农历节日：' + lun.lunarFestival);
                if (extra.length) html += '<div class="mel-datepicker-tip-line is-fest">' + extra.join('　') + '</div>';

                this.destroyTip();

                var tip = document.createElement('div');
                tip.className = 'mel-datepicker-tip';
                tip.style.zIndex = this.zIndex + 5;
                tip.innerHTML = html;
                bodyNode().appendChild(tip);
                this.tip = tip;
                this.tipDate = ds;

                var rect = cell.getBoundingClientRect();
                var st = scrollTop(), sl = scrollLeft();
                var tw = tip.offsetWidth, th = tip.offsetHeight;
                var left = rect.left + sl + rect.width / 2 - tw / 2;
                var top = rect.top + st - th - 8;

                if (top < st + 4) top = rect.bottom + st + 8;
                if (left < sl + 4) left = sl + 4;
                if (left + tw > sl + viewW() - 4) left = sl + viewW() - tw - 4;

                tip.style.left = Math.round(left) + 'px';
                tip.style.top = Math.round(top) + 'px';
            },

            destroyTip: function () {
                if (this.tip) {
                    if (this.tip.parentNode) this.tip.parentNode.removeChild(this.tip);
                    this.tip = null;
                }
                this.tipDate = null;
            },

            day2: function (n) { return n < 10 ? '0' + n : '' + n; },

            /* ---------- 实例 API ---------- */

            setValue: function (v, el) {
                if (this.children) return this.eachChild('setValue', [v, el]);
                el = el || this.curEl || this.elements[0];
                if (!el) return this;

                var std = v == null ? '' : ('' + v);
                var rec = this.recOf(el);
                this._writing = true;
                if (rec) rec.std = std;
                textSet(el, this.displayer.on ? this.displayTextFromStd(std) : std);
                this._writing = false;

                if (this.inline || (this.isOpen && el === this.curEl)) {
                    this.curEl = el;
                    this.syncState();
                    this.render();
                }
                this.notifyLink();
                return this;
            },

            getValue: function (el) {
                if (this.children) {
                    var c0 = this.childOf(el) || this.children[0];
                    return c0 ? c0.getValue() : '';
                }
                el = el || this.curEl || this.elements[0];
                return this.readValue(el);
            },

            setDate: function (d, el) {
                var dt = parseFlexible(d);
                if (!dt) return this;
                return this.setValue(formatDate(dt, this.opts.format), el);
            },

            getDate: function (el) {
                if (this.children) {
                    var c1 = this.childOf(el) || this.children[0];
                    return c1 ? c1.getDate() : null;
                }
                var v = this.getValue(el);
                if (!v) return this.range ? [null, null] : null;

                if (this.range) {
                    var parts = this.splitRange(v);
                    return [parseDate(parts[0], this.opts.format), parseDate(parts[1], this.opts.format)];
                }
                return parseDate(v, this.opts.format);
            },

            show: function (el) {
                if (this.inline) return this;
                this.open(el || this.curEl || this.elements[0]);
                return this;
            },

            hide: function () {
                this.close();
                return this;
            },

            refresh: function () {
                if (this.children) return this.eachChild('refresh', []);
                if (this.inline) {
                    this.syncState();
                    this.sanitizeTimes();
                    this.render();
                } else if (this.isOpen) {
                    this.syncState();
                    this.sanitizeTimes();
                    this.render();
                }
                return this;
            },

            destroy: function () {
                if (this.children) {
                    for (var ci = 0; ci < this.children.length; ci++) this.children[ci].destroy();
                    this.children = null;
                    this.elements = [];
                    return;
                }
                this.close();
                this.unbindDoc();
                this.clearError();

                var oi = OPEN_LIST.indexOf(this);
                if (oi > -1) OPEN_LIST.splice(oi, 1);
                this._linkInst = null;

                for (var i = 0; i < this.binds.length; i++) {
                    var rec = this.binds[i];
                    for (var j = 0; j < rec.events.length; j++) {
                        removeEvent(rec.events[j].target, rec.events[j].type, rec.events[j].fn);
                    }
                    if (rec.el && rec.el[INST_KEY] === this) {
                        try { delete rec.el[INST_KEY]; } catch (e) { rec.el[INST_KEY] = null; }
                    }
                }

                this.binds = [];
                this.destroyPanel();
                this.destroyTip();
                this.elements = [];
                this.sel = [];
                this.views = [];
                this.times = [];
            },

            /** 按元素找对应子实例（内嵌多元素模式） */
            childOf: function (el) {
                if (!this.children) return null;
                if (!el) return null;
                for (var i = 0; i < this.children.length; i++) {
                    if (this.children[i].elements[0] === el) return this.children[i];
                }
                return null;
            },

            /** 对子实例批量调用；给了 el 就只作用在那一个 */
            eachChild: function (method, args) {
                var self = this;
                var one = args[1] ? this.childOf(args[1]) : null;

                if (one) {
                    one[method].apply(one, args);
                    return self;
                }
                for (var i = 0; i < this.children.length; i++) {
                    this.children[i][method].apply(this.children[i], args);
                }
                return self;
            }
        };

        /* ==================== HTML 转义 ==================== */

        function escapeHtml(s) {
            if (s == null) return '';
            return ('' + s)
                .replace(/&/g, '&amp;')
                .replace(/</g, '&lt;')
                .replace(/>/g, '&gt;')
                .replace(/"/g, '&quot;')
                .replace(/'/g, '&#39;');
        }

        function isChild(node, parent) {
            while (node && node.nodeType === 1) {
                if (node === parent) return true;
                node = node.parentNode;
            }
            return false;
        }

        /* ==================== 静态方法 ==================== */

        function shiftDays(n, fmt) {
            var d = new Date();
            d.setDate(d.getDate() + n);
            return fmt ? formatDate(d, fmt) : d;
        }

        DatePicker.version = '2.3.5';
        DatePicker.format = function (d, fmt) { return formatDate(parseFlexible(d) || new Date(), fmt || 'yyyy-MM-dd'); };
        DatePicker.parse = function (s, fmt) { return parseDate(s, fmt || 'yyyy-MM-dd') || parseFlexible(s); };
        DatePicker.today = function (fmt) { return fmt ? formatDate(new Date(), fmt) : new Date(); };
        DatePicker.now = function (fmt) { return formatDate(new Date(), fmt || 'yyyy-MM-dd hh:mm:ss'); };
        DatePicker.tomorrow = function (fmt) { return shiftDays(1, fmt); };
        DatePicker.yesterday = function (fmt) { return shiftDays(-1, fmt); };
        DatePicker.addDays = function (n, fmt) { return shiftDays(n, fmt); };
        DatePicker.addMonths = function (n, fmt) {
            var d = addMonths(new Date(), n);
            return fmt ? formatDate(d, fmt) : d;
        };
        DatePicker.addYears = function (n, fmt) {
            var d = new Date();
            d.setFullYear(d.getFullYear() + n);
            return fmt ? formatDate(d, fmt) : d;
        };
        DatePicker.monthFirst = function (fmt) {
            var d = new Date();
            d.setDate(1);
            return fmt ? formatDate(d, fmt) : d;
        };
        DatePicker.monthLast = function (fmt) {
            var d = new Date();
            d.setMonth(d.getMonth() + 1);
            d.setDate(0);
            return fmt ? formatDate(d, fmt) : d;
        };
        DatePicker.yearFirst = function (fmt) {
            var d = new Date();
            d.setMonth(0);
            d.setDate(1);
            return fmt ? formatDate(d, fmt) : d;
        };
        DatePicker.yearLast = function (fmt) {
            var d = new Date();
            d.setMonth(11);
            d.setDate(31);
            return fmt ? formatDate(d, fmt) : d;
        };
        DatePicker.toStamp = function (v) {
            var d = parseFlexible(v) || new Date(v);
            return d && !isNaN(d.getTime()) ? Math.round(d.getTime() / 1000) : null;
        };
        DatePicker.fromStamp = function (sec, fmt) {
            var n = parseInt(sec, 10);
            if (isNaN(n)) return '';
            if (n < 10000000000) n *= 1000;
            return formatDate(new Date(n), fmt || 'yyyy-MM-dd hh:mm:ss');
        };
        DatePicker.lunar = function (v, opt) {
            var d = parseFlexible(v) || new Date();
            if (!d) return null;
            return Lunar.get(d.getFullYear(), d.getMonth() + 1, d.getDate(), opt);
        };

        /* ==================== 全局入口 ==================== */

        function melDate(a, b) {
            return new DatePicker(a, b);
        }

        var NS = window.MelUi || (window.MelUi = {});
        NS.DatePicker = DatePicker;
        // 大小写别名：快速调用时不用按 Shift 切大小写。
        // MelUi.datepicker / melui.datepicker 与 MelUi.DatePicker 指向同一个构造器
        NS.datepicker = DatePicker;
        NS.datePicker = DatePicker;
        melDate.DatePicker = DatePicker;
        melDate.datepicker = DatePicker;
        melDate.datePicker = DatePicker;
        window.melDate = melDate;
        window.melui = NS;

    })(window, document);

}));
