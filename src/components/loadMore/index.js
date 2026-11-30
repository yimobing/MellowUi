/**
 * ────────────────────────────────────────────────────────────
 * @File      index.js
 * @Desc      MelUi 滚动加载组件：触底追加、触顶前插、顶部下拉刷新
 * @Version   v1.0.2
 * @Date      2026-11-27
 * @PubDate   2026-11-30 12:09:04
 * @Author    ChenMufeng
 * ────────────────────────────────────────────────────────────
 * 说明：
 *  1. 纯原生 ES5，兼容 IE9+ / iOS / 安卓 / Firefox / Chrome，不依赖 jQuery。
 *  2. 组件只管滚动判定与加载状态；发请求、存数据、渲染条目都由业务在回调里完成。
 *  3. 顶部「触顶加载」与「下拉刷新」互斥，同时配置会直接抛配置错误。
 *  4. delay 仅用于调试：先转圈 delay 毫秒再调业务回调，上线必须为 0。
 *  5. 「还有没有」看条数：这一批不足 pageSize 条即视为到底，不需要后端给 hasMore。
 * ────────────────────────────────────────────────────────────
 */
 (function (window, document) {
    'use strict';

    var NS = window.melui || (window.melui = {});
    if (!window.MelUi) { window.MelUi = NS; }

    var INST_KEY = '__melLoadMore__';
    var SEQ = 0;

    var TEXT = {
        idle: '上拉加载更多',
        loading: '加载中…',
        end: '没有更多了',
        empty: '暂无数据',
        error: '加载失败，点击重试',
        pull: '下拉刷新',
        release: '松开刷新',
        refreshing: '刷新中…',
        refreshDone: '刷新成功'
    };

    var DEFAULTS = {
        el: null,
        scrollTarget: 'window',
        height: 0,
        autoHeight: true,
        mode: 'bottom',
        pagination: 'page',
        pageSize: 20,
        startPage: 1,
        initialCursor: null,
        dedupeKey: null,
        thresholdBottom: 100,
        thresholdTop: 100,
        autoFill: true,
        maxAutoFill: 3,
        checkOnShow: true,
        delay: 0,
        pullRefresh: { enabled: false, offset: 60 },
        text: {},
        onReachBottom: null,
        onReachTop: null,
        onPullRefresh: null,
        finishWhenShortPage: true,
        refreshStrategy: 'auto',
        damping: [1, 0.5, 0.2],
        allowTopAndRefresh: false,
        lock: null,
        onStateChange: null,
        onError: null
    };

    var RUNTIME_KEYS = {
        thresholdBottom: 1, thresholdTop: 1, delay: 1, text: 1,
        autoFill: 1, maxAutoFill: 1, dedupeKey: 1, checkOnShow: 1,
        finishWhenShortPage: 1, damping: 1, onStateChange: 1, onError: 1,
        pullRefresh: 1, lock: 1
    };

    function isFn(v) { return typeof v === 'function'; }
    function isArr(v) { return Object.prototype.toString.call(v) === '[object Array]'; }
    function isEl(v) { return !!v && v.nodeType === 1; }
    function trim(s) { return String(s == null ? '' : s).replace(/^\s+|\s+$/g, ''); }

    function warn(msg) {
        if (window.console && window.console.warn) {
            window.console.warn('[MelUi.LoadMore] ' + msg);
        }
    }

    function on(el, type, fn, capture) {
        if (el.addEventListener) { el.addEventListener(type, fn, capture === true); }
        else if (el.attachEvent) { el.attachEvent('on' + type, fn); }
    }

    function off(el, type, fn, capture) {
        if (el.removeEventListener) { el.removeEventListener(type, fn, capture === true); }
        else if (el.detachEvent) { el.detachEvent('on' + type, fn); }
    }

    /* touchmove 必须非 passive，否则 preventDefault 无效 */
    function onActive(el, type, fn) {
        try { el.addEventListener(type, fn, { passive: false }); }
        catch (e) { on(el, type, fn, false); }
    }

    function extend(target, src) {
        var k;
        for (k in src) {
            if (Object.prototype.hasOwnProperty.call(src, k)) { target[k] = src[k]; }
        }
        return target;
    }

    function toEl(ref) {
        if (!ref) { return null; }
        if (isEl(ref)) { return ref; }
        if (typeof ref === 'string') {
            try { return document.querySelector(trim(ref)); } catch (e) { return null; }
        }
        return null;
    }

    function normalize(el, options) {
        var cfg = {}, o;
        if (el && !isEl(el) && typeof el === 'object' && !isFn(el)) {
            cfg = el;
        } else {
            cfg = options || {};
            if (el) { cfg.el = el; }
        }
        o = {};
        extend(o, DEFAULTS);
        extend(o, cfg);
        o.pullRefresh = extend(extend({}, DEFAULTS.pullRefresh), cfg.pullRefresh || {});
        o.text = extend({}, cfg.text || {});
        return o;
    }

    function LoadMore(el, options) {
        if (!(this instanceof LoadMore)) { return new LoadMore(el, options); }

        var o = normalize(el, options);
        var root = toEl(o.el);
        if (!root) {
            throw new Error('[MelUi.LoadMore] 未找到容器：' + o.el);
        }

        if (o.mode !== 'bottom' && o.mode !== 'top' && o.mode !== 'both') {
            throw new Error('[MelUi.LoadMore] mode 只能是 bottom / top / both');
        }
        if (o.pagination !== 'page' && o.pagination !== 'cursor') {
            throw new Error('[MelUi.LoadMore] pagination 只能是 page / cursor');
        }
        if (o.mode !== 'bottom' && isFn(o.onReachTop) && o.pullRefresh.enabled && !o.allowTopAndRefresh) {
            throw new Error('[MelUi.LoadMore] onReachTop 与 pullRefresh 互斥：两者都要在顶部取手势');
        }

        this.o = o;
        this.root = root;
        this.id = 'melLoadMore' + (++SEQ);
        this._destroyed = false;
        this._auto = 0;
        this._drag = null;
        this._refreshing = false;
        this._hidden = false;
        this._keys = {};
        this._rebuild();
    }

    LoadMore.prototype = {

        /* ================= 初始化 / 销毁 ================= */

        _rebuild: function () {
            var o = this.o, root = this.root;

            /* 重复初始化先销毁上一个实例 */
            if (root[INST_KEY] && root[INST_KEY] !== this) {
                root[INST_KEY].destroy();
            }
            root[INST_KEY] = this;

            /* 载体 */
            if (o.scrollTarget === 'window') {
                this.isWindow = true;
                this.scroller = window;
            } else {
                this.isWindow = false;
                this.scroller = (o.scrollTarget === 'self') ? root : (toEl(o.scrollTarget) || root);
            }

            if (!this.isWindow) {
                var s = this.scroller.style;
                if (!this._originStyle) {
                    this._originStyle = { height: s.height, overflowY: s.overflowY, overflowX: s.overflowX, overflowAnchor: s.overflowAnchor };
                }
                s.overflowAnchor = 'none';
                s.overflowY = 'auto';
                s.overflowX = 'hidden';
                if (s.webkitOverflowScrolling == null || s.webkitOverflowScrolling === '') {
                    s.webkitOverflowScrolling = 'touch';
                }
                this._applyHeight();
            }

            /* 状态：每个位置各一份 */
            this.st = {
                bottom: { state: 'idle', busy: false, end: false, locked: false, attempt: 0, page: o.startPage - 1, cursor: o.initialCursor },
                top: { state: 'idle', busy: false, end: false, locked: false, attempt: 0, page: o.startPage - 1, cursor: o.initialCursor }
            };
            if (isFn(o.lock)) { /* 预留函数式锁 */ }
            if (typeof o.lock === 'string') { this.st[o.lock].locked = true; }

            this._buildDom();
            this._bind();
            this._render('bottom');
            this._render('top');
            this._renderPull();

            var self = this;
            setTimeout(function () { if (!self._destroyed) { self.check(); } }, 0);
        },

        _applyHeight: function () {
            var o = this.o, el = this.root;
            if (o.height) {
                el.style.height = (typeof o.height === 'number') ? (o.height + 'px') : o.height;
                return;
            }
            if (o.autoHeight) {
                var rect = el.getBoundingClientRect ? el.getBoundingClientRect() : null;
                var vh = window.innerHeight || document.documentElement.clientHeight || 600;
                var top = rect ? rect.top : 0;
                var h = vh - top - 16;
                el.style.height = (h > 120 ? h : 120) + 'px';
            }
        },

        _buildDom: function () {
            var root = this.root;

            this.pull = document.createElement('div');
            this.pull.className = 'mel-loadmore-pull';
            this.pull.innerHTML = '<span class="mel-loadmore-spin"></span><span class="mel-loadmore-text"></span>';

            this.topBar = document.createElement('div');
            this.topBar.className = 'mel-loadmore-top';
            this.topBar.innerHTML = '<span class="mel-loadmore-spin"></span><span class="mel-loadmore-text"></span>';

            this.empty = document.createElement('div');
            this.empty.className = 'mel-loadmore-empty';
            this.empty.innerHTML = '<span class="mel-loadmore-text"></span>';
            this.empty.style.display = 'none';

            this.bottom = document.createElement('div');
            this.bottom.className = 'mel-loadmore-bottom';
            this.bottom.innerHTML = '<span class="mel-loadmore-text"></span>';

            root.insertBefore(this.pull, root.firstChild);
            root.insertBefore(this.topBar, this.pull.nextSibling);
            root.insertBefore(this.empty, this.topBar.nextSibling);
            root.appendChild(this.bottom);

            if (this.o.mode === 'top') { this.bottom.style.display = 'none'; }
            if (this.o.mode === 'bottom') { this.topBar.style.display = 'none'; }

            var self = this;
            this._bottomClick = function () {
                if (self.st.bottom.state === 'error') { self._auto = 0; self.st.bottom.state = 'idle'; self._render('bottom'); self.check(); }
            };
            on(this.bottom, 'click', this._bottomClick);

            this._topClick = function () {
                if (self.st.top.state === 'error') { self._auto = 0; self.st.top.state = 'idle'; self._render('top'); self.check(); }
            };
            on(this.topBar, 'click', this._topClick);
        },

        _bind: function () {
            var self = this;

            this._onScroll = function () { self._throttle(); };
            on(this.scroller, 'scroll', this._onScroll);

            this._onResize = function () { self.check(); };
            on(window, 'resize', this._onResize);

            this._onShowCheck = function () { self.check(); };
            on(document, 'visibilitychange', this._onShowCheck);

            if (this._watchTimer) { clearInterval(this._watchTimer); }
            this._watchTimer = setInterval(function () {
                if (self._destroyed) { return; }
                if (self._hidden) { self.check(); }
            }, 400);

            /* 下拉刷新：触顶加载与刷新互斥，所以 mode 为 top 时不绑 */
            if (this.o.pullRefresh.enabled && this.o.mode !== 'top') {
                this._startTarget = this.isWindow ? this.root : this.scroller;
                this._onStart = function (e) { self._pullStart(e); };
                this._onMove = function (e) { self._pullMove(e); };
                this._onEnd = function (e) { self._pullEnd(e); };

                on(this._startTarget, 'touchstart', this._onStart);
                on(this._startTarget, 'mousedown', this._onStart);
                onActive(document, 'touchmove', this._onMove);
                onActive(document, 'mousemove', this._onMove);
                on(document, 'touchend', this._onEnd);
                on(document, 'touchcancel', this._onEnd);
                on(document, 'mouseup', this._onEnd);
            }

            this._touchReset = function () { self._auto = 0; };
            if (!this.isWindow) { on(this.scroller, 'touchstart', this._touchReset); }
        },

        _teardown: function () {
            this._destroyed = true;

            off(this.scroller, 'scroll', this._onScroll);
            off(window, 'resize', this._onResize);
            off(document, 'visibilitychange', this._onShowCheck);
            if (this._watchTimer) { clearInterval(this._watchTimer); this._watchTimer = null; }
            if (this._scrollTimer) { clearInterval(this._scrollTimer); this._scrollTimer = null; }

            if (this._onStart) {
                off(this._startTarget, 'touchstart', this._onStart);
                off(this._startTarget, 'mousedown', this._onStart);
                off(document, 'touchmove', this._onMove);
                off(document, 'mousemove', this._onMove);
                off(document, 'touchend', this._onEnd);
                off(document, 'touchcancel', this._onEnd);
                off(document, 'mouseup', this._onEnd);
            }
            if (this._touchReset) { off(this.scroller, 'touchstart', this._touchReset); }
            if (this._bottomClick) { off(this.bottom, 'click', this._bottomClick); }
            if (this._topClick) { off(this.topBar, 'click', this._topClick); }

            /* 销毁后把容器还回去，别把 height / overflow 留在业务元素上 */
            if (!this.isWindow && this._originStyle) {
                var os = this._originStyle;
                this.scroller.style.height = os.height;
                this.scroller.style.overflowY = os.overflowY;
                this.scroller.style.overflowX = os.overflowX;
                this.scroller.style.overflowAnchor = os.overflowAnchor;
            }

            var nodes = [this.pull, this.topBar, this.empty, this.bottom];
            for (var i = 0; i < nodes.length; i++) {
                if (nodes[i] && nodes[i].parentNode) { nodes[i].parentNode.removeChild(nodes[i]); }
            }
            if (this.root[INST_KEY] === this) {
                try { delete this.root[INST_KEY]; } catch (e) { this.root[INST_KEY] = null; }
            }
        },

        /* ================= 测量 ================= */

        _scrollTop: function () {
            if (this.isWindow) {
                return window.pageYOffset || document.documentElement.scrollTop || document.body.scrollTop || 0;
            }
            return this.scroller.scrollTop;
        },

        _clientH: function () {
            if (this.isWindow) {
                return window.innerHeight || document.documentElement.clientHeight || 0;
            }
            return this.scroller.clientHeight;
        },

        _scrollH: function () {
            if (this.isWindow) {
                var de = document.documentElement, b = document.body;
                return Math.max(de.scrollHeight, b ? b.scrollHeight : 0, de.offsetHeight, b ? b.offsetHeight : 0);
            }
            return this.scroller.scrollHeight;
        },

        _visible: function () {
            if (this.isWindow) { return true; }
            var el = this.root;
            if (!el.clientHeight) { return false; }
            if (el.offsetParent === null) {
                /* position:fixed 时 offsetParent 也是 null，用尺寸兜底判断 */
                var rect = el.getBoundingClientRect();
                return !!(rect && rect.height);
            }
            return true;
        },

        _throttle: function () {
            var self = this;
            if (this._ticking) { return; }
            this._ticking = true;
            var run = function () { self._ticking = false; self.check(); };
            if (window.requestAnimationFrame) { window.requestAnimationFrame(run); }
            else { setTimeout(run, 16); }
        },

        /* ================= 触底判定 ================= */

        check: function () {
            if (this._destroyed || this._refreshing) { return this; }

            if (!this._visible()) { this._hidden = true; return this; }
            this._hidden = false;

            var st = this._scrollTop();
            var ch = this._clientH();
            var sh = this._scrollH();
            var o = this.o;

            if (o.mode !== 'top' &&
                this.st.bottom.state !== 'error' &&
                !this.st.bottom.busy && !this.st.bottom.end && !this.st.bottom.locked &&
                st + ch + o.thresholdBottom >= sh &&
                (st > 0 || sh <= ch + 1)) {
                this.load('bottom', true);
                return this;
            }

            if (o.mode !== 'bottom' &&
                this.st.top.state !== 'error' &&
                !this.st.top.busy && !this.st.top.end && !this.st.top.locked &&
                st <= o.thresholdTop) {
                this.load('top', true);
                return this;
            }
            return this;
        },

        /* ================= 加载 ================= */

        load: function (pos, auto) {
            pos = (pos === 'top') ? 'top' : 'bottom';
            var s = this.st[pos];
            if (!s || s.busy || s.end || s.locked) { return this; }
            if (pos === 'bottom' && this.o.mode === 'top') { return this; }
            if (pos === 'top' && this.o.mode === 'bottom') { return this; }

            var cb = (pos === 'bottom') ? this.o.onReachBottom : this.o.onReachTop;
            if (!isFn(cb)) {
                warn('没有配置 ' + (pos === 'bottom' ? 'onReachBottom' : 'onReachTop') + '，无法加载');
                return this;
            }

            if (auto) {
                this._auto++;
                if (this._auto > this.o.maxAutoFill) { return this; }
                if (!this.o.autoFill) { return this; }
            } else {
                this._auto = 0;
            }

            s.busy = true;
            s.attempt++;
            s._sh0 = this._scrollH();
            s._st0 = this._scrollTop();

            var self = this;
            var ctx = this._ctx(pos);
            this._setState(pos, 'loading');
            this._render(pos);          /* 先出加载条，再等业务回话 */
            if (pos === 'top') {
                var grow = this._scrollH() - s._sh0;
                if (grow > 0) { this.scrollTo(this._scrollTop() + grow); }
            }

            var delay = this.o.delay;
            if (delay > 0) {
                setTimeout(function () {
                    if (ctx.attempt !== s.attempt || !s.busy) { return; }
                    s._sh1 = self._scrollH();
                    cb.call(null, ctx);
                }, delay);
            } else {
                s._sh1 = this._scrollH();
                cb.call(null, ctx);
            }
            return this;
        },

        _ctx: function (pos) {
            var self = this, s = this.st[pos], ctx;
            ctx = {
                position: pos,
                page: s.page + 1,
                cursor: s.cursor,
                attempt: s.attempt,
                success: function (list, extra) { return self._success(pos, ctx, list, extra); },
                fail: function (err) { return self._fail(pos, ctx, err); },
                end: function () { return self._end(pos, ctx); }
            };
            return ctx;
        },

        _success: function (pos, ctx, list, extra) {
            var s = this.st[pos];
            if (!s || this._destroyed) { return isArr(list) ? list : []; }
            if (ctx.attempt !== s.attempt) { return isArr(list) ? list : []; }

            var o = this.o;
            if (!isArr(list)) { warn('ctx.success 的第一个参数应为数组'); list = []; }
            var rawCount = list.length;

            /* 去重：按 dedupeKey 记已渲染过的 key，把重复项剔掉再返回给业务 */
            if (o.dedupeKey) {
                var kept = [], i, k;
                for (i = 0; i < list.length; i++) {
                    k = 'k' + list[i][o.dedupeKey];
                    if (this._keys[k]) { continue; }
                    this._keys[k] = 1;
                    kept.push(list[i]);
                }
                list = kept;
            }

            s.busy = false;
            s.page = ctx.page;
            if (extra && extra.cursor != null) { s.cursor = extra.cursor; }

            var count = rawCount;
            var hasMore;
            if (extra && typeof extra.hasMore === 'boolean') { hasMore = extra.hasMore; }
            else if (o.finishWhenShortPage) { hasMore = rawCount >= o.pageSize; }
            else { hasMore = rawCount > 0; }


            if (!hasMore) {
                if (rawCount === 0 && !this._hasContent()) { this._setState(pos, 'empty'); }
                else { this._setState(pos, 'finished'); }
            } else {
                this._setState(pos, 'idle');
                /* 这一批把可见区填起来了，说明不是「后端只回一两条」的死循环，放开连补计数 */
                var grew = this._scrollH() - (typeof s._sh0 === 'number' ? s._sh0 : 0);
                var vh = this._clientH();
                if (count >= o.pageSize && vh > 0 && grew >= vh * 0.8) { this._auto = 0; }
            }
            s.end = !hasMore;

            this._render(pos);
            this._renderEmpty();

            /* 触顶插数据会让内容变高，把滚动条往下挪同样的高度，视觉上不跳。
               必须等加载条收起、终态渲染完再量高度，否则会把那 40px 加载条算进去。 */
            if (pos === 'top' && typeof s._sh1 === 'number') {
                var delta = this._scrollH() - s._sh1;
                if (delta) { this.scrollTo(this._scrollTop() + delta); }
            }

            if (hasMore) {
                var self = this;
                setTimeout(function () { if (!self._destroyed) { self.check(); } }, 0);
            }
            return list;
        },

        _fail: function (pos, ctx, err) {
            var s = this.st[pos];
            if (!s || this._destroyed) { return this; }
            if (ctx.attempt !== s.attempt) { return this; }
            s.busy = false;
            this._setState(pos, 'error');
            this._render(pos);
            if (isFn(this.o.onError)) { this.o.onError(err, pos); }
            else { warn('加载失败：' + (err && err.message ? err.message : err)); }
            return this;
        },

        _end: function (pos, ctx) {
            var s = this.st[pos];
            if (!s || this._destroyed) { return this; }
            if (ctx.attempt !== s.attempt) { return this; }
            s.busy = false;
            s.end = true;
            this._setState(pos, this._hasContent() ? 'finished' : 'empty');
            this._render(pos);
            this._renderEmpty();
            return this;
        },

        _hasContent: function () {
            var nodes = this.root.childNodes, i, n;
            for (i = 0; i < nodes.length; i++) {
                n = nodes[i];
                if (n === this.pull || n === this.topBar || n === this.empty || n === this.bottom) { continue; }
                if (n.nodeType === 3 && !trim(n.nodeValue)) { continue; }
                if (n.nodeType === 8) { continue; }
                return true;
            }
            return false;
        },

        _setState: function (pos, state) {
            var s = this.st[pos];
            if (!s || s.state === state) { return; }
            s.state = state;
            if (isFn(this.o.onStateChange)) { this.o.onStateChange(state, pos, this); }
        },

        /* ================= 渲染 ================= */

        _t: function (key, pos) {
            var v = this.o.text[key];
            if (v == null) { v = TEXT[key]; }
            if (isFn(v)) { v = v(this.st[pos] || {}, pos); }
            return v == null ? '' : String(v);
        },

        _anchor: function () {
            var root = this.root;
            /* 业务随时可能 append / prepend，这里每次都把三条杠钉回原位：
               下拉条和触顶条在最前，空态次之，底部条永远最后一个 */
            if (root.firstChild !== this.pull) { root.insertBefore(this.pull, root.firstChild); }
            if (this.pull.nextSibling !== this.topBar) { root.insertBefore(this.topBar, this.pull.nextSibling); }
            if (this.topBar.nextSibling !== this.empty) { root.insertBefore(this.empty, this.topBar.nextSibling); }
            if (root.lastChild !== this.bottom) { root.appendChild(this.bottom); }
        },

        _render: function (pos) {
            var s = this.st[pos];
            if (!s) { return; }
            this._anchor();

            if (pos === 'top') {
                if (this.o.mode === 'bottom') { return; }
                this.topBar.style.display = '';
                if (s.state === 'idle') {
                    this.topBar.style.height = '0px';
                    this.topBar.innerHTML = '';
                } else {
                    this.topBar.style.height = '40px';
                    this.topBar.innerHTML = this._inner('top', s.state);
                    this.topBar.className = 'mel-loadmore-top is-' + s.state;
                }
                return;
            }

            if (this.o.mode === 'top') { return; }
            if (s.state === 'empty') {          /* 空态由上方整块占位表达，底部条不再重复一遍 */
                this.bottom.style.display = 'none';
                return;
            }
            this.bottom.style.display = '';
            this.bottom.className = 'mel-loadmore-bottom is-' + s.state;
            this.bottom.innerHTML = this._inner('bottom', s.state);
        },

        _inner: function (pos, state) {
            var spin = '<span class="mel-loadmore-spin"></span>';
            var t = '<span class="mel-loadmore-text">';
            if (state === 'loading') { return spin + t + this._t('loading', pos) + '</span>'; }
            if (state === 'finished' || state === 'end') { return t + this._t('end', pos) + '</span>'; }
            if (state === 'empty') { return t + this._t('empty', pos) + '</span>'; }
            if (state === 'error') { return t + this._t('error', pos) + '</span>'; }
            return t + this._t('idle', pos) + '</span>';
        },

        _renderEmpty: function () {
            var show = this.st.bottom.state === 'empty';
            this.empty.style.display = show ? '' : 'none';
            if (show) {
                this.empty.innerHTML = '<span class="mel-loadmore-text">' + this._t('empty', 'bottom') + '</span>';
                this._anchor();
            }
        },

        _renderPull: function () {
            if (!this.o.pullRefresh.enabled || this.o.mode === 'top') { this.pull.style.display = 'none'; return; }
            this.pull.style.display = '';
        },

        /* ================= 下拉刷新 ================= */

        _pullStart: function (e) {
            if (this._refreshing || this._drag) { return; }
            if (this._scrollTop() > 0) { return; }
            var p = e.touches ? e.touches[0] : e;
            if (!p) { return; }
            this._drag = { y: p.pageY, dy: 0 };
        },

        _pullMove: function (e) {
            if (!this._drag) { return; }
            var p = e.touches ? e.touches[0] : e;
            if (!p) { return; }
            var dy = p.pageY - this._drag.y;
            if (dy <= 0) {
                this._drag.dy = 0;
                this.pull.style.height = '0px';
                return;
            }
            if (this._scrollTop() > 0) {
                this._drag = null;
                this.pull.style.height = '0px';
                return;
            }
            if (e.cancelable !== false && e.preventDefault) { e.preventDefault(); }

            var off = this.o.pullRefresh.offset;
            var d = this.o.damping || [1, 0.5, 0.2];
            var h;
            if (dy <= off) { h = dy * (d[0] == null ? 1 : d[0]); }
            else if (dy <= off * 2) { h = off + (dy - off) * (d[1] == null ? 0.5 : d[1]); }
            else { h = off * 1.5 + (dy - off * 2) * (d[2] == null ? 0.2 : d[2]); }

            this._drag.dy = dy;
            h = Math.round(h);
            this.pull.style.height = h + 'px';
            this.pull.style.lineHeight = h + 'px';
            this.pull.className = 'mel-loadmore-pull is-pulling';
            this.pull.innerHTML = '<span class="mel-loadmore-text">' +
                (dy > off ? this._t('release', 'bottom') : this._t('pull', 'bottom')) + '</span>';
        },

        _pullEnd: function () {
            if (!this._drag) { return; }
            var d0 = this._drag;
            this._drag = null;
            if (d0.dy > this.o.pullRefresh.offset) { this.refresh(); }
            else { this._collapsePull(); }
        },

        _collapsePull: function () {
            this.pull.style.height = '0px';
            this.pull.style.lineHeight = '40px';
            this.pull.innerHTML = '<span class="mel-loadmore-spin"></span><span class="mel-loadmore-text"></span>';
        },

        refresh: function () {
            if (!isFn(this.o.onPullRefresh)) {
                warn('没有配置 onPullRefresh，无法刷新');
                return this;
            }
            if (this._refreshing) { return this; }

            this._refreshing = true;
            this.st.top.attempt++;
            this.st.bottom.attempt++;
            this.pull.style.height = '40px';
            this.pull.style.lineHeight = '40px';
            this.pull.className = 'mel-loadmore-pull is-refreshing';
            this.pull.innerHTML = '<span class="mel-loadmore-spin"></span><span class="mel-loadmore-text">' +
                this._t('refreshing', 'bottom') + '</span>';

            var self = this, ctx = {
                position: 'pull',
                page: this.o.startPage,
                cursor: this.o.initialCursor,
                attempt: this.st.bottom.attempt,
                success: function (list) { return self._refreshDone(ctx, list, true); },
                fail: function (err) { return self._refreshDone(ctx, err, false); }
            };

            var cb = this.o.onPullRefresh, delay = this.o.delay;
            if (delay > 0) {
                setTimeout(function () {
                    if (!self._refreshing) { return; }
                    cb.call(null, ctx);
                }, delay);
            } else {
                cb.call(null, ctx);
            }
            return this;
        },

        _refreshDone: function (ctx, list, ok) {
            if (!this._refreshing || ctx.attempt !== this.st.bottom.attempt) { return this; }
            this._refreshing = false;

            if (ok) {
                /* 刷新成功：游标回到起点，底部状态复位，等业务自己清空列表 */
                /* 刷新拿到了数据就是第一页；拿到空数组说明连第一页都没有，下次仍旧从第一页要 */
                this.st.bottom.page = (isArr(list) && list.length) ? this.o.startPage : (this.o.startPage - 1);
                this.st.bottom.cursor = this.o.initialCursor;
                this.st.bottom.end = false;
                this.st.top.page = this.o.startPage - 1;
                this.st.top.cursor = this.o.initialCursor;
                this.st.top.end = false;
                this._keys = {};
                this._auto = 0;
                this._setState('bottom', 'idle');
                this._setState('top', 'idle');

                this.pull.className = 'mel-loadmore-pull is-done';
                this.pull.innerHTML = '<span class="mel-loadmore-text">' + this._t('refreshDone', 'bottom') + '</span>';
                this._render('bottom');
                this._render('top');
                this._renderEmpty();

                var self = this;
                setTimeout(function () { if (!self._destroyed) { self._collapsePull(); self.check(); } }, 200);
            } else {
                this._collapsePull();
                this._setState('bottom', 'error');
                this._render('bottom');
                if (isFn(this.o.onError)) { this.o.onError(list, 'pull'); }
            }
            return this;
        },

        /* ================= 对外方法 ================= */

        finish: function (pos) {
            pos = (pos === 'top') ? 'top' : 'bottom';
            this.st[pos].busy = false;
            this.st[pos].end = true;
            this._setState(pos, this._hasContent() ? 'finished' : 'empty');
            this._render(pos);
            this._renderEmpty();
            return this;
        },

        fail: function (pos, err) {
            pos = (pos === 'top') ? 'top' : 'bottom';
            var s = this.st[pos];
            s.busy = false;
            this._setState(pos, 'error');
            this._render(pos);
            if (isFn(this.o.onError)) { this.o.onError(err, pos); }
            return this;
        },

        lock: function (pos) {
            pos = (pos === 'top') ? 'top' : 'bottom';
            this.st[pos].locked = true;
            return this;
        },

        unlock: function (pos) {
            pos = (pos === 'top') ? 'top' : 'bottom';
            this.st[pos].locked = false;
            this.check();
            return this;
        },

        scrollTo: function (y, animate) {
            var self = this, from = this._scrollTop();
            y = Math.max(0, y || 0);
            if (animate && !this.isWindow) {
                var steps = 10, i = 0;
                if (this._scrollTimer) { clearInterval(this._scrollTimer); }
                var timer = setInterval(function () {
                    i++;
                    self.scroller.scrollTop = from + (y - from) * i / steps;
                    if (i >= steps) { clearInterval(timer); self._scrollTimer = null; }
                }, 16);
                this._scrollTimer = timer;
                return this;
            }
            if (this.isWindow) { window.scrollTo(0, y); }
            else { this.scroller.scrollTop = y; }
            return this;
        },

        getState: function () {
            return {
                bottom: this.st.bottom.state,
                top: this.st.top.state,
                refreshing: this._refreshing,
                page: this.st.bottom.page,
                cursor: this.st.bottom.cursor
            };
        },

        setOptions: function (opts) {
            var k, needWarn = [];
            opts = opts || {};
            for (k in opts) {
                if (!Object.prototype.hasOwnProperty.call(opts, k)) { continue; }
                if (!RUNTIME_KEYS[k]) { needWarn.push(k); continue; }
                if (k === 'text') { this.o.text = extend(extend({}, this.o.text), opts.text); }
                else if (k === 'pullRefresh') { this.o.pullRefresh = extend(extend({}, this.o.pullRefresh), opts.pullRefresh); this._renderPull(); }
                else { this.o[k] = opts[k]; }
            }
            if (needWarn.length) {
                warn('这些参数需要重建实例才生效：' + needWarn.join('、'));
            }
            this._render('bottom');
            this._render('top');
            this.check();
            return this;
        },

        reset: function (opts) {
            opts = opts || {};
            var keepScroll = !!opts.keepScroll;
            var y = this._scrollTop();
            var cfg = {}, k;

            for (k in this.o) {
                if (Object.prototype.hasOwnProperty.call(this.o, k)) { cfg[k] = this.o[k]; }
            }
            for (k in opts) {
                if (Object.prototype.hasOwnProperty.call(opts, k) && k !== 'keepScroll') { cfg[k] = opts[k]; }
            }
            cfg.el = this.root;

            this._teardown();
            this.o = normalize(cfg, null);
            this._destroyed = false;
            this._refreshing = false;
            this._drag = null;
            this._keys = {};
            this._auto = 0;
            this._rebuild();

            var self = this;
            setTimeout(function () {
                if (self._destroyed) { return; }
                if (keepScroll) { self.scrollTo(y); }
                self.check();
            }, 0);
            return this;
        },

        destroy: function () {
            this._teardown();
            this.st = { bottom: {}, top: {} };
            return this;
        }
    };

    /* ================= 全局入口：大小写、new 与否都放开 ================= */

    NS.LoadMore = LoadMore;
    NS.loadMore = LoadMore;
    NS.loadmore = LoadMore;
    window.melLoadMore = LoadMore;
    window.melloadmore = LoadMore;

})(window, document);
