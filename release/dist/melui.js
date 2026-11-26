(function (global, factory) {
  typeof exports === 'object' && typeof module !== 'undefined' ? module.exports = factory() :
  typeof define === 'function' && define.amd ? define(factory) :
  (global = typeof globalThis !== 'undefined' ? globalThis : global || self, global.MelUi = factory());
})(this, (function () { 'use strict';

  /**
   * @File    polyfill.js
   * @Desc    MelUI Core 兼容补丁：只补 MelUI 与常见业务会用到、且 IE9~11 缺失的能力
   * @Version 0.1.2
   * @Date    2026-11-19
   * @PubDate 2026-11-20 18:40:11
   * @Author  ChenMufeng
   *
   * ── 层级定位：core 基础兼容层 ────────────────────────────
   * 只做“缺失才补”的守卫式补丁，现代浏览器加载后全部跳过，不覆盖原生实现。
   * 本文件不导出任何业务 API，仅由 src/index.js 在最前面 import 一次。
   *
   * 【为什么只产一份 core】不给现代浏览器单独出 -modern 产物：
   *   同一份 melui.js 在 IE9 执行补丁、在现代浏览器全部跳过，行为一致，
   *   业务不需要判断“我该引哪个文件”。
   *
   * 【刻意不补】
   *   Date.prototype.format：会污染全局 Date，MelUi 用 util.date.dateFormat；
   *   String.prototype.trim / Object.keys：IE9 已原生支持，无需重复。
   * ──────────────────────────────────────────────────────
   */

  /* ==================== Function ==================== */

  /**
   * Function.prototype.bind（IE9 已原生支持，这里只兜底更老环境）
   * 保留原生 bind 的部分参数与构造调用语义
   */
   function polyfillBind() {
    if (Function.prototype.bind) {
      return;
    }
    Function.prototype.bind = function (context) {
      var fn = this;
      var args = Array.prototype.slice.call(arguments, 1);
      var Noop = function () {};
      var bound;

      if (typeof fn !== 'function') {
        throw new TypeError('Function.prototype.bind - 被绑定的对象不是函数');
      }
      bound = function () {
        var innerArgs = Array.prototype.slice.call(arguments);
        return fn.apply(this instanceof Noop ? this : context, args.concat(innerArgs));
      };
      if (fn.prototype) {
        Noop.prototype = fn.prototype;
        bound.prototype = new Noop();
      }
      return bound;
    };
  }

  /* ==================== Array ==================== */

  /**
   * Array.prototype.filter
   */
  function polyfillArrayFilter() {
    if (Array.prototype.filter) {
      return;
    }
    Array.prototype.filter = function (fn, thisArg) {
      var len = this.length >>> 0;
      var result = [];
      var i;
      if (typeof fn !== 'function') {
        throw new TypeError('Array.prototype.filter 的参数必须是函数');
      }
      for (i = 0; i < len; i++) {
        if (i in this && fn.call(thisArg, this[i], i, this)) {
          result.push(this[i]);
        }
      }
      return result;
    };
  }

  /**
   * Array.prototype.indexOf
   */
  function polyfillArrayIndexOf() {
    if (Array.prototype.indexOf) {
      return;
    }
    Array.prototype.indexOf = function (item, fromIndex) {
      var len = this.length >>> 0;
      var from = Number(fromIndex) || 0;
      from = from < 0 ? Math.ceil(from) : Math.floor(from);
      if (from < 0) {
        from += len;
      }
      for (; from < len; from++) {
        if (from in this && this[from] === item) {
          return from;
        }
      }
      return -1;
    };
  }

  /**
   * Array.prototype.forEach
   */
  function polyfillArrayForEach() {
    if (Array.prototype.forEach) {
      return;
    }
    Array.prototype.forEach = function (fn, thisArg) {
      var len = this.length >>> 0;
      var i;
      if (typeof fn !== 'function') {
        throw new TypeError('Array.prototype.forEach 的参数必须是函数');
      }
      for (i = 0; i < len; i++) {
        if (i in this) {
          fn.call(thisArg, this[i], i, this);
        }
      }
    };
  }

  /**
   * Array.from（IE11 及以下缺失）
   * 只处理数组、类数组、字符串；不依赖 Symbol.iterator（IE 没有）
   */
  function polyfillArrayFrom() {
    var toStr;
    var isCallable;
    var toInteger;
    var toLength;

    if (Array.from) {
      return;
    }
    toStr = Object.prototype.toString;
    isCallable = function (fn) {
      return typeof fn === 'function' || toStr.call(fn) === '[object Function]';
    };
    toInteger = function (value) {
      var number = Number(value);
      if (isNaN(number)) {
        return 0;
      }
      if (number === 0 || !isFinite(number)) {
        return number;
      }
      return (number > 0 ? 1 : -1) * Math.floor(Math.abs(number));
    };
    toLength = function (value) {
      var len = toInteger(value);
      return Math.min(Math.max(len, 0), 9007199254740991);
    };
    Array.from = function (arrayLike, mapFn, thisArg) {
      var items = Object(arrayLike);
      var len;
      var result;
      var i;
      if (arrayLike == null) {
        throw new TypeError('Array.from 的参数不能为 null 或 undefined');
      }
      if (typeof mapFn !== 'undefined' && !isCallable(mapFn)) {
        throw new TypeError('Array.from 的第二个参数必须是函数');
      }
      len = toLength(items.length);
      result = new Array(len);
      for (i = 0; i < len; i++) {
        if (typeof mapFn === 'undefined') {
          result[i] = items[i];
        } else {
          result[i] = mapFn.call(thisArg, items[i], i);
        }
      }
      result.length = len;
      return result;
    };
  }

  /* ==================== Document ==================== */

  /**
   * document.getElementsByClassName（IE8 及以下缺失）
   * 注意：返回数组而不是 NodeList，与原生有差异，只作兜底
   */
  function polyfillGetElementsByClassName() {
    if (document.getElementsByClassName) {
      return;
    }
    document.getElementsByClassName = function (className, element) {
      var root = element || document;
      var children = root.getElementsByTagName('*');
      var result = [];
      var i;
      var classes;
      for (i = 0; i < children.length; i++) {
        classes = ' ' + children[i].className + ' ';
        classes = classes.replace(/\s+/g, ' ');
        if (classes.indexOf(' ' + className + ' ') > -1) {
          result.push(children[i]);
        }
      }
      return result;
    };
  }

  /* ==================== Element ==================== */

  /**
   * Element.prototype.matches（IE9~11 缺失，优先用厂商前缀版本）
   */
  function polyfillMatches() {
    var proto;

    if (typeof Element === 'undefined' || !Element.prototype) {
      return;
    }
    proto = Element.prototype;
    if (proto.matches) {
      return;
    }
    proto.matches = proto.msMatchesSelector ||
      proto.webkitMatchesSelector ||
      proto.mozMatchesSelector ||
      function (selector) {
        var nodes = (this.document || this.ownerDocument).querySelectorAll(selector);
        var i = nodes.length;
        while (i--) {
          if (nodes[i] === this) {
            return true;
          }
        }
        return false;
      };
  }

  /**
   * Element.prototype.closest（IE11 及以下缺失）
   */
  function polyfillClosest() {
    var proto;

    if (typeof Element === 'undefined' || !Element.prototype) {
      return;
    }
    proto = Element.prototype;
    if (proto.closest) {
      return;
    }
    proto.closest = function (selector) {
      var el = this;
      do {
        if (!el || el.nodeType !== 1) {
          return null;
        }
        if (proto.matches.call(el, selector)) {
          return el;
        }
        el = el.parentElement || el.parentNode;
      } while (el && el.nodeType === 1);
      return null;
    };
  }

  /**
   * Element.prototype.classList（IE9 / IE10 缺失）
   * 用 defineProperty 挂 getter，每个元素独立一份，避免共用一个实例造成串值。
   * 只实现常用方法：add / remove / toggle / contains / item / length / value / toString。
   */
  function polyfillClassList() {
    var proto;
    var descriptor;

    if (typeof Element === 'undefined' || !Element.prototype) {
      return;
    }
    proto = Element.prototype;

    // 不能直接读 proto.classList：现代浏览器在这里挂的是原生 getter，
    // this 指向 Element.prototype 而不是元素，会抛 Illegal invocation。
    // 用 descriptor 判断原生实现；data 属性值为 undefined 时仍继续补。
    try {
      descriptor = Object.getOwnPropertyDescriptor
        ? Object.getOwnPropertyDescriptor(proto, 'classList')
        : null;
    } catch (e) {
      descriptor = null;
    }

    if (descriptor) {
      if (descriptor.get || descriptor.set || typeof descriptor.value !== 'undefined') {
        return;
      }
    } else if ('classList' in proto) {
      return;
    }

    if (!Object.defineProperty) {
      return;
    }

    function createClassList(el) {
      function read() {
        var names = el.className ? el.className.replace(/^\s+|\s+$/g, '').split(/\s+/) : [];
        var result = [];
        var i;
        for (i = 0; i < names.length; i++) {
          if (names[i]) {
            result.push(names[i]);
          }
        }
        return result;
      }

      function write(names) {
        el.className = names.join(' ');
      }

      function contains(token) {
        var names = read();
        var i;
        for (i = 0; i < names.length; i++) {
          if (names[i] === token) {
            return true;
          }
        }
        return false;
      }

      var list = {
        add: function () {
          var names = read();
          var i;
          for (i = 0; i < arguments.length; i++) {
            if (!contains(arguments[i])) {
              names.push(arguments[i]);
            }
          }
          write(names);
        },
        remove: function () {
          var names = read();
          var token;
          var i;
          var j;
          for (i = 0; i < arguments.length; i++) {
            token = arguments[i];
            for (j = names.length - 1; j >= 0; j--) {
              if (names[j] === token) {
                names.splice(j, 1);
              }
            }
          }
          write(names);
        },
        toggle: function (token, force) {
          if (force === true) {
            this.add(token);
            return true;
          }
          if (force === false) {
            this.remove(token);
            return false;
          }
          if (contains(token)) {
            this.remove(token);
            return false;
          }
          this.add(token);
          return true;
        },
        contains: contains,
        item: function (index) {
          return read()[index] || null;
        },
        toString: function () {
          return read().join(' ');
        }
      };

      // IE9 的对象字面量不写 get 语法，统一用 defineProperty 挂动态属性
      try {
        Object.defineProperty(list, 'length', {
          get: function () {
            return read().length;
          }
        });
        Object.defineProperty(list, 'value', {
          get: function () {
            return read().join(' ');
          }
        });
      } catch (e) {
        /* 极老环境不支持访问器属性时，至少保留方法可用 */
      }
      return list;
    }

    try {
      Object.defineProperty(proto, 'classList', {
        configurable: true,
        get: function () {
          if (!this.__melClassList) {
            this.__melClassList = createClassList(this);
          }
          return this.__melClassList;
        }
      });
    } catch (e) {
      /* 部分老 IE 不支持在 DOM 原型上 defineProperty，保持无 classList，不阻断主流程 */
    }
  }

  /**
   * 执行全部补丁（可重复调用，已有原生实现全部跳过）
   */
  function applyPolyfills() {
    polyfillBind();
    polyfillArrayFilter();
    polyfillArrayIndexOf();
    polyfillArrayForEach();
    polyfillArrayFrom();
    polyfillGetElementsByClassName();
    polyfillMatches();
    polyfillClosest();
    polyfillClassList();
  }

  // 模块加载即执行，业务无需手动调用
  applyPolyfills();

  /**
   * 布局组件
   * @Date: 2026-08-11
   * @PubDate: 2026-11-13 15:38:37
   */
  (function () {
      var MelUi = window.MelUi || {};

      /**
       * melui.formItemAutoStack
       * 监听 mel‑form‑item‑‑search 容器宽度，自动增删 mel‑form‑item‑‑stack 类
       * @param {Object} options 配置项
       * @param {HTMLElement} [options.root] 根容器，限定扫描范围；不传默认 document
       * @param {Number} [options.threshold] 堆叠判定阈值px，默认220
       * @returns {Object} instance {destroy:function} 销毁实例方法
       */
      MelUi.formItemAutoStack = function (options) {
          var defaults = {
              threshold: 220,
              root: document
          };
          var opt = {};
          var key;
          for (key in defaults) {
              if (defaults.hasOwnProperty(key)) {
                  opt[key] = defaults[key];
              }
          }
          if (options && typeof options === 'object') {
              for (key in options) {
                  if (options.hasOwnProperty(key)) {
                      opt[key] = options[key];
                  }
              }
          }

          var rootEl = opt.root;
          var threshold = Number(opt.threshold) || 220;

          if (rootEl.__melAutoStackInstance) {
              return rootEl.__melAutoStackInstance;
          }

          var throttleTimer = null;
          var resizeObserver = null;

          function updateStackState() {
              var itemList = rootEl.querySelectorAll('.mel-form-item--search');
              var i;
              var item;
              var itemWidth;
              for (i = 0; i < itemList.length; i++) {
                  item = itemList[i];
                  itemWidth = item.offsetWidth;
                  if (itemWidth < threshold) {
                      item.classList.add('mel-form-item--stack');
                  } else {
                      item.classList.remove('mel-form-item--stack');
                  }
              }
          }

          function throttleUpdate() {
              if (throttleTimer) {
                  clearTimeout(throttleTimer);
              }
              throttleTimer = setTimeout(function () {
                  updateStackState();
              }, 100);
          }

          if (window.ResizeObserver) {
              resizeObserver = new ResizeObserver(throttleUpdate);
              resizeObserver.observe(rootEl);
          } else {
              window.addEventListener('resize', throttleUpdate);
          }
          updateStackState();

          function destroy() {
              var itemList;
              var i;
              var item;
              if (throttleTimer) {
                  clearTimeout(throttleTimer);
                  throttleTimer = null;
              }
              if (resizeObserver) {
                  resizeObserver.disconnect();
                  resizeObserver = null;
              } else {
                  window.removeEventListener('resize', throttleUpdate);
              }
              // 销毁时清除root范围内所有stack类，还原同行布局
              itemList = rootEl.querySelectorAll('.mel-form-item--search');
              for (i = 0; i < itemList.length; i++) {
                  item = itemList[i];
                  item.classList.remove('mel-form-item--stack');
              }
              rootEl.__melAutoStackInstance = null;
          }

          var instance = {
              destroy: destroy,
              // 供demo外部更新阈值
              setThreshold: function (val) {
                  threshold = Number(val) || 220;
                  updateStackState();
              }
          };
          rootEl.__melAutoStackInstance = instance;
          return instance;
      };

      // 暴露到全局
      window.MelUi = MelUi;
      window.melui = MelUi;
  })();

  /**
   * MelUi 弹窗对话框组件
   * 版本：v1.2.3 beta 1.0.9
   * 创建日期：2026-08-10
   * 更新日期：2026-09-11
   * 兼容：IE9/10/11
   * 调用方式：
      构造创建：new MelUi.Dialog({配置参数})
      快捷调用：MelUi.alert() / MelUi.confirm() / MelUi.prompt()
   */
      (function (window) {
      
          var zIndexSeed = 2000;          // 弹窗 z-index 自增种子
          var dialogLockCount = 0;        // 弹窗实例计数，控制页面滚动锁
          var pageScrollState = null;     // 页面滚动原始状态
      
          //==================== 模态弹窗默认参数 ====================
          var defaults = {
              title: "", // 弹窗标题(可选)。空字符串不渲染标题栏。
              theme: "info", // 按钮主题(可选)。值：info/success/warning/danger/default。
              type: "", // 内容警示图标类型(可选)。值：success/warning/error/info。空不显示图标。
              showClose: true, // 是否显示右上角关闭叉号(可选)。值：true是,false否。
              mask: true, // 是否显示遮罩层(可选)。值：true是,false否。
              maskClosable: true, // 点击遮罩是否关闭弹窗(可选)。值：true是,false否。
              animate: false, // 打开弹窗前是否显示转圈(可选)。值：true无文字转圈，字符串作为转圈文字，false不显示。
              delay: "auto", // 转圈显示时长(可选)。值：auto自动(500ms)，或数字毫秒。
              btnDirection: "horizontal", // 按钮排布方向(可选)。值：horizontal横向,vert竖向。
              btnFullWidth: false, // 按钮是否通栏铺满整行(可选)。值：true是,false否。横向时按钮在一行内等分，竖向时才垂直排列。
              btnDisabled: false, // 是否一键禁用全部底部按钮(可选)。值：true是,false否。
              buttons: null, // 自定义按钮数组，优先级最高(可选)。数组项格式：{ text: "按钮文字", type: "按钮类型" }；type值：info/success/warning/danger/default/primary。
              message: "", // 普通文本内容(可选)。dangerouslyUseHTMLString=true时该字段无效。
              content: "", // HTML内容(可选)。仅dangerouslyUseHTMLString=true生效。
              dangerouslyUseHTMLString: false, // 是否开启HTML解析(可选)。值：true是,false否。开启后使用content字段。
              center: false, // 是否整体居中布局(可选)。值：true是,false否。true时header、body、footer全部内容水平居中。
              textCenter: false, // 是否仅正文文本居中(可选)。值：true是,false否。优先级高于center。
              fullScreen: false, // 是否全屏弹窗(可选)。值：true是,false否。
              width: "auto", // 弹窗宽度(可选)。auto使用组件默认，支持数字、px、百分比。
              height: "auto", // 弹窗整体高度(可选)。auto使用组件默认，支持数字、px、百分比。
              footerStickyBottom: true, // 设置height或fullScreen时，按钮是否固定在弹窗底部(可选)。值：true是,false否。
              contentMaxHeight: "", // 内容区域最大高度(可选)。height生效时本参数失效。
              fontSize: "", // 内容区文字大小(可选)。空则使用默认16px，支持数字、px。
              device: "", // 一键移动端模式(可选)。值："phone"开启，空不开启；不自动UA检测。
              prompt: { // prompt输入框专属配置(可选)。仅调用prompt()时生效
                  inputType: "input", // 输入框类型(可选)。值：input单行,textarea多行。
                  placeholder: "", // 输入框占位提示文字(可选)。
                  defaultValue: "", // 输入框默认值(可选)。
                  unit: "" // 输入框右侧单位文字，例：元、㎡(可选)。
              },
              onClick: null, // 按钮点击回调(可选)。ret为按钮序号从1开始；prompt会附带输入框value。
              onOpen: null, // 弹窗打开完成回调(可选)。DOM已挂载完成，入参为当前实例。
              onClose: null // 弹窗关闭回调(可选)。所有关闭方式均触发；return false可阻止关闭，入参为当前实例。
          };
      
          //==================== Tip 默认参数（独立组件） ====================
          var tipDefaults = {
              type: "info", // 提示类型(可选)。值：success/warning(warn别名)/error/info/plain。
              message: "", // 提示文本内容(可选)。
              duration: 3000, // 自动关闭延时(毫秒)(可选)。0=常驻不自动关闭。
              position: "top", // 弹出位置(可选)。值：top顶部,bottom底部。
              mask: false, // 是否开启遮罩(可选)。值：true是,false否。
              dangerouslyUseHTMLString: false, // 是否开启HTML解析(可选)。值：true是,false否。
              onClose: null // 关闭回调(可选)。Tip不支持拦截关闭。
          };
      
          //==================== Toast 默认参数（独立组件） ====================
          var toastDefaults = {
              type: "info", // 提示类型(可选)。值：success/warning(warn别名)/error/info/plain。
              message: "", // 提示文本内容(可选)。
              duration: 2000, // 自动关闭延时(毫秒)(可选)。0=常驻不自动关闭。
              position: "center", // 弹出位置(可选)。值：center居中,top顶部,bottom底部。
              mask: false, // 是否开启遮罩(可选)。值：true是,false否。
              dangerouslyUseHTMLString: false, // 是否开启HTML解析(可选)。值：true是,false否。
              onClose: null // 关闭回调(可选)。Toast不支持拦截关闭。
          };
      
          // 提示组件实例队列（按position分组，用于堆叠位移）
          var tipQueue = { top: [], bottom: [] };
          var toastQueue = { top: [], bottom: [], center: [] };
      
          // 提示图标字符
          var typeIconMap = {
              info: "ⓘ",
              success: "√",
              warning: "⚠",
              error: "ⓧ"
          };
      
          /**
           * 尺寸解析：数字自动补px，px/百分比字符串原样返回
           * @param {*} val
           * @returns {string}
           */
          function parseSize(val) {
              if (val === null || val === undefined || val === "") {
                  return "";
              }
              if (typeof val === "number") {
                  if (val <= 0) return "";
                  return val + "px";
              }
              var str = String(val);
              // auto 表示使用CSS默认尺寸，不写内联样式（否则会覆盖CSS的响应式宽度）
              if (str.toLowerCase() === "auto") {
                  return "";
              }
              if (/^\d+$/.test(str)) {
                  return str + "px";
              }
              return str;
          }
      
          /**
           * 对象浅拷贝合并
           * @returns {Object}
           */
          function extend() {
              var target = arguments[0] || {};
              var len = arguments.length;
              for (var i = 1; i < len; i++) {
                  var obj = arguments[i];
                  if (!obj) continue;
                  for (var key in obj) {
                      if (Object.prototype.hasOwnProperty.call(obj, key)) {
                          target[key] = obj[key];
                      }
                  }
              }
              return target;
          }
      
          /**
           * HTML转义防XSS
           * @param {string} str
           * @returns {string}
           */
          function escapeHtml(str) {
              if (!str) return "";
              return String(str)
                  .replace(/&/g, "&amp;")
                  .replace(/</g, "&lt;")
                  .replace(/>/g, "&gt;")
                  .replace(/"/g, "&quot;")
                  .replace(/'/g, "&#039;");
          }
      
          /**
           * 追加className（IE9不支持classList，统一用字符串操作）
           * @param {Element} el
           * @param {string} cls
           */
          function addClass(el, cls) {
              var cur = el.className || "";
              if ((" " + cur + " ").indexOf(" " + cls + " ") === -1) {
                  el.className = cur + (cur ? " " : "") + cls;
              }
          }
      
          //==================== 打开前转圈（animate参数，组件私有） ====================
          var spinnerEl = null;          // 转圈遮罩容器
          var spinnerTimer = null;       // 旋转定时器
          var spinnerDeg = 0;            // 当前旋转角度
      
          /**
           * 显示转圈：全屏半透明遮罩 + 居中圆环 + 可选文字
           * 旋转用JS定时器驱动，兼容IE9（IE9不支持CSS animation）
           * @param {string} text 转圈下方文字，可为空
           */
          function showSpinner(text) {
              destroySpinner();
              var mask = document.createElement("div");
              mask.className = "mel-animate-mask";
              var box = document.createElement("div");
              box.className = "mel-animate-box";
              var circle = document.createElement("div");
              circle.className = "mel-animate-circle";
              box.appendChild(circle);
              if (text) {
                  var textDom = document.createElement("div");
                  textDom.className = "mel-animate-text";
                  textDom.innerHTML = escapeHtml(text);
                  box.appendChild(textDom);
              }
              mask.appendChild(box);
              document.body.appendChild(mask);
              spinnerEl = mask;
              spinnerDeg = 0;
              spinnerTimer = setInterval(function () {
                  spinnerDeg = (spinnerDeg + 6) % 360;
                  if (circle.style) {
                      circle.style.msTransform = "rotate(" + spinnerDeg + "deg)";
                      circle.style.transform = "rotate(" + spinnerDeg + "deg)";
                  }
              }, 16);
          }
      
          /**
           * 销毁转圈
           */
          function destroySpinner() {
              if (spinnerTimer) {
                  clearInterval(spinnerTimer);
                  spinnerTimer = null;
              }
              if (spinnerEl && spinnerEl.parentNode) {
                  document.body.removeChild(spinnerEl);
              }
              spinnerEl = null;
          }
      
          /**
           * 锁定页面滚动（计数器：存在任意弹窗即锁定，全部关闭才恢复）
           */
          function lockPageScroll() {
              if (dialogLockCount === 0) {
                  pageScrollState = {
                      htmlOverflow: document.documentElement.style.overflow,
                      bodyOverflow: document.body.style.overflow
                  };
                  document.documentElement.style.overflow = "hidden";
                  document.body.style.overflow = "hidden";
              }
              dialogLockCount++;
          }
      
          /**
           * 解锁页面滚动
           */
          function unlockPageScroll() {
              if (dialogLockCount <= 0) return;
              dialogLockCount--;
              if (dialogLockCount === 0 && pageScrollState) {
                  document.documentElement.style.overflow = pageScrollState.htmlOverflow || "";
                  document.body.style.overflow = pageScrollState.bodyOverflow || "";
                  pageScrollState = null;
              }
          }
      
          //==================== 模态弹窗 ====================
          /**
           * @param {Object} opts
           */
          function Dialog(opts) {
              opts = opts || {};
              var opt = this.options = extend({}, defaults, opts);
      
              // 参数优先级：height 生效时 contentMaxHeight 失效
              if (opt.height !== "auto" && opt.height !== "" && opt.height != null && opt.contentMaxHeight) {
                  opt.contentMaxHeight = "";
              }
      
              // phone 模式默认值（用户显式传入优先）
              if (opt.device === "phone") {
                  if (opts.showClose === undefined) opt.showClose = false;
                  if (opts.btnFullWidth === undefined) opt.btnFullWidth = true;
              }
      
              this.zIndex = zIndexSeed++;
              this.mask = null;
              this.wrap = null;
              this.headerDom = null;
              this.bodyDom = null;
              this.footerDom = null;
              this.inputEl = null;
      
              // animate：打开前先显示转圈（纯反馈特效），delay后创建弹窗并自动关闭转圈
              if (opt.animate) {
                  var self = this;
                  var spinText = typeof opt.animate === "string" ? opt.animate : "";
                  showSpinner(spinText);
                  lockPageScroll(); // 转圈期间锁定页面滚动
                  var delayMs = parseInt(opt.delay, 10);
                  if (!delayMs || delayMs <= 0) {
                      delayMs = 500; // auto/0/空 → 自动时长500ms
                  }
                  setTimeout(function () {
                      self.create();
                      self.bindEvent();
                      lockPageScroll();   // 弹窗锁（spinner锁+弹窗锁）
                      destroySpinner();   // 弹窗出现，转圈自动关闭
                      unlockPageScroll(); // 释放spinner的锁，保留弹窗锁
                      self.layoutFixed();
                      if (typeof opt.onOpen === "function") {
                          opt.onOpen(self);
                      }
                  }, delayMs);
                  return;
              }
      
              this.create();
              this.bindEvent();
              lockPageScroll();
              this.layoutFixed();
              if (typeof opt.onOpen === "function") {
                  opt.onOpen(this);
              }
          }
      
          Dialog.prototype.create = function () {
              var opt = this.options;
              var self = this;
      
              // 遮罩
              this.mask = document.createElement("div");
              this.mask.className = "mel-dialog-mask";
              this.mask.style.zIndex = this.zIndex;
              if (!opt.mask) {
                  this.mask.style.display = "none";
              }
              this.mask.onclick = function () {
                  if (opt.maskClosable) self.close();
              };
      
              // 弹窗容器
              this.wrap = document.createElement("div");
              this.wrap.className = "mel-dialog-wrap";
              this.wrap.style.zIndex = this.zIndex + 1;
              addClass(this.wrap, "theme-" + (opt.theme || "info"));
              if (opt.fullScreen) addClass(this.wrap, "is-fullscreen");
              if (opt.center) addClass(this.wrap, "layout-center");
              if (opt.textCenter) addClass(this.wrap, "text-center");
              if (opt.device === "phone") addClass(this.wrap, "is-phone");
              if (opt.title) {
                  addClass(this.wrap, "has-header");
              } else {
                  addClass(this.wrap, "no-header");
              }
      
              // 尺寸（fullScreen 忽略 width/height）
              if (!opt.fullScreen) {
                  var w = parseSize(opt.width);
                  if (w) this.wrap.style.width = w;
                  var h = parseSize(opt.height);
                  if (h) this.wrap.style.height = h;
              }
      
              // 关闭按钮：独立于 header，title为空也渲染
              if (opt.showClose) {
                  var closeBtn = document.createElement("div");
                  closeBtn.className = "mel-dialog-close";
                  closeBtn.onclick = function () {
                      self.close();
                  };
                  this.wrap.appendChild(closeBtn);
              }
      
              // header（标题前不渲染type图标，图标统一在内容前）
              if (opt.title) {
                  this.headerDom = document.createElement("div");
                  this.headerDom.className = "mel-dialog-header";
                  if (opt.showClose) {
                      addClass(this.headerDom, "has-close");
                  }
                  var titleDom = document.createElement("div");
                  titleDom.className = "mel-dialog-title";
                  titleDom.innerHTML = escapeHtml(opt.title);
                  this.headerDom.appendChild(titleDom);
                  this.wrap.appendChild(this.headerDom);
              }
      
              // body（内容统一包裹在 inner 中，支持无标题/手机模式垂直居中）
              this.bodyDom = document.createElement("div");
              this.bodyDom.className = "mel-dialog-body";
              if (opt.contentMaxHeight) {
                  this.bodyDom.style.maxHeight = parseSize(opt.contentMaxHeight);
                  this.bodyDom.style.overflowY = "auto";
              }
              if (opt.fontSize) {
                  this.bodyDom.style.fontSize = parseSize(opt.fontSize);
              }
              var bodyHtml = "";
              if (opt.dangerouslyUseHTMLString) {
                  bodyHtml += opt.content || "";
              } else {
                  // type 警示图标与 message 同行（均为 inline 元素）
                  if (opt.type && typeIconMap[opt.type]) {
                      bodyHtml += '<span class="mel-dialog-body-icon mel-icon-' + opt.type + '">' + typeIconMap[opt.type] + '</span>';
                  }
                  bodyHtml += '<span class="mel-dialog-msg">' + escapeHtml(opt.message) + '</span>';
              }
              // prompt 输入区
              if (opt._isPrompt === true) {
                  var p = opt.prompt || {};
                  bodyHtml += '<div class="mel-dialog-input-wrap">';
                  if (p.inputType === "textarea") {
                      bodyHtml += '<textarea class="mel-dialog-textarea" placeholder="' + escapeHtml(p.placeholder || "") + '">' + escapeHtml(p.defaultValue || "") + '</textarea>';
                  } else {
                      bodyHtml += '<input class="mel-dialog-input" type="text" placeholder="' + escapeHtml(p.placeholder || "") + '" value="' + escapeHtml(p.defaultValue || "") + '">';
                  }
                  if (p.unit) {
                      bodyHtml += '<span class="mel-dialog-input-unit">' + escapeHtml(p.unit) + '</span>';
                  }
                  bodyHtml += '</div>';
              }
              var inner = document.createElement("div");
              inner.className = "mel-dialog-body-inner";
              inner.innerHTML = bodyHtml;
              this.bodyDom.appendChild(inner);
      
              // 无标题弹窗：内容垂直居中
              if (!opt.title) {
                  addClass(this.bodyDom, "vert-center");
              }
              // phone 模式纯文字（message）垂直居中
              if (opt.device === "phone" && !opt.dangerouslyUseHTMLString && opt._isPrompt !== true) {
                  addClass(this.bodyDom, "vert-center");
              }
              this.wrap.appendChild(this.bodyDom);
      
              // footer
              this.createFooter();
              this.wrap.appendChild(this.footerDom);
      
              document.body.appendChild(this.mask);
              document.body.appendChild(this.wrap);
      
              // prompt 输入框引用
              if (opt._isPrompt === true) {
                  if ((opt.prompt || {}).inputType === "textarea") {
                      this.inputEl = this.bodyDom.querySelector(".mel-dialog-textarea");
                  } else {
                      this.inputEl = this.bodyDom.querySelector(".mel-dialog-input");
                  }
              }
      
              // 无标题：body顶到弹窗顶部导致message视觉偏上，
              // 补偿 footer 一半高度，使 message 落在弹窗视觉平衡位置（略偏上）
              if (!opt.title) {
                  setTimeout(function () {
                      var footerH = self.footerDom ? self.footerDom.offsetHeight : 0;
                      if (footerH > 0) {
                          self.bodyDom.style.paddingTop = (20 + Math.floor(footerH / 2)) + "px";
                      }
                  }, 0);
              }
          };
      
          Dialog.prototype.createFooter = function () {
              var opt = this.options;
              var raw = opt.buttons || [];
              var btnArr = [];
              // 归一化：支持字符串快捷写法，如 ["取消","确定"]
              // 字符串项默认 default（灰）；数组最后一项若是字符串则用弹窗主题色
              for (var i = 0; i < raw.length; i++) {
                  var item = raw[i];
                  if (typeof item === "string") {
                      btnArr.push({
                          text: item,
                          type: (i === raw.length - 1) ? (opt.theme || "info") : "default"
                      });
                  } else {
                      btnArr.push(item);
                  }
              }
              this.footerDom = document.createElement("div");
              var footerClass = "mel-dialog-footer";
              if (opt.btnDirection === "vert") footerClass += " mel-dialog-footer-vert";
              if (opt.btnFullWidth) footerClass += " mel-dialog-footer-full";
              this.footerDom.className = footerClass;
              for (var j = 0; j < btnArr.length; j++) {
                  var item2 = btnArr[j];
                  var btn = document.createElement("button");
                  btn.type = "button";
                  btn.className = "mel-dialog-btn mel-btn-" + (item2.type || "default");
                  btn.setAttribute("data-index", j + 1);
                  if (opt.btnDisabled) {
                      btn.disabled = true;
                  }
                  btn.innerHTML = escapeHtml(item2.text);
                  this.footerDom.appendChild(btn);
              }
              // 通栏铺满（横向）：按按钮数量计算等分宽度，兼容IE9
              if (opt.btnFullWidth && opt.btnDirection !== "vert") {
                  var n = this.footerDom.children.length;
                  if (n > 0) {
                      var gap = opt.device === "phone" ? 0 : 2; // 按钮间距（百分比）；phone模式按钮紧贴，靠分隔线区分
                      var w = (100 - gap * (n - 1)) / n;
                      for (var k = 0; k < n; k++) {
                          var b = this.footerDom.children[k];
                          b.style.width = w + "%";
                          b.style.boxSizing = "border-box";
                          if (k < n - 1 && gap > 0) {
                              b.style.marginRight = gap + "%";
                          }
                      }
                  }
              }
          };
      
          Dialog.prototype.bindEvent = function () {
              var self = this;
              var opt = this.options;
      
              // 阻止弹窗内部点击冒泡到遮罩
              this.wrap.onclick = function (e) {
                  e = e || window.event;
                  if (e.stopPropagation) e.stopPropagation();
              };
      
              // footer 按钮事件委托
              this.footerDom.onclick = function (e) {
                  e = e || window.event;
                  var target = e.target || e.srcElement;
                  while (target && target !== self.footerDom && target.tagName !== "BUTTON") {
                      target = target.parentNode;
                  }
                  if (!target || target === self.footerDom) return;
                  var idx = parseInt(target.getAttribute("data-index"), 10);
                  if (opt.btnDisabled) return;
                  if (typeof opt.onClick === "function") {
                      if (self.inputEl) {
                          opt.onClick(idx, self.inputEl.value);
                      } else {
                          opt.onClick(idx);
                      }
                  }
                  self.close();
              };
          };
      
          /**
           * 固定高度布局：
           * 1. footerStickyBottom=true（默认）：内容区占满剩余高度并内部滚动，按钮钉在底部；
           *    prompt 且为 textarea 时，输入框自动占满内容区高度。
           * 2. footerStickyBottom=false：按钮跟随内容，弹窗整体内部滚动，避免内容被截断。
           * （IE9无flex，全部用JS计算高度）
           */
          Dialog.prototype.layoutFixed = function () {
              var opt = this.options;
              var hasFixedHeight = opt.fullScreen || (opt.height !== "auto" && opt.height !== "" && opt.height != null);
              if (!hasFixedHeight) return;
              var self = this;
              setTimeout(function () {
                  var headerH = self.headerDom ? self.headerDom.offsetHeight : 0;
                  var footerH = self.footerDom ? self.footerDom.offsetHeight : 0;
                  var wrapH = self.wrap ? self.wrap.offsetHeight : 0;
                  var remain = wrapH - headerH - footerH;
                  if (remain <= 20) return;
                  if (opt.footerStickyBottom) {
                      self.bodyDom.style.height = remain + "px";
                      self.bodyDom.style.overflowY = "auto";
                      // prompt textarea 占满内容区
                      if (opt._isPrompt === true && (opt.prompt || {}).inputType === "textarea") {
                          var ta = self.bodyDom.querySelector(".mel-dialog-textarea");
                          if (ta) {
                              var cs = self.bodyDom.currentStyle || window.getComputedStyle(self.bodyDom);
                              var padTop = parseFloat(cs.paddingTop) || 0;
                              var padBottom = parseFloat(cs.paddingBottom) || 0;
                              var taH = remain - padTop - padBottom - 14;
                              if (taH > 40) {
                                  ta.style.height = taH + "px";
                                  ta.style.overflowY = "auto";
                              }
                          }
                      }
                  } else {
                      // 按钮不贴底：弹窗整体滚动，按钮跟随内容可见
                      self.wrap.style.overflowY = "auto";
                  }
              }, 0);
          };
      
          Dialog.prototype.close = function () {
              var opt = this.options;
              if (typeof opt.onClose === "function") {
                  if (opt.onClose(this) === false) return;
              }
              unlockPageScroll();
              if (this.mask && this.mask.parentNode) {
                  document.body.removeChild(this.mask);
              }
              if (this.wrap && this.wrap.parentNode) {
                  document.body.removeChild(this.wrap);
              }
          };
      
          //===== 模态弹窗快捷方法（外部传入 buttons 时不被覆盖） =====
          Dialog.alert = function (options) {
              var opts = extend({}, options);
              if (!opts.buttons) {
                  opts.buttons = [{ text: "确定", type: opts.theme || "info" }];
              }
              opts._isPrompt = false;
              return new Dialog(opts);
          };
          Dialog.confirm = function (options) {
              var opts = extend({}, options);
              if (!opts.buttons) {
                  opts.buttons = [
                      { text: "取消", type: "default" },
                      { text: "确定", type: opts.theme || "info" }
                  ];
              }
              opts._isPrompt = false;
              return new Dialog(opts);
          };
          Dialog.prompt = function (options) {
              var opts = extend({}, options);
              // 默认只有一个"确定"按钮；需要取消/多个按钮时自行传入buttons
              if (!opts.buttons) {
                  opts.buttons = [{ text: "确定", type: opts.theme || "info" }];
              }
              opts._isPrompt = true;
              return new Dialog(opts);
          };
          Dialog.dialog = function (options) {
              var opts = extend({}, options);
              if (!opts.buttons) {
                  opts.buttons = [{ text: "确定", type: opts.theme || "info" }];
              }
              opts._isPrompt = false;
              return new Dialog(opts);
          };
      
          //==================== Tip 消息提示（独立组件） ====================
          function renderIcon(type) {
              return typeIconMap[type] || "";
          }
      
          function reCalcTipOffset(posKey) {
              var list = tipQueue[posKey];
              var offset = 20;
              for (var i = 0; i < list.length; i++) {
                  var item = list[i];
                  if (!item.dom) continue;
                  item.dom.style[posKey] = offset + "px";
                  offset += item.dom.offsetHeight + 10;
              }
          }
      
          function removeTipInstance(ins, posKey) {
              var list = tipQueue[posKey];
              var idx = list.indexOf(ins);
              if (idx > -1) list.splice(idx, 1);
              if (ins.maskDom && ins.maskDom.parentNode) {
                  document.body.removeChild(ins.maskDom);
              }
              if (ins.dom && ins.dom.parentNode) {
                  document.body.removeChild(ins.dom);
              }
              reCalcTipOffset(posKey);
              if (typeof ins._cfg.onClose === "function") {
                  ins._cfg.onClose();
              }
          }
      
          /**
           * Tip 消息提示
           * @param {string|Object} opts
           */
          function Tip(opts) {
              var cfg;
              if (typeof opts === "string") {
                  cfg = extend({}, tipDefaults, { message: opts });
              } else {
                  cfg = extend({}, tipDefaults, opts || {});
              }
              if (cfg.type === "warn") cfg.type = "warning";
              if (cfg.position !== "top" && cfg.position !== "bottom") cfg.position = "top";
              var posKey = cfg.position;
      
              var maskDom = null;
              if (cfg.mask) {
                  maskDom = document.createElement("div");
                  maskDom.className = "mel-tip-mask";
                  document.body.appendChild(maskDom);
              }
      
              var wrap = document.createElement("div");
              wrap.className = "mel-tip-wrap mel-pos-" + cfg.position;
              var inner = document.createElement("div");
              inner.className = "mel-tip-inner " + cfg.type;
              var html = "";
              if (cfg.type !== "plain") {
                  html += '<span class="mel-tip-icon">' + renderIcon(cfg.type) + '</span>';
              }
              html += cfg.dangerouslyUseHTMLString ? (cfg.message || "") : escapeHtml(cfg.message || "");
              html += '<span class="mel-tip-close">×</span>';
              inner.innerHTML = html;
              wrap.appendChild(inner);
              document.body.appendChild(wrap);
      
              var timerId = null;
              var paused = false;
              var ins = {
                  _cfg: cfg,
                  maskDom: maskDom,
                  dom: wrap,
                  close: function () {
                      if (timerId) clearTimeout(timerId);
                      removeTipInstance(ins, posKey);
                  }
              };
              tipQueue[posKey].push(ins);
              reCalcTipOffset(posKey);
      
              // hover 暂停倒计时
              if (cfg.duration > 0) {
                  var startTimer = null;
                  startTimer = function () {
                      if (timerId) clearTimeout(timerId);
                      timerId = setTimeout(function () {
                          ins.close();
                      }, cfg.duration);
                  };
                  startTimer();
                  wrap.onmouseenter = function () {
                      paused = true;
                      if (timerId) clearTimeout(timerId);
                  };
                  wrap.onmouseleave = function () {
                      if (paused) startTimer();
                  };
              }
      
              // 手动关闭
              var closeBtn = inner.querySelector(".mel-tip-close");
              if (closeBtn) {
                  closeBtn.onclick = function () {
                      ins.close();
                  };
              }
              return ins;
          }
          Tip.success = function (msg, opts) { return Tip(extend({ message: msg, type: "success" }, opts)); };
          Tip.warning = function (msg, opts) { return Tip(extend({ message: msg, type: "warning" }, opts)); };
          Tip.warn = function (msg, opts) { return Tip(extend({ message: msg, type: "warn" }, opts)); };
          Tip.error = function (msg, opts) { return Tip(extend({ message: msg, type: "error" }, opts)); };
          Tip.info = function (msg, opts) { return Tip(extend({ message: msg, type: "info" }, opts)); };
          Tip.plain = function (msg, opts) { return Tip(extend({ message: msg, type: "plain" }, opts)); };
      
          //==================== Toast 轻提示（独立组件） ====================
          function reCalcToastOffset(posKey) {
              var list = toastQueue[posKey];
              var offset = 20;
              for (var i = 0; i < list.length; i++) {
                  var item = list[i];
                  if (!item.dom) continue;
                  if (posKey === "center") {
                      item.dom.style.top = "50%";
                      item.dom.style.marginTop = (offset - 20) + "px";
                  } else {
                      item.dom.style[posKey] = offset + "px";
                  }
                  offset += item.dom.offsetHeight + 10;
              }
          }
      
          function removeToastInstance(ins, posKey) {
              var list = toastQueue[posKey];
              var idx = list.indexOf(ins);
              if (idx > -1) list.splice(idx, 1);
              if (ins.maskDom && ins.maskDom.parentNode) {
                  document.body.removeChild(ins.maskDom);
              }
              if (ins.dom && ins.dom.parentNode) {
                  document.body.removeChild(ins.dom);
              }
              reCalcToastOffset(posKey);
              if (typeof ins._cfg.onClose === "function") {
                  ins._cfg.onClose();
              }
          }
      
          /**
           * Toast 轻提示
           * @param {string|Object} opts
           */
          function Toast(opts) {
              var cfg;
              if (typeof opts === "string") {
                  cfg = extend({}, toastDefaults, { message: opts });
              } else {
                  cfg = extend({}, toastDefaults, opts || {});
              }
              if (cfg.type === "warn") cfg.type = "warning";
              var posKey = cfg.position;
              if (posKey !== "center" && posKey !== "top" && posKey !== "bottom") posKey = "center";
      
              var maskDom = null;
              if (cfg.mask) {
                  maskDom = document.createElement("div");
                  maskDom.className = "mel-tip-mask";
                  document.body.appendChild(maskDom);
              }
      
              var wrap = document.createElement("div");
              wrap.className = "mel-toast-wrap mel-pos-" + posKey;
              var inner = document.createElement("div");
              inner.className = "mel-toast-inner " + cfg.type;
              var html = "";
              if (cfg.type !== "plain") {
                  html += '<span class="mel-toast-icon">' + renderIcon(cfg.type) + '</span>';
              }
              html += cfg.dangerouslyUseHTMLString ? (cfg.message || "") : escapeHtml(cfg.message || "");
              inner.innerHTML = html;
              wrap.appendChild(inner);
              document.body.appendChild(wrap);
      
              var timerId = null;
              var ins = {
                  _cfg: cfg,
                  maskDom: maskDom,
                  dom: wrap,
                  close: function () {
                      if (timerId) clearTimeout(timerId);
                      removeToastInstance(ins, posKey);
                  }
              };
              toastQueue[posKey].push(ins);
              reCalcToastOffset(posKey);
      
              if (cfg.duration > 0) {
                  timerId = setTimeout(function () {
                      ins.close();
                  }, cfg.duration);
              }
              return ins;
          }
          Toast.success = function (msg, opts) { return Toast(extend({ message: msg, type: "success" }, opts)); };
          Toast.warning = function (msg, opts) { return Toast(extend({ message: msg, type: "warning" }, opts)); };
          Toast.warn = function (msg, opts) { return Toast(extend({ message: msg, type: "warn" }, opts)); };
          Toast.error = function (msg, opts) { return Toast(extend({ message: msg, type: "error" }, opts)); };
          Toast.info = function (msg, opts) { return Toast(extend({ message: msg, type: "info" }, opts)); };
          Toast.plain = function (msg, opts) { return Toast(extend({ message: msg, type: "plain" }, opts)); };
      
          //==================== 全局挂载 ====================
          window.MelUi = window.MelUi || {};
          window.MelUi.Dialog = Dialog;
          window.MelUi.alert = Dialog.alert;
          window.MelUi.confirm = Dialog.confirm;
          window.MelUi.prompt = Dialog.prompt;
          window.MelUi.dialog = Dialog.dialog;
          window.MelUi.Tip = Tip;
          window.MelUi.Toast = Toast;
          window.melui = window.MelUi;
      
      })(window);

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

  /**
   * MelUi Drawer 抽屉组件
   * 版本：v1.0.9
   * 创建时间：2026-08-12
   * 更新时间：2026-08-27
   * 兼容：IE9/IE10/IE11/Edge（拖拽resizable、position:sticky为先进功能，IE低版本自动降级）
   * 调用规则：
   *   构造调用：MelUi.Drawer({配置参数}) 【无需new，直接返回实例】
   *   new构造：new MelUi.Drawer({配置参数}) 兼容旧写法
   *   快捷方法：MelUi.drawer() / melui.drawer()
   *   el绑定：仅 destroyOnClose:false 场景生效
   * 注释规范：
   *   单行代码注释写在分号后空一格；段落注释另起一行、前面空一行
   */

  // 立即执行函数，隔离作用域，暴露 MelUi 到全局
  (function(window) {

      // ===== 工具函数 =====

      // 对象浅合并，后者覆盖前者
      function extend() {
          var target = arguments[0] || {};
          var len = arguments.length;
          for (var i = 1; i < len; i++) {
              var obj = arguments[i];
              if (!obj) continue;
              for (var key in obj) {
                  if (obj.hasOwnProperty(key)) {
                      target[key] = obj[key];
                  }
              }
          }
          return target;
      }

      // 尺寸值统一转成带px的字符串
      function parseSize(val) {
          if (typeof val === "number") {
              return val + "px";
          }
          if (typeof val === "string") {
              return val;
          }
          return val;
      }

      // 检测老IE（IE9/10/11存在ActiveXObject），用于拖拽等先进功能降级
      function isOldIE() {
          return !!window.ActiveXObject || "ActiveXObject" in window;
      }

      // 检测IE9（无flex、无classList、无transitionend），documentMode是IE8+最可靠版本标识
      function isIE9() {
          return document.documentMode === 9;
      }

      // 生成唯一ID
      function genUid() {
          var chars = "0123456789abcdefghijklmnopqrstuvwxyz";
          var id = "mel-drawer__";
          for (var i = 0; i < 10; i++) {
              id += chars[Math.floor(Math.random() * chars.length)];
          }
          return id;
      }

      // 兼容IE9：添加class（IE9无classList，用className字符串操作降级）
      function addClass(el, cls) {
          if (!el) return;
          if (el.classList) {
              el.classList.add(cls);
              return;
          }
          var arr = (el.className || "").split(/\s+/);
          if (arr.indexOf(cls) === -1) {
              arr.push(cls);
          }
          el.className = arr.join(" ").replace(/^\s+|\s+$/g, "");
      }

      // 兼容IE9：移除class
      function removeClass(el, cls) {
          if (!el) return;
          if (el.classList) {
              el.classList.remove(cls);
              return;
          }
          var arr = (el.className || "").split(/\s+/);
          var idx = arr.indexOf(cls);
          if (idx > -1) {
              arr.splice(idx, 1);
          }
          el.className = arr.join(" ").replace(/^\s+|\s+$/g, "");
      }

      // 按className取第一个元素（IE8无getElementsByClassName时降级遍历）
      function getFirstByClassName(className) {
          var els;
          if (document.getElementsByClassName) {
              els = document.getElementsByClassName(className);
              return els.length > 0 ? els[0] : null;
          }
          var all = document.getElementsByTagName("*");
          for (var i = 0; i < all.length; i++) {
              if ((" " + all[i].className + " ").indexOf(" " + className + " ") > -1) {
                  return all[i];
              }
          }
          return null;
      }

      // 统一解析触发元素el，兼容4种传法
      // 支持：DOM节点 / 'id' / '#id' / '.class' / class字符串 / jQuery对象 / HTMLCollection(NodeList)
      function resolveEl(input) {
          if (!input) return null;

          // 已经是 DOM 元素节点，直接返回
          if (input.nodeType === 1) {
              return input;
          }

          // jQuery 对象（特征判断，不强依赖jQuery是否引入）
          if (input.jquery || (typeof window.jQuery === "function" && input instanceof window.jQuery)) {
              return input.length > 0 ? input[0] : null;
          }

          // HTMLCollection / NodeList（getElementsByClassName、querySelectorAll等返回），取第一个
          // 注意先排除字符串，字符串也有length属性
          if (typeof input !== "string" &&
              typeof input.length === "number" &&
              input.length > 0 &&
              input[0] && input[0].nodeType === 1) {
              return input[0];
          }

          // 字符串分支：支持 'id' / '#id' / '.class'
          if (typeof input === "string") {
              var str = input.trim();
              if (!str) return null;

              // '#id' 形式，按id查找
              if (str.charAt(0) === "#") {
                  return document.getElementById(str.substring(1));
              }

              // '.classname' 形式，按class查找
              if (str.charAt(0) === ".") {
                  return getFirstByClassName(str.substring(1));
              }

              // 无前缀：优先按id找，找不到再按class找
              var elById = document.getElementById(str);
              if (elById) return elById;
              return getFirstByClassName(str);
          }

          return null;
      }

      // ===== 按钮绑定注册表（仅 destroyOnClose:false 场景使用） =====
      // 注册表元素：{ el: 真实DOM, ins: 抽屉实例 }
      var _registry = [];

      // 注册表：按真实DOM查找已绑定实例
      function _findByEl(el) {
          if (!el) return null;
          for (var i = 0; i < _registry.length; i++) {
              if (_registry[i].el === el) {
                  return _registry[i].ins;
              }
          }
          return null;
      }

      // 注册表：登记按钮与实例的绑定关系，已存在则不重复登记
      function _addToRegistry(el, ins) {
          if (!el) return;
          if (_findByEl(el)) return;
          _registry.push({ el: el, ins: ins });
      }

      // 注册表：移除按钮的绑定关系
      function _removeFromRegistry(el) {
          if (!el) return;
          for (var i = _registry.length - 1; i >= 0; i--) {
              if (_registry[i].el === el) {
                  _registry.splice(i, 1);
              }
          }
      }

      // ===== 默认配置参数（注释为参数文档基线，增删参数时保留注释） =====
      var defaults = {

          // 方向与位置尺寸
          direction: "right", // 弹出方向：right / left / top / bottom (可选)
          width: "auto", // 左右弹出方向抽屉基准宽度，"auto"=css自适应；支持数字px / 字符串百分比calc (可选)
          height: "auto", // 上下弹出方向抽屉基准高度，"auto"=css自适应；支持数字px / 字符串百分比calc (可选)
          top: 0, // 抽屉距离视口上边偏移，非0则覆盖方向默认定位 (可选)
          bottom: 0, // 抽屉距离视口下边偏移，非0则覆盖方向默认定位 (可选)
          left: 0, // 抽屉距离视口左边偏移，非0则覆盖方向默认定位 (可选)
          right: 0, // 抽屉距离视口右边偏移，非0则覆盖方向默认定位 (可选)
          minWidth: 320, // 抽屉最小宽度，左右方向生效，单位px，仅数字 (可选)
          minHeight: 280, // 抽屉最小高度，上下方向生效，单位px，仅数字 (可选)
          adaptive: false, // 是否居中对话框模式，true时direction、偏移、width、height、拖拽失效；IE9下自动用minWidth/minHeight兜底尺寸 (可选)
          resizable: false, // 是否开启拖拽调整大小；IE自动降级不生效，adaptive模式自动失效 (可选)

          // 遮罩层相关
          showMask: true, // 是否显示遮罩层 (可选)
          zIndex: 9999, // 抽屉容器层级；遮罩内部自动 zIndex-1，最小为1 (可选)
          animation: true, // 是否开启打开关闭动画；IE9无transition能力自动无动画但功能正常 (可选)
          maskClose: true, // 点击遮罩是否关闭抽屉 (可选)

          // 按钮行为控制
          closeOnBackClick: true, // 点击顶部返回按钮是否自动关闭抽屉 (可选)
          closeOnCrossClick: true, // 点击右上角叉号关闭按钮是否自动关闭抽屉 (可选)
          destroyOnClose: true, // DOM策略：false关闭仅隐藏保留dom；true关闭销毁dom (可选)
          el: null, // 绑定触发按钮；支持 DOM节点/'id'/'#id'或'.class'/jQuery集合/HTMLCollection；仅destroyOnClose:false生效；首次创建、关闭仅隐藏、再点复用不重建 (可选)

          // header顶部配置
          showHeader: true, // 是否显示顶部头部区域 (可选)
          headerSticky: true, // 头部是否悬浮固定；本布局header为结构固定（非滚动容器内），sticky仅装饰，IE自动按文档流定位不影响位置 (可选)
          headerHeight: 48, // 头部高度，单位px (可选)
          showBack: false, // 是否显示头部左侧返回区域，默认关闭 (可选)
          backShowIcon: false, // 返回按钮是否显示图标，默认关闭 (可选)
          backShowText: false, // 返回按钮是否显示文字，默认关闭 (可选)
          backText: "返回", // 返回按钮文字 (可选)
          backDisabled: false, // 返回按钮是否禁用点击 (可选)
          title: "", // 抽屉标题，超长自动省略 (可选)
          titleAlign: "center", // 标题文字对齐：left / center / right (可选)
          showClose: true, // 是否显示头部右侧关闭区域 (可选)
          closeShowIcon: true, // 关闭按钮是否显示叉号图标 (可选)
          closeShowText: false, // 关闭按钮是否显示文字 (可选)
          closeText: "关闭", // 关闭按钮文字 (可选)
          closeDisabled: false, // 关闭按钮是否禁用点击 (可选)

          // footer底部配置
          showFooter: true, // 是否显示底部区域 (可选)
          footerSticky: true, // 底部是否悬浮固定；本布局footer为结构固定（非滚动容器内），sticky仅装饰，IE自动按文档流定位不影响位置 (可选)
          footerHeight: 52, // 底部高度，单位px；flex下按钮用align-items:center垂直居中，不使用padding撑高 (可选)
          showDefaultFooterBtn: true, // 是否渲染底部默认关闭按钮 (可选)
          defaultFooterBtnText: "关闭", // 默认底部按钮文字 (可选)
          onDefaultFooterBtnClick: null, // 默认按钮回调，入参(instance, rootDom, contentDom)；return false阻止关闭 (可选)
          buttons: null, // 自定义按钮数组 [{text, theme, bgColor, fontColor}]，传入后覆盖默认按钮 (可选)
          onBtnClick: null, // 自定义按钮回调，入参(ret, instance, rootDom)，ret从1开始 (可选)

          // 内容
          content: "", // 抽屉主体HTML内容 (可选)

          // 回调事件
          onOpen: null, // 抽屉打开完成(动画结束)回调，入参：rootDom；IE9无transitionend由定时器兜底触发 (可选)
          onBack: null, // 顶部返回按钮点击回调，入参：rootDom (可选)
          onClose: null, // 点击右上角叉号瞬间回调，不等动画，入参：rootDom (可选)
          afterClose: null // 抽屉关闭动作完成(动画结束、DOM处理完毕)之后回调，入参：rootDom (可选)
      };

      // Drawer 构造函数
      // 兼容两种调用：MelUi.Drawer({...}) 无需new / new MelUi.Drawer({...})
      function Drawer(opts) {

          // 兼容不写 new：直接调用构造函数时返回新实例
          if (!(this instanceof Drawer)) {

              // 仅 destroyOnClose:false 且有 el 时走注册表复用逻辑
              if (opts && opts.el && opts.destroyOnClose === false) {
                  var realEl = resolveEl(opts.el); // 统一解析成真实DOM
                  var existed = _findByEl(realEl); // 按真实DOM查注册表
                  if (existed) {
                      existed.open(); // 已存在实例：复用并打开，不新建DOM
                      return existed;
                  }
              }
              return new Drawer(opts);
          }

          this.options = extend({}, defaults, opts);
          this.uid = genUid();
          this.mask = null;
          this.wrap = null;
          this.contentEl = null;
          this.isOpen = false;
          this.bodyScrollLock = false;

          // el绑定相关状态：仅 destroyOnClose:false 时启用
          this.el = null;
          this._elClickHandler = null;
          if (opts.el && this.options.destroyOnClose === false) {
              this.el = resolveEl(opts.el);
              if (!this.el) {
                  if (window.console && window.console.warn) {
                      window.console.warn("[MelUi.Drawer] el 未找到对应元素，绑定失效");
                  }
              }
          }

          // 动画相关状态（open/close定时器兜底，兼容IE9无transitionend）
          this._transitionLock = false;
          this._transitionTimer = null;
          this._openTimer = null;

          // resizable 拖拽状态
          this._dragHandle = null;
          this._dragStartX = 0;
          this._dragStartY = 0;
          this._dragStartSize = 0;
          this._dragTransitionBackup = "";
          this._isDragging = false;
          this._onDocumentMouseMove = null;
          this._onDocumentMouseUp = null;

          this.init();
      }

      // 初始化：创建遮罩、DOM、拖拽手柄，绑定事件并展示
      Drawer.prototype.init = function() {
          this.createMask();
          this.createDom();
          this.buildResizableHandle();
          this.bindEvent();
          this.bindTrigger(); // 绑定 el 按钮点击（仅 destroyOnClose:false 生效）

          if (this.options.showMask) {
              document.body.appendChild(this.mask);
          }
          document.body.appendChild(this.wrap);

          // IE9无flex：加降级类，手动把header/content/footer绝对定位撑满
          if (isIE9()) {
              addClass(this.wrap, "mel-drawer--no-flex");
              this._ie9Layout();
          }

          var self = this;
          var opt = this.options;

          // 有动画则下一帧加打开态类，并定时器兜底触发onOpen（IE9无transitionend）
          if (opt.animation) {
              setTimeout(function() {
                  addClass(self.wrap, "mel-drawer--open");
              }, 0);
              this._openTimer = setTimeout(function() {
                  if (!self._transitionLock) {
                      self._transitionLock = true;
                      self._afterTransitionOpen();
                  }
              }, 400);
          } else {
              addClass(this.wrap, "mel-drawer--open");
              if (typeof opt.onOpen === "function") {
                  opt.onOpen(self.wrap);
              }
          }

          this.lockBodyScroll();
          this.isOpen = true;
      };

      // IE9降级布局：无flex，header钉顶、footer钉底、content绝对定位撑满中间
      Drawer.prototype._ie9Layout = function() {
          var header = this.wrap.querySelector(".mel-drawer__header");
          var footer = this.wrap.querySelector(".mel-drawer__footer");
          var top = header ? header.offsetHeight : 0;
          var bottom = footer ? footer.offsetHeight : 0;

          // header 钉顶
          if (header) {
              header.style.position = "absolute";
              header.style.top = "0";
              header.style.left = "0";
              header.style.right = "0";
          }
          // footer 钉底
          if (footer) {
              footer.style.position = "absolute";
              footer.style.bottom = "0";
              footer.style.left = "0";
              footer.style.right = "0";
          }
          // content 撑满 header 与 footer 之间
          if (this.contentEl) {
              this.contentEl.style.position = "absolute";
              this.contentEl.style.left = "0";
              this.contentEl.style.right = "0";
              this.contentEl.style.top = top + "px";
              this.contentEl.style.bottom = bottom + "px";
          }
      };

      // 创建拖拽缩放手柄（老IE或自适应模式不创建）
      Drawer.prototype.buildResizableHandle = function() {
          var opt = this.options;
          if (isOldIE() || opt.adaptive || !opt.resizable) {
              return;
          }
          var handle = document.createElement("div");
          handle.className = "mel-drawer__resizable-handle";

          var dir = opt.direction;
          if (dir === "right") {
              addClass(handle, "mel-drawer__resizable--left");
          } else if (dir === "left") {
              addClass(handle, "mel-drawer__resizable--right");
          } else if (dir === "bottom") {
              addClass(handle, "mel-drawer__resizable--top");
          } else if (dir === "top") {
              addClass(handle, "mel-drawer__resizable--bottom");
          }
          this._dragHandle = handle;
          this.wrap.appendChild(handle);
      };

      // 创建遮罩层
      Drawer.prototype.createMask = function() {
          var opt = this.options;
          var maskZIndex = Math.max(opt.zIndex - 1, 1);
          this.mask = document.createElement("div");
          this.mask.className = "mel-drawer__mask";
          this.mask.style.zIndex = maskZIndex;
          if (!opt.showMask) {
              this.mask.style.display = "none";
          }
      };

      // 创建抽屉主体DOM
      Drawer.prototype.createDom = function() {
          var opt = this.options;
          this.wrap = document.createElement("div");
          this.wrap.id = this.uid;
          this.wrap.className = "mel-drawer";
          this.wrap.style.zIndex = opt.zIndex;

          // 动画类与方向类
          if (opt.animation) {
              addClass(this.wrap, "mel-drawer--animate");
          }
          if (opt.adaptive) {
              addClass(this.wrap, "mel-drawer--adaptive");
          } else {
              addClass(this.wrap, "mel-drawer--" + opt.direction);
          }

          this.setPosition();

          var html = "";

          // 头部
          if (opt.showHeader) {
              html += '<div class="mel-drawer__header ' + (opt.headerSticky ? "mel-drawer__header--sticky" : "") + '" style="height:' + opt.headerHeight + 'px">';

              // 返回按钮
              if (opt.showBack) {
                  html += '<div class="mel-drawer__back ' + (opt.backDisabled ? "is-disabled" : "") + '">';
                  if (opt.backShowIcon) {
                      html += '<span class="mel-drawer__back-icon">&lt;</span>';
                  }
                  if (opt.backShowText) {
                      html += '<span class="mel-drawer__back-text">' + opt.backText + "</span>";
                  }
                  html += "</div>";
              }

              // 标题
              html += '<div class="mel-drawer__title" style="text-align:' + opt.titleAlign + '">' + opt.title + "</div>";

              // 关闭按钮
              if (opt.showClose) {
                  html += '<div class="mel-drawer__close ' + (opt.closeDisabled ? "is-disabled" : "") + '">';
                  if (opt.closeShowIcon) {
                      html += '<span class="mel-drawer__close-icon">×</span>';
                  }
                  if (opt.closeShowText) {
                      html += '<span class="mel-drawer__close-text">' + opt.closeText + "</span>";
                  }
                  html += "</div>";
              }
              html += "</div>";
          }

          // 内容区
          html += '<div class="mel-drawer__content">' + opt.content + "</div>";

          // 底部按钮区（有按钮配置或显示默认按钮时渲染）
          var needRenderFooter = false;
          if (opt.showFooter) {
              if ((opt.buttons && Array.isArray(opt.buttons) && opt.buttons.length > 0) || opt.showDefaultFooterBtn) {
                  needRenderFooter = true;
              }
          }
          if (needRenderFooter) {
              html += this.buildFooterHtml();
          }

          this.wrap.innerHTML = html;
          this.contentEl = this.wrap.querySelector(".mel-drawer__content");
      };

      // 设置抽屉定位与尺寸
      Drawer.prototype.setPosition = function() {
          var opt = this.options;
          var wrap = this.wrap;

          // 自适应居中模式：清空方向定位（居中由CSS transform控制）
          // IE9无shrink-to-fit能力，fixed+auto尺寸会塌陷为0导致不显示，需显式默认宽高+最小尺寸兜底
          if (opt.adaptive) {
              wrap.style.top = "";
              wrap.style.bottom = "";
              wrap.style.left = "";
              wrap.style.right = "";
              wrap.style.width = "";
              wrap.style.height = "";
              wrap.style.minWidth = "";
              wrap.style.minHeight = "";

              // 仅IE9兜底：设置最小尺寸+默认宽高，保证控件可见；现代浏览器/IE10/11保持shrink-to-fit原行为
              if (isIE9()) {
                  wrap.style.minWidth = opt.minWidth + "px";
                  wrap.style.minHeight = opt.minHeight + "px";
                  if (!opt.width || opt.width === "auto") {
                      wrap.style.width = opt.minWidth + "px";
                  } else {
                      wrap.style.width = parseSize(opt.width);
                  }
                  if (!opt.height || opt.height === "auto") {
                      wrap.style.height = opt.minHeight + "px";
                  } else {
                      wrap.style.height = parseSize(opt.height);
                  }
              }
              return;
          }

          var dir = opt.direction;

          // 非0的偏移量才写入
          if (opt.top !== 0) wrap.style.top = parseSize(opt.top);
          if (opt.bottom !== 0) wrap.style.bottom = parseSize(opt.bottom);
          if (opt.left !== 0) wrap.style.left = parseSize(opt.left);
          if (opt.right !== 0) wrap.style.right = parseSize(opt.right);

          wrap.style.minWidth = opt.minWidth + "px";
          wrap.style.minHeight = opt.minHeight + "px";

          // 左右方向抽屉：撑满高度，宽度取配置
          if (dir === "right" || dir === "left") {
              if (opt.top === 0) wrap.style.top = "0px";
              if (opt.bottom === 0) wrap.style.bottom = "0px";
              if (dir === "right" && opt.right === 0) wrap.style.right = "0px";
              if (dir === "left" && opt.left === 0) wrap.style.left = "0px";

              if (opt.width !== "auto") {
                  wrap.style.width = parseSize(opt.width);
              } else {
                  wrap.style.width = "";
              }

          // 上下方向抽屉：撑满宽度，高度取配置
          } else if (dir === "bottom" || dir === "top") {
              if (opt.left === 0) wrap.style.left = "0px";
              if (opt.right === 0) wrap.style.right = "0px";
              if (dir === "bottom" && opt.bottom === 0) wrap.style.bottom = "0px";
              if (dir === "top" && opt.top === 0) wrap.style.top = "0px";

              if (opt.height !== "auto") {
                  wrap.style.height = parseSize(opt.height);
              } else {
                  wrap.style.height = "";
              }
          }
      };

      // 生成底部按钮区HTML
      Drawer.prototype.buildFooterHtml = function() {
          var opt = this.options;
          var html = '<div class="mel-drawer__footer ' + (opt.footerSticky ? "mel-drawer__footer--sticky" : "") + '" style="height:' + opt.footerHeight + 'px">';

          // 有自定义按钮则渲染自定义按钮，否则渲染默认按钮
          if (opt.buttons && Array.isArray(opt.buttons) && opt.buttons.length > 0) {
              for (var i = 0; i < opt.buttons.length; i++) {
                  var item = opt.buttons[i];
                  var theme = item.theme || "default";
                  html += '<button class="mel-drawer__btn mel-drawer__btn--' + theme + '" data-index="' + (i + 1) + '" ';

                  // 自定义颜色内联样式
                  if (item.bgColor || item.fontColor) {
                      var inlineStyle = "";
                      if (item.bgColor) inlineStyle += "background-color:" + item.bgColor + ";";
                      if (item.fontColor) inlineStyle += "color:" + item.fontColor + ";";
                      html += 'style="' + inlineStyle + '"';
                  }
                  html += ">" + (item.text || "") + "</button>";
              }
          } else {
              html += '<button class="mel-drawer__btn mel-drawer__btn--default" data-is-default="1">' + opt.defaultFooterBtnText + "</button>";
          }
          html += "</div>";
          return html;
      };

      // 绑定 el 按钮点击事件（仅 destroyOnClose:false 场景有 this.el）
      // 逻辑：隐藏时open复用，打开时忽略，避免重复创建
      Drawer.prototype.bindTrigger = function() {
          var self = this;
          if (!this.el) return;
          if (this._elClickHandler) return; // 防止重复绑定

          this._elClickHandler = function() {
              if (self.isOpen) return; // 已打开则忽略
              self.open(); // 隐藏状态重新显示
          };

          if (this.el.addEventListener) {
              this.el.addEventListener("click", this._elClickHandler, false);
          } else if (this.el.attachEvent) {
              this.el.attachEvent("onclick", this._elClickHandler);
          }
          _addToRegistry(this.el, this); // 登记注册表
      };

      // 关闭动画结束后的收尾
      Drawer.prototype._afterTransitionClose = function() {
          var self = this;
          var opt = this.options;
          this._transitionLock = false;
          if (this._transitionTimer) {
              clearTimeout(this._transitionTimer);
              this._transitionTimer = null;
          }

          // destroyOnClose:true 销毁，false 仅隐藏
          if (opt.destroyOnClose) {
              self.destroy();
          } else {
              if (self.mask) self.mask.style.display = "none";
              self.wrap.style.display = "none";
          }
          if (typeof opt.afterClose === "function") {
              opt.afterClose(self.wrap);
          }
      };

      // 打开动画结束后的回调触发
      Drawer.prototype._afterTransitionOpen = function() {
          var self = this;
          var opt = this.options;
          this._transitionLock = false;
          if (this._openTimer) {
              clearTimeout(this._openTimer);
              this._openTimer = null;
          }
          if (typeof opt.onOpen === "function") {
              opt.onOpen(self.wrap);
          }
      };

      // 绑定遮罩、头部、底部等内部事件
      Drawer.prototype.bindEvent = function() {
          var self = this;
          var opt = this.options;

          // 遮罩点击关闭
          if (this.mask && opt.maskClose) {
              this.mask.onclick = function() {
                  self.close();
              };
          }

          // 头部返回按钮
          var backDom = this.wrap.querySelector(".mel-drawer__back");
          if (backDom) {
              backDom.onclick = function() {
                  if (opt.backDisabled) return;
                  if (typeof opt.onBack === "function") {
                      opt.onBack(self.wrap);
                  }
                  if (opt.closeOnBackClick) {
                      self.close();
                  }
              };
          }

          // 头部关闭按钮
          var closeDom = this.wrap.querySelector(".mel-drawer__close");
          if (closeDom) {
              closeDom.onclick = function() {
                  if (opt.closeDisabled) return;
                  if (typeof opt.onClose === "function") {
                      opt.onClose(self.wrap);
                  }
                  if (opt.closeOnCrossClick) {
                      self.close();
                  }
              };
          }

          // 底部按钮区（事件委托）
          var footerDom = this.wrap.querySelector(".mel-drawer__footer");
          if (footerDom) {
              footerDom.onclick = function(e) {
                  var target = e.target || e.srcElement;
                  if (target.tagName !== "BUTTON") return;

                  // 默认按钮：可被 onDefaultFooterBtnClick 返回false阻止关闭
                  var isDefault = target.getAttribute("data-is-default") === "1";
                  if (isDefault) {
                      if (typeof opt.onDefaultFooterBtnClick === "function") {
                          var ret = opt.onDefaultFooterBtnClick(self, self.wrap, self.contentEl);
                          if (ret !== false) {
                              self.close();
                          }
                      } else {
                          self.close();
                      }

                  // 自定义按钮：走 onBtnClick 回调
                  } else {
                      var idx = Number(target.getAttribute("data-index"));
                      if (typeof opt.onBtnClick === "function") {
                          opt.onBtnClick(idx, self, self.wrap);
                      }
                  }
              };
          }

          // 拖拽手柄按下
          if (this._dragHandle) {
              this._dragHandle.onmousedown = function(e) {
                  e.preventDefault();
                  self._startDrag(e);
              };
          }

          // 过渡动画结束监听（打开/关闭完成各触发一次；IE9无此事件由定时器兜底）
          if (opt.animation) {
              this.wrap.addEventListener("transitionend", function(evt) {
                  if (self._transitionLock) return;
                  if (self.isOpen && (evt.propertyName === "transform" || evt.propertyName === "opacity")) {
                      self._transitionLock = true;
                      self._afterTransitionOpen();
                  }
                  if (!self.isOpen && (evt.propertyName === "transform" || evt.propertyName === "opacity")) {
                      self._transitionLock = true;
                      self._afterTransitionClose();
                  }
              });
          }
      };

      // 开始拖拽缩放
      Drawer.prototype._startDrag = function(e) {
          var opt = this.options;
          this._isDragging = true;
          this._dragStartX = e.clientX;
          this._dragStartY = e.clientY;

          var dir = opt.direction;
          var rect = this.wrap.getBoundingClientRect();
          if (dir === "right" || dir === "left") {
              this._dragStartSize = rect.width;
          } else {
              this._dragStartSize = rect.height;
          }

          // 拖拽过程中临时关闭过渡动画，保证跟手
          this._dragTransitionBackup = this.wrap.style.transition;
          this.wrap.style.transition = "none";

          var self = this;
          this._onDocumentMouseMove = function(ev) {
              self._onDragMove(ev);
          };
          this._onDocumentMouseUp = function() {
              self._stopDrag();
          };
          document.addEventListener("mousemove", this._onDocumentMouseMove);
          document.addEventListener("mouseup", this._onDocumentMouseUp);
      };

      // 拖拽中计算尺寸
      Drawer.prototype._onDragMove = function(e) {
          if (!this._isDragging) return;
          var opt = this.options;
          var dir = opt.direction;
          var delta;
          var newSize;

          // 右侧抽屉：左边缘拖拽
          if (dir === "right") {
              delta = this._dragStartX - e.clientX;
              newSize = this._dragStartSize + delta;
              newSize = Math.max(newSize, opt.minWidth);
              newSize = Math.min(newSize, window.innerWidth);
              this.wrap.style.width = newSize + "px";

          // 左侧抽屉：右边缘拖拽
          } else if (dir === "left") {
              delta = e.clientX - this._dragStartX;
              newSize = this._dragStartSize + delta;
              newSize = Math.max(newSize, opt.minWidth);
              newSize = Math.min(newSize, window.innerWidth);
              this.wrap.style.width = newSize + "px";

          // 底部抽屉：上边缘拖拽
          } else if (dir === "bottom") {
              delta = this._dragStartY - e.clientY;
              newSize = this._dragStartSize + delta;
              newSize = Math.max(newSize, opt.minHeight);
              newSize = Math.min(newSize, window.innerHeight);
              this.wrap.style.height = newSize + "px";

          // 顶部抽屉：下边缘拖拽
          } else if (dir === "top") {
              delta = e.clientY - this._dragStartY;
              newSize = this._dragStartSize + delta;
              newSize = Math.max(newSize, opt.minHeight);
              newSize = Math.min(newSize, window.innerHeight);
              this.wrap.style.height = newSize + "px";
          }
      };

      // 结束拖拽，恢复过渡，解绑document事件
      Drawer.prototype._stopDrag = function() {
          if (!this._isDragging) return;
          this._isDragging = false;
          this.wrap.style.transition = this._dragTransitionBackup;

          if (this._onDocumentMouseMove) {
              document.removeEventListener("mousemove", this._onDocumentMouseMove);
              this._onDocumentMouseMove = null;
          }
          if (this._onDocumentMouseUp) {
              document.removeEventListener("mouseup", this._onDocumentMouseUp);
              this._onDocumentMouseUp = null;
          }
      };

      // 锁定页面滚动（防止遮罩下层滚动穿透）
      Drawer.prototype.lockBodyScroll = function() {
          this.bodyScrollLock = true;
          document.body.style.overflow = "hidden";
      };

      // 解锁页面滚动
      Drawer.prototype.unlockBodyScroll = function() {
          if (this.bodyScrollLock) {
              document.body.style.overflow = "";
              this.bodyScrollLock = false;
          }
      };

      // 打开抽屉
      Drawer.prototype.open = function() {
          var self = this;
          var opt = this.options;
          if (this.isOpen) return;

          // 实例已被销毁时重新初始化
          if (!this.wrap) {
              this.init();
              return;
          }
          if (this.mask) this.mask.style.display = "block";
          this.wrap.style.display = "";

          // 有动画则下一帧加打开态类，并定时器兜底触发onOpen（IE9无transitionend）
          if (opt.animation) {
              setTimeout(function() {
                  addClass(self.wrap, "mel-drawer--open");
              }, 0);
              this._openTimer = setTimeout(function() {
                  if (!self._transitionLock) {
                      self._transitionLock = true;
                      self._afterTransitionOpen();
                  }
              }, 400);
          } else {
              addClass(this.wrap, "mel-drawer--open");
              if (typeof opt.onOpen === "function") {
                  opt.onOpen(self.wrap);
              }
          }

          this.lockBodyScroll();
          this.isOpen = true;
      };

      // 关闭抽屉
      Drawer.prototype.close = function() {
          var self = this;
          var opt = this.options;
          if (!this.isOpen) return;
          this.isOpen = false;
          this.unlockBodyScroll();
          this._stopDrag();

          // 有动画：等过渡结束再销毁或隐藏
          if (opt.animation) {
              removeClass(this.wrap, "mel-drawer--open");
              this._transitionTimer = setTimeout(function() {
                  if (!self._transitionLock) {
                      self._transitionLock = true;
                      self._afterTransitionClose();
                  }
              }, 400);

          // 无动画：直接销毁或隐藏
          } else {
              if (opt.destroyOnClose) {
                  self.destroy();
              } else {
                  if (self.mask) self.mask.style.display = "none";
                  self.wrap.style.display = "none";
              }
              if (typeof opt.afterClose === "function") {
                  opt.afterClose(self.wrap);
              }
          }
      };

      // 销毁抽屉：解绑按钮、清注册表、移除DOM
      Drawer.prototype.destroy = function() {

          // 解绑 el 按钮点击事件
          if (this.el && this._elClickHandler) {
              if (this.el.removeEventListener) {
                  this.el.removeEventListener("click", this._elClickHandler, false);
              } else if (this.el.detachEvent) {
                  this.el.detachEvent("onclick", this._elClickHandler);
              }
              this._elClickHandler = null;
          }
          // 移除注册表绑定关系
          _removeFromRegistry(this.el);

          this._stopDrag();
          if (this._transitionTimer) {
              clearTimeout(this._transitionTimer);
              this._transitionTimer = null;
          }
          if (this._openTimer) {
              clearTimeout(this._openTimer);
              this._openTimer = null;
          }
          if (this.mask && this.mask.parentNode) {
              this.mask.parentNode.removeChild(this.mask);
          }
          if (this.wrap && this.wrap.parentNode) {
              this.wrap.parentNode.removeChild(this.wrap);
          }
          this._dragHandle = null;
          this.mask = null;
          this.wrap = null;
          this.contentEl = null;
      };

      // 静态工厂方法：MelUi.drawer({...}) 返回新实例
      Drawer.drawer = function(options) {
          return new Drawer(options);
      };

      // 暴露到全局
      window.MelUi = window.MelUi || {};
      window.MelUi.Drawer = Drawer;
      window.MelUi.drawer = Drawer.drawer;
      window.melui = window.MelUi;

  })(window);

  /**
   * MelUi 独立分页组件
   * 通用分页UI组件：负责渲染分页条、捕获交互、抛出变更事件；不处理数据请求、不做数据切片，
   * 数据加载与渲染由业务自己控制。
   * 分页UI样式统一放在 index.css（.mel-paging-* 系列），本组件不写内联样式
   * 兼容性：IE9 / IE10 / IE11 / Edge
   * @Version：v1.0.2
   * @Date：2026-11-06
   * @PubDate：2026-11-06 18:17:54
   */

   (function(MelUi) {

      /**
       * 默认配置
       */
      var DEFAULTS = {
          el: null, // 挂载容器(必填)。默认null，不渲染。支持选择器字符串'#id'或DOM元素。
          enable: true, // 是否启用交互(可选)。false时所有按钮置灰禁用，DOM保留
          total: 0, // 总条数(可选)。小于0时全部交互控件置灰。
          pageSize: 20, // 每页条数(可选)。小于1自动修正为20
          pageNo: 1, // 当前页码(可选)
          pageListSize: 5, // 数字页码区域最多展示连续页码数量(可选)。最小值为3
          showTotal: true, // 是否显示总条数文本(可选)
          showListSize: true, // 是否展示中间连续数字页码(可选)。比如（1 2 3 4 5）这种
          showJumpDrop: true, // 是否显示页码下拉选择器(可选)
          showJumpInput: true, // 是否显示手动输入页码跳转框(可选)
          showPageSize: true, // 是否显示每页条数下拉(可选)
          pageSizeOptions: [10, 20, 50, 100], // 自定义每页条数下拉选项(可选)

          // 事件
          onChange: null // 用户点击页码 / 切换每页条数 / 下拉选页码 / 输入框跳转 都会触发；function({pageNo, pageSize, oldPageNo, oldPageSize})
      };

      /**
       * Pagination 构造函数
       * 支持两种调用方式：
       *   var pager = new MelUi.Pagination({...});
       *   var pager = MelUi.Pagination({...});   // 省略new，内部自动处理
       * @param {Object} options 配置项，见 DEFAULTS
       */
      function Pagination(options) {
          // 支持无 new 调用：MelUi.Pagination({...}) 等价于 new MelUi.Pagination({...})
          if (!(this instanceof Pagination)) {
              return new Pagination(options);
          }

          this.options = this._extend({}, DEFAULTS, options || {});

          // 销毁标记
          this._isDestroyed = false;

          // 解析挂载容器
          var el = this.options.el;
          this.el = typeof el === 'string' ? document.querySelector(el) : el;
          if (!this.el) {
              if (window.console && console.warn) {
                  console.warn('[MelUi.Pagination] el 未找到，组件不渲染');
              }
              this._ready = false;
              return;
          }
          this._ready = true;

          // 归一化参数（pageSize/pageListSize 兜底、maxPage计算、pageNo钳位）
          this._norm();

          // 渲染 + 绑定事件委托
          this._render();
          this._bindEvents();
      }

      /**
       * 只读属性：当前页码 / 每页条数 / 总条数 / 是否启用 / 是否已销毁
       * 只暴露 getter，业务只能读不能改
       */
      Object.defineProperty(Pagination.prototype, 'pageNo', {
          get: function() { return this.options.pageNo; },
          enumerable: true
      });
      Object.defineProperty(Pagination.prototype, 'pageSize', {
          get: function() { return this.options.pageSize; },
          enumerable: true
      });
      Object.defineProperty(Pagination.prototype, 'total', {
          get: function() { return this.options.total; },
          enumerable: true
      });
      Object.defineProperty(Pagination.prototype, 'enable', {
          get: function() { return !!this.options.enable; },
          enumerable: true
      });
      Object.defineProperty(Pagination.prototype, 'isDestroyed', {
          get: function() { return this._isDestroyed; },
          enumerable: true
      });

      /**
       * 简单第一层合并
       */
      Pagination.prototype._extend = function(target) {
          var sources = Array.prototype.slice.call(arguments, 1);
          for (var i = 0; i < sources.length; i++) {
              var src = sources[i];
              if (!src) continue;
              for (var key in src) {
                  if (src.hasOwnProperty(key)) {
                      target[key] = src[key];
                  }
              }
          }
          return target;
      };

      /**
       * 参数归一化 + 派生值计算
       * 规则：
       *   pageSize < 1            → 修正为 20
       *   pageListSize < 3        → 修正为 3
       *   pageSizeOptions 非空数组才允许显示每页条数下拉
       *   当前 pageSize 不在 pageSizeOptions 中 → 自动追加进去，保证下拉有选中项
       *   maxPage = Math.max(1, Math.ceil(total / pageSize))
       *   pageNo 钳位到 [1, maxPage]
       *   total<=0 或 enable=false → _allDisabled=true，全部交互控件置灰
       */
      Pagination.prototype._norm = function() {
          var o = this.options;

          // pageSize 兜底
          if (typeof o.pageSize !== 'number' || o.pageSize < 1) {
              o.pageSize = 20;
          }

          // pageListSize 兜底（最小3）
          if (typeof o.pageListSize !== 'number' || isNaN(o.pageListSize)) {
              o.pageListSize = 5;
          }
          if (o.pageListSize < 3) {
              o.pageListSize = 3;
          }

          // pageSizeOptions 校验：必须是非空数组，否则自动关闭每页条数下拉
          if (!o.pageSizeOptions || !o.pageSizeOptions.length) {
              o.showPageSize = false;
          } else {
              // 当前 pageSize 不在下拉选项中 → 自动追加，保证 select 能选中当前页大小
              var _has = false;
              for (var _pi = 0; _pi < o.pageSizeOptions.length; _pi++) {
                  if (o.pageSizeOptions[_pi] === o.pageSize) { _has = true; break; }
              }
              if (!_has) {
                  o.pageSizeOptions.push(o.pageSize);
              }
          }

          // 最大合法页码：total<=0 时保底为1，避免出现 0 页 / NaN
          this.maxPage = Math.max(1, Math.ceil((o.total || 0) / o.pageSize));

          // 当前页码钳位到 [1, maxPage]
          var pn = parseInt(o.pageNo, 10);
          if (isNaN(pn) || pn < 1) pn = 1;
          if (pn > this.maxPage) pn = this.maxPage;
          o.pageNo = pn;

          // 全部置灰条件：未启用 / total<=0
          this._allDisabled = (!o.enable) || (o.total <= 0);
      };

      /**
       * 计算数字页码窗口 [start, end]
       */
      Pagination.prototype._getPageWindow = function() {
          var size = this.options.pageListSize;
          var mp = this.maxPage;
          var pn = this.options.pageNo;
          var start, end;

          if (mp <= size) {
              start = 1;
              end = mp;
          } else {
              var half = Math.floor(size / 2);
              start = pn - half;
              if (start < 1) start = 1;
              end = start + size - 1;
              if (end > mp) {
                  end = mp;
                  start = end - size + 1;
              }
          }
          return { start: start, end: end };
      };

      /**
       * 渲染整个分页条
       */
      Pagination.prototype._render = function() {
          if (!this._ready || this._isDestroyed) return;

          var o = this.options;
          var pn = o.pageNo;
          var mp = this.maxPage;
          var dis = this._allDisabled;

          // 首页/上一页 置灰条件：当前在第1页 或 整体禁用
          var prevDis = dis || pn <= 1;
          // 下一页/尾页 置灰条件：当前已是最后一页 或 整体禁用
          var nextDis = dis || pn >= mp;

          var html = '<div class="mel-paging">';

          // 1. 总条数文本
          if (o.showTotal) {
              var showTotal = o.total < 0 ? 0 : o.total;
              html += '<span class="mel-paging-total">共 ' + showTotal + ' 条</span>';
          }

          // 2. 基础按钮：首页 / 上一页
          html += '<button type="button" class="mel-paging-btn" data-act="first"' + (prevDis ? ' disabled' : '') + '>首页</button>';
          html += '<button type="button" class="mel-paging-btn" data-act="prev"' + (prevDis ? ' disabled' : '') + '>上一页</button>';

          // 3. 连续数字页码
          if (o.showListSize) {
              var win = this._getPageWindow();
              html += '<span class="mel-paging-nums">';
              for (var i = win.start; i <= win.end; i++) {
                  html += '<button type="button" class="mel-paging-num' + (i === pn ? ' active' : '') + '" data-page="' + i + '"' + (dis ? ' disabled' : '') + '>' + i + '</button>';
              }
              html += '</span>';
          }

          // 4. 下一页 / 尾页
          html += '<button type="button" class="mel-paging-btn" data-act="next"' + (nextDis ? ' disabled' : '') + '>下一页</button>';
          html += '<button type="button" class="mel-paging-btn" data-act="last"' + (nextDis ? ' disabled' : '') + '>尾页</button>';

          // 5. 页码下拉选择器（showJumpDrop）
          if (o.showJumpDrop) {
              var dropHtml = '';
              for (var d = 1; d <= mp; d++) {
                  dropHtml += '<option value="' + d + '"' + (d === pn ? ' selected' : '') + '>' + d + '</option>';
              }
              html += '<span class="mel-paging-jump">前往'
                   +  '<select class="mel-paging-jump-select"' + (dis ? ' disabled' : '') + '>' + dropHtml + '</select>'
                   +  '页</span>';
          }

          // 6. 手动输入页码跳转框（showJumpInput）
          if (o.showJumpInput) {
              html += '<span class="mel-paging-jumpinput">前往'
                   +  '<input type="text" class="mel-paging-jump-input-box" value="' + pn + '"' + (dis ? ' disabled' : '') + ' />'
                   +  '页</span>';
          }

          // 7. 每页条数下拉（showPageSize）
          if (o.showPageSize) {
              var sizeHtml = '';
              for (var s = 0; s < o.pageSizeOptions.length; s++) {
                  var sv = o.pageSizeOptions[s];
                  sizeHtml += '<option value="' + sv + '"' + (sv === o.pageSize ? ' selected' : '') + '>' + sv + '</option>';
              }
              html += '<span class="mel-paging-size">每页'
                   +  '<select class="mel-paging-size-select"' + (dis ? ' disabled' : '') + '>' + sizeHtml + '</select>'
                   +  '条</span>';
          }

          html += '</div>';

          this.el.innerHTML = html;
      };

      /**
       * 事件委托绑定（click 委托按钮、change 委托下拉、键盘/失焦委托输入框）
       * 委托挂在容器上，_render 重建 innerHTML 后无需重新绑定
       */
      Pagination.prototype._bindEvents = function() {
          if (!this.el) return;
          var self = this;

          var onClick = function(e) {
              if (self._isDestroyed) return;
              e = e || window.event;
              var target = e.target || e.srcElement;

              // 向上找到最近的按钮
              var node = target;
              while (node && node !== self.el) {
                  if (node.tagName === 'BUTTON') {
                      if (node.disabled) return;
                      var act = node.getAttribute('data-act');
                      if (act === 'first') { self._go(1); return; }
                      if (act === 'prev')  { self._go(self.options.pageNo - 1); return; }
                      if (act === 'next')  { self._go(self.options.pageNo + 1); return; }
                      if (act === 'last')  { self._go(self.maxPage); return; }
                      var page = node.getAttribute('data-page');
                      if (page !== null) { self._go(page); return; }
                      return;
                  }
                  node = node.parentNode;
              }
          };

          var onChange = function(e) {
              if (self._isDestroyed) return;
              e = e || window.event;
              var target = e.target || e.srcElement;
              if (target.tagName !== 'SELECT') return;
              if (target.disabled) return;

              if (target.className === 'mel-paging-size-select') {
                  self._changePageSize(target.value);
              } else if (target.className === 'mel-paging-jump-select') {
                  self._go(target.value);
              }
          };

          // 输入框：回车跳转；失焦也跳转（两次都走同一个校验，值没变则不重复触发）
          var onInputKeydown = function(e) {
              if (self._isDestroyed) return;
              e = e || window.event;
              var target = e.target || e.srcElement;
              if (target.className !== 'mel-paging-jump-input-box') return;
              var key = e.keyCode || e.which;
              if (key === 13) {
                  self._jumpInput(target);
                  // IE9 回车在表单内可能触发表单提交，阻止默认
                  if (e.preventDefault) { e.preventDefault(); } else { e.returnValue = false; }
              }
          };
          var onInputBlur = function(e) {
              if (self._isDestroyed) return;
              e = e || window.event;
              var target = e.target || e.srcElement;
              if (target.className !== 'mel-paging-jump-input-box') return;
              self._jumpInput(target);
          };

          // 保存handler引用，destroy时移除
          this._handlers = {
              click: onClick,
              change: onChange,
              keydown: onInputKeydown,
              blur: onInputBlur
          };

          if (this.el.addEventListener) {
              this.el.addEventListener('click', onClick, false);
              this.el.addEventListener('change', onChange, false);
              this.el.addEventListener('keydown', onInputKeydown, false);
              this.el.addEventListener('blur', onInputBlur, true); // 捕获阶段，兼容IE9 blur冒泡问题
          } else if (this.el.attachEvent) {
              this.el.attachEvent('onclick', onClick);
              this.el.attachEvent('onchange', onChange);
              this.el.attachEvent('onkeydown', onInputKeydown);
              this.el.attachEvent('onblur', onInputBlur);
          }
      };

      /**
       * 跳转到指定页码（内部统一入口）
       * 自动钳位到 [1, maxPage]；目标页与当前页相同则忽略；
       * 先乐观刷新视图，再抛出 onChange。
       * @param {Number|String} page 目标页码
       */
      Pagination.prototype._go = function(page) {
          if (this._isDestroyed) return;
          if (this._allDisabled) return;

          var target = parseInt(page, 10);
          if (isNaN(target)) return;

          // 交互前快照旧值（页码变化时，pageSize 不变）
          var oldPageNo = this.options.pageNo;
          var oldPageSize = this.options.pageSize;

          // 钳位
          if (target < 1) target = 1;
          if (target > this.maxPage) target = this.maxPage;

          // 与当前页相同：不重复触发
          if (target === oldPageNo) return;

          this.options.pageNo = target;
          this._render();
          this._emitChange(oldPageNo, oldPageSize);
      };

      /**
       * 切换每页条数
       * 组件不自动把 pageNo 重置为1：切完后重新计算 maxPage 并把 pageNo 钳位到合法范围，
       * 把钳位结果连同 pageSize 一起抛给业务。是否强制回到第1页由业务自己决定（文档给标准写法）。
       * @param {Number|String} size 新每页条数
       */
      Pagination.prototype._changePageSize = function(size) {
          if (this._isDestroyed) return;
          if (this._allDisabled) return;

          var target = parseInt(size, 10);
          if (isNaN(target) || target < 1) return;

          // 交互前快照旧值（切条数会引起 maxPage 重算、pageNo 被钳位，必须先存）
          var oldPageNo = this.options.pageNo;
          var oldPageSize = this.options.pageSize;

          this.options.pageSize = target;
          // 重算 maxPage + 钳位 pageNo
          this._norm();

          // 新旧完全一致：不触发（例如切的条数和当前相同，或钳位后页码/条数都没变）
          if (this.options.pageNo === oldPageNo && this.options.pageSize === oldPageSize) return;

          this._render();
          this._emitChange(oldPageNo, oldPageSize);
      };

      /**
       * 输入框跳转校验
       * 规则：
       *   非数字 / 空值        → 回退为当前页码，不触发事件
       *   < 1                  → 钳位为1
       *   > maxPage            → 钳位为 maxPage
       *   与当前页相同         → 回退输入值，不重复触发
       * @param {HTMLElement} inputEl 输入框元素
       */
      Pagination.prototype._jumpInput = function(inputEl) {
          if (this._isDestroyed) return;
          if (!inputEl || inputEl.disabled) return;

          var raw = (inputEl.value || '').replace(/[^\d]/g, '');
          var target = parseInt(raw, 10);

          if (isNaN(target)) {
              inputEl.value = this.options.pageNo; // 非法输入回退，不触发
              return;
          }
          if (target < 1) target = 1;
          if (target > this.maxPage) target = this.maxPage;
          if (target === this.options.pageNo) {
              inputEl.value = this.options.pageNo; // 相同页回退，不重复触发
              return;
          }
          // 合法跳转：_go 内部会重绘并 emit
          this._go(target);
      };

      /**
       * 抛出 onChange
       * 只在用户交互（点页码/切条数/选下拉/输入跳转）时调用；
       * setOption 不触发本方法，避免"业务setOption → onChange → 业务再setOption"死循环。
       * @param {Number} oldPageNo 交互前的页码
       * @param {Number} oldPageSize 交互前的每页条数
       */
      Pagination.prototype._emitChange = function(oldPageNo, oldPageSize) {
          if (typeof this.options.onChange === 'function') {
              this.options.onChange({
                  pageNo: this.options.pageNo,
                  pageSize: this.options.pageSize,
                  oldPageNo: oldPageNo,
                  oldPageSize: oldPageSize
              });
          }
      };

      /**
       * 更新状态（业务主动驱动视图）
       * 支持局部更新：传哪些字段就更新哪些，不需要每次全量传入。
       * 可更新字段：enable / total / pageSize / pageNo / pageListSize /
       *            showTotal / showListSize / showJumpDrop / showJumpInput /
       *            showPageSize / pageSizeOptions
       * 调用后重新归一化并刷新UI；【不会触发 onChange】。
       * @param {Object} patch 状态补丁
       */
      Pagination.prototype.setOption = function(patch) {
          if (this._isDestroyed || !this._ready) return;
          if (!patch) return;

          this._extend(this.options, patch);
          this._norm();
          this._render();
      };

      /**
       * 销毁组件
       * 移除容器上的事件委托监听、清空容器DOM、标记销毁状态；
       * 销毁后再调用 setOption / 交互均被忽略，重复调用不报错。
       */
      Pagination.prototype.destroy = function() {
          if (this._isDestroyed) return;
          this._isDestroyed = true;

          if (this.el && this._handlers) {
              var h = this._handlers;
              if (this.el.removeEventListener) {
                  this.el.removeEventListener('click', h.click, false);
                  this.el.removeEventListener('change', h.change, false);
                  this.el.removeEventListener('keydown', h.keydown, false);
                  this.el.removeEventListener('blur', h.blur, true);
              } else if (this.el.detachEvent) {
                  this.el.detachEvent('onclick', h.click);
                  this.el.detachEvent('onchange', h.change);
                  this.el.detachEvent('onkeydown', h.keydown);
                  this.el.detachEvent('onblur', h.blur);
              }
              this._handlers = null;
          }

          if (this.el) {
              this.el.innerHTML = '';
          }
      };

      // 暴露到命名空间
      MelUi.Pagination = Pagination;

   })(window.MelUi = window.MelUi || {});

  /**
   * MelUi Table 表格组件 - 入口文件
   * 负责挂载构造函数到全局命名空间
   * 兼容性：IE9 / IE10 / IE11 / Edge
   * @Version：v1.0.1
   * @Date：2026-10-10
   * @Pubdate：2026-10-10
   */

  (function(MelUi) {

      // 先把已有的 MelUi.Table 对象（Core/Renderer/DataStore 等）保存下来
      var oldTable = MelUi.Table || {};

      // 定义对外调用的函数
      function Table(options) {
          return new Table.Core(options);
      }

      // 把旧对象上的所有属性（Core、Renderer、DataStore、plugins 等）合并到新函数上
      for (var key in oldTable) {
          if (oldTable.hasOwnProperty(key)) {
              Table[key] = oldTable[key];
          }
      }

      // 确保 plugins 命名空间存在
      Table.plugins = Table.plugins || {};

      MelUi.Table = Table;

  })(window.MelUi = window.MelUi || {});

  /**
   * MelUi Table 表格组件 - 数据存储
   * 负责管理表格所有数据：行数据、列配置、选中状态、排序状态
   * 兼容性：IE9 / IE10 / IE11 / Edge
   * @Version：v1.10.5
   * @Date：2026-10-10
   * @Pubdate：2026-11-10 10:35:00
   */

   (function(MelUi) {

      /**
       * DataStore 构造函数
       * @param {Object} options 配置项
       * @param {Boolean} options.remotePaging 是否后端远程分页（默认false，前端本地分页）
       * @param {Number} options.total 远程分页时的总记录数（由外部传入）
       */
      function DataStore(options) {
          // 销毁状态标记，由 TableCore.destroy 触发 destroy() 时置true
          this._isDestroyed = false;

          this.columns = options.columns || [];
          this.rows = [];
          this.sortField = '';
          this.sortOrder = '';
          this.selectedRowIndexes = [];
          this.currentPage = 1;  // 当前页码
          this.pageSize = 0;     // 每页条数，0表示不分页
          this.selectMode = 'multi'; // 选择模式：multi多选 / single单选，由Checkbox插件init时设置
          this.remotePaging = !!(options && options.remotePaging); // 后端远程分页开关
          this.remoteTotal = (options && options.total) || 0;       // 远程分页总条数
          // 是否兜底后端远程分页（仅 remotePaging=true 生效）：
          //   true：后端 total=0 或 total<返回列表条数时，组件自动降级，用当前这批数据做前端本地分页；
          //   false：严格信任后端 total，不会自动切换成前端本地分页（标准分页接口应设为false）。
          this.enableRemotePagingFallback = (options && options.enableRemotePagingFallback !== undefined)
              ? !!options.enableRemotePagingFallback : true;
          this.addRowMode = (options && options.addRowMode) || 'currentPage'; // 新增行插入位置：currentPage当前页 / global全局
          this._tempAppendRows = []; // addRowMode='currentPage'时，当前页临时追加的行引用集合（翻页/排序/setData时清空）
          this._tempRowSeq = 0;      // 草稿行独立索引计数器：remote/currentPage 新增的草稿行用负数自增索引，与后端 rows 的 0..n 隔离，避免 data-row-index 冲突

          // 行标识计数器：行对象里的 _rowId 由此自增生成
          // 作用：给每一行一个【运行期唯一标识】，供单行事件（rowClick/cellClick/expandChange 等）
          //   和 getRowById 使用。它不随分页、排序变化，行删除后失效，不可存后端。
          this._rowIdSeq = 0;

          // 初始化数据
          if (options.data && options.data.length) {
              for (var i = 0; i < options.data.length; i++) {
                  var row = this._createRow(options.data[i]);
                  row._rowIndex = i;
                  this.rows.push(row);
              }
          }

          // 构造时若进入降级兜底场景，自动把 pageSize 对齐为数据长度（初始化铺满一页）
          this._alignFallbackPageSize();
      }

      /**
       * 只读销毁状态：true=数据源已销毁，不可再读写
       * 只暴露 getter，业务只能读不能改
       */
      Object.defineProperty(DataStore.prototype, 'isDestroyed', {
          get: function() {
              return this._isDestroyed;
          },
          enumerable: true
      });

      /**
       * 销毁守卫（内部用）：已销毁返回 true，调用方应立即 return
       * 各方法按自身返回类型给出对应的空值，避免业务拿到 undefined 后继续参与计算
       * @param {String} methodName 方法名，仅用于告警日志定位
       * @return {Boolean} true=已销毁，跳过执行；false=正常执行
       */
      DataStore.prototype._guardDestroyed = function(methodName) {
          if (!this._isDestroyed) return false;
          if (window.console && console.warn) {
              console.warn('[MelUi.Table] DataStore 已销毁，' + methodName + ' 调用被忽略');
          }
          return true;
      };

      /**
       * 销毁数据源（由 TableCore.destroy 统一调用，业务无需手动调用）
       * 清空 rows / 选中集合 / 当前页临时插队集合：
       * 行对象里的 _node 持有表身 DOM 节点引用，必须随 rows 一起释放，
       * 否则已销毁实例的整棵行元素会被 DataStore 持有而无法回收。
       * 重复调用不会报错。
       */
      DataStore.prototype.destroy = function() {
          if (this._isDestroyed) return;
          this._isDestroyed = true;

          this.rows = [];
          this.selectedRowIndexes = [];
          this._tempAppendRows = [];
          this.sortField = '';
          this.sortOrder = '';
      };

      /**
       * 降级兜底时自动对齐 pageSize（统一入口）
       * 规则：仅 remotePaging=true 且 enableRemotePagingFallback=true 且后端 total 不可信
       *   （total=0 或 < 当前返回列表长度）时，把 pageSize 设为当前 rows 长度，
       *   使数据加载进来自动铺满一页展示全部；
       * 用户随后手动在下拉切换 pageSize 后，以用户选择为准（本方法不再覆盖），
       * 直到下一次数据刷新（构造 / setRows）再次触发降级才重新对齐。
       * 注意：enableRemotePagingFallback=false（严格信任后端 total）时不触碰 pageSize。
       */
      DataStore.prototype._alignFallbackPageSize = function() {
          if (!this.remotePaging || !this.enableRemotePagingFallback) return;
          var bt = this.remoteTotal || 0;
          var ll = this.rows.length;
          if (bt > 0 && bt >= ll) return; // total 可信，标准远程分页，不触碰
          if (ll <= 0) return;
          this.pageSize = ll; // 降级：铺满一页
      };

      /**
       * 是否处于降级兜底分页状态（只读）
       * 供业务在 onPageChange 中判断：true 时不请求后端接口（组件内部前端切片分页），
       * false 时按标准远程分页由业务自行请求后端。
       * 判定：仅 remotePaging=true 且 enableRemotePagingFallback=true 且后端 total 不可信
       *   （total=0 或 < 当前返回列表长度）时返回 true，否则 false。
       * @return {Boolean}
       */
      DataStore.prototype.isFallbackPaging = function() {
          if (this._guardDestroyed('isFallbackPaging')) return false;
          if (!this.remotePaging) return false;
          if (!this.enableRemotePagingFallback) return false;
          var bt = this.remoteTotal || 0;
          var ll = this.rows.length;
          return !(bt > 0 && bt >= ll);
      };

      /**
       * 初始化一行数据，附加内部字段（不 push 到 rows，由调用方控制位置）
       * @param {Object} rowData 行数据
       * @return {Object} 行对象
       */
      DataStore.prototype._createRow = function(rowData) {
          var row = {};

          // 拷贝业务字段
          for (var key in rowData) {
              if (rowData.hasOwnProperty(key)) {
                  row[key] = rowData[key];
              }
          }

          // 内部字段
          row._rowId = 'r' + (++this._rowIdSeq); // 运行期唯一行标识：单行事件与 getRowById 使用，不存后端
          row._rowIndex = 0;
          row._status = 's';  // i=新增, u=修改, s=已保存
          row._selected = false;
          row._node = null;

          return row;
      };

      /**
       * 按 rowId 查找内部原始行（rows 与草稿行 _tempAppendRows 都会查）
       * @param {String} rowId 行标识（来自单行事件参数 rowId）
       * @return {Object|null} 内部原始行对象；找不到返回 null
       */
      DataStore.prototype.getRowById = function(rowId) {
          if (this._guardDestroyed('getRowById')) return null;
          if (rowId === undefined || rowId === null || rowId === '') return null;

          for (var i = 0; i < this.rows.length; i++) {
              if (this.rows[i] && this.rows[i]._rowId === rowId) return this.rows[i];
          }
          if (this._tempAppendRows) {
              for (var t = 0; t < this._tempAppendRows.length; t++) {
                  if (this._tempAppendRows[t] && this._tempAppendRows[t]._rowId === rowId) {
                      return this._tempAppendRows[t];
                  }
              }
          }
          return null;
      };

      /**
       * 取一行的对业务可见副本（浅拷贝，剥离所有下划线开头的内部字段）
       * 事件回调里的 rowData / rendered.rows 一律走这里，避免把 _rowIndex/_rowId/_node 等内部字段暴露给业务。
       * @param {Object} row 内部行对象
       * @return {Object} 纯业务字段对象
       */
      DataStore.prototype.getPlainRow = function(row) {
          var plain = {};
          if (!row) return plain;
          for (var key in row) {
              if (!row.hasOwnProperty(key)) continue;
              if (key.charAt(0) === '_') continue; // 内部字段一律不对外
              plain[key] = row[key];
          }
          return plain;
      };

      /**
       * 批量取对业务可见副本
       * @param {Array} rows 内部行数组
       * @return {Array} 纯业务字段对象数组
       */
      DataStore.prototype.getPlainRows = function(rows) {
          var list = [];
          if (!rows) return list;
          for (var i = 0; i < rows.length; i++) {
              list.push(this.getPlainRow(rows[i]));
          }
          return list;
      };

      /**
       * 获取指定行数据
       * @param {Number} rowIndex 行索引
       *   负数索引：草稿行（remote 模式新增行只进 _tempAppendRows、不进 rows，分配独立负数索引），
       *   在 _tempAppendRows 中按 _rowIndex 精确匹配定位，与后端 rows 的 0..n 下标体系隔离，
       *   避免渲染 data-row-index 冲突导致状态列"改"错标到旧行、单元格数据写错位置。
       * @return {Object|null}
       */
      DataStore.prototype.getRow = function(rowIndex) {
          if (this._guardDestroyed('getRow')) return null;
          // 负数索引：草稿行定位到临时插队集合
          if (rowIndex < 0) {
              if (this._tempAppendRows) {
                  for (var t = 0; t < this._tempAppendRows.length; t++) {
                      if (this._tempAppendRows[t] && this._tempAppendRows[t]._rowIndex === rowIndex) {
                          return this._tempAppendRows[t];
                      }
                  }
              }
              return null;
          }
          if (rowIndex >= this.rows.length) return null;
          return this.rows[rowIndex];
      };

      /**
       * 获取某行某列的值
       * @param {Number} rowIndex 行索引
       * @param {String} field 字段名
       * @return {*}
       */
      DataStore.prototype.getCell = function(rowIndex, field) {
          if (this._guardDestroyed('getCell')) return '';
          var row = this.getRow(rowIndex);
          if (!row) return '';
          return row[field] || '';
      };

      /**
       * 设置某行某列的值
       * @param {Number} rowIndex 行索引
       * @param {String} field 字段名
       * @param {*} value 新值
       */
      DataStore.prototype.setCell = function(rowIndex, field, value) {
          if (this._guardDestroyed('setCell')) return;
          var row = this.getRow(rowIndex);
          if (!row) return;

          var oldValue = row[field];
          row[field] = value;

          // 如果当前是已保存状态，且值有变化，标记为修改
          if (row._status === 's' && oldValue !== value) {
              row._status = 'u';
          }
      };

      /**
       * 新增一行
       * @param {Object} data 行数据（可选）
       * @param {String} position 位置：'first' 最前 / 'last' 最后
       * 按 addRowMode 与分页模式区分：
       *   - addRowMode='currentPage'（本地分页）：新增行写入全局 rows（真实数据源，getData/导出/翻页不丢），
       *     打 _isTempAdd 标记，渲染时由 getVisibleRows 把该行【附加】到当前页切片首/尾，
       *     原当前页切片数据不被挤走（不会跑到下一页）、其它页数据分布完全不变；
       *     翻页/排序/setData 时 clearTempAppend 清空插队集合并移除 _isTempAdd，该行回归普通分页。
       *   - addRowMode='global'（本地分页）：直接操作全局数组真首尾（'first'→下标0，'last'→末尾），
       *     只打 _isTempAdd 标记（用于序号控制：showNewRowSerialNumber=false 时新增行序号空），不进插队集合。
       *     这是 global 语义：新增行真正插入数据源首部，rows 整体右移，分页边界按新数组重算，属正常结果。
       *   - remotePaging=true：rows 是后端返回的当前页数据，不能直接插入污染
       *     （否则 unshift 会改变原行下标、导致原行序号偏移）；新增行仅加入 _tempAppendRows
       *     由 getVisibleRows 附加到当前页首/尾，真正入库由业务调用后端接口处理，本处只做视图层临时显示。
       * @return {Object} 新增的行对象
       */
      DataStore.prototype.addRow = function(data, position) {
          if (this._guardDestroyed('addRow')) return null;
          position = position || 'last';
          var rowData = data || {};

          // 填充默认值
          for (var i = 0; i < this.columns.length; i++) {
              var col = this.columns[i];
              if (col.defaultValue !== undefined && rowData[col.field] === undefined) {
                  rowData[col.field] = col.defaultValue;
              }
          }

          var row = this._createRow(rowData);
          row._status = 'i';  // 新增行标记为 i
          // 打新增标记：序号插件据此决定是否显示序号
          row._isTempAdd = true;

          if (this.remotePaging) {
              // ===== 远程分页：仅加入临时插队集合，不污染后端当前页数据 =====
              // 草稿行分配独立负数索引（--_tempRowSeq），与后端 rows 的 0..n 下标隔离：
              //   - 渲染 data-row-index 用该负数，不与后端任一行的 data-row-index 冲突；
              //   - getRow(rowIndex) 对负数在 _tempAppendRows 中按 _rowIndex 精确定位，
              //     保证 cellChange/setCell/state-column 状态标记作用到草稿行本身，而非错位的旧行。
              row._rowIndex = --this._tempRowSeq;
              row._insertPos = position;
              // 最新新增的草稿行用 unshift 插到集合最前，保证多次"新增到最前"时视图顺序为 3,2,1（最新加的最上）
              if (position === 'first') {
                  this._tempAppendRows.unshift(row);
              } else {
                  this._tempAppendRows.push(row);
              }
          } else if (this.addRowMode === 'currentPage') {
              // ===== currentPage 模式：写全局 rows 末尾 + 附加到当前页首/尾 =====
              // 统一追加到 rows 末尾（不做 unshift），避免把本页末尾行挤到下一页、不改变其它页数据分布；
              // 配合 _insertPos，由 getVisibleRows 把该行附加到当前页首/尾显示。
              // 注意：currentPage 草稿行写入了 rows，其 _rowIndex 由 _updateRowIndexes 按 rows 下标重排，
              //   不冲突（同一行对象即 rows 里的真实行）。此处保持既有语义，仅 _tempAppendRows 用 unshift 满足 3,2,1 顺序。
              this.rows.push(row);
              row._insertPos = position;
              if (position === 'first') {
                  this._tempAppendRows.unshift(row);
              } else {
                  this._tempAppendRows.push(row);
              }
          } else {
              // ===== global 模式：直接操作全局数组真首尾 =====
              if (position === 'first') {
                  this.rows.unshift(row);
              } else {
                  this.rows.push(row);
              }
          }

          this._updateRowIndexes();
          return row;
      };

      /**
       * 清空当前页插队集合（addRowMode='currentPage' 的新增行）
       * 翻页、排序、setData 时调用：
       *   1. 清空 _tempAppendRows 集合；
       *   2. 移除集合中这些行的 _isTempAdd 标记，使其回归普通行（按全局下标正常分页、正常显示序号）。
       * 数据本身已写入全局 rows，不会丢失，只是不再"插队"显示在当前页首/尾。
       */
      DataStore.prototype.clearTempAppend = function() {
          if (this._guardDestroyed('clearTempAppend')) return;
          if (this._tempAppendRows && this._tempAppendRows.length) {
              for (var i = 0; i < this._tempAppendRows.length; i++) {
                  var row = this._tempAppendRows[i];
                  if (row) {
                      delete row._isTempAdd;
                      delete row._insertPos;
                  }
              }
              this._tempAppendRows.length = 0;
          }
      };

      /**
       * 删除一行
       * @param {Number} rowIndex 行索引
       */
      DataStore.prototype.removeRow = function(rowIndex) {
          if (this._guardDestroyed('removeRow')) return;
          if (rowIndex < 0 || rowIndex >= this.rows.length) return;

          var row = this.rows[rowIndex];
          this.rows.splice(rowIndex, 1);
          this._updateRowIndexes();

          // 若被删除的行还残留在当前页临时追加集合中，同步移除，避免getVisibleRows再concat出已删行
          if (this._tempAppendRows && this._tempAppendRows.length) {
              for (var i = 0; i < this._tempAppendRows.length; i++) {
                  if (this._tempAppendRows[i] === row) {
                      this._tempAppendRows.splice(i, 1);
                      break;
                  }
              }
          }
      };

      /**
       * 清空所有行
       */
      DataStore.prototype.clearRows = function() {
          if (this._guardDestroyed('clearRows')) return;
          this.rows = [];
          this.selectedRowIndexes = [];
          this.clearTempAppend();
      };

      /**
       * 重新计算行索引（删除或插入后调用）
       */
      DataStore.prototype._updateRowIndexes = function() {
          for (var i = 0; i < this.rows.length; i++) {
              this.rows[i]._rowIndex = i;
          }
      };

      /**
       * 获取所有有变动的行（新增 + 修改）
       * @return {Array}
       */
      DataStore.prototype.getDirtyRows = function() {
          if (this._guardDestroyed('getDirtyRows')) return [];
          var result = [];
          for (var i = 0; i < this.rows.length; i++) {
              if (this.rows[i]._status === 'i' || this.rows[i]._status === 'u') {
                  result.push(this.rows[i]);
              }
          }
          return result;
      };

      /**
       * 标记行为已保存状态
       * @param {Number|String} rowIndex 行索引，传 'all' 表示全部
       */
      DataStore.prototype.markSaved = function(rowIndex) {
          if (this._guardDestroyed('markSaved')) return;
          if (rowIndex === 'all') {
              for (var i = 0; i < this.rows.length; i++) {
                  this.rows[i]._status = 's';
              }
          } else {
              var row = this.getRow(rowIndex);
              if (row) row._status = 's';
          }
      };

      /**
       * 设置行选中状态
       * @param {Number} rowIndex 行索引
       * @param {Boolean} selected 是否选中
       */
      DataStore.prototype.setRowSelected = function(rowIndex, selected) {
          if (this._guardDestroyed('setRowSelected')) return;
          var row = this.getRow(rowIndex);
          if (!row) return;

          // 单选模式：选中新行时先清空其它行选中（互斥）
          if (this.selectMode === 'single' && selected) {
              for (var k = 0; k < this.rows.length; k++) {
                  this.rows[k]._selected = false;
              }
              this.selectedRowIndexes = [];
          }

          row._selected = selected;

          // 同步维护 selectedRowIndexes 数组
          var idx = this.selectedRowIndexes.indexOf(rowIndex);
          if (selected && idx < 0) {
              this.selectedRowIndexes.push(rowIndex);
          } else if (!selected && idx >= 0) {
              this.selectedRowIndexes.splice(idx, 1);
          }
      };

      /**
       * 获取选中的行数据
       * @return {Array}
       */
      DataStore.prototype.getSelectedRows = function() {
          if (this._guardDestroyed('getSelectedRows')) return [];
          var result = [];
          for (var i = 0; i < this.rows.length; i++) {
              if (this.rows[i]._selected) {
                  result.push(this.rows[i]);
              }
          }
          return result;
      };

      /**
       * 全选 / 全不选
       * 单选模式：全选操作静默忽略（不console.warn，兼容IE）
       * @param {Boolean} selected 是否选中
       */
      DataStore.prototype.selectAll = function(selected) {
          if (this._guardDestroyed('selectAll')) return;
          if (this.selectMode === 'single') return;

          this.selectedRowIndexes = [];
          for (var i = 0; i < this.rows.length; i++) {
              this.rows[i]._selected = selected;
              if (selected) this.selectedRowIndexes.push(i);
          }
      };

      /**
       * 反选
       * 单选模式：反选操作静默忽略（不console.warn，兼容IE）
       */
      DataStore.prototype.invertSelect = function() {
          if (this._guardDestroyed('invertSelect')) return;
          if (this.selectMode === 'single') return;

          this.selectedRowIndexes = [];
          for (var i = 0; i < this.rows.length; i++) {
              this.rows[i]._selected = !this.rows[i]._selected;
              if (this.rows[i]._selected) this.selectedRowIndexes.push(i);
          }
      };

      /**
       * 清空所有选中（单选/多选都适用）
       */
      DataStore.prototype.clearSelection = function() {
          if (this._guardDestroyed('clearSelection')) return;
          this.selectedRowIndexes = [];
          for (var i = 0; i < this.rows.length; i++) {
              this.rows[i]._selected = false;
          }
      };

      /**
       * 排序
       * @param {String} field 字段名
       * @param {String} order 排序方向：'asc' / 'desc'
       * @param {Boolean} currentPageOnly 是否仅对当前页排序（可选）。
       *   仅 remotePaging=false 本地分页且 pageSize>0 时生效：
       *     只取出当前页对应的 rows 切片区间排序，结果回填回原 rows 该区间，其他数据顺序不变；
       *     这样当前页内顺序变了，分页边界不变，不会出现数据排序后跑到其他页。
       *   remotePaging=true 或未分页时本参数无效，等价于全量排序。
       */
      DataStore.prototype.sort = function(field, order, currentPageOnly) {
          if (this._guardDestroyed('sort')) return;
          this.sortField = field;
          this.sortOrder = order;

          // 排序会重建数据顺序，清空当前页插队集合
          this.clearTempAppend();

          var compareFn = function(a, b) {
              var va = a[field];
              var vb = b[field];

              // 数字比较
              var na = parseFloat(va);
              var nb = parseFloat(vb);
              if (!isNaN(na) && !isNaN(nb)) {
                  return order === 'asc' ? na - nb : nb - na;
              }

              // 字符串比较
              va = String(va || '');
              vb = String(vb || '');
              if (order === 'asc') {
                  return va < vb ? -1 : (va > vb ? 1 : 0);
              } else {
                  return va > vb ? -1 : (va < vb ? 1 : 0);
              }
          };

          // 仅当前页排序：只对当前页切片区间排序并回填原数组区间
          if (currentPageOnly && !this.remotePaging && this.pageSize > 0) {
              var start = (this.currentPage - 1) * this.pageSize;
              var end = Math.min(start + this.pageSize, this.rows.length);
              if (start >= this.rows.length) {
                  this._updateRowIndexes();
                  return;
              }

              // 取出当前页切片区间，排序
              var segment = this.rows.slice(start, end);
              segment.sort(compareFn);

              // 回填回原数组该区间（区间外数据顺序不变）
              for (var i = start; i < end; i++) {
                  this.rows[i] = segment[i - start];
              }
          } else {
              // 全量排序（默认 / 远程分页 / 未分页）
              this.rows.sort(compareFn);
          }

          this._updateRowIndexes();
      };

      /**
       * 设置每页条数（开启分页）
       * @param {Number} size 每页条数，0表示关闭分页
       */
      DataStore.prototype.setPageSize = function(size) {
          if (this._guardDestroyed('setPageSize')) return;
          this.pageSize = size || 0;
          this.currentPage = 1;
      };

      /**
       * 获取当前页应显示的行
       * 远程分页(remotePaging=true)：rows 是后端当前页数据，把 _tempAppendRows 中新增行【附加】到首/尾，
       *   不污染后端数据、不改变原行序号。
       * 本地分页：按 currentPage/pageSize 对 rows 切片，再把 _tempAppendRows 中新增行【附加】到切片首/尾：
       *   - position='first' 的行放切片最前面
       *   - position='last' 的行放切片最后面
       * 原切片数据保持完整（本页临时多展示新增行），不会被挤走到下一页。
       * @return {Array}
       */
      DataStore.prototype.getVisibleRows = function() {
          if (this._guardDestroyed('getVisibleRows')) return [];
          var base = null;

          if (this.remotePaging) {
              // 远程分页分支
              var backendTotal = this.remoteTotal || 0;
              if (backendTotal > 0 && backendTotal >= this.rows.length) {
                  // 标准远程分页：后端 total 可信，rows 是后端已切好的当前页数据，不做本地切片
                  base = this.rows;
              } else if (this.enableRemotePagingFallback && this.pageSize > 0) {
                  // 兜底降级：后端 total 不可信（=0 或 < 返回列表长度），
                  // 后端不再负责分页，由前端对当前这批 rows 做本地切片分页（支持切换每页条数、翻页）
                  var fs = (this.currentPage - 1) * this.pageSize;
                  var fe = fs + this.pageSize;
                  base = this.rows.slice(fs, fe);
              } else {
                  // 未开启兜底（enableRemotePagingFallback=false）：严格信任后端 total，不自动降级切片
                  base = this.rows;
              }
          } else if (!this.pageSize || this.pageSize <= 0) {
              // 未分页：直接返回全部 rows
              base = this.rows;
          } else {
              // 本地分页：按 currentPage/pageSize 切片
              var start = (this.currentPage - 1) * this.pageSize;
              var end = start + this.pageSize;
              base = this.rows.slice(start, end);
          }

          // 有插队新增行时，附加到 base 首/尾（不改变 base 本身，不挤走原数据）
          if (this._tempAppendRows && this._tempAppendRows.length) {
              var firstAdds = [];  // position='first' 的新增行（放最前）
              var lastAdds = [];   // position='last' 的新增行（放最后）

              // 先从 base 中剔除已在 base 内的插队行（本地分页时新增行也写入了 rows，可能在切片内，避免重复显示）
              var keepBase = [];
              for (var k = 0; k < base.length; k++) {
                  var inTemp = false;
                  for (var t = 0; t < this._tempAppendRows.length; t++) {
                      if (base[k] === this._tempAppendRows[t]) { inTemp = true; break; }
                  }
                  if (!inTemp) {
                      keepBase.push(base[k]);
                  }
              }

              // 按插入位置归类待插队行
              for (var i = 0; i < this._tempAppendRows.length; i++) {
                  var tempRow = this._tempAppendRows[i];
                  if (!tempRow) continue;
                  if (tempRow._insertPos === 'first') {
                      firstAdds.push(tempRow);
                  } else {
                      lastAdds.push(tempRow);
                  }
              }

              // 拼装：first插队行 + 剔除插队行后的原数据 + last插队行
              var result = [];
              for (var a = 0; a < firstAdds.length; a++) result.push(firstAdds[a]);
              for (var m = 0; m < keepBase.length; m++) result.push(keepBase[m]);
              for (var n = 0; n < lastAdds.length; n++) result.push(lastAdds[n]);
              return result;
          }

          return base;
      };

      /**
       * 获取矫正后的展示总条数
       * 规则（仅 remotePaging=true 时对后端 total 做合法性校验）：
       *   - 后端 total > 0 且 >= 本次返回列表长度 → 后端 total 可信，标准远程分页，采用之；
       *   - 后端 total = 0，或 total > 0 但 < 本次返回列表长度（数据自相矛盾）：
       *       若 enableRemotePagingFallback=true（默认）→ 开启兜底，降级采用本次返回实际列表长度 rows.length，
       *       后端不再负责分页，由前端对该批数据本地分页；
       *       若 enableRemotePagingFallback=false → 关闭兜底，严格信任后端 total，不自动切换。
       *  remotePaging=false 时始终返回本地行数 rows.length。
       * @return {Number}
       */
      DataStore.prototype.getEffectiveTotal = function() {
          if (this._guardDestroyed('getEffectiveTotal')) return 0;
          if (!this.remotePaging) return this.rows.length;
          var backendTotal = this.remoteTotal || 0;
          var listLen = this.rows.length;
          if (backendTotal > 0 && backendTotal >= listLen) {
              return backendTotal; // 后端 total 可信，标准远程分页
          }
          // total 不可信
          if (this.enableRemotePagingFallback) {
              return listLen; // 开启兜底：以本次返回列表长度为总数
          }
          return backendTotal; // 关闭兜底：严格信任后端 total，不自动切换
      };

      /**
       * 获取矫正后的生效每页条数
       * 无论 remotePaging 是否开启、total 是否可信，均跟随当前选中的 pageSize：
       *   - 标准远程分页：pageSize 由业务/分页下拉控制；
       *   - 降级兜底分页：同样由分页下拉控制（用户可自由切换每页条数，触发前端本地切片）。
       * 由 getTotalPages / getVisibleRows 配合完成实际切片与总页数计算。
       * @return {Number}
       */
      DataStore.prototype.getEffectivePageSize = function() {
          if (this._guardDestroyed('getEffectivePageSize')) return 0;
          return this.pageSize;
      };

      /**
       * 获取总页数
       * 基于 getEffectiveTotal / getEffectivePageSize 计算，与分页栏展示口径完全统一。
       * @return {Number}
       */
      DataStore.prototype.getTotalPages = function() {
          if (this._guardDestroyed('getTotalPages')) return 1;
          var effPageSize = this.getEffectivePageSize();
          if (!effPageSize || effPageSize <= 0) return 1;
          var total = this.getEffectiveTotal();
          if (isNaN(total)) total = 0;
          return Math.ceil(total / effPageSize);
      };

      /**
       * 新增一行到当前页数据集合（addRowMode='currentPage'）
       * 统一委托给 addRow 处理：
       *  - 行写入全局 rows（保证 getData/getDirtyData/导出/校验可读，业务无需手动合并）
       *  - addRowMode='currentPage' 时把行引用追加到 _tempAppendRows，getVisibleRows 会 concat，
       *    使新增行新增瞬间留在当前页；翻页/排序/setData 清空后回归标准分片。
       * @param {Object} data 行数据（可选）
       * @param {String} position 位置：'first' 插到当前页首 / 'last' 追加到当前页尾
       * @return {Object} 新增的行对象
       */
      DataStore.prototype.addRowToCurrentPage = function(data, position) {
          if (this._guardDestroyed('addRowToCurrentPage')) return null;
          return this.addRow(data, position);
      };

      /**
       * 替换整表数据（远程分页回填用，也支持普通全量替换）
       * @param {Array} data 行数据数组
       */
      DataStore.prototype.setRows = function(data) {
          if (this._guardDestroyed('setRows')) return;
          this.rows = [];
          if (data && data.length) {
              for (var i = 0; i < data.length; i++) {
                  var row = this._createRow(data[i]);
                  row._rowIndex = i;
                  this.rows.push(row);
              }
          }

          // 说明：不在此处改写 remoteTotal。
          // 分页栏展示总数、总页数统一由 getEffectiveTotal / getEffectivePageSize 做合法性矫正：
          //   - 后端 total>0 且 >= 返回列表长度 → 正常采用；
          //   - 后端 total=0 或 < 返回列表长度 → 降级以本次返回列表长度为准。
          // 保持 remoteTotal 为后端原始值，才能正确区分"正常远程分页"与"total 不可信降级"两种场景。

          // 降级兜底时自动对齐 pageSize（只在此次 setRows 刷新时重置一次），
          // 使新数据加载进来自动铺满一页展示全部；用户随后手动切换 pageSize 以用户选择为准，
          // 直到下一次 setRows 拿到新数据再次触发降级才重新对齐。
          this._alignFallbackPageSize();

          // 清空选中状态（数据已替换）
          this.selectedRowIndexes = [];
          // 数据整体替换：清空当前页临时追加集合
          this.clearTempAppend();
      };

      // 暴露到命名空间
      MelUi.Table = MelUi.Table || {};
      MelUi.Table.DataStore = DataStore;

  })(window.MelUi = window.MelUi || {});

  /**
   * MelUi Table 表格组件 - 事件总线
   * 负责表格内部事件的发布与订阅，解耦核心层与插件层
   * 兼容性：IE9 / IE10 / IE11 / Edge
   * @Version：v1.0.3
   * @Date：2026-10-10
   * @Pubdate：2026-10-10
   */

  (function(MelUi) {

      /**
       * EventBus 构造函数
       */
      function EventBus() {
          this._listeners = {};
      }

      /**
       * 订阅事件
       * @param {String} eventName 事件名
       * @param {Function} handler 回调函数
       */
      EventBus.prototype.on = function(eventName, handler) {
          if (!this._listeners[eventName]) {
              this._listeners[eventName] = [];
          }
          this._listeners[eventName].push(handler);
      };

      /**
       * 取消订阅
       * @param {String} eventName 事件名
       * @param {Function} handler 回调函数
       */
      EventBus.prototype.off = function(eventName, handler) {
          if (!this._listeners[eventName]) return;

          var arr = this._listeners[eventName];
          for (var i = 0; i < arr.length; i++) {
              if (arr[i] === handler) {
                  arr.splice(i, 1);
                  break;
              }
          }
      };

      /**
       * 发布事件
       * @param {String} eventName 事件名
       * @param {*} data 传递的数据
       */
      EventBus.prototype.emit = function(eventName, data) {
          if (!this._listeners[eventName]) return;

          var arr = this._listeners[eventName];
          for (var i = 0; i < arr.length; i++) {
              try {
                  arr[i](data);
              } catch (e) {
                  // 单个监听器出错不影响其他监听器
              }
          }
      };

      // 暴露到命名空间
      MelUi.Table = MelUi.Table || {};
      MelUi.Table.EventBus = EventBus;

  })(window.MelUi = window.MelUi || {});

  /**
   * MelUi Table 表格组件 - 核心渲染器
   * 负责根据 DataStore 数据渲染表头和表身 DOM，所有 DOM 操作统一在此
   * 兼容性：IE9 / IE10 / IE11 / Edge
   * @Version：v1.10.2
   * @Date：2026-10-10
   * @PubDate：2026-11-12 18:05:00
   */

   (function(MelUi) {

      /**
       * Renderer 构造函数
       * @param {Object} options 配置项
       * @param {Object} dataStore DataStore 实例
       * @param {Object} eventBus EventBus 实例
       * @param {Object} table TableCore 实例（可选）。供 extraBefore/extraAfter 的函数形态取用表格状态
       */
      function Renderer(options, dataStore, eventBus, table) {
          this.options = options;
          this.dataStore = dataStore;
          this.eventBus = eventBus;
          this.table = table || null;
          this.el = typeof options.el === 'string' ? document.querySelector(options.el) : options.el;
          this.isRenderComplete = false;

          // extraBefore / extraAfter 渲染出的区块节点引用（未配置时为空）
          this.extraBeforeWrap = null;
          this.extraAfterWrap = null;

          // 纵向固定表尾（独立 table，不在滚动容器内；未启用时 display:none 不占高度）
          this.footerWrapper = null;
          this.footerTable = null;
          this.footerTbody = null;
          // 最近一次合计数据：表尾因空间不足降级时，要用它把合计行挪回表身
          this._lastSums = null;
          // 表尾降级标记（一旦降级本次实例不再启用表尾，避免高度抖动）
          this._footerDegraded = false;
          this._footerWarned = false;
          // 表身最小可用高度：低于该值时表尾降级，避免把表身压成 0
          this._footerMinBodyHeight = 80;
          // 合计标题列越界告警标记（只警告一次，避免每次重算刷屏）
          this._titleColumnWarned = false;

          // 表头固定列缓存（合并表头时是「覆盖前N列的th列表」，滚动同步复用）
          this._headerFixedCells = [];

          // 是否启用排序能力：由 Sort 插件 init 时置 true。
          // 未启用时表头不显示可排序光标（pointer），避免“点了没反应”的误导。
          this.sortEnabled = false;

          this._renderers = MelUi.Table.cellRenderers || {};

          this._bindInternalEvents();
      }

      /**
       * 监听内部事件
       */
      Renderer.prototype._bindInternalEvents = function() {
          var self = this;

          this.eventBus.on('sortChange', function() {
              if (!self.isRenderComplete) return;
              self._renderHeader();
              self._renderBody();
          });

          this.eventBus.on('summaryChange', function(data) {
              self._renderSummaryRow(data.sums, data.fixed);
          });

          this.eventBus.on('selectChange', function() {
              if (!self.isRenderComplete) return;
              self._refreshSelectedStates();
          });

          this.eventBus.on('rowAdd', function() {
              if (!self.isRenderComplete) return;
              self._renderBody();
              self._applyFixedColumns();
          });

          this.eventBus.on('rowDelete', function() {
              if (!self.isRenderComplete) return;
              self._renderBody();
              self._applyFixedColumns();
          });

          this.eventBus.on('pageChange', function() {
              if (!self.isRenderComplete) return;
              self._renderBody();
              self._applyFixedColumns();
          });
      };

      /**
       * 渲染整个表格
       */
      Renderer.prototype.render = function() {
          this._renderContainer();
          this._renderHeader();
          this._renderBody();
          this._bindEvents();
          this._initLayout();

          var self = this;
          // 延迟等浏览器完成布局，再调整宽度和高度
          setTimeout(function() {
              self._adjustWrapperWidth(self._getTotalWidth());
              // 初始应用固定列样式（固定列走 renderer 内置，Layout 插件未启用时此方法生效）
              self._applyFixedColumns();

              // 统一绑定窗口resize（所有模式都刷新水平宽度；fitViewport额外刷新垂直高度）
              self._bindResize();

              // fitViewport=true：自动适配视口，占满页面剩余高度
              if (self.options.fitViewport) {
                  self._fitViewport();
              } else {
                  self._adjustBodyHeight();
              }
          }, 0);
          this.isRenderComplete = true;

          // rendered 事件载荷：只对外给只读快照，不暴露 DataStore 实例，
          // 避免业务拿到ds后绕开表格对外API直接改数据源，破坏封装。
          // 字段口径：
          //   rows     = 本次实际渲染的行（即 getVisibleRows 结果，含当前页临时追加的新增行）
          //   total    = 统一走 getEffectiveTotal()，与分页栏展示总数同口径
          //              （remotePaging + enableRemotePagingFallback 的矫正规则都在该方法内，此处不重复推导）
          //   pageNo   = 当前页码，内部字段是 currentPage，对外统一叫 pageNo，与 pageChange 事件命名对应
          //   pageSize = 每页条数
          // 注意：rows 里每一项都是【纯业务字段副本】（已剥离 _rowIndex/_rowId/_status/_node 等内部字段），
          // 修改副本不会影响表格数据源；需要按 rowId 定位原始行请用 table.getRowById()。
          var ds = this.dataStore;
          var visibleRows = ds.getVisibleRows();
          var renderInfo = {
              rows: ds.getPlainRows(visibleRows),
              total: ds.getEffectiveTotal(),
              pageNo: ds.currentPage,
              pageSize: ds.pageSize
          };
          this.eventBus.emit('rendered', renderInfo);
      };

      /**
       * 判断某列是否被隐藏（列配置 visible:false）
       * 隐藏列只是界面上不显示：th / td 照常渲染进 DOM（F12 可见），
       * 靠 mel-col-hidden 类 display:none + colgroup 列宽置 0 让它不占可见宽度，
       * 这样列数据、列配置、导出能力全部保留，可随时用 setColumnVisible 切回来。
       * @param {Object} col 列配置
       * @return {Boolean}
       */
      Renderer.prototype._isColHidden = function(col) {
          return !!(col && col.visible === false);
      };

      /**
       * 获取列宽总和（隐藏列按 0 参与，避免表格右侧多出空白）
       */
      Renderer.prototype._getTotalWidth = function() {
          var totalWidth = 0;
          for (var i = 0; i < this.dataStore.columns.length; i++) {
              var col = this.dataStore.columns[i];
              if (this._isColHidden(col)) continue;
              totalWidth += col.width || 100;
          }
          return totalWidth;
      };

      /**
       * 解析 extraBefore / extraAfter 配置，得到待渲染的 html 字符串
       * 支持两种形态：
       *   String  ：直接作为 html 使用；
       *   Function：以表格实例为参数调用，取其返回值作为 html。
       * 返回 '' / null / undefined 均视为“不渲染该区块”，不会输出空容器。
       * 注意：函数形态每次 render 都会重新执行，函数内如有重计算或高频渲染，性能由业务自行控制。
       * @param {String|Function} extra 配置值
       * @return {String} 待渲染 html，空字符串表示不渲染
       */
      Renderer.prototype._resolveExtraHtml = function(extra) {
          if (!extra) return '';

          if (typeof extra === 'function') {
              var ret = extra(this.table);
              if (ret === null || ret === undefined) return '';
              return String(ret);
          }

          return String(extra);
      };

      /**
       * 构建额外区块 html（带包裹容器）
       * @param {String|Function} extra 配置值
       * @param {String} className 包裹容器的样式类
       * @return {String} 完整区块 html，无内容时返回空字符串
       */
      Renderer.prototype._buildExtraBlock = function(extra, className) {
          var content = this._resolveExtraHtml(extra);
          if (!content) return '';
          return '<div class="' + className + '">' + content + '</div>';
      };

      /**
       * 渲染外层容器结构
       * extraBefore / extraAfter 与表头、表身同处 mel-table-container 内部（before → 表头 → 表身 → after）：
       *   - 同属一个父容器的普通文档流，宽度天然跟随表格，无需额外同步；
       *   - 不属于表头、表体，不参与列对齐、固定列、排序、选中、合并表头等任何表格逻辑；
       *   - 区块内如果放了按钮等交互 DOM，事件由业务自行绑定，组件不做代理。
       */
      Renderer.prototype._renderContainer = function() {
          var beforeHtml = this._buildExtraBlock(this.options.extraBefore, 'mel-table-extra-wrapper mel-table-extra-before-wrapper');
          var afterHtml = this._buildExtraBlock(this.options.extraAfter, 'mel-table-extra-wrapper mel-table-extra-after-wrapper');

          var lines = ['<div class="mel-table-container">'];

          // 无内容时不输出该行，不产生多余的空白区块
          if (beforeHtml) lines.push('  ' + beforeHtml);

          lines.push('  <div class="mel-table-header-wrapper">');
          lines.push('    <table class="mel-table-header">');
          lines.push('      <colgroup></colgroup>');
          lines.push('      <thead><tr></tr></thead>');
          lines.push('    </table>');
          lines.push('  </div>');
          lines.push('  <div class="mel-table-body-wrapper">');
          lines.push('    <table class="mel-table-body">');
          lines.push('      <colgroup></colgroup>');
          lines.push('      <tbody></tbody>');
          lines.push('    </table>');
          lines.push('  </div>');

          // 纵向固定表尾：独立 table（colgroup + 单行 tbody），位于滚动容器之外，
          // 因此垂直滚动不影响它；横向滚动由 _initLayout 的 onScroll 同步 scrollLeft。
          // 未启用表尾固定时保持 display:none，不占任何高度，与改造前行为一致。
          lines.push('  <div class="mel-table-footer-wrapper" style="display:none;">');
          lines.push('    <table class="mel-table-footer">');
          lines.push('      <colgroup></colgroup>');
          lines.push('      <tbody></tbody>');
          lines.push('    </table>');
          lines.push('  </div>');

          // 右侧 gutter：容器级绝对定位覆盖块（不是 wrapper 的子元素）。
          // 放容器级的好处：不改变任何 wrapper 的宽度，横向滚动最大值、fitWidth 基准、
          // extra 宽度全部保持原样；块只覆盖「表头带」「表尾带」这两段，不压住表身的滚动条。
          lines.push('  <div class="mel-table-gutter mel-table-gutter-header"></div>');
          lines.push('  <div class="mel-table-gutter mel-table-gutter-footer"></div>');

          if (afterHtml) lines.push('  ' + afterHtml);

          lines.push('</div>');

          this.el.innerHTML = lines.join('\r\n');

          this.container = this.el.querySelector('.mel-table-container');
          this.headerWrapper = this.el.querySelector('.mel-table-header-wrapper');
          this.headerTable = this.el.querySelector('.mel-table-header');
          this.bodyWrapper = this.el.querySelector('.mel-table-body-wrapper');
          this.bodyTable = this.el.querySelector('.mel-table-body');
          this.footerWrapper = this.el.querySelector('.mel-table-footer-wrapper');
          this.footerTable = this.el.querySelector('.mel-table-footer');
          this.footerTbody = this.footerTable ? this.footerTable.querySelector('tbody') : null;
          this.headerGutter = this.el.querySelector('.mel-table-gutter-header');
          this.footerGutter = this.el.querySelector('.mel-table-gutter-footer');
          this.theadTr = this.headerTable ? this.headerTable.querySelector('thead tr') : null;
          // thead 是整个表头行容器：多级表头时有多行，表头点击统一绑在它上面（它本身不随表头重绘被替换）
          this.thead = this.headerTable ? this.headerTable.querySelector('thead') : null;
          this.tbody = this.bodyTable ? this.bodyTable.querySelector('tbody') : null;
          this.extraBeforeWrap = this.container ? this.container.querySelector('.mel-table-extra-before-wrapper') : null;
          this.extraAfterWrap = this.container ? this.container.querySelector('.mel-table-extra-after-wrapper') : null;

          this._renderColgroup();
          this._applyAppearance();
      };

      /**
       * 渲染 colgroup（列宽控制），手动创建 col 元素兼容 IE9
       * 同时根据列宽总和动态调整 wrapper 宽度
       */
      Renderer.prototype._renderColgroup = function() {
          var columns = this.dataStore.columns;
          var totalWidth = 0;

          for (var i = 0; i < columns.length; i++) {
              if (this._isColHidden(columns[i])) continue;
              totalWidth += columns[i].width || 100;
          }

          // 处理表头 table
          if (this.headerTable !== null && typeof this.headerTable !== 'undefined') {
              var hcg = this.headerTable.querySelector('colgroup');
              if (hcg === null || typeof hcg === 'undefined') {
                  hcg = document.createElement('colgroup');
                  this.headerTable.insertBefore(hcg, this.headerTable.firstChild);
              }
              this._fillColgroup(hcg, columns);
              this.headerTable.style.width = totalWidth + 'px';
          }

          // 处理表身 table
          if (this.bodyTable !== null && typeof this.bodyTable !== 'undefined') {
              var bcg = this.bodyTable.querySelector('colgroup');
              if (bcg === null || typeof bcg === 'undefined') {
                  bcg = document.createElement('colgroup');
                  this.bodyTable.insertBefore(bcg, this.bodyTable.firstChild);
              }
              this._fillColgroup(bcg, columns);
              this.bodyTable.style.width = totalWidth + 'px';
          }

          // 处理固定表尾 table：列骨架与表身完全同源，否则单元格对不齐
          if (this.footerTable !== null && typeof this.footerTable !== 'undefined') {
              var fcg = this.footerTable.querySelector('colgroup');
              if (fcg === null || typeof fcg === 'undefined') {
                  fcg = document.createElement('colgroup');
                  this.footerTable.insertBefore(fcg, this.footerTable.firstChild);
              }
              this._fillColgroup(fcg, columns);
              this.footerTable.style.width = totalWidth + 'px';
          }

          // 动态调整 wrapper 宽度：列宽总和小于容器时，wrapper=table宽度，滚动条紧贴表格
          this._adjustWrapperWidth(totalWidth);
      };

      /**
       * 手动填充 colgroup（不用 innerHTML，兼容 IE9）
       */
      Renderer.prototype._fillColgroup = function(colgroup, columns) {
          // 清空旧 col
          while (colgroup.firstChild) {
              colgroup.removeChild(colgroup.firstChild);
          }
          // 手动创建 col 元素
          for (var i = 0; i < columns.length; i++) {
              var col = document.createElement('col');
              // 隐藏列宽置 0：col 个数与单元格个数保持一一对应（表头 colspan / 表身对齐不乱），
              // 但该列不占可见宽度，视觉上等于消失
              col.style.width = this._isColHidden(columns[i]) ? '0px' : (columns[i].width || 100) + 'px';
              colgroup.appendChild(col);
          }
      };

      /**
       * 动态调整 wrapper 宽度（接入 fitWidth 参数）
       * fitWidth=false：固定列宽模式，使用columns配置的固定px列宽
       * fitWidth=true ：弹性自适应模式，以各列width为权重，按容器宽度分配百分比填满容器
       */
      Renderer.prototype._adjustWrapperWidth = function(totalWidth) {
          if (!this.el) return;

          var opts = this.options;

          // 第一步：先确定 bodyWrapper（滚动容器）的宽度作为基准
          if (opts.fitWidth) {
              // fitWidth=true：列宽自适应。先判断列宽总和与容器宽度：
              //  - 列宽总和 <= 容器宽度：按权重弹性拉伸填满容器
              //  - 列宽总和 > 容器宽度：不拉伸，使用各列原始width，出现横向滚动条
              var fwContainer = this._getContentWidth(this.el);
              if (totalWidth <= fwContainer) {
                  if (this.bodyWrapper) this.bodyWrapper.style.width = '100%';
              } else {
                  // 列总宽超过容器：与固定列宽模式一致，wrapper撑满容器，出现水平滚动
                  if (this.bodyWrapper) this.bodyWrapper.style.width = '100%';
              }
          } else {
              // 固定列宽模式
              var containerWidth = this._getContentWidth(this.el);
              var scrollbarWidth = this._getScrollbarWidth();
              if (totalWidth + scrollbarWidth <= containerWidth) {
                  // 列总宽不足容器宽度：wrapper=列总宽+滚动条宽+2px安全余量，右侧留白，不出水平滚动条
                  var wrapperWidth = totalWidth + scrollbarWidth + 2;
                  if (this.bodyWrapper) this.bodyWrapper.style.width = wrapperWidth + 'px';
              } else {
                  // 列总宽超过容器宽度：wrapper撑满容器，出现水平滚动
                  if (this.bodyWrapper) this.bodyWrapper.style.width = '100%';
              }
          }

          // 第二步：以 bodyWrapper 的实际可视宽度(clientWidth，已扣除垂直滚动条)为对齐基准。
          // 表头 wrapper 与表头 table 均与表身可视宽度一致，保证两 table 列宽基准相同，杜绝错行。
          var bodyClientWidth = this.bodyWrapper ? this.bodyWrapper.clientWidth : 0;

          if (this.headerWrapper) {
              this.headerWrapper.style.width = (bodyClientWidth > 0 ? bodyClientWidth + 'px' : '100%');
          }
          this._syncFooterWidth();

          // 表头宽度定下来后立刻同步 extra 区块宽度（fitWidth 分支会在下面提前 return，这里不能漏）
          this._syncExtraWidth();

          if (opts.fitWidth) {
              // 判断列宽总和是否 <= 容器宽度，决定是否弹性拉伸
              var fitContainer = this._getContentWidth(this.el);
              if (totalWidth <= fitContainer) {
                  // 拉伸填满容器：表头表身 table 都以 bodyClientWidth 为基准，百分比列宽基准一致
                  if (this.headerTable) this.headerTable.style.width = (bodyClientWidth > 0 ? bodyClientWidth + 'px' : '100%');
                  if (this.bodyTable) this.bodyTable.style.width = (bodyClientWidth > 0 ? bodyClientWidth + 'px' : '100%');
                  // 各列按原列宽比例分配百分比，填满容器
                  this._applyFitWidthCols(totalWidth);
              } else {
                  // 列宽总和大于容器：不拉伸，使用各列原始width，保持列总宽并出现横向滚动
                  if (this.headerTable) this.headerTable.style.width = totalWidth + 'px';
                  if (this.bodyTable) this.bodyTable.style.width = totalWidth + 'px';
                  // 恢复 colgroup 为固定 px 列宽（避免残留拉伸时的百分比）
                  this._resetColgroupPx();
              }
              return;
          }

          // 固定列宽：表头表身 table 都保持列总宽 totalWidth
          if (this.headerTable) this.headerTable.style.width = totalWidth + 'px';
          if (this.bodyTable) this.bodyTable.style.width = totalWidth + 'px';
      };

      /**
       * fitWidth=true 时，把每列宽度改为按原列宽比例分配百分比，填满容器
       */
      Renderer.prototype._applyFitWidthCols = function(totalWidth) {
          if (totalWidth <= 0) return;

          var columns = this.dataStore.columns;
          var percents = [];
          for (var i = 0; i < columns.length; i++) {
              // 隐藏列不参与弹性分配，宽度固定为 0
              if (this._isColHidden(columns[i])) {
                  percents.push('0px');
                  continue;
              }
              var w = columns[i].width || 100;
              percents.push((w / totalWidth * 100) + '%');
          }

          // 表头 colgroup
          if (this.headerTable) {
              var hcg = this.headerTable.querySelector('colgroup');
              if (hcg) {
                  var cols = hcg.children;
                  for (var j = 0; j < cols.length && j < percents.length; j++) {
                      cols[j].style.width = percents[j];
                  }
              }
          }

          // 表身 colgroup
          if (this.bodyTable) {
              var bcg = this.bodyTable.querySelector('colgroup');
              if (bcg) {
                  var cols2 = bcg.children;
                  for (var k = 0; k < cols2.length && k < percents.length; k++) {
                      cols2[k].style.width = percents[k];
                  }
              }
          }

          // 表尾 colgroup：百分比必须与表身一致，否则弹性拉伸时列宽错位
          if (this.footerTable) {
              var fcg2 = this.footerTable.querySelector('colgroup');
              if (fcg2) {
                  var cols3 = fcg2.children;
                  for (var m = 0; m < cols3.length && m < percents.length; m++) {
                      cols3[m].style.width = percents[m];
                  }
              }
          }
      };

      /**
       * 重置表头表身 colgroup 各列为固定 px 列宽（fitWidth 不拉伸时调用）
       * 防止残留 fitWidth 拉伸时设置的百分比宽度。
       */
      Renderer.prototype._resetColgroupPx = function() {
          var columns = this.dataStore.columns;
          var i, j;

          if (this.headerTable) {
              var hcg = this.headerTable.querySelector('colgroup');
              if (hcg) {
                  var hcols = hcg.children;
                  for (i = 0; i < hcols.length && i < columns.length; i++) {
                      hcols[i].style.width = this._isColHidden(columns[i]) ? '0px' : (columns[i].width || 100) + 'px';
                  }
              }
          }

          if (this.bodyTable) {
              var bcg = this.bodyTable.querySelector('colgroup');
              if (bcg) {
                  var bcols = bcg.children;
                  for (j = 0; j < bcols.length && j < columns.length; j++) {
                      bcols[j].style.width = this._isColHidden(columns[j]) ? '0px' : (columns[j].width || 100) + 'px';
                  }
              }
          }

          if (this.footerTable) {
              var fcg = this.footerTable.querySelector('colgroup');
              if (fcg) {
                  var fcols = fcg.children;
                  for (var n = 0; n < fcols.length && n < columns.length; n++) {
                      fcols[n].style.width = this._isColHidden(columns[n]) ? '0px' : (columns[n].width || 100) + 'px';
                  }
              }
          }
      };

      /**
       * 获取垂直滚动条宽度（动态创建隐藏div计算，兼容各种浏览器）
       */
      Renderer.prototype._getScrollbarWidth = function() {
          var div = document.createElement('div');
          div.style.position = 'absolute';
          div.style.top = '-9999px';
          div.style.width = '100px';
          div.style.height = '100px';
          div.style.overflow = 'scroll';
          document.body.appendChild(div);
          var width = div.offsetWidth - div.clientWidth;
          document.body.removeChild(div);
          return width;
      };

      /**
       * 获取水平滚动条高度（动态创建隐藏div计算）
       */
      Renderer.prototype._getScrollbarHeight = function() {
          var div = document.createElement('div');
          div.style.position = 'absolute';
          div.style.top = '-9999px';
          div.style.width = '100px';
          div.style.height = '100px';
          div.style.overflow = 'scroll';
          document.body.appendChild(div);
          var height = div.offsetHeight - div.clientHeight;
          document.body.removeChild(div);
          return height;
      };

      /**
       * 应用外观配置
       */
      Renderer.prototype._applyAppearance = function() {
          var opts = this.options;

          if (opts.bordered === true && this.container) {
              this.container.className += ' mel-table-bordered';
          }
          if (opts.stripe && this.container) {
              this.container.className += ' mel-table-stripe';
          }
          if (opts.hoverHighlight !== false && this.container) {
              this.container.className += ' mel-table-hover';
          }
      };

      /**
       * 获取元素content区域高度（减去padding，兼容IE9）
       */
      Renderer.prototype._getContentHeight = function(el) {
          if (!el) return 0;
          var clientHeight = el.clientHeight;

          // 获取padding
          var paddingTop = 0;
          var paddingBottom = 0;
          if (window.getComputedStyle) {
              var style = window.getComputedStyle(el);
              paddingTop = parseInt(style.paddingTop, 10) || 0;
              paddingBottom = parseInt(style.paddingBottom, 10) || 0;
          } else if (el.currentStyle) {
              paddingTop = parseInt(el.currentStyle.paddingTop, 10) || 0;
              paddingBottom = parseInt(el.currentStyle.paddingBottom, 10) || 0;
          }

          return clientHeight - paddingTop - paddingBottom;
      };

      /**
       * 获取元素content区域宽度（减去padding，兼容IE9）
       */
      Renderer.prototype._getContentWidth = function(el) {
          if (!el) return 0;
          var clientWidth = el.clientWidth;

          var paddingLeft = 0;
          var paddingRight = 0;
          if (window.getComputedStyle) {
              var style = window.getComputedStyle(el);
              paddingLeft = parseInt(style.paddingLeft, 10) || 0;
              paddingRight = parseInt(style.paddingRight, 10) || 0;
          } else if (el.currentStyle) {
              paddingLeft = parseInt(el.currentStyle.paddingLeft, 10) || 0;
              paddingRight = parseInt(el.currentStyle.paddingRight, 10) || 0;
          }

          return clientWidth - paddingLeft - paddingRight;
      };

      /**
       * 强制 el 高度为 auto!important（兼容IE9）
       * 场景：fitViewport=true 或 (fitViewport=false && bodyHeight>0)
       * 作用：忽略外部CSS给el写死的固定高度，让el由内部内容(表头+表身+分页)自然撑开
       */
      Renderer.prototype._forceElAutoHeight = function() {
          if (!this.el) return;

          var css = this.el.style.cssText;
          if (css && css.indexOf('height') === -1) {
              // 用 cssText 拼上 auto!important，兼容IE9（IE9 不认 style.height='auto!important'）
              this.el.style.cssText = css + ';height:auto!important';
          } else if (!css) {
              this.el.style.height = 'auto';
          }
      };

      /**
       * 适配视口：接管body垂直滚动，自动计算el高度并占满视口剩余空间
       */
      Renderer.prototype._fitViewport = function() {

          // 接管body垂直滚动：保存原始值，强制hidden，保证页面不出现垂直滚动条、表格在一屏内展示
          if (this._bodyOverflow === undefined) {
              this._bodyOverflow = document.body.style.overflowY || document.body.style.overflow || '';
              document.body.style.overflowY = 'hidden';
          }

          // 先计算一次
          this._doFitViewport();
      };

      /**
       * 统一绑定窗口resize（节流）
       * 所有模式都刷新水平宽度(_adjustWrapperWidth)；fitViewport=true时额外刷新垂直高度(_doFitViewport)
       */
      Renderer.prototype._bindResize = function() {
          if (this._resizeBound) return;
          this._resizeBound = true;

          var self = this;
          var timer = null;

          var handler = function() {
              if (timer) return;
              timer = setTimeout(function() {
                  timer = null;
                  self._handleResize();
              }, 60);
          };

          this._resizeHandler = handler;

          if (window.addEventListener) {
              window.addEventListener('resize', handler, false);
          } else if (window.attachEvent) {
              window.attachEvent('onresize', handler);
          }
      };

      /**
       * 窗口resize实际刷新
       */
      Renderer.prototype._handleResize = function() {
          if (!this.el || !this.bodyWrapper) return;

          // 水平布局刷新（所有模式都需要）
          this._adjustWrapperWidth(this._getTotalWidth());

          // 垂直高度刷新：仅fitViewport=true需要重新按视口计算
          if (this.options.fitViewport) {
              this._doFitViewport();
          }
      };

      /**
       * 实际执行视口适配
       * el目标高度 = 视口高度 - 顶部内容高度(el到视口顶) - 底部预留间隙(viewportBottomGap)
       * 【关键】fitViewport只负责把整套表格组件(表头+表身+组件内分页)放进视口；
       * el后续的外部兄弟元素(result等)不属于表格，不参与高度扣除，由页面正常滚动访问。
       * 同时强制el高度auto!important，忽略外部CSS固定高度，由内容自然撑开。
       */
      Renderer.prototype._doFitViewport = function() {
          if (!this.el) return;

          // 强制 el 高度 auto!important，忽略外部CSS固定高度（如 el{height:300px}）
          this._forceElAutoHeight();

          // 视口高度
          var winHeight = window.innerHeight || document.documentElement.clientHeight;

          // 顶部内容高度 = el到视口顶部的距离
          var top = this.el.getBoundingClientRect().top;

          // 底部预留间隙 = viewportBottomGap（fitViewport模式下el与视口底边之间的空隙，露出body背景色）
          var gap = this.options.viewportBottomGap || 0;

          // el目标border-box总高度 = 视口高度 - 顶部内容高度 - 底部预留间隙
          // 说明：只把"el顶部到视口底部"这段空间分给表格整套组件；el后续外部元素不在视口配额内扣除
          var elTargetBox = winHeight - top - gap;

          this._applyLayout(elTargetBox);
      };

      /**
       * 统一布局推算（唯一一套推算逻辑，不重复）
       * 传入el目标border-box高度，依次推算container和bodyWrapper高度
       * el高度保持auto，由container和分页栏自然撑开
       * @param {Number} elTargetBox el目标border-box总高度
       * 分页扣除逻辑：只要分页不是fixed定位(在普通文档流、与container同级)，都要在el可用高度里预留分页位置；
       * 只有分页fixed(脱离文档流)才不扣除分页高度。
       */
      Renderer.prototype._applyLayout = function(elTargetBox) {
          if (!this.el || !this.container || !this.bodyWrapper) return;
          if (elTargetBox <= 0) return;

          // 读取el的padding和border
          var es = this._getBoxInfo(this.el);

          // el的content区域高度
          var elContent = elTargetBox - es.paddingTop - es.paddingBottom - es.borderTop - es.borderBottom;

          // 分页扣除逻辑：
          // fitViewport=true：无论分页top/bottom/fixed，一律扣除分页高度。
          //   - top/bottom：分页在视口内普通文档流，需要预留位置占位；
          //   - fixed：分页悬浮覆盖视口底部，需为表身底部预留避让高度，否则表身底部行会被fixed分页遮挡。
          // fitViewport=false：仅非fixed分页(top/bottom，与container同级普通流)才扣高度预留位置；fixed脱离文档流不扣。
          // 分页位置由Pagination插件的position参数控制，插件init时已回填到 options._paginationPos
          var fitViewport = this.options.fitViewport;
          var paginationPos = this.options._paginationPos || 'bottom';
          var needSubPagination = fitViewport ? true : (paginationPos !== 'fixed');

          var paginationHeight = 0;
          if (needSubPagination) {
              var paginationDom = this.el.querySelector('.mel-pagination');
              paginationHeight = this._getOuterHeight(paginationDom);
          }

          // extraBefore / extraAfter 现在位于 mel-table-container 内部（el content = container + 分页），
          // 因此这里只扣分页栏高度；上下额外区块的高度由 _applyContainerHeight 在 container 内部扣给表身。
          var containerTargetBox = elContent - paginationHeight;
          if (containerTargetBox <= 0) return;

          this._applyContainerHeight(containerTargetBox);

          // 实测校正：上面的高度是推算值，margin折叠、字体度量、滚动条出现与否都可能让
          // el实际总高度与目标差几个像素。应用后实测一次，超出就把差值回收到 container 上。
          // 只校正一轮：校正后再测通常已落回目标，重复校正反而会抖动。
          if (!this._layoutCorrecting) {
              var actualHeight = this.el.offsetHeight;
              var overflow = actualHeight - elTargetBox;
              if (overflow > 0) {
                  this._layoutCorrecting = true;
                  this._applyContainerHeight(containerTargetBox - overflow);
                  this._layoutCorrecting = false;
              }
          }
      };

      /**
       * 按目标高度设置 container / bodyWrapper 高度（_applyLayout 唯一落地点）
       * @param {Number} containerTargetBox container目标border-box高度
       */
      Renderer.prototype._applyContainerHeight = function(containerTargetBox) {
          if (!this.container || !this.bodyWrapper) return;
          if (containerTargetBox <= 0) return;

          this.container.style.boxSizing = 'border-box';
          this.container.style.height = containerTargetBox + 'px';

          // 读取container自己的border
          var cs = this._getBoxInfo(this.container);

          // 表头实际高度：headerHeight 为'auto'时读表头实际渲染高度；为数值时用指定值
          // 配置来自defaults合并结果，不写死数字
          var headerHeight = this.options.headerHeight;
          if (!(typeof headerHeight === 'number' && !isNaN(headerHeight))) {
              headerHeight = this.headerWrapper ? this.headerWrapper.offsetHeight : 0;
          }

          // extraBefore / extraAfter 在 container 内部，占地必须先从 container 高度里扣掉。
          // 【关键】用 _getOuterHeight（offsetHeight + 上下 margin）：offsetHeight 不含外边距，
          // 而 .mel-table-extra-before-wrapper / .mel-table-extra-after-wrapper 各带 8px margin，只减 offsetHeight 会稳定溢出 16px。
          var extraHeight = this._getOuterHeight(this.extraBeforeWrap) + this._getOuterHeight(this.extraAfterWrap);

          // bodyWrapper目标border-box高度 = container高度 - container border上下 - 表头高度 - 上下额外区块高度
          // 固定表尾占用高度：display:none 时为 0（未启用/已降级都不扣）
          var footerVisible = this._isFooterVisible();
          var footerHeight = footerVisible ? this._getOuterHeight(this.footerWrapper) : 0;

          // bodyWrapper目标border-box高度 = container高度 - border - 表头 - extra - 固定表尾
          var bodyHeight = containerTargetBox - cs.borderTop - cs.borderBottom - headerHeight - extraHeight - footerHeight;

          // 空间不足保护：表尾吃掉了大部分高度时自动降级回表身内渲染，避免表身被压成 0/负数
          if (footerVisible && bodyHeight < this._footerMinBodyHeight) {
              this._degradeFooter();
              footerVisible = false;
              footerHeight = 0;
              bodyHeight = containerTargetBox - cs.borderTop - cs.borderBottom - headerHeight - extraHeight;
          }

          if (bodyHeight > 0) {
              this.bodyWrapper.style.height = bodyHeight + 'px';
              this.bodyWrapper.style.overflow = 'auto';
          }

          // 表身高变化后，垂直滚动条可能出现/消失，导致 bodyClientWidth 变化；
          // 重新对齐表头 wrapper 宽度到 bodyWrapper.clientWidth，保证表头表身不错行
          this._syncHeaderWidth();
      };

      /**
       * 取元素「外框高度」：offsetHeight + 上下外边距
       * 用途：高度扣减必须包含 margin，否则带 margin 的区块会稳定溢出。
       * 兼容IE9：无 getComputedStyle 时退化用 currentStyle
       * @param {Element} el 目标元素
       * @return {Number} 元素占据的垂直高度（含 margin），元素不存在返回 0
       */
      Renderer.prototype._getOuterHeight = function(el) {
          if (!el) return 0;

          var h = el.offsetHeight || 0;
          var marginTop = 0;
          var marginBottom = 0;

          if (window.getComputedStyle) {
              var style = window.getComputedStyle(el);
              marginTop = parseInt(style.marginTop, 10) || 0;
              marginBottom = parseInt(style.marginBottom, 10) || 0;
          } else if (el.currentStyle) {
              marginTop = parseInt(el.currentStyle.marginTop, 10) || 0;
              marginBottom = parseInt(el.currentStyle.marginBottom, 10) || 0;
          }

          return h + marginTop + marginBottom;
      };

      /**
       * 给表头 table 打/去「多行表头」标记（mel-header-multi）
       * @param {Boolean} isMulti 是否多行表头
       */
      Renderer.prototype._setMultiHeaderFlag = function(isMulti) {
          if (!this.headerTable) return;

          var cls = ' ' + this.headerTable.className + ' ';
          var has = cls.indexOf(' mel-header-multi ') > -1;

          if (isMulti && !has) {
              this.headerTable.className += ' mel-header-multi';
          } else if (!isMulti && has) {
              this.headerTable.className = cls.replace(' mel-header-multi ', ' ').replace(/\s+/g, ' ').replace(/^\s+|\s+$/g, '');
          }
      };

      /**
       * 同步表头 wrapper 宽度与表身可视宽度一致（已扣除垂直滚动条）
       * 表头表身是两个独立 table，靠列宽基准一致对齐；表身有垂直滚动条会吃掉右侧可视宽度，
       * 表头必须跟随 bodyWrapper.clientWidth，否则水平滚动/自适应时错行。
       */
      Renderer.prototype._syncHeaderWidth = function() {
          if (!this.headerWrapper || !this.bodyWrapper) return;
          var cw = this.bodyWrapper.clientWidth;
          if (cw > 0) {
              // 表头 wrapper 与表身可视宽度对齐
              this.headerWrapper.style.width = cw + 'px';
              // fitWidth=true 时，表头表身 table 也以当前 bodyClientWidth 为基准重设，
              // 使垂直滚动条出现/消失导致的基准变化同步到两 table，杜绝错行
              if (this.options.fitWidth) {
                  if (this.headerTable) this.headerTable.style.width = cw + 'px';
                  if (this.bodyTable) this.bodyTable.style.width = cw + 'px';
              }
          }
          // 表尾宽度与表身可视宽度同源（与表头同一基准）
          this._syncFooterWidth();
          // extra 区块跟着表头宽度走，保证右边界与表头齐平
          this._syncExtraWidth();
          // 滚动条宽度可能因表身高度变化而改变，最后统一校准 gutter 与 wrapper 宽度
          this._syncGutter();
      };

      /**
       * 同步固定表尾宽度
       * 表尾不在滚动容器内，宽度必须显式对齐 bodyWrapper.clientWidth（已扣除垂直滚动条），
       * 否则会被滚动条宽度带偏，右侧差几像素露出底色
       */
      Renderer.prototype._syncFooterWidth = function() {
          if (!this.footerWrapper || !this.bodyWrapper) return;
          var cw = this.bodyWrapper.clientWidth;
          if (cw <= 0) return;

          this.footerWrapper.style.width = cw + 'px';
          // fitWidth 模式：表尾 table 与表身 table 同基准，否则弹性列宽比例不一致
          if (this.options.fitWidth && this.footerTable) {
              this.footerTable.style.width = cw + 'px';
          }

          this._syncGutter();
      };

      /**
       * 读取元素某一边的边框宽度（像素数值）
       * @param {Element} el 目标元素
       * @param {String} side 'Left' / 'Right' / 'Top' / 'Bottom'
       * @return {Number} 边框宽度，取不到时为 0
       */
      Renderer.prototype._getBorderWidth = function(el, side) {
          if (!el) return 0;
          var val = '';
          if (window.getComputedStyle) {
              val = window.getComputedStyle(el)['border' + side + 'Width'];
          } else if (el.currentStyle) {
              val = el.currentStyle['border' + side + 'Width'];
          }
          var num = parseFloat(val);
          return isNaN(num) ? 0 : num;
      };

      /**
       * 解析右侧 gutter 空块的底色
       * 表头 gutter 紧挨最后一列，取最后一列的 headBgColor 保证颜色连续；
       * 未配置则回退到全局表头背景，再回退白色
       */
      Renderer.prototype._getGutterBg = function() {
          var columns = this.dataStore.columns || [];
          for (var i = columns.length - 1; i >= 0; i--) {
              if (this._isColHidden(columns[i])) continue;
              if (columns[i].headBgColor) return columns[i].headBgColor;
              break;
          }
          return this._getHeadBgColor(null) || '#ffffff';
      };

      /**
       * 同步右侧 gutter（视觉占用块）
       * 表身出现纵向滚动条时，表头/表尾右侧会空出「滚动条宽度」的一截；
       * 这里把 wrapper 宽度补到 bodyWrapper.offsetWidth（含滚动条），
       * 再用绝对定位的空块铺满这一截，让滚动条看起来在表格内部而不是贴在表外。
       * 只影响 wrapper 宽度与空块尺寸，表头/表尾 table 宽度仍按 clientWidth 设置，列结构与宽度账本不动。
       */
      Renderer.prototype._syncGutter = function() {
          if (!this.bodyWrapper || !this.container) return;

          var bw = this.bodyWrapper;
          var client = bw.clientWidth;

          // 滚动条宽度必须把 wrapper 自身的 border 排除掉：offsetWidth - clientWidth 里含 border，
          // 直接把差值当滚动条宽度会让 gutter 宽出 1~2px，并让 left 偏移 1px（大屏/高 DPI 下更明显）
          var borderLeft = this._getBorderWidth(bw, 'Left');
          var borderRight = this._getBorderWidth(bw, 'Right');

          var gutter;
          var left;
          if (bw.getBoundingClientRect && this.container.getBoundingClientRect) {
              // 用 rect 计算：分数像素（高 DPI、125% 缩放）下也能对齐，不依赖整数化的 offsetLeft/clientWidth
              var bwRect = bw.getBoundingClientRect();
              var cRect = this.container.getBoundingClientRect();
              gutter = bwRect.width - borderLeft - borderRight - client;
              // 覆盖块左边界 = 表身内容区右边界 = wrapper 右边 - 右边框 - 滚动条宽度
              left = bwRect.right - cRect.left - borderRight - gutter;
          } else {
              gutter = bw.offsetWidth - borderLeft - borderRight - client;
              left = bw.offsetLeft + borderLeft + client;
          }
          if (gutter < 0) gutter = 0;

          // 0/1px 视为没有滚动条（部分环境滚动条宽度就是 0，不能硬留空）
          var show = gutter > 1;

          var hg = this.headerGutter;
          if (hg) {
              if (show && this.headerWrapper) {
                  hg.style.display = 'block';
                  hg.style.left = left + 'px';
                  hg.style.top = this.headerWrapper.offsetTop + 'px';
                  hg.style.width = gutter + 'px';
                  hg.style.height = this.headerWrapper.offsetHeight + 'px';
                  hg.style.backgroundColor = this._getGutterBg();
              } else {
                  hg.style.display = 'none';
              }
          }

          var fg = this.footerGutter;
          if (fg) {
              if (show && this.footerWrapper && this._isFooterVisible()) {
                  fg.style.display = 'block';
                  fg.style.left = left + 'px';
                  fg.style.top = this.footerWrapper.offsetTop + 'px';
                  fg.style.width = gutter + 'px';
                  fg.style.height = this.footerWrapper.offsetHeight + 'px';
              } else {
                  fg.style.display = 'none';
              }
          }
      };

      /**
       * 同步 extraBefore / extraAfter 的宽度 = 表头 wrapper 可视宽度
       * 原因：extra 区块是 el 的直接子元素，默认撑满 el；而表头 wrapper 宽度是
       * bodyWrapper.clientWidth（已扣除垂直滚动条、且固定列宽模式下还可能比 el 窄），
       * 两者不等宽时 extra 内容会越过表头右边界，视觉割裂。
       * 这里统一以表头 wrapper 可视宽度为准（表头 wrapper 有背景与下边框，是最直观的右边界）。
       */
      Renderer.prototype._syncExtraWidth = function() {
          if (!this.headerWrapper) return;

          // 基准用表身可视宽度：与表头 wrapper 宽度同源，宽表时也不会取到列总宽把 extra 撑出去
          var w = this.bodyWrapper ? this.bodyWrapper.clientWidth : this.headerWrapper.clientWidth;
          if (w <= 0) return;

          if (this.extraBeforeWrap) {
              this.extraBeforeWrap.style.width = w + 'px';
          }
          if (this.extraAfterWrap) {
              this.extraAfterWrap.style.width = w + 'px';
          }
      };

      /**
       * 应用固定列样式到当前表头/表身的固定列 td/th
       * 仅设置样式(相对定位、z-index、背景、当前left)，不重复绑定滚动事件。
       * 在 render 初始、翻页、增删行(_renderBody)后调用，保证重建后的固定列样式不丢失。
       * 【背景色关键】冻结 td 不能写死固定色，必须实时取所属行 tr 的实际渲染背景色
       * (含斑马纹、hover)，否则下层滚动内容会穿透，且行间颜色不一致。
       */
      /**
       * 取出表头中「覆盖前 count 列」的全部 th
       * 合并表头有多行，且有 colspan（分组）、rowspan（浅层列/非分组列），
       * 所以要按网格推演每个 th 的实际起始列，再挑出起始列 < count 的那些。
       * 单级表头时等价于「该行前 count 个 th」，行为与改造前完全一致。
       * @param {Number} count 固定列数量（从第1列开始连续 count 列）
       * @return {Array} th 列表
       */
      Renderer.prototype._getFixedHeaderCells = function(count) {
          var result = [];
          var rows = this.theadTrs;

          // 固定列数量按「可见列」计：隐藏列已不占可见宽度，不能吃掉固定列的坑位。
          // 用列配置的前缀可见列计数，把网格原始列号换算成可见列号。
          var colsCfg = (this.dataStore && this.dataStore.columns) || [];
          var pre = [];
          var vis = 0;
          for (var n = 0; n <= colsCfg.length; n++) {
              pre[n] = vis;
              if (n < colsCfg.length && !this._isColHidden(colsCfg[n])) vis++;
          }

          if (!rows || !rows.length) {
              // 兜底：没有多行引用时退化为单行前 count 个可见列（如插件在表头未渲染时调用）
              if (this.theadTr) {
                  var single = this.theadTr.children;
                  var picked = 0;
                  for (var k = 0; k < single.length && picked < count; k++) {
                      if (this._isHiddenCell(single[k])) continue;
                      result.push(single[k]);
                      picked++;
                  }
              }
              return result;
          }

          // 网格推演：逐行逐格计算起始列，被上方 rowspan 占用的列跳过
          var placed = [];
          for (var r = 0; r < rows.length; r++) {
              var cells = rows[r].children;
              var col = 0;
              for (var c = 0; c < cells.length; c++) {
                  var th = cells[c];
                  var colspan = parseInt(th.getAttribute('colspan'), 10) || 1;
                  var rowspan = parseInt(th.getAttribute('rowspan'), 10) || 1;

                  while (this._isColumnOccupied(placed, r, col)) {
                      col++;
                  }

                  placed.push({row: r, col: col, colspan: colspan, rowspan: rowspan, th: th});
                  col += colspan;
              }
          }

          for (var i = 0; i < placed.length; i++) {
              // 单元格起始列的「可见列序号」小于 count 才算固定列；隐藏单元格本身不参与固定
              var visibleStart = pre[placed[i].col] === undefined ? placed[i].col : pre[placed[i].col];
              if (visibleStart < count && !this._isHiddenCell(placed[i].th)) {
                  result.push(placed[i].th);
              }
          }
          return result;
      };

      /**
       * 取某一行需要冻结的单元格
       * 固定列数量一律按「可见列」计：隐藏列已不占可见宽度，跳过它继续数，
       * 否则隐藏列会白吃一个固定坑位，导致后面的列没被固定、滚动时压住固定内容。
       * 首次渲染、滚动同步、hover 换背景三处必须共用这一个口径，不能各写一套。
       * @param {Element} tr 行节点
       * @param {Number} count 需要冻结的可见列数
       * @return {Array} td 列表
       */
      Renderer.prototype._getFixedBodyCells = function(tr, count) {
          var result = [];
          if (!tr || !tr.children) return result;
          var tds = tr.children;
          for (var i = 0; i < tds.length && result.length < count; i++) {
              if (this._isHiddenCell(tds[i])) continue;
              result.push(tds[i]);
          }
          return result;
      };

      /**
       * 判断某个 th / td 是否为隐藏列单元格（靠渲染时打的 mel-col-hidden 类）
       * @param {Element} cell 单元格节点
       * @return {Boolean}
       */
      Renderer.prototype._isHiddenCell = function(cell) {
          if (!cell || !cell.className) return false;
          return (' ' + cell.className + ' ').indexOf(' mel-col-hidden ') >= 0;
      };

      /**
       * 判断某行某列是否已被上方（rowspan）单元格占用
       * @param {Array} placed 已排布单元格记录
       * @param {Number} row 行号
       * @param {Number} col 列号
       * @return {Boolean}
       */
      Renderer.prototype._isColumnOccupied = function(placed, row, col) {
          for (var i = 0; i < placed.length; i++) {
              var p = placed[i];
              if (p.row < row && row < p.row + p.rowspan && p.col <= col && col < p.col + p.colspan) {
                  return true;
              }
          }
          return false;
      };

      Renderer.prototype._applyFixedColumns = function() {
          var fixedLeft = this.options.fixedLeftColumns || 0;
          if (fixedLeft <= 0) return;
          if (!this.theadTr || !this.tbody) return;

          var scrollLeft = this.bodyWrapper ? this.bodyWrapper.scrollLeft : 0;

          // 表头固定列（表头背景固定 #f5f7fa）
          // 注意：合并表头时不能简单取叶子行前 N 个 th——分组 th 有 colspan、浅层列有 rowspan，
          // 叶子行的第 1 个 th 未必是第 1 列。这里按网格推演出的「列偏移」挑选覆盖前 N 列的 th。
          // 表头固定列：底色取该 th 当前生效的背景（列级/全局表头背景都算在内），
          // 不能再写死 #f5f7fa，否则会盖掉 columns.headBgColor 与「表头无背景」这两种配置
          var headerCells = this._getFixedHeaderCells(fixedLeft);
          this._headerFixedCells = headerCells;
          for (var h = 0; h < headerCells.length; h++) {
              var th = headerCells[h];
              th.style.position = 'relative';
              th.style.left = scrollLeft + 'px';
              th.style.zIndex = '2';
              th.style.backgroundColor = this._getEffectiveBgColor(th);
              this._setFixedShadow(th);
          }

          // 表身固定列：背景取所属行 tr 的实际渲染色
          // 固定列数量按「可见列」计：隐藏列不占可见宽度，跳过它继续数，避免它白占一个固定坑位
          var trs = this.tbody.children;
          for (var r = 0; r < trs.length; r++) {
              // 展开详情行整行跨列，不属于数据行，不参与冻结列平移
              if (this._isExpandRowTr(trs[r])) continue;
              var rowBg = this._getRowBackground(trs[r]);
              var cells = this._getFixedBodyCells(trs[r], fixedLeft);
              for (var c = 0; c < cells.length; c++) {
                  cells[c].style.position = 'relative';
                  cells[c].style.left = scrollLeft + 'px';
                  cells[c].style.zIndex = '1';
                  cells[c].style.backgroundColor = rowBg;
                  this._setFixedShadow(cells[c]);
              }
          }

          // 表尾行单独处理（不在 this.tbody.children 里）
          this._applyFixedToFooter(scrollLeft);
      };

      /**
       * 给固定表尾行应用左冻结样式
       * 复用 _getFixedBodyCells（隐藏列跳过、按可见列数计），与表身/表头同一套口径，
       * 否则会出现"表身冻结 2 列、表尾冻结 1 列"的错位
       * @param {Number} scrollLeft 当前横向滚动偏移
       */
      Renderer.prototype._applyFixedToFooter = function(scrollLeft) {
          var fixedLeft = this.options.fixedLeftColumns || 0;
          if (fixedLeft <= 0 || !this.footerTbody) return;

          var trs = this.footerTbody.children;
          for (var r = 0; r < trs.length; r++) {
              var cells = this._getFixedBodyCells(trs[r], fixedLeft);
              for (var c = 0; c < cells.length; c++) {
                  cells[c].style.position = 'relative';
                  cells[c].style.left = (scrollLeft || 0) + 'px';
                  cells[c].style.zIndex = '1';
                  // 合计行固定列背景跟随合计行底色，避免透出下方内容
                  cells[c].style.backgroundColor = '#f5f7fa';
                  this._setFixedShadow(cells[c]);
              }
          }
      };

      /**
       * 获取行的实际渲染背景色（兼容IE9：getComputedStyle 或 currentStyle）
       * 优先取 tr 自身的背景色；若透明/未设置，则回退到表格容器背景或 #fff
       */
      Renderer.prototype._getRowBackground = function(tr) {
          var bg = '';
          if (window.getComputedStyle) {
              bg = window.getComputedStyle(tr).backgroundColor;
          } else if (tr.currentStyle) {
              bg = tr.currentStyle.backgroundColor;
          }

          // 透明/未设置：向上找容器背景，否则默认白
          if (!bg || bg === 'transparent' || bg === 'rgba(0, 0, 0, 0)' || bg === 'rgba(0,0,0,0)') {
              if (this.container) {
                  var cb = '';
                  if (window.getComputedStyle) {
                      cb = window.getComputedStyle(this.container).backgroundColor;
                  } else if (this.container.currentStyle) {
                      cb = this.container.currentStyle.backgroundColor;
                  }
                  if (cb && cb !== 'transparent' && cb !== 'rgba(0, 0, 0, 0)' && cb !== 'rgba(0,0,0,0)') {
                      return cb;
                  }
              }
              return '#ffffff';
          }
          return bg;
      };

      /**
       * 给冻结单元格右侧加内阴影，视觉分隔冻结区与滚动区
       */
      Renderer.prototype._setFixedShadow = function(cell) {
          var shadow = '2px 0 6px -2px rgba(0,0,0,0.15)';
          cell.style.boxShadow = shadow;
      };

      /**
       * 获取元素的padding和border尺寸（兼容IE9，用currentStyle）
       */
      Renderer.prototype._getBoxInfo = function(el) {
          var info = {
              paddingTop: 0, paddingBottom: 0, borderTop: 0, borderBottom: 0,
              paddingLeft: 0, paddingRight: 0, borderLeft: 0, borderRight: 0
          };

          var s = null;
          if (window.getComputedStyle) {
              s = window.getComputedStyle(el);
          } else if (el.currentStyle) {
              s = el.currentStyle;
          }
          if (!s) return info;

          info.paddingTop = parseInt(s.paddingTop, 10) || 0;
          info.paddingBottom = parseInt(s.paddingBottom, 10) || 0;
          info.borderTop = parseInt(s.borderTopWidth, 10) || 0;
          info.borderBottom = parseInt(s.borderBottomWidth, 10) || 0;
          info.paddingLeft = parseInt(s.paddingLeft, 10) || 0;
          info.paddingRight = parseInt(s.paddingRight, 10) || 0;
          info.borderLeft = parseInt(s.borderLeftWidth, 10) || 0;
          info.borderRight = parseInt(s.borderRightWidth, 10) || 0;

          return info;
      };

      /**
       * 判断元素有没有明确设置高度（不是auto）
       */
      Renderer.prototype._hasExplicitHeight = function(el) {
          if (!el) return false;

          if (el.style.height && el.style.height !== 'auto') return true;

          var height = '';
          if (window.getComputedStyle) {
              height = window.getComputedStyle(el).height;
          } else if (el.currentStyle) {
              height = el.currentStyle.height;
          }

          return height && height !== 'auto' && height !== '';
      };

      /**
       * 调整表身高度入口
       * 优先级：bodyHeight配置 > el明确高度 > 自然展开
       */
      Renderer.prototype._adjustBodyHeight = function() {
          var opts = this.options;

          // bodyHeight传了就固定高度
          if (opts.bodyHeight && opts.bodyHeight > 0) {
              // bodyHeight固定表身时，el高度由表头+表身+分页撑开，强制auto!important，忽略外部固定高度
              this._forceElAutoHeight();
              if (this.bodyWrapper) {
                  this.bodyWrapper.style.height = opts.bodyHeight + 'px';
                  this.bodyWrapper.style.overflow = 'auto';
              }
              // 高度定下来后垂直滚动条可能才出现/消失，bodyWrapper可视宽度随之变化，
              // 必须重算表头与 extra 宽度，否则表头比表身宽一个滚动条、extra 跟着错位
              this._syncHeaderWidth();
              return;
          }

          // el有明确高度：el目标高度=el实际border-box高度，交给统一方法推算
          if (this._hasExplicitHeight(this.el)) {
              this._applyLayout(this.el.offsetHeight);
              return;
          }

          // el高度auto：不设置固定高度，自然展开
      };

      /**
       * 初始化布局（固定列、滚动同步）
       * 无条件绑定表身滚动事件：表身横向滚动时同步表头scrollLeft；
       * fixedLeft>0时额外平移固定列。用事件监听注册，避免onscroll直接赋值被覆盖。
       */
      Renderer.prototype._initLayout = function() {
          if (!this.bodyWrapper) return;

          var self = this;
          var fixedLeft = this.options.fixedLeftColumns || 0;

          var onScroll = function() {
              // 同步表头横向滚动
              if (self.headerWrapper) {
                  self.headerWrapper.scrollLeft = this.scrollLeft;
              }
              // 同步固定表尾横向滚动（表尾自带 overflow:hidden，不产生独立滚动条）
              if (self.footerWrapper) {
                  self.footerWrapper.scrollLeft = this.scrollLeft;
              }

              // 固定列平移（左侧连续N列）
              // 注意：left 取 +scrollLeft，因为滚动容器内容向左移动了 scrollLeft，
              // 固定列需向右补偿相同距离才能保持视觉原位（方案X position:relative+left 平移）
              if (fixedLeft > 0) {
                  var offset = this.scrollLeft;
                  var trs = self.tbody ? self.tbody.children : [];
                  for (var r = 0; r < trs.length; r++) {
                      // 展开详情行整行跨列，不参与冻结列平移
                      if (self._isExpandRowTr(trs[r])) continue;
                      var cells = self._getFixedBodyCells(trs[r], fixedLeft);
                      for (var c = 0; c < cells.length; c++) {
                          cells[c].style.position = 'relative';
                          cells[c].style.left = offset + 'px';
                          cells[c].style.zIndex = '1';
                      }
                  }

                  // 表头固定列：多行表头时是「覆盖前 N 列的 th 列表」，不是某一行的前 N 个（由 _applyFixedColumns 缓存）
                  var ths = self._headerFixedCells || [];
                  for (var i = 0; i < ths.length; i++) {
                      ths[i].style.position = 'relative';
                      ths[i].style.left = offset + 'px';
                      ths[i].style.zIndex = '2';
                  }

                  // 表尾固定列：表尾已不在 tbody 内，必须单独平移，否则横向滚动时合计行的冻结列会跟着跑
                  self._applyFixedToFooter(offset);
              }
          };

          // 保存handler引用，destroy时移除
          this._bodyScrollHandler = onScroll;

          if (this.bodyWrapper.addEventListener) {
              this.bodyWrapper.addEventListener('scroll', onScroll, false);
          } else if (this.bodyWrapper.attachEvent) {
              this.bodyWrapper.attachEvent('onscroll', onScroll);
          }

          // 初始应用固定列样式（含背景色），滚动事件只负责平移 left
          this._applyFixedColumns();
      };

      /**
       * 设置表头行 HTML（兼容IE9）
       * IE9 不允许直接给 <tr> 赋值 innerHTML（报错"该操作的目标元件无效"），
       * 且游离的 table/tbody 元素直接赋值 innerHTML，IE9 不会正确解析 <tr>/<td> 结构，
       * 会出现 th/tr/td 标签丢失、排版错乱。
       * 正确做法：用普通 div 容器赋完整 <table><tbody>...</tbody></table> 结构，
       * 再从中取出解析好的 <tr> 节点迁移到真实 theadTr，彻底规避 IE9 对 table 系元素赋 innerHTML 的限制。
       * @param {String} html 表头行的 th HTML 字符串
       */
      Renderer.prototype._setTheadHtml = function(rowsHtml) {
          if (!this.thead) return;

          // IE9 兼容【彻底方案】：table / tbody / tr 系列元素直接赋 innerHTML（内容含表格内部标签）
          // 会抛"该操作的目标元件无效"(Invalid target element for this operation)，这是 IE9 的硬性限制，
          // 无论该 table 是否已挂到文档。因此不再用 table 元素做解析容器，
          // 改用普通 div 容器：div 是通用容器，IE9 允许对 div 赋含 <table> 结构的 innerHTML，
          // 再从中取出解析好的 <tr> 节点迁移到真实 thead，彻底规避该限制。
          // 参数为完整的行 html（可多行 <tr>...</tr>，合并表头时即多行）。
          var tempDiv = document.createElement('div');
          tempDiv.innerHTML = '<table><tbody>' + rowsHtml + '</tbody></table>';
          var tempTbody = tempDiv.getElementsByTagName('tbody')[0];
          if (!tempTbody) return;

          // 原地替换：先清空旧 thead，再把解析出的每一行 tr 依次迁移进去。
          // 保留 this.thead 引用不变：表头点击事件绑在 thead 上，换行不会丢事件。
          while (this.thead.firstChild) {
              this.thead.removeChild(this.thead.firstChild);
          }

          var tr;
          while ((tr = tempTbody.firstChild)) {
              this.thead.appendChild(tr);
          }

          // 维护行引用：
          //   theadTrs：全部表头行（合并表头时多行）
          //   theadTr ：叶子行（最后一行），其 th 数量与表身列数一致，
          //             固定列定位、滚动同步都以它为准；单级表头时它就是唯一一行，行为与改造前一致。
          this.theadTrs = this.thead.getElementsByTagName('tr');
          this.theadTr = this.theadTrs.length ? this.theadTrs[this.theadTrs.length - 1] : null;

          // 多行（合并）表头标记：css 靠它区分「单级表头收边」与「多行表头保留最后一列右边框」。
          // 表头会随排序等重绘，所以两种状态都要显式切换，不能只加不减。
          this._setMultiHeaderFlag(this.theadTrs.length > 1);
      };

      /**
       * 渲染表头
       */
      /**
       * 生成单个叶子列的 th html（排序箭头、全选 checkbox、副标题等列级细节都在这里，唯一出口）
       * 合并表头插件渲染叶子单元格时也走此方法，避免两处各写一套导致行为不一致
       * @param {Object} col 列配置
       * @param {String} extraClass 额外追加的样式类（可选）
       * @param {Number} rowspan 纵向跨行数（可选，默认1）。多级表头里浅层列/非分组列需要纵向跨行才能与表身对齐
       * @return {String} th html
       */
      /**
       * 判断某列是否可点击表头排序（决定是否显示 pointer 光标）
       * 规则：
       *   1. 未启用 Sort 插件 → 一律不可排序（避免光标 pointer 却点了没反应）；
       *   2. 分组表头（无 field）与内部列（field 以 _ 开头）不参与排序；
       *   3. 列配置 sortable:false → 该列不可排序；不写该项默认可排序。
       * @param {Object} col 列配置
       * @return {Boolean}
       */
      Renderer.prototype._isColSortable = function(col) {
          if (!this.sortEnabled) return false;
          if (!col || !col.field) return false;
          if (col.field.charAt(0) === '_') return false;
          return col.sortable !== false;
      };

      /**
       * 解析表头单元格应使用的背景色（列配置优先于全局）
       * 优先级：columns[i].headBgColor > options.headBgEnable+headBgColor > 无背景
       * @param {Object} col 列配置（合并表头的分组列也适用）
       * @return {String} 背景色，'' 表示不设置
       */
      Renderer.prototype._getHeadBgColor = function(col) {
          if (col && col.headBgColor) return col.headBgColor;
          if (this.options.headBgEnable) return this.options.headBgColor || '#f5f7fa';
          return '';
      };

      /**
       * 解析表头单元格的内联样式（背景色 / 文字颜色）
       * 直接作用在 th 上，因此天然覆盖全局 CSS；表身 td 不受影响
       * @param {Object} col 列配置
       * @return {String} style 属性片段，空字符串表示不设置样式
       */
      Renderer.prototype._getThStyleAttr = function(col) {
          var bg = this._getHeadBgColor(col);
          var color = (col && col.headTextColor) || '';
          var style = '';
          if (bg) style += 'background-color:' + bg + ';';
          if (color) style += 'color:' + color + ';';
          return style ? (' style="' + style + '"') : '';
      };

      /**
       * 读取元素当前生效的背景色，透明时回退到容器色 / 白色
       * 冻结列表头必须有不透明底色，否则横向滚动时下层内容会透出来
       * @param {Element} el 目标元素
       * @return {String} 背景色
       */
      Renderer.prototype._getEffectiveBgColor = function(el) {
          if (!el) return '#ffffff';

          var bg = '';
          if (window.getComputedStyle) {
              bg = window.getComputedStyle(el).backgroundColor;
          } else if (el.currentStyle) {
              bg = el.currentStyle.backgroundColor;
          }

          if (!bg || bg === 'transparent' || bg === 'rgba(0, 0, 0, 0)' || bg === 'rgba(0,0,0,0)') {
              return this._getRowBackground(this.container) || '#ffffff';
          }
          return bg;
      };

      Renderer.prototype._buildThHtml = function(col, extraClass, rowspan) {
          var title = col.title || '';
          var subtitle = col.subtitle || '';
          var align = col.align || 'center';
          var alignClass = 'mel-align-' + align;
          if (extraClass) alignClass += ' ' + extraClass;

          // 隐藏列：th 照常渲染（DOM 保留），只挂隐藏类，CSS display:none
          if (this._isColHidden(col)) alignClass += ' mel-col-hidden';

          // 可排序列：追加标记类，CSS 只负责 cursor:pointer
          if (this._isColSortable(col)) alignClass += ' mel-th-sortable';

          var sortField = this.dataStore.sortField;
          var sortOrder = this.dataStore.sortOrder;

          var arrow = '';
          if (col.field === sortField && sortOrder) {
              arrow = '<span class="mel-sort-arrow" style="margin-left:4px;font-size:10px;color:#409eff;">' + (sortOrder === 'asc' ? '▲' : '▼') + '</span>';
          }

          // 多选列表头全选 checkbox（单选模式单选列不渲染全选，且强制忽略showSelectAll）
          var thContent = '';
          if (col.field === '_checkbox' && this.options.showSelectAll !== false && col.mode !== 'single') {
              thContent = '<input type="checkbox" class="mel-header-checkbox">';
          } else {
              thContent = '<div class="mel-th-inner">';
              thContent += '<span class="mel-th-title">' + title + '</span>';
              // 顺序必须是「标题 → 排序箭头 → 副标题」：
              // 副标题是 block 元素（独占一行且必须在标题下方，IE9 不能用 flex），
              // 箭头放在副标题之前才能跟标题文字同一行，跑到副标题那一行就换行了
              thContent += arrow;
              if (subtitle) {
                  thContent += '<em class="mel-th-subtitle">' + subtitle + '</em>';
              }
              thContent += '</div>';
          }

          var spanAttr = (rowspan && rowspan > 1) ? (' rowspan="' + rowspan + '"') : '';
          var styleAttr = this._getThStyleAttr(col);
          return '<th class="' + alignClass + '" data-field="' + (col.field || '') + '"' + styleAttr + spanAttr + '>' + thContent + '</th>';
      };

      /**
       * 生成默认单行表头 html（无合并表头时使用）
       * @return {String} 单行 <tr>...</tr>
       */
      Renderer.prototype._buildHeaderRowsHtml = function() {
          var columns = this.dataStore.columns;
          var html = '';
          for (var i = 0; i < columns.length; i++) {
              html += this._buildThHtml(columns[i]);
          }
          return '<tr>' + html + '</tr>';
      };

      /**
       * 渲染表头
       * 表头行 html 的生成分两条路：
       *   1. 默认：单行平铺（_buildHeaderRowsHtml）；
       *   2. 启用 HeaderMerge 插件：由插件提供的 headerMergeBuilder 返回多行 <tr> 结构。
       * 核心只负责把 html 落到 thead、处理表头高度、绑定全选 checkbox，合并逻辑由插件独占。
       */
      Renderer.prototype._renderHeader = function() {
          if (!this.thead) return;

          var rowsHtml;
          if (typeof this.headerMergeBuilder === 'function') {
              rowsHtml = this.headerMergeBuilder();
          } else {
              rowsHtml = this._buildHeaderRowsHtml();
          }

          this._setTheadHtml(rowsHtml);

          // 表头高度由配置 headerHeight 控制：
          // 默认'auto'不设固定高度，由内容自动撑开；仅当传入数值时才设置固定高度
          if (this.headerWrapper) {
              var headerH = this.options.headerHeight;
              if (typeof headerH === 'number' && !isNaN(headerH)) {
                  this.headerWrapper.style.height = headerH + 'px';
              } else {
                  this.headerWrapper.style.height = '';
              }
              this.headerWrapper.style.boxSizing = 'border-box';
          }

          // 绑定表头全选 checkbox 事件
          var headerCheckbox = this.thead.querySelector('.mel-header-checkbox');
          if (headerCheckbox) {
              var self = this;
              headerCheckbox.onclick = function(e) {
                  var event = e || window.event;
                  event.cancelBubble = true;
                  var checked = this.checked;
                  self.dataStore.selectAll(checked);
                  self.eventBus.emit('selectChange', {
                      selectedRows: self.dataStore.getPlainRows(self.dataStore.getSelectedRows())
                  });
              };
          }
      };

      /**
       * 渲染表身（只渲染当前页的数据）
       */
      Renderer.prototype._renderBody = function() {
          if (!this.tbody) return;

          var rows = this.dataStore.getVisibleRows();

          // 时序关键：先 emit('renderBody')，让依赖渲染的插件（如SerialNo序号）在生成HTML之前
          // 更新行内字段（_serialNo 等），再读取生成 HTML。若放在渲染之后 emit，
          // 序号等字段已在渲染时被取为旧值/空值，DOM 不会重画，导致序号列为空。
          this.eventBus.emit('renderBody');

          var html = '';
          for (var i = 0; i < rows.length; i++) {
              html += this._renderRowHtml(rows[i]);
          }

          // IE9 兼容：不直接给 tbody 赋大段 innerHTML（IE9 对超长/含特殊字符的
          // innerHTML 解析不稳定，容易出现行丢失/空白）。改用临时 tbody 容器解析，
          // 再把解析出的 tr 节点批量迁移到真实 tbody。
          this._setTbodyHtmlSafe(html);
          this._cacheRowNodes();

          // 行数变化会改变垂直滚动条的有无，bodyWrapper 可视宽度随之变化：
          // 重算表头与 extra 宽度，保证表头表身不错行、extra 不越过表头右边界
          this._syncHeaderWidth();

          this.eventBus.emit('summaryRequest');
      };

      /**
       * 安全设置 tbody 内容（兼容IE9）
       * 用普通 div 容器解析完整 <table><tbody>...</tbody></table> 结构，
       * 再把解析出的 tr 节点迁移到真实 tbody，
       * 规避 IE9 直接给 tbody 赋 innerHTML 抛"该操作的目标元件无效"以及 tr/td 标签丢失的问题。
       * @param {String} html 表身行 html（多个<tr>...</tr>拼接）
       */
      Renderer.prototype._setTbodyHtmlSafe = function(html) {
          // IE9 兼容【彻底方案】：同 _setTheadHtml，改用普通 div 容器解析含 <table> 结构的 html，
          // 再取出解析好的 <tr> 节点迁移到真实 tbody，彻底规避
          // IE9 对 table/tbody 元素赋 innerHTML 写表格内部标签抛"该操作的目标元件无效"的硬性限制。
          var tempDiv = document.createElement('div');
          tempDiv.innerHTML = '<table><tbody>' + html + '</tbody></table>';
          var tempTbody = tempDiv.getElementsByTagName('tbody')[0];

          // 清空真实 tbody
          while (this.tbody.firstChild) {
              this.tbody.removeChild(this.tbody.firstChild);
          }

          // 迁移解析出的 tr 节点到真实 tbody
          var tr;
          if (tempTbody) {
              while ((tr = tempTbody.firstChild)) {
                  this.tbody.appendChild(tr);
              }
          }
      };

      /**
       * 全量重绘表身（addRow/deleteRow 等数据变动后调用）
       * 同时刷新冻结列样式与表头宽度，保证增删行后冻结列不丢失、不错行。
       */
      Renderer.prototype.renderBodyAll = function() {
          if (!this.tbody) return;
          this._renderBody();
          this._applyFixedColumns();
          this._syncHeaderWidth();
      };

      /**
       * 渲染单行 HTML
       */
      Renderer.prototype._renderRowHtml = function(rowData) {
          var columns = this.dataStore.columns;
          // 行高由配置 rowHeight 控制（不写死数字，读defaults合并后的配置）
          var rowH = this.options.rowHeight || 0;
          var html = '<tr data-row-index="' + rowData._rowIndex + '" style="height:' + rowH + 'px;">';

          for (var i = 0; i < columns.length; i++) {
              var col = columns[i];
              var value = rowData[col.field] !== undefined ? rowData[col.field] : '';
              var align = col.align || 'center';
              var alignClass = 'mel-align-' + align;
              // 隐藏列：td 照常渲染（DOM 保留），只挂隐藏类，不占可见宽度
              if (this._isColHidden(col)) alignClass += ' mel-col-hidden';

              var renderer = this._renderers[col.renderer] || this._renderers.text;
              var cellContent = renderer(value, col, rowData);

              html += '<td class="' + alignClass + '" data-field="' + (col.field || '') + '" data-row-index="' + rowData._rowIndex + '" style="height:' + rowH + 'px;">';
              html += cellContent;
              html += '</td>';
          }

          html += '</tr>';

          // 展开行插件钩子：在数据行后面追加一条跨列详情行（RowExpand 插件接管）
          // 插件未启用时 rowExpandBuilder 为 undefined，不产生任何额外 HTML
          if (typeof this.rowExpandBuilder === 'function') {
              var expandHtml = this.rowExpandBuilder(rowData);
              if (expandHtml) html += expandHtml;
          }

          return html;
      };

      /**
       * 判断是否为展开行插件插入的详情行（不是数据行）
       * 详情行带 data-row-expand="1"，不参与行节点缓存、冻结列平移等按「行」处理的逻辑
       * @param {Element} tr 行节点
       * @return {Boolean}
       */
      Renderer.prototype._isExpandRowTr = function(tr) {
          if (!tr || !tr.getAttribute) return false;
          return tr.getAttribute('data-row-expand') === '1';
      };

      /**
       * 缓存每行 DOM 节点引用
       */
      Renderer.prototype._cacheRowNodes = function() {
          if (!this.tbody) return;

          var trs = this.tbody.children;
          this.dataStore.getVisibleRows();
          // 展开行插件会在数据行后插入详情行，导致 trs 下标与 visibleRows 不再一一对应，
          // 因此按 data-row-index 反查行对象，不能按数组下标硬配。
          // 注意：展开行的单元格里没有 data-row-index，按 index 找不到行，直接跳过。
          for (var i = 0; i < trs.length; i++) {
              if (this._isExpandRowTr(trs[i])) continue;
              var rowIndex = parseInt(trs[i].getAttribute('data-row-index'));
              if (isNaN(rowIndex)) continue;
              var nodeRow = this.dataStore.getRow(rowIndex);
              if (nodeRow) nodeRow._node = trs[i];
          }
      };

      /**
       * 画合计行
       */
      Renderer.prototype._renderSummaryRow = function(sums, fixed) {
          if (!this.tbody) return;

          // 记录最近一次合计数据：表尾降级时要用它把合计行原样挪回表身
          this._lastSums = sums || null;

          var wasVisible = this._isFooterVisible();

          // 两处都清：固定表尾与表身末尾，避免切换/重算后出现两条合计
          this._clearSummaryRows();

          if (!sums) {
              this._hideFooter();
              this._refreshLayoutAfterFooterToggle(wasVisible);
              return;
          }

          var html = this._buildSummaryRowHtml(sums);

          // 表尾固定：若启用且未降级，渲染到独立表尾层；否则渲染到表身末尾（旧行为）
          var useFooter = !!fixed && !this._footerDegraded && this.footerTbody;

          if (useFooter) {
              this._insertRowHtml(this.footerTbody, html);
              this._showFooter();
              // 宽度与表身同源、固定列平移、隐藏列零宽占位（td 已带类名）都在这两步里完成
              this._syncFooterWidth();
              this._applyFixedToFooter(this.bodyWrapper ? this.bodyWrapper.scrollLeft : 0);
          } else {
              this._insertRowHtml(this.tbody, html);
              if (!this.footerTbody || !this.footerTbody.children.length) {
                  this._hideFooter();
              }
          }

          this._refreshLayoutAfterFooterToggle(wasVisible);
      };

      /**
       * 解析合计标题最终落在哪一列
       * titleColumn 语义保持不变（columns 数组原始下标，含插件自动插入的虚拟列），
       * 但该列被隐藏时标题会落在零宽格子里看不见，因此在这里做一次落点修正：
       *   1. 从 titleColumn 起向右找第一个可见列（含自身）；
       *   2. 右侧没有可见列时向左回退到最近的可见列；
       *   3. 整行没有可见列（或没有列）时返回 -1，标题不渲染（整行本来也不可见）；
       *   4. titleColumn 越界（负数或超过总列数）夹到合法区间后走上面同一套规则，并只警告一次。
       * 注意：标题会占用落点列的格子，该列原有的合计数值会被标题覆盖（已知且接受的取舍）。
       * @param {Object} sums 合计结构 {data, title, titleColumn, blank}
       * @param {Array} columns 当前列定义数组
       * @return {Number} 标题列下标，-1 表示无处可放
       */
      Renderer.prototype._resolveTitleColumn = function(sums, columns) {
          var count = columns ? columns.length : 0;
          if (!count) return -1;

          // 整行全隐藏时不做任何落点计算，直接放弃标题
          var hasVisible = false;
          for (var v = 0; v < count; v++) {
              if (!this._isColHidden(columns[v])) {
                  hasVisible = true;
                  break;
              }
          }
          if (!hasVisible) return -1;

          var raw = sums ? parseInt(sums.titleColumn, 10) : 0;
          if (isNaN(raw)) raw = 0;

          var start = raw;
          if (start < 0 || start >= count) {
              // 越界不抛错：夹到两端之一，再按可见列规则继续找
              start = start < 0 ? 0 : count - 1;

              if (!this._titleColumnWarned && window.console && console.warn) {
                  console.warn('[MelUi.Table] Summary 合计标题列 titleColumn 超出范围（0 ~ ' + (count - 1) + '），已按 ' + start + ' 继续解析');
                  this._titleColumnWarned = true;
              }
          }

          // 向右（含自身）找第一个可见列
          for (var i = start; i < count; i++) {
              if (!this._isColHidden(columns[i])) return i;
          }

          // 右侧没有，向左回退
          for (var j = start - 1; j >= 0; j--) {
              if (!this._isColHidden(columns[j])) return j;
          }

          return -1;
      };

      /**
       * 构建合计行 <tr> 的 HTML
       * 表身末尾 / 固定表尾 / 表尾降级三条路径共用同一份构建逻辑，避免标题落点规则只改一处
       * @param {Object} sums 合计结构 {data, title, titleColumn, blank}
       * @return {String} 合计行 HTML
       */
      Renderer.prototype._buildSummaryRowHtml = function(sums) {
          var columns = this.dataStore.columns || [];
          var data = sums.data || {};
          var titleIndex = this._resolveTitleColumn(sums, columns);
          var html = '<tr class="mel-summary-row">';

          for (var c = 0; c < columns.length; c++) {
              var col = columns[c];
              var cellHtml = '';

              if (titleIndex === c) {
                  cellHtml = '<strong>' + (sums.title || '合计') + '</strong>';
              } else if (sums.blank && data[col.field] !== undefined) {
                  // blank=true：合计无数据可算（远程分页 scope='all' 但没给 externalData），直接显示占位符，别渲染成 0 误导使用者
                  cellHtml = '<strong>' + data[col.field] + '</strong>';
              } else if (data[col.field] !== undefined && !isNaN(data[col.field])) {
                  cellHtml = '<strong>' + data[col.field].toFixed(2) + '</strong>';
              }

              // 隐藏列的合计单元格同样挂隐藏类，列宽与表身保持一致，不额外占位
              var tdClass = this._isColHidden(col) ? ' class="mel-col-hidden"' : '';
              html += '<td' + tdClass + '>' + cellHtml + '</td>';
          }

          return html + '</tr>';
      };

      /**
       * 清掉表身与固定表尾里的旧合计行
       */
      Renderer.prototype._clearSummaryRows = function() {
          var targets = [this.tbody, this.footerTbody];
          for (var t = 0; t < targets.length; t++) {
              var box = targets[t];
              if (!box) continue;
              var oldRows = box.querySelectorAll('.mel-summary-row');
              for (var i = 0; i < oldRows.length; i++) {
                  if (oldRows[i].parentNode) oldRows[i].parentNode.removeChild(oldRows[i]);
              }
          }
      };

      /**
       * 往 tbody 追加一行 tr 的 HTML（IE9 兼容）
       * 抽出来给表身 / 固定表尾共用，避免两处各写一套 IE9 兜底
       * @param {Element} tbody 目标 tbody
       * @param {String} html 单个 <tr> 的 HTML
       */
      Renderer.prototype._insertRowHtml = function(tbody, html) {
          if (!tbody) return;

          if (tbody.insertAdjacentHTML) {
              tbody.insertAdjacentHTML('beforeend', html);
              return;
          }

          // IE9 兜底【彻底方案】：改用普通 div 容器解析含 <table> 结构的 html，
          // 再取出 <tr> 迁移到 tbody，规避 IE9 对 table/tbody 赋 innerHTML 写表格内部标签的限制。
          var tempDiv = document.createElement('div');
          tempDiv.innerHTML = '<table><tbody>' + html + '</tbody></table>';
          var tempTbody = tempDiv.getElementsByTagName('tbody')[0];
          var tr = tempTbody ? tempTbody.getElementsByTagName('tr')[0] : null;
          if (tr) tbody.appendChild(tr);
      };

      /**
       * 固定表尾是否处于显示状态
       */
      Renderer.prototype._isFooterVisible = function() {
          if (!this.footerWrapper) return false;
          return this.footerWrapper.style.display !== 'none';
      };

      /**
       * 显示固定表尾（占高度）
       */
      Renderer.prototype._showFooter = function() {
          if (this.footerWrapper) this.footerWrapper.style.display = '';
      };

      /**
       * 隐藏固定表尾（不占高度）
       */
      Renderer.prototype._hideFooter = function() {
          if (this.footerWrapper) this.footerWrapper.style.display = 'none';
      };

      /**
       * 表尾显示状态变化后，按当前高度模式重算一次高度
       * 只有 fitViewport 需要（其它模式容器高度自适应，表尾自然堆叠）
       * 首屏渲染阶段不重算：render() 尾部的 setTimeout(_fitViewport) 会用最终结构再算一次
       * @param {Boolean} wasVisible 变化前的显示状态
       */
      Renderer.prototype._refreshLayoutAfterFooterToggle = function(wasVisible) {
          var nowVisible = this._isFooterVisible();
          if (nowVisible === wasVisible) return;
          if (!this.options.fitViewport) return;
          if (!this.isRenderComplete) return;
          this._doFitViewport();
      };

      /**
       * 表尾降级：可用高度不足时，把合计行挪回表身末尾，并关闭表尾
       * 触发点只有 _applyContainerHeight 里的空间检查（表身 < _footerMinBodyHeight）
       */
      Renderer.prototype._degradeFooter = function() {
          if (this._footerDegraded) return;
          this._footerDegraded = true;

          if (!this._footerWarned && window.console && console.warn) {
              console.warn('[MelUi.Table] 表尾固定：可用高度不足（表身 < ' + this._footerMinBodyHeight + 'px），已自动降级为普通合计行（渲染在表身末尾）');
              this._footerWarned = true;
          }

          this._clearSummaryRows();
          this._hideFooter();

          // 把合计行按旧行为放回表身末尾（不重算高度，交给当前这轮 _applyContainerHeight 用无表尾的高度继续算）
          if (this._lastSums && this.tbody) {
              this._insertRowHtml(this.tbody, this._buildSummaryRowHtml(this._lastSums));
          }
      };

      /**
       * 刷新选中行的勾选状态
       */
      Renderer.prototype._refreshSelectedStates = function() {
          var rows = this.dataStore.rows;
          for (var i = 0; i < rows.length; i++) {
              if (rows[i]._node) {
                  var checkbox = rows[i]._node.querySelector('.mel-cell-checkbox');
                  if (checkbox) {
                      checkbox.checked = rows[i]._selected;
                  }
              }
          }
      };

      /**
       * 只重绘某行
       */
      Renderer.prototype.renderRow = function(rowIndex) {
          var row = this.dataStore.getRow(rowIndex);
          if (!row || !this.tbody) return;

          var html = this._renderRowHtml(row);
          var tempDiv = document.createElement('div');
          tempDiv.innerHTML = html;
          var newTr = tempDiv.firstChild;

          if (row._node && row._node.parentNode) {
              this.tbody.replaceChild(newTr, row._node);
              row._node = newTr;
          } else {
              this.tbody.appendChild(newTr);
              row._node = newTr;
          }
      };

      /**
       * 只重绘某格
       */
      Renderer.prototype.renderCell = function(rowIndex, field) {
          var row = this.dataStore.getRow(rowIndex);
          if (!row || !row._node) return;

          var columns = this.dataStore.columns;
          var td = row._node.querySelector('td[data-field="' + field + '"]');
          if (!td) return;

          var col = null;
          for (var i = 0; i < columns.length; i++) {
              if (columns[i].field === field) {
                  col = columns[i];
                  break;
              }
          }
          if (!col) return;

          var value = row[field] !== undefined ? row[field] : '';
          var renderer = this._renderers[col.renderer] || this._renderers.text;
          td.innerHTML = renderer(value, col, row);
      };

      /**
       * 绑定事件（事件委托）
       */
      Renderer.prototype._bindEvents = function() {
          if (!this.tbody || !this.thead) return;

          var self = this;

          this.tbody.onclick = function(e) {
              var event = e || window.event;
              var target = event.target || event.srcElement;

              var td = self._findParent(target, 'TD');
              if (!td) return;

              var rowIndex = parseInt(td.getAttribute('data-row-index'));
              var field = td.getAttribute('data-field');
              var rowData = self.dataStore.getRow(rowIndex);

              if (!rowData) return;

              // 单行事件：rowId 独立作为顶层参数，rowData 为纯业务字段副本（不含内部字段）
              var rowId = rowData._rowId;
              var plainRow = self.dataStore.getPlainRow(rowData);

              self.eventBus.emit('cellClick', {
                  rowId: rowId,
                  rowData: plainRow,
                  cell: {rowIndex: rowIndex, field: field, element: td}
              });
              // 插件可提供 rowClickFilter(field)：命中返回 true 的列，点击后不抛 rowClick
              // （展开行插件用它挡住箭头列，避免点箭头时同时触发业务「点整行」逻辑）
              if (typeof self.rowClickFilter === 'function' && self.rowClickFilter(field)) return;

              self.eventBus.emit('rowClick', {
                  rowId: rowId,
                  rowData: plainRow,
                  rowIndex: rowIndex
              });
          };

          // 输入变化（带类型过滤）
          this.tbody.oninput = function(e) {
              var event = e || window.event;
              var target = event.target || event.srcElement;

              if (target.tagName !== 'INPUT' && target.tagName !== 'TEXTAREA') return;

              var td = self._findParent(target, 'TD');
              if (!td) return;

              var rowIndex = parseInt(td.getAttribute('data-row-index'));
              var field = td.getAttribute('data-field');

              var columns = self.dataStore.columns;
              var col = null;
              for (var i = 0; i < columns.length; i++) {
                  if (columns[i].field === field) {
                      col = columns[i];
                      break;
                  }
              }

              var newValue = target.value;
              if (col && col.type) {
                  newValue = self._filterInputValue(newValue, col.type);
                  if (target.value !== newValue) {
                      target.value = newValue;
                  }
              }

              var oldValue = self.dataStore.getCell(rowIndex, field);

              self.dataStore.setCell(rowIndex, field, newValue);
              var changedRow = self.dataStore.getRow(rowIndex);
              self.eventBus.emit('cellChange', {
                  rowId: changedRow ? changedRow._rowId : '',
                  rowData: self.dataStore.getPlainRow(changedRow),
                  rowIndex: rowIndex, field: field,
                  newValue: newValue, oldValue: oldValue
              });
          };

          // IE9 propertychange 兼容
          if (window.attachEvent) {
              this.tbody.attachEvent('onpropertychange', function(e) {
                  var event = e || window.event;
                  var target = event.target || event.srcElement;

                  if (target.tagName !== 'INPUT' && target.tagName !== 'TEXTAREA') return;
                  if (event.propertyName !== 'value') return;

                  var td = self._findParent(target, 'TD');
                  if (!td) return;

                  var rowIndex = parseInt(td.getAttribute('data-row-index'));
                  var field = td.getAttribute('data-field');

                  var columns = self.dataStore.columns;
                  var col = null;
                  for (var i = 0; i < columns.length; i++) {
                      if (columns[i].field === field) {
                          col = columns[i];
                          break;
                      }
                  }

                  var newValue = target.value;
                  if (col && col.type) {
                      newValue = self._filterInputValue(newValue, col.type);
                      if (target.value !== newValue) {
                          target.value = newValue;
                      }
                  }

                  var oldValue = self.dataStore.getCell(rowIndex, field);

                  self.dataStore.setCell(rowIndex, field, newValue);
                  var changedRow = self.dataStore.getRow(rowIndex);
                  self.eventBus.emit('cellChange', {
                      rowId: changedRow ? changedRow._rowId : '',
                      rowData: self.dataStore.getPlainRow(changedRow),
                      rowIndex: rowIndex, field: field,
                      newValue: newValue, oldValue: oldValue
                  });
              });
          }

          this.thead.onclick = function(e) {
              var event = e || window.event;
              var target = event.target || event.srcElement;

              var th = self._findParent(target, 'TH');
              if (!th) return;

              var field = th.getAttribute('data-field');

              // 分组表头（合并表头的父级 th）：没有 field，不参与排序，也不抛 headerClick，
              // 单独抛 groupHeaderClick，由分组列解析器还原出对应的列配置对象。
              if (!field) {
                  var groupPath = th.getAttribute('data-group-path');
                  if (groupPath && typeof self.groupColumnResolver === 'function') {
                      self.eventBus.emit('groupHeaderClick', {
                          column: self.groupColumnResolver(groupPath),
                          element: th,
                          event: event
                      });
                  }
                  return;
              }

              self.eventBus.emit('headerClick', {field: field});
          };

          // 冻结列 hover 联动：tr:hover 会改变行背景色(#f5f7fa)，冻结 td 内联背景需同步刷新，
          // 否则冻结列颜色与整行不一致，且下层内容穿透。事件委托到 tbody，减少监听个数。
          var fixedLeft = this.options.fixedLeftColumns || 0;
          if (fixedLeft > 0) {
              var refreshRowBg = function(e) {
                  var event = e || window.event;
                  var target = event.target || event.srcElement;
                  var tr = self._findParent(target, 'TR');
                  if (!tr) return;
                  if (tr.parentNode !== self.tbody) return;
                  // 重取该行背景（hover 后浏览器已应用 tr:hover 样式）
                  var rowBg = self._getRowBackground(tr);
                  var cells = self._getFixedBodyCells(tr, fixedLeft);
                  for (var c = 0; c < cells.length; c++) {
                      cells[c].style.backgroundColor = rowBg;
                  }
              };

              this._fixedHoverOverHandler = refreshRowBg;
              this._fixedHoverOutHandler = refreshRowBg;

              if (this.tbody.addEventListener) {
                  this.tbody.addEventListener('mouseover', refreshRowBg, false);
                  this.tbody.addEventListener('mouseout', refreshRowBg, false);
              } else if (this.tbody.attachEvent) {
                  this.tbody.attachEvent('onmouseover', refreshRowBg);
                  this.tbody.attachEvent('onmouseout', refreshRowBg);
              }
          }
      };

      /**
       * 过滤输入值（根据类型）
       */
      Renderer.prototype._filterInputValue = function(value, type) {
          if (type === 'int') {
              value = value.replace(/[^\d-]/g, '');
              var minusIdx = value.indexOf('-');
              if (minusIdx > 0) value = value.replace(/-/g, '');
          } else if (type === 'float') {
              value = value.replace(/[^\d.-]/g, '');
              var minusIdx = value.indexOf('-');
              if (minusIdx > 0) value = value.replace(/-/g, '');
              var dotCount = value.split('.').length - 1;
              if (dotCount > 1) {
                  var firstDot = value.indexOf('.');
                  value = value.substring(0, firstDot + 1) + value.substring(firstDot + 1).replace(/\./g, '');
              }
          }
          return value;
      };

      /**
       * 销毁清理：移除window.resize、表身scroll监听，恢复body overflow-y，清空容器DOM
       */
      /**
       * 聚焦单元格：滚动到可见 + 聚焦输入元素 + 可选临时高亮
       * 供 TableCore.focusCell 调用（校验不通过时把用户直接带到出错的格子）
       * @param {Number} rowIndex 行索引（0-based）
       * @param {String} field 列字段名
       * @param {Object} options highlight：是否临时高亮，默认 true
       * @return {Boolean} 是否定位成功
       */
      Renderer.prototype.focusCell = function(rowIndex, field, options) {
          var ds = this.dataStore;
          var row = ds ? ds.getRow(rowIndex) : null;
          if (!row || !row._node || !row._node.parentNode) return false;

          var td = row._node.querySelector('td[data-field="' + field + '"]');
          if (!td) return false;

          // 1. 滚动到可见区域（滚动容器是表身，不是 window）
          if (this.bodyWrapper) {
              this._scrollCellIntoView(td, this.bodyWrapper);
              // 程序化改 scrollLeft / scrollTop 部分环境不派发 scroll 事件，
              // 这里主动同步表头横向位置与固定列 left 平移，避免固定列压盖
              if (this.headerWrapper) this.headerWrapper.scrollLeft = this.bodyWrapper.scrollLeft;
              if (typeof this._bodyScrollHandler === 'function') {
                  this._bodyScrollHandler.call(this.bodyWrapper);
              }
          }

          // 2. 聚焦可输入元素（纯展示列没有输入元素，只做高亮）
          var input = null;
          var tags = ['input', 'textarea', 'select'];
          for (var i = 0; i < tags.length; i++) {
              input = td.querySelector(tags[i]);
              if (input) break;
          }
          if (input && input.focus) {
              try {
                  input.focus();
              } catch (e) {
                  // 只读 / 禁用元素聚焦失败无需处理
              }
          }

          // 3. 临时高亮
          if (!options || options.highlight !== false) {
              this._flashCell(td);
          }
          return true;
      };

      /**
       * 把单元格滚动到表身容器的可见范围内
       * 用 rect 差量计算，天然兼容固定列的 position:relative + left 平移
       * @param {Element} cell 单元格
       * @param {Element} wrapper 表身滚动容器
       */
      Renderer.prototype._scrollCellIntoView = function(cell, wrapper) {
          if (!cell || !wrapper || !cell.getBoundingClientRect) return;

          var cr = cell.getBoundingClientRect();
          var wr = wrapper.getBoundingClientRect();
          var pad = 8;
          var lead = 40; // 横向多留一点，避免单元格贴着边缘难以看清

          var dl = cr.left - wr.left;
          var dr = cr.right - (wr.left + wrapper.clientWidth);
          if (dl < pad) {
              wrapper.scrollLeft += (dl - lead);
          } else if (dr > -pad) {
              wrapper.scrollLeft += (dr + lead);
          }

          var dt = cr.top - wr.top;
          var db = cr.bottom - (wr.top + wrapper.clientHeight);
          if (dt < pad) {
              wrapper.scrollTop += (dt - pad);
          } else if (db > -pad) {
              wrapper.scrollTop += (db + pad);
          }
      };

      /**
       * 单元格临时高亮（1.2 秒后自动恢复）
       * 同时只亮一格，避免用户看花
       * @param {Element} cell 单元格
       */
      Renderer.prototype._flashCell = function(cell) {
          if (!cell || !cell.style) return;

          // 先恢复上一格
          if (this._flashCellEl && this._flashCellEl.style) {
              this._flashCellEl.style.boxShadow = this._flashCellShadow || '';
              this._flashCellEl.style.backgroundColor = this._flashCellBg || '';
          }
          if (this._flashTimer) {
              clearTimeout(this._flashTimer);
              this._flashTimer = null;
          }

          this._flashCellEl = cell;
          this._flashCellShadow = cell.style.boxShadow || '';
          this._flashCellBg = cell.style.backgroundColor || '';

          cell.style.boxShadow = 'inset 0 0 0 2px #e53935';
          cell.style.backgroundColor = '#fff1f0';

          var self = this;
          this._flashTimer = setTimeout(function() {
              if (self._flashCellEl && self._flashCellEl.style) {
                  self._flashCellEl.style.boxShadow = self._flashCellShadow || '';
                  self._flashCellEl.style.backgroundColor = self._flashCellBg || '';
              }
              self._flashCellEl = null;
              self._flashTimer = null;
          }, 1200);
      };

      Renderer.prototype._destroy = function() {
          // 固定表尾引用与数据（容器 DOM 由 el 整体销毁，这里只断引用，避免实例持有节点）
          this.footerWrapper = null;
          this.footerTable = null;
          this.footerTbody = null;
          this.headerGutter = null;
          this.footerGutter = null;
          this._lastSums = null;

          // 清理单元格高亮定时器
          if (this._flashTimer) {
              clearTimeout(this._flashTimer);
              this._flashTimer = null;
          }
          this._flashCellEl = null;

          // 移除window.resize监听
          if (this._resizeBound && this._resizeHandler) {
              if (window.removeEventListener) {
                  window.removeEventListener('resize', this._resizeHandler);
              } else if (window.detachEvent) {
                  window.detachEvent('onresize', this._resizeHandler);
              }
              this._resizeBound = false;
              this._resizeHandler = null;
          }

          // 移除表身scroll监听
          if (this.bodyWrapper && this._bodyScrollHandler) {
              if (this.bodyWrapper.removeEventListener) {
                  this.bodyWrapper.removeEventListener('scroll', this._bodyScrollHandler);
              } else if (this.bodyWrapper.detachEvent) {
                  this.bodyWrapper.detachEvent('onscroll', this._bodyScrollHandler);
              }
              this._bodyScrollHandler = null;
          }

          // 移除冻结列hover监听
          if (this.tbody && this._fixedHoverOverHandler) {
              if (this.tbody.removeEventListener) {
                  this.tbody.removeEventListener('mouseover', this._fixedHoverOverHandler);
                  this.tbody.removeEventListener('mouseout', this._fixedHoverOutHandler);
              } else if (this.tbody.detachEvent) {
                  this.tbody.detachEvent('onmouseover', this._fixedHoverOverHandler);
                  this.tbody.detachEvent('onmouseout', this._fixedHoverOutHandler);
              }
              this._fixedHoverOverHandler = null;
              this._fixedHoverOutHandler = null;
          }

          // 恢复body原始overflow-y（fitViewport=true接管过才需要恢复）
          if (this._bodyOverflow !== undefined) {
              document.body.style.overflowY = this._bodyOverflow;
              this._bodyOverflow = undefined;
          }

          // 清空容器DOM
          if (this.el) {
              this.el.innerHTML = '';
          }
      };

      /**
       * 向上查找父元素
       */
      Renderer.prototype._findParent = function(node, tagName) {
          while (node && node.tagName !== tagName) {
              node = node.parentNode;
          }
          return node;
      };

      MelUi.Table = MelUi.Table || {};
      MelUi.Table.Renderer = Renderer;

  })(window.MelUi = window.MelUi || {});

  /**
   * MelUi Table 表格组件 - 布局管理
   * 负责固定表头、固定列、滚动同步
   * 兼容性：IE9 / IE10 / IE11 / Edge
   * @Version：v1.0.0
   * @Date：2026-10-10
   * @Pubdate：2026-10-10
   */

  (function(MelUi) {

      /**
       * Layout 构造函数
       * @param {Object} options 配置项
       * @param {Object} renderer Renderer 实例
       */
      function Layout(options, renderer) {
          this.options = options;
          this.renderer = renderer;

          this.fixedLeftColumns = options.fixedLeftColumns || 0;
          this.headerHeight = options.headerHeight || 40;
      }

      /**
       * 初始化布局
       */
      Layout.prototype.init = function() {
          this._syncScroll();
          this._applyFixedColumns();
      };

      /**
       * 同步表头和表身的横向滚动
       * 表头 wrapper overflow:hidden，表身 wrapper overflow:auto
       * 表身滚动时，表头跟着同步 scrollLeft
       */
      Layout.prototype._syncScroll = function() {
          var bodyWrapper = this.renderer.bodyWrapper;
          var headerWrapper = this.renderer.headerWrapper;

          if (!bodyWrapper || !headerWrapper) return;

          // 表身横向滚动时，同步表头
          bodyWrapper.onscroll = function() {
              headerWrapper.scrollLeft = bodyWrapper.scrollLeft;
          };
      };

      /**
       * 应用固定列（左侧连续N列固定）
       * 方案：固定列的 td/th 设置 position:relative + left偏移 + z-index
       * 横向滚动时，固定列保持视觉上不动
       */
      Layout.prototype._applyFixedColumns = function() {
          if (this.fixedLeftColumns <= 0) return;

          var columns = this.renderer.dataStore.columns;
          var fixedCount = Math.min(this.fixedLeftColumns, columns.length);

          // 计算每列的宽度，累加得到固定列总宽度
          var fixedWidth = 0;
          for (var i = 0; i < fixedCount; i++) {
              fixedWidth += columns[i].width || 100;
          }

          // 给表头固定列加样式
          var headerThs = this.renderer.theadTr.children;
          for (var i = 0; i < fixedCount && i < headerThs.length; i++) {
              var th = headerThs[i];
              th.style.position = 'relative';
              th.style.zIndex = '2';
              th.style.backgroundColor = '#f5f7fa';
          }

          // 给表身固定列加样式
          var bodyTrs = this.renderer.tbody.children;
          for (var rowIdx = 0; rowIdx < bodyTrs.length; rowIdx++) {
              var tds = bodyTrs[rowIdx].children;
              for (var colIdx = 0; colIdx < fixedCount && colIdx < tds.length; colIdx++) {
                  var td = tds[colIdx];
                  td.style.position = 'relative';
                  td.style.zIndex = '1';
                  td.style.backgroundColor = '#fff';
              }
          }

          // 监听表身滚动，平移固定列
          var self = this;
          this.renderer.bodyWrapper.onscroll = function() {
              var scrollLeft = this.scrollLeft;

              // 同步表头滚动
              self.renderer.headerWrapper.scrollLeft = scrollLeft;

              // 平移固定列，视觉上钉住
              var offset = -scrollLeft;
              for (var rowIdx = 0; rowIdx < bodyTrs.length; rowIdx++) {
                  var tds = bodyTrs[rowIdx].children;
                  for (var colIdx = 0; colIdx < fixedCount && colIdx < tds.length; colIdx++) {
                      tds[colIdx].style.left = offset + 'px';
                  }
              }

              // 表头固定列也要平移
              for (var i = 0; i < fixedCount && i < headerThs.length; i++) {
                  headerThs[i].style.left = offset + 'px';
              }
          };
      };

      /**
       * 行渲染后重新应用固定列样式（新增/删除行后调用）
       */
      Layout.prototype.refreshFixedColumns = function() {
          if (this.fixedLeftColumns <= 0) return;
          this._applyFixedColumns();
      };

      MelUi.Table = MelUi.Table || {};
      MelUi.Table.Layout = Layout;


  })(window.MelUi = window.MelUi || {});

  /**
   * MelUi Table 表格组件 - 主类
   * 对外暴露的入口类，整合 DataStore / EventBus / Renderer
   * 兼容性：IE9 / IE10 / IE11 / Edge
   * @Version：v1.10.0
   * @Date：2026-10-10
   * @PubDate：2026-11-12 16:50:19
   */

   (function(MelUi) {

      /**
       * TableCore 构造函数
       * @param {Object} options 配置项
       */
      function TableCore(options) {
          // 销毁状态标记。destroy() 置true后，所有对外API入口据此短路，
          // 防止业务代码/异步回调继续操作已经释放DOM、已经清空数据源的实例。
          this._isDestroyed = false;

          // 默认配置
          var defaults = {
              el: null, // 表格挂载节点(必填)。传CSS选择器字符串或DOM元素
              columns: [], // 列配置数组(必填)。每项含 field/title/width/renderer/type 等
              data: [], // 表格数据(必填)。对象数组，每项对应一行

              // ·外观
              fixedLeftColumns: 0, // 表格固定几列不动(可选)。值：0 0列, 1 1列
              rowHeight: 40, // 行高(可选)。默认40px
              headerHeight: 'auto', // 表头高度(可选)。默认'auto'由内容自动撑开；传入数值时表头使用指定高度
              bordered: false, // 是否显示边框(可选)。true=完整边框(外框+单元格横竖分隔线)；false=无外框、无单元格竖线，仅保留横向分隔线
              headBgEnable: false, // 是否启用表头背景色(可选)。true启用，false表头透明
              headBgColor: '', // 表头背景色(可选)。仅在headBgEnable=true时生效；留空则使用内置默认色#f5f7fa
              stripe: false, // 是否隔行变色斑马纹(可选)。true交替行背景色
              hoverHighlight: true, // 是否行悬浮高亮(可选)。true鼠标悬停行高亮
              showSelectAll: true, // 选择列是否显示全选复选框(可选)。true显示，false不显示

              // ·布局大小
              fitViewport: true, // 是否垂直适配视口(可选)。true时，bodyHeight、el自定义高度失效，整套表格在视口内展示，即自动占满页面剩余高度且页面不出现垂直滚动条。
              viewportBottomGap: 16, // fitViewport模式下视口底部预留间隙(可选)。仅fitViewport=true生效，单位px，在表格与视口底边之间留出空隙露出body背景色
              bodyHeight: 0, // 表身固定高度(可选)。0表示不限制，由el节点控制。fitViewport=true时本参数无效；fitViewport=false && bodyHeight>0时，会强制el高度为auto!important
              fitWidth: false, // 是否开启列宽自适应(可选)。false 固定列宽模式：使用columns配置的固定px列宽；true 弹性自适应模：当所有列宽总和小于等于容器宽度时，以各列width为权重弹性拉伸填满容器；当列宽总和大于容器宽度时，不拉伸，使用各列原始width并出现横向滚动条

              // ·分页
              remotePaging: false, // 是否后端远程分页(可选)。值：false=前端本地分页(默认)，一次性传全部data组件内部切片；true=后端远程分页，点击分页触发onPageChange(page,pageSize)，由外部请求后端并setData回填
              total: 0, // 总记录数(可选)。仅remotePaging=true时生效，由外部传入总条数，组件据此渲染分页UI
              enableRemotePagingFallback: true,
              // 是否兜底后端远程分页，默认true表示启用(可选)。
              // 说明：仅 remotePaging=true 生效。
              // 当后端返回 total=0 或者 total < 当前返回列表条数，本参数值为true时则组件自动降级，使用当前这批数据前端本地分页；
              // 值为false时关闭则严格信任后端返回的total，不会自动切换成前端本地分页。
              // 注意：标准分页接口时设置本参数值为false；接口本身不支持一次性返回总记录数时，设置为true。

              // 以下仅 remotePaging = false 时有效
              addRowMode: 'currentPage', // 新增行插入位置(可选)。值：'currentPage'=插入当前页数据集合(默认)，配合addRow的position控制当前页首/尾；'global'=插入全局原始数据数组首/尾。注：remotePaging=true时本参数无效(自动降级为global)

              // ·插件及事件
              plugins: [], // 插件数组(可选)。'SerialNo'=字符串简写启用+默认配置；{name:'Pagination',pageSize:30}=对象形式；['RowExpand',{expandSingle:false}]=数组形式，第一项插件名、第二项配置
              events: {}, // 事件配置(可选)。如 onCellClick/onCellChange/onRowClick 等回调

              // ·表格上下额外区块
              extraBefore: '', // 表格上方额外内容(可选)。String 直接作为html渲染；Function 以表格实例为参数，返回html字符串。取值或返回值为空则不渲染该区块
              extraAfter: '' // 表格下方额外内容(可选)。用法同 extraBefore
          };

          // 合并配置
          this.options = this._extend({}, defaults, options);

          // 多级表头支持：columns 允许用 children 描述分组表头（树形）。
          // 数据源只认叶子列，必须在创建 DataStore 之前把树拍平成叶子列，
          // 否则列宽汇总、colgroup、行渲染、字段取值、固定列都会把分组节点当成一列而错位。
          // 表头树单独保留在 _columnTree，供 HeaderMerge 插件渲染多行表头使用；不改动用户传入的配置对象。
          this._columnTree = this.options.columns || [];
          this.options.columns = this._flattenColumns(this._columnTree);

          // 初始化核心模块
          this.eventBus = new MelUi.Table.EventBus();
          this.dataStore = new MelUi.Table.DataStore({
              columns: this.options.columns,
              data: this.options.data,
              remotePaging: this.options.remotePaging,
              total: this.options.total,
              addRowMode: this.options.addRowMode,
              enableRemotePagingFallback: this.options.enableRemotePagingFallback
          });
          this.renderer = new MelUi.Table.Renderer(this.options, this.dataStore, this.eventBus, this);

          // 挂载降级兜底状态到表格实例，供业务在 onPageChange 等回调中判断：
          // true = 当前处于降级兜底分页（无需请求后端，组件内部前端切片）；
          // false = 标准远程/本地分页（按原逻辑请求后端）。
          this.isFallbackPaging = this.dataStore.isFallbackPaging();

          // 绑定用户事件
          this._bindUserEvents();

          // 初始化插件
          this._initPlugins();

          // 渲染
          this.renderer.render();
      }

      /**
       * 深度合并对象（简单版，只做第一层）
       */
      TableCore.prototype._extend = function(target) {
          var sources = Array.prototype.slice.call(arguments, 1);
          for (var i = 0; i < sources.length; i++) {
              var src = sources[i];
              for (var key in src) {
                  if (src.hasOwnProperty(key)) {
                      target[key] = src[key];
                  }
              }
          }
          return target;
      };

      /**
       * 把 columns 树拍平成叶子列数组
       * - 叶子列 = 没有 children 的列（带 field，参与列宽、渲染、取值）；
       * - 普通扁平 columns 原样返回（同一个数组引用，不做无谓拷贝，零开销）；
       * - 分组节点（含 children）不进入返回值，仅用于表头渲染。
       * @param {Array} columns 列配置（可含 children 分组）
       * @return {Array} 叶子列数组
       */
      TableCore.prototype._flattenColumns = function(columns) {
          if (!columns || !columns.length) return columns || [];

          // 先探测是否存在分组，没有分组直接原样返回，保证原有行为完全不变
          var hasGroup = false;
          for (var i = 0; i < columns.length; i++) {
              if (columns[i] && columns[i].children && columns[i].children.length) {
                  hasGroup = true;
                  break;
              }
          }
          if (!hasGroup) return columns;

          var leaves = [];
          var walk = function(list) {
              for (var j = 0; j < list.length; j++) {
                  var col = list[j];
                  if (!col) continue;
                  if (col.children && col.children.length) {
                      walk(col.children);
                  } else {
                      leaves.push(col);
                  }
              }
          };
          walk(columns);
          return leaves;
      };

      /**
       * 只读销毁状态：true=实例已销毁，不可再调用表格API
       * 只暴露 getter，业务只能读不能改，避免外部篡改内部标记导致守卫失效
       */
      Object.defineProperty(TableCore.prototype, 'isDestroyed', {
          get: function() {
              return this._isDestroyed;
          },
          enumerable: true
      });

      /**
       * 销毁守卫（内部用）：实例已销毁返回 true，调用方应立即 return
       * 统一入口的好处：所有API短路口径一致，不会出现"有的方法拦、有的方法漏拦"
       * @param {String} methodName 方法名，仅用于告警日志定位
       * @return {Boolean} true=已销毁，跳过执行；false=正常执行
       */
      TableCore.prototype._guardDestroyed = function(methodName) {
          if (!this._isDestroyed) return false;
          if (window.console && console.warn) {
              console.warn('[MelUi.Table] 实例已销毁，' + methodName + ' 调用被忽略');
          }
          return true;
      };

      /**
       * 绑定用户配置的事件
       */
      TableCore.prototype._bindUserEvents = function() {
          var events = this.options.events || {};
          var self = this;

          // 建立事件名映射：用户配置的事件名 -> 内部事件名
          var eventMap = {
              onRendered: 'rendered',
              onCellClick: 'cellClick',
              onCellChange: 'cellChange',
              onRowClick: 'rowClick',
              onSelectChange: 'selectChange',
              onRowAdd: 'rowAdd',
              onRowDelete: 'rowDelete',
              onDeleteRow: 'rowDelete', // deleteRow方法删除成功后抛出的回调事件
              onSort: 'sortChange',
              onPageChange: 'pageChange',
              onGroupHeaderClick: 'groupHeaderClick', // 合并表头时点击分组表头（父级 th）触发
              onExpandChange: 'expandChange' // 展开行插件：展开/收起切换完成后触发
          };

          for (var userEvent in eventMap) {
              if (events[userEvent] && typeof events[userEvent] === 'function') {
                  (function(eventName, handler) {
                      self.eventBus.on(eventName, function(data) {
                          handler(data);
                      });
                  })(eventMap[userEvent], events[userEvent]);
              }
          }
      };

      /**
       * 初始化插件
       */
      TableCore.prototype._initPlugins = function() {
          var plugins = this.options.plugins || [];
          this._pluginInstances = [];

          for (var i = 0; i < plugins.length; i++) {
              var pluginConfig = plugins[i];
              var pluginName = '';
              var pluginOptions = {};

              // 字符串形式：'SerialNo' = 启用 + 默认配置
              if (typeof pluginConfig === 'string') {
                  pluginName = pluginConfig;
              }
              // 对象形式：{name: 'Pagination', pageSize: 30} = 启用 + 自定义配置
              else if (typeof pluginConfig === 'object' && pluginConfig.name) {
                  pluginName = pluginConfig.name;
                  pluginOptions = this._extend({}, pluginConfig);
                  delete pluginOptions.name;
              }
              // 数组形式：['RowExpand', {expandSingle: false}] = 第一项插件名 + 第二项配置
              else if (Object.prototype.toString.call(pluginConfig) === '[object Array]') {
                  pluginName = pluginConfig[0] || '';
                  pluginOptions = this._extend({}, pluginConfig[1] || {});
              }

              if (!pluginName) continue;

              // 从插件注册表中获取插件类
              var PluginClass = (MelUi.Table.plugins && MelUi.Table.plugins[pluginName]) || null;
              if (!PluginClass) {
                  continue;
              }

              // 创建插件实例并初始化
              var plugin = new PluginClass(pluginOptions);
              // 记下注册名：业务侧 table.getPlugin('Export') 靠它匹配，
              // 不依赖 instanceof / 私有数组下标，插件改名也不会错配
              plugin._pluginName = pluginName;
              plugin.init(this);
              this._pluginInstances.push(plugin);
          }

          // 插件列顺序归一：各插件都在 init 里 unshift 自己的虚拟列，
          // 谁最后 init 谁最靠前，实际顺序会随 plugins 配置顺序漂移。
          // 展开行箭头列在交互上必须固定最左（展开箭头 → 复选框 → 序号 → 业务列），
          // 这里统一把它挪到列数组首位，与插件配置顺序无关。
          this._normalizeExpandColumn();
      };

      /**
       * 把展开行插件的虚拟箭头列(_expand)移到列数组最前面
       * 没有启用 RowExpand 插件时不做任何事
       */
      TableCore.prototype._normalizeExpandColumn = function() {
          var columns = this.dataStore.columns;
          var idx = -1;
          for (var i = 0; i < columns.length; i++) {
              if (columns[i] && columns[i].field === '_expand') {
                  idx = i;
                  break;
              }
          }
          if (idx <= 0) return;
          var col = columns.splice(idx, 1)[0];
          columns.unshift(col);
      };

      // ==================== 数据读取 ====================

      /**
       * 获取整表数据
       * @return {Array}
       */
      TableCore.prototype.getData = function() {
          if (this._guardDestroyed('getData')) return [];
          return this.dataStore.rows;
      };

      /**
       * 获取指定行数据
       * @param {Number} rowIndex 行索引
       * @return {Object|null}
       */
      TableCore.prototype.getRowData = function(rowIndex) {
          if (this._guardDestroyed('getRowData')) return null;
          return this.dataStore.getRow(rowIndex);
      };

      /**
       * 按 rowId 获取行数据
       * rowId 来自单行类事件参数（rowClick / cellClick / cellChange / selectChange / rowAdd / rowDelete / expandChange）
       * @param {String} rowId 行标识
       * @return {Object|null} 内部原始行对象（含内部字段，可直接改值但不会触发重绘）；找不到返回 null
       * 注意：rowId 是前端运行期临时标识，分页/排序不变，行删除后失效，禁止存入后端。
       */
      TableCore.prototype.getRowById = function(rowId) {
          if (this._guardDestroyed('getRowById')) return null;
          return this.dataStore.getRowById(rowId);
      };

      /**
       * 获取选中行数据
       * @return {Array}
       */
      TableCore.prototype.getSelectedData = function() {
          if (this._guardDestroyed('getSelectedData')) return [];
          return this.dataStore.getSelectedRows();
      };

      /**
       * 获取有变动的行（新增 + 修改）
       * @return {Array}
       */
      TableCore.prototype.getDirtyData = function() {
          if (this._guardDestroyed('getDirtyData')) return [];
          return this.dataStore.getDirtyRows();
      };

      // ==================== 数据写入 ====================

      /**
       * 设置某行某列的值
       * @param {Number} rowIndex 行索引
       * @param {String} field 字段名
       * @param {*} value 新值
       */
      TableCore.prototype.setCellValue = function(rowIndex, field, value) {
          if (this._guardDestroyed('setCellValue')) return;
          this.dataStore.setCell(rowIndex, field, value);
          this.renderer.renderCell(rowIndex, field);
      };

      /**
       * 批量设置某行多个列的值
       * @param {Number} rowIndex 行索引
       * @param {Object} data {field1: val1, field2: val2}
       */
      TableCore.prototype.setRowData = function(rowIndex, data) {
          if (this._guardDestroyed('setRowData')) return;
          for (var field in data) {
              if (data.hasOwnProperty(field)) {
                  this.dataStore.setCell(rowIndex, field, data[field]);
              }
          }
          this.renderer.renderRow(rowIndex);
      };

      /**
       * 新增一行
       * @param {Object} data 行数据（可选）
       * @param {String} position 'first' / 'last'
       * 插入位置由 addRowMode 决定：
       *   - currentPage（默认）：插入当前页数据集合；配合 position 控制当前页首/尾
       *   - global：插入全局原始 data 数组首/尾
       */
      TableCore.prototype.addRow = function(data, position) {
          if (this._guardDestroyed('addRow')) return null;
          var row = null;
          if (this.options.addRowMode === 'global') {
              // 全局模式：直接操作原始数据数组
              row = this.dataStore.addRow(data, position || 'last');
          } else {
              // currentPage 模式：插入当前页数据集合对应的全局数组区间
              row = this.dataStore.addRowToCurrentPage(data, position || 'last');
          }

          this.renderer.renderBodyAll();
          this.eventBus.emit('rowAdd', {
              rowId: row._rowId,
              rowData: this.dataStore.getPlainRow(row),
              rowIndex: row._rowIndex
          });

          // 新增行交互优化：
          //   1. 聚焦新增行第一个可输入控件（input/textarea），让光标落到新增行上，更醒目；
          //   2. 滚动定位：让用户能立刻看到新增行。
          // 注意：必须先 focus 再滚动——滚动会触发浏览器重排，若先滚动后 focus，部分浏览器
          //   在滚动布局刷新时会冲掉刚设置的焦点。整个流程包进 setTimeout 放到后续渲染队列，
          //   确保 DOM 已完成布局、编辑控件已挂载，focus 不被静默忽略。
          // 延时取 30ms（约两帧）：给单元格编辑态控件完成渲染挂载的时间，Chrome/IE9 均可用。
          var self = this;
          var addPosition = position || 'last';
          setTimeout(function() {
              self._focusNewRow(row);
              self._scrollToNewRow(addPosition);
          }, 30);
      };

      /**
       * 新增行后滚动容器定位
       * 滚动规则分两类：
       *   - remotePaging=true 或 addRowMode='currentPage'：草稿/临时行只作用当前视图，
       *     新增到最前→滚到顶部；新增到最后→滚到底部（不管当前页码，始终让新增行可见）。
       *   - remotePaging=false 且 addRowMode='global'：新增行是正式插入全局数组，
       *     只有新增结果落在当前可见页时才滚动，避免打扰用户正在浏览的其他页：
       *       position='first' 且当前在第1页 → 滚到顶部
       *       position='last' 且当前在最后一页 → 滚到底部
       *       其他页码 → 不滚动
       * @param {String} position 'first' 滚到顶部 / 'last' 滚到底部
       */
      TableCore.prototype._scrollToNewRow = function(position) {
          var bodyWrapper = this.renderer.bodyWrapper;
          if (!bodyWrapper) return;

          var ds = this.dataStore;
          var scrollTop = -1; // -1 表示不滚动

          if (ds.remotePaging || this.options.addRowMode === 'currentPage') {
              // 远程 / currentPage：始终滚动到新增位置
              if (position === 'first') {
                  scrollTop = 0;
              } else {
                  scrollTop = bodyWrapper.scrollHeight || 0;
              }
          } else {
              // 本地 + global：仅当新增结果落在当前可见页才滚动
              var totalPages = ds.getTotalPages();
              if (position === 'first' && ds.currentPage === 1) {
                  scrollTop = 0;
              } else if (position === 'last' && ds.currentPage === totalPages) {
                  scrollTop = bodyWrapper.scrollHeight || 0;
              }
              // 其他情况保持 scrollTop = -1，不滚动
          }

          if (scrollTop >= 0) {
              bodyWrapper.scrollTop = scrollTop;
          }
      };

      /**
       * 聚焦新增行第一个可输入控件（input/textarea）
       * 只找本次新增行内部的第一个可编辑输入框；
       * 过滤规则：
       *   1. 跳过 readonly/disabled（不可输入，聚焦无意义）；
       *   2. 只允许 textarea，以及 input 的 text / password 类型；
       *      checkbox / radio / button / hidden / number / date 等其它 input 类型一律跳过
       *      （这类控件虽可获得焦点，但不是业务要录入文本的输入框，聚焦上去看不到光标，等同聚焦失效）。
       * 找不到可输入控件时静默跳过，不影响新增流程。
       * @param {Object} row 新增行对象
       */
      TableCore.prototype._focusNewRow = function(row) {
          if (!row || !row._node) return;
          var nodes = row._node.querySelectorAll('input, textarea');
          for (var i = 0; i < nodes.length; i++) {
              var editable = nodes[i];
              var tag_name = editable.tagName.toLocaleLowerCase();
              var type = (editable.type || '').toLocaleLowerCase();

              // 跳过只读/禁用输入框（不可输入，聚焦无意义）
              if (editable.disabled || editable.readOnly) continue;

              // 只允许 textarea / input:text / input:password，其余类型（checkbox/radio/button/hidden 等）跳过
              if (!(tag_name === 'textarea' || (tag_name === 'input' && (type === 'text' || type === 'password')))) continue;

              editable.focus();
              return;
          }
      };

      /**
       * 删除一行
       * @param {Number} rowIndex 行索引
       */
      TableCore.prototype.deleteRow = function(rowIndex) {
          if (this._guardDestroyed('deleteRow')) return;
          var row = this.dataStore.getRow(rowIndex);
          if (!row) return;
          this.dataStore.removeRow(rowIndex);

          // 重新渲染表身（删除行后索引变了，简单起见全量重绘）
          this.renderer.renderBodyAll();

          this.eventBus.emit('rowDelete', {
              rowId: row._rowId,
              rowData: this.dataStore.getPlainRow(row),
              rowIndex: rowIndex
          });
      };

      /**
       * 清空所有数据
       */
      TableCore.prototype.clearData = function() {
          if (this._guardDestroyed('clearData')) return;
          this.dataStore.clearRows();
          this.renderer.renderBodyAll();
      };

      /**
       * 设置表格数据（远程分页回填用，也支持普通全量替换）
       * 远程分页时：每次切换页码后，把后端返回的当页数据传入这里回填。
       * @param {Array} data 行数据数组
       */
      TableCore.prototype.setData = function(data) {
          if (this._guardDestroyed('setData')) return;
          this.dataStore.setRows(data);
          // 数据替换可能改变降级兜底状态（rows 数量变化影响 isFallbackPaging 判定），重新同步
          this.isFallbackPaging = this.dataStore.isFallbackPaging();
          this.renderer.render();
      };

      // ==================== 状态操作 ====================

      /**
       * 标记行为已保存
       * @param {Number|String} rowIndex 行索引，传 'all' 表示全部
       */
      TableCore.prototype.markSaved = function(rowIndex) {
          if (this._guardDestroyed('markSaved')) return;
          this.dataStore.markSaved(rowIndex);
      };

      /**
       * 设置某行某列为只读/可写
       * @param {Number} rowIndex 行索引
       * @param {String} field 字段名
       * @param {Boolean} readonly 是否只读
       */
      TableCore.prototype.setCellReadonly = function(rowIndex, field, readonly) {
          if (this._guardDestroyed('setCellReadonly')) return;
          var row = this.dataStore.getRow(rowIndex);
          if (!row || !row._node) return;

          var td = row._node.querySelector('td[data-field="' + field + '"]');
          if (!td) return;

          var input = td.querySelector('input, textarea');
          if (input) {
              if (readonly) {
                  input.setAttribute('readonly', 'readonly');
              } else {
                  input.removeAttribute('readonly');
              }
          }
      };

      /**
       * 设置列显隐（只影响界面显示，不删除列）
       * 与“columns 里不配置该列”的区别：列配置、列数据、格式化规则全部保留，
       * 表头/单元格 DOM 也照常渲染（F12 可见），只是 display:none 不占可见宽度，
       * 导出时可用 includeHiddenColumns 把这些隐藏列一起带出去，需要时还能再显示回来。
       * @param {String} field 列字段名
       * @param {Boolean} visible true=显示 / false=隐藏（不传或传非 false 视为显示）
       * @param {Boolean} skipRender 是否跳过重绘（可选）。批量切换多列时传 true，最后统一调 render()
       */
      TableCore.prototype.setColumnVisible = function(field, visible, skipRender) {
          if (this._guardDestroyed('setColumnVisible')) return;
          if (!field) return;

          var columns = this.dataStore.columns || [];
          var target = null;
          for (var i = 0; i < columns.length; i++) {
              if (columns[i] && columns[i].field === field) {
                  target = columns[i];
                  break;
              }
          }
          if (!target) return;

          target.visible = (visible !== false);

          // 列显隐影响：列宽总和、colgroup 列宽、表头与表身单元格、固定列平移，必须整体重绘
          if (skipRender) return;
          this.renderer.render();
      };

      /**
       * 全选
       * 单选模式：静默忽略（不console.warn，兼容IE）
       */
      TableCore.prototype.selectAll = function() {
          if (this._guardDestroyed('selectAll')) return;
          if (this.dataStore.selectMode === 'single') return;

          this.dataStore.selectAll(true);
          this._refreshSelectedRows();
          this.eventBus.emit('selectChange', {
              selectedRows: this.dataStore.getPlainRows(this.dataStore.getSelectedRows())
          });
      };

      /**
       * 全不选
       * 单选模式：静默忽略（不console.warn，兼容IE）
       */
      TableCore.prototype.selectNone = function() {
          if (this._guardDestroyed('selectNone')) return;
          if (this.dataStore.selectMode === 'single') return;

          this.dataStore.selectAll(false);
          this._refreshSelectedRows();
          this.eventBus.emit('selectChange', {selectedRows: []});
      };

      /**
       * 反选
       * 单选模式：静默忽略（不console.warn，兼容IE）
       */
      TableCore.prototype.invertSelect = function() {
          if (this._guardDestroyed('invertSelect')) return;
          if (this.dataStore.selectMode === 'single') return;

          this.dataStore.invertSelect();
          this._refreshSelectedRows();
          this.eventBus.emit('selectChange', {
              selectedRows: this.dataStore.getPlainRows(this.dataStore.getSelectedRows())
          });
      };

      /**
       * 刷新选中行的 DOM 状态（内部用）
       */
      TableCore.prototype._refreshSelectedRows = function() {
          var rows = this.dataStore.rows;
          for (var i = 0; i < rows.length; i++) {
              if (rows[i]._node) {
                  var checkbox = rows[i]._node.querySelector('.mel-cell-checkbox');
                  if (checkbox) {
                      checkbox.checked = rows[i]._selected;
                  }
              }
          }
      };

      /**
       * 按行索引设置选中行
       * 单选模式：传入多条时静默只取第一条（不console.warn，兼容IE）
       * @param {Array} rowIndexes 行索引数组
       */
      TableCore.prototype.setSelectedKeys = function(rowIndexes) {
          if (this._guardDestroyed('setSelectedKeys')) return;
          var keys = rowIndexes || [];
          if (!keys.length) {
              this.dataStore.clearSelection();
              this._refreshSelectedRows();
              this.eventBus.emit('selectChange', {
              selectedRows: this.dataStore.getPlainRows(this.dataStore.getSelectedRows())
          });
              return;
          }

          // 单选模式：只取第一条
          if (this.dataStore.selectMode === 'single') {
              keys = [keys[0]];
          }

          this.dataStore.clearSelection();
          for (var i = 0; i < keys.length; i++) {
              this.dataStore.setRowSelected(keys[i], true);
          }
          this._refreshSelectedRows();
          this.eventBus.emit('selectChange', {
              selectedRows: this.dataStore.getPlainRows(this.dataStore.getSelectedRows())
          });
      };

      /**
       * 清空选中（单选/多选都适用）
       */
      TableCore.prototype.clearSelection = function() {
          if (this._guardDestroyed('clearSelection')) return;
          this.dataStore.clearSelection();
          this._refreshSelectedRows();
          this.eventBus.emit('selectChange', {selectedRows: []});
      };

      // ==================== 校验 ====================

      /**
       * 判断值是否“空”（必填判空统一口径）
       * 纯空格 / 全角空格都算空；数字 0 不算空
       * @param {Any} value 单元格值
       * @return {Boolean}
       */
      TableCore.prototype._isBlankValue = function(value) {
          if (value === undefined || value === null) return true;
          return String(value).replace(/\s+/g, '') === '';
      };

      /**
       * 取该行在界面上显示的行号（即「序号」列的值）
       * 优先用 SerialNo 插件写入 row._serialNo（用户眼睛看到的就是这个数），
       * 没有则退回行对象全局下标 +1，保证提示文案里永远有个号
       * @param {Object} row 行数据
       * @param {Number} fallbackIndex 兜底下标（rows 下标）
       * @return {String}
       */
      TableCore.prototype._getRowNo = function(row, fallbackIndex) {
          if (row && row._serialNo !== undefined && row._serialNo !== null && String(row._serialNo) !== '') {
              return String(row._serialNo);
          }
          var idx = (row && row._rowIndex !== undefined && row._rowIndex !== null) ? row._rowIndex : fallbackIndex;
          if (idx === undefined || idx === null) idx = 0;
          return String(idx + 1);
      };

      /**
       * 由错误明细组装校验返回结构
       * - errors：给机器看，一条 = 一个单元格（定位 / 聚焦 / 标红）
       * - briefs：给人看，一条 = 同一列同类错误的聚合文案（一次弹窗展示）
       * - message：第一条错误的成品文案（逐条引导直接用）
       * @param {Array} errors 错误明细
       * @return {Object}
       */
      TableCore.prototype._buildValidateResult = function(errors) {
          var briefs = [];
          var map = {};

          // 聚合：同一列 + 同一错误类型（validator 再加原始文案）合并成一句
          for (var i = 0; i < errors.length; i++) {
              var e = errors[i];
              var key = e.field + '|' + e.reason + '|' + (e.reason === 'validator' ? e.raw : '');
              var g = map[key];
              if (!g) {
                  g = {
                      field: e.field,
                      title: e.title,
                      reason: e.reason,
                      raw: e.reason === 'validator' ? e.raw : '',
                      rows: [],
                      rowNos: [],
                      count: 0,
                      message: ''
                  };
                  map[key] = g;
                  briefs.push(g);
              }
              g.rows.push(e.rowIndex);
              g.rowNos.push(e.rowNo);
              g.count = g.rows.length;
          }

          // 生成聚合文案
          for (var j = 0; j < briefs.length; j++) {
              var b = briefs[j];
              var prefix = b.title ? '【' + b.title + '】' : '';
              if (b.reason === 'required') {
                  b.message = prefix + '第 ' + b.rowNos.join('、') + ' 行不能为空';
              } else {
                  b.message = prefix + '第 ' + b.rowNos.join('、') + ' 行' + b.raw;
              }
          }

          // 顶层平铺字段：只代表【第一条】错误，便于业务一句话定位
          //   table.focusCell(result.rowIndex, result.field)
          // 全量明细仍然看 errors；全部通过时 rowIndex = -1，其余为空串
          var first = errors.length ? errors[0] : null;
          return {
              passed: errors.length === 0,
              message: first ? first.message : '',
              rowIndex: first ? first.rowIndex : -1,
              rowNo: first ? first.rowNo : '',
              field: first ? first.field : '',
              title: first ? first.title : '',
              errors: errors,
              briefs: briefs
          };
      };

      /**
       * 校验（必填 required + 列级 validator）
       * 注意：隐藏列（列配置 visible:false）不参与校验——用户看不见也就改不了，
       *       报出错误只会产生一条指向无法操作单元格的提示。需要校验隐藏数据请在提交前自行核对。
       * @param {Number|String} rowIndex 行索引（0-based）；传 'all' 校验全部行；不传等价 'all'
       * @param {Boolean} isAllRows 是否校验所有行，默认 true。
       *        true  = 扫完所有行，返回全部错误（errors / briefs 全量）；
       *        false = 顺序扫描，命中第一条错误立即停止（errors 最多 1 条），
       *                用于「逐条引导用户改」，同时省掉大数据量整表扫描的开销。
       *        仅当 rowIndex 为 'all' 时有效，单行校验时忽略。
       * @return {Object} {passed, message, rowIndex, rowNo, field, title, errors, briefs}
       *        顶层 rowIndex / rowNo / field / title 是 errors[0] 的镜像，只代表第一条错误；
       *        全部通过时 rowIndex = -1，其余为空串。全量明细请读 errors。
       */
      TableCore.prototype.validate = function(rowIndex, isAllRows) {
          var emptyResult = {
              passed: true, message: '', rowIndex: -1, rowNo: '', field: '', title: '',
              errors: [], briefs: []
          };
          if (this._guardDestroyed('validate')) return emptyResult;

          // 重入守卫：validator 内再调 validate() 会无限递归爆栈，直接忽略本次调用
          if (this._validating) {
              if (window.console && console.warn) {
                  console.warn('[MelUi.Table] 禁止在 validator 内递归调用 validate() / validateUnique()，本次调用已忽略');
              }
              return emptyResult;
          }

          // 参数归一：不传（undefined / null）等价 'all'；数字则只校验该行
          var scope = (rowIndex === undefined || rowIndex === null) ? 'all' : rowIndex;
          var allRows = (isAllRows !== false);

          // 快照：validator 里若擅自改数据/列配置，也不会让本次遍历错乱
          var columns = this.dataStore.columns.slice(0);
          var rows = this.dataStore.rows.slice(0);
          var errors = [];
          var self = this;

          var pushError = function(rowIdx, col, reason, raw) {
              var row = rows[rowIdx];
              var rowNo = self._getRowNo(row, rowIdx);
              var title = col.title || '';
              var msg = (reason === 'required')
                  ? '第' + rowNo + '行【' + title + '】不能为空'
                  : '第' + rowNo + '行' + (title ? '【' + title + '】' : '') + raw;
              errors.push({
                  message: msg,
                  rowIndex: rowIdx,
                  rowNo: rowNo,
                  field: col.field,
                  title: title,
                  reason: reason,
                  row: row,
                  raw: raw || ''
              });
          };

          // 单行校验；返回 true 表示 allRows=false 时已命中错误、需停止扫描
          var checkRow = function(rowIdx) {
              var row = rows[rowIdx];
              if (!row) return false;

              for (var i = 0; i < columns.length; i++) {
                  var col = columns[i];
                  if (!col || !col.field) continue;
                  // 隐藏列不参与校验：用户看不见、改不了，报了也是死循环
                  if (col.visible === false) continue;

                  var hasValidator = typeof col.validator === 'function';
                  // 既没配必填、也没配自定义校验的列直接跳过
                  if (!col.required && !hasValidator) continue;

                  var value = row[col.field];

                  // 1. 必填判空（纯空格也算空）
                  if (col.required && self._isBlankValue(value)) {
                      pushError(rowIdx, col, 'required', '不能为空');
                      if (!allRows) return true;
                      // 空值不再跑自定义校验，避免同一格出现两条重复提示
                      continue;
                  }

                  // 2. 列级自定义校验 validator({value, rowData, rowIndex, field, title, table})
                  //    返回非空字符串 = 不通过；返回 '' / undefined = 通过
                  //    注意：validator 内只读，不要 setData / addRow / deleteRow / render / destroy
                  if (hasValidator) {
                      var ret;
                      try {
                          ret = col.validator({
                              value: value,
                              rowData: row,
                              rowIndex: rowIdx,
                              field: col.field,
                              title: col.title || '',
                              table: self
                          });
                      } catch (err) {
                          // validator 自己抛异常不能把整轮校验打崩，转成一条错误提示
                          ret = '校验出错：' + ((err && err.message) ? err.message : err);
                      }

                      if (typeof ret === 'string' && ret !== '') {
                          pushError(rowIdx, col, 'validator', ret);
                          if (!allRows) return true;
                      } else if (ret !== undefined && ret !== null && ret !== false && ret !== '') {
                          // 返回了非字符串的真值，忽略，仅开发期提示
                          if (window.console && console.warn) {
                              console.warn('[MelUi.Table] 列 "' + col.field + '" 的 validator 应返回字符串，已忽略本次返回值');
                          }
                      }
                  }
              }
              return false;
          };

          var result;
          this._validating = true;
          try {
              if (scope === 'all') {
                  for (var r = 0; r < rows.length; r++) {
                      if (checkRow(r)) break; // allRows=false：命中第一条错误即停止
                  }
              } else {
                  var idx = parseInt(scope, 10);
                  if (isNaN(idx) || idx < 0 || idx >= rows.length) {
                      if (window.console && console.warn) {
                          console.warn('[MelUi.Table] validate() 行索引超出范围：' + scope);
                      }
                  } else {
                      checkRow(idx);
                  }
              }
              result = this._buildValidateResult(errors);
          } finally {
              this._validating = false;
          }
          return result;
      };

      /**
       * 校验唯一值列（恒为全部 rows：本地分页=全表，远程分页=当前已加载数据）
       * @param {Boolean} isAllRows 是否校验所有行，默认 true。
       *        true  = 返回全部重复列；false = 命中第一组重复即停止。
       * @return {Object} {passed, message, rowIndex, rowNo, field, title, errors, checkedFields}
       *        顶层 rowIndex / rowNo / field / title 指向【第一组重复里的第一行】，只代表该组；
       *        整组的行号在 errors[i].rowIndexes 里。全部通过时 rowIndex = -1，其余为空串。
       */
      TableCore.prototype.validateUnique = function(isAllRows) {
          var emptyResult = {
              passed: true, message: '', rowIndex: -1, rowNo: '', field: '', title: '',
              errors: [], checkedFields: []
          };
          if (this._guardDestroyed('validateUnique')) return emptyResult;

          if (this._validating) {
              if (window.console && console.warn) {
                  console.warn('[MelUi.Table] 禁止在 validator 内递归调用 validate() / validateUnique()，本次调用已忽略');
              }
              return emptyResult;
          }

          var allRows = (isAllRows !== false);
          // 快照：避免校验期间列配置 / 数据被改动导致遍历错乱
          var columns = this.dataStore.columns.slice(0);
          var rows = this.dataStore.rows.slice(0);
          var errors = [];
          var checkedFields = [];
          var self = this;

          this._validating = true;
          try {
              for (var i = 0; i < columns.length; i++) {
                  var col = columns[i];
                  if (!col || !col.unique || !col.field) continue;
                  // 隐藏列不参与判重，口径与 validate() 一致
                  if (col.visible === false) continue;
                  checkedFields.push(col.field);

                  // 同一列内按“去空白后的值”分组，记录每组的行下标
                  var groups = {};
                  var order = [];

                  for (var j = 0; j < rows.length; j++) {
                      var val = rows[j][col.field];
                      if (self._isBlankValue(val)) continue; // 空值不参与判重（“没填”交给 required）

                      var key = String(val).replace(/\s+/g, '');
                      if (!groups[key]) {
                          groups[key] = {value: String(val), indexes: []};
                          order.push(key);
                      }
                      groups[key].indexes.push(j);
                  }

                  // 收集重复组（行数 > 1）
                  for (var k = 0; k < order.length; k++) {
                      var g = groups[order[k]];
                      if (!g || g.indexes.length < 2) continue;

                      var rowNos = [];
                      for (var m = 0; m < g.indexes.length; m++) {
                          rowNos.push(self._getRowNo(rows[g.indexes[m]], g.indexes[m]));
                      }

                      var msg = (col.title ? '【' + col.title + '】' : '') +
                          '第 ' + rowNos.join('、') + ' 行重复';

                      errors.push({
                          message: msg,
                          rowIndex: g.indexes[0],
                          rowNo: rowNos[0],
                          field: col.field,
                          title: col.title || '',
                          reason: 'unique',
                          // 整组重复行的行号（0-based），名字与 errors[i].rowIndex 同词根
                          rowIndexes: g.indexes,
                          rowNos: rowNos,
                          values: [g.value],
                          raw: g.value
                      });

                      if (!allRows) break; // 命中第一组重复即停止
                  }

                  if (!allRows && errors.length) break;
              }
          } finally {
              this._validating = false;
          }

          var first = errors.length ? errors[0] : null;
          return {
              passed: errors.length === 0,
              message: first ? first.message : '',
              rowIndex: first ? first.rowIndex : -1,
              rowNo: first ? first.rowNo : '',
              field: first ? first.field : '',
              title: first ? first.title : '',
              errors: errors,
              checkedFields: checkedFields
          };
      };

      /**
       * 聚焦到指定单元格：校验不通过时引导用户直接跳到那一格去改
       * @param {Number} rowIndex 行索引（0-based，与 validate 返回的 rowIndex 一致）
       * @param {String} field 列字段名
       * @param {Object} options 可选项：highlight 是否临时高亮，默认 true
       * @return {Boolean} 是否定位成功
       */
      TableCore.prototype.focusCell = function(rowIndex, field, options) {
          if (this._guardDestroyed('focusCell')) return false;

          // 参数严格化：只认「数值行索引 + 字段名字符串」这一种形态，不做任何猜测。
          // 传对象 / 'all' / 数组一律拒绝并 warn，避免通用定位 API 被返回值结构绑架。
          if (typeof rowIndex !== 'number' || isNaN(rowIndex)) {
              if (window.console && console.warn) {
                  console.warn('[MelUi.Table] focusCell(rowIndex, field) 的第一个参数必须是数值行索引（0-based），收到：' + rowIndex);
              }
              return false;
          }
          if (typeof field !== 'string' || field === '') {
              if (window.console && console.warn) {
                  console.warn('[MelUi.Table] focusCell(rowIndex, field) 的第二个参数必须是非空字段名字符串，收到：' + field);
              }
              return false;
          }
          if (!options || typeof options !== 'object') options = {};

          var ds = this.dataStore;
          var row = ds.getRow(rowIndex);
          if (!row) return false;

          // 目标行不在当前页：先翻页再定位（本地分页才有意义，远程分页 rows 本身就是当前页）
          if ((!row._node || !row._node.parentNode) && ds.pageSize > 0 && !ds.remotePaging) {
              var page = Math.floor(rowIndex / ds.pageSize) + 1;
              var instances = this._pluginInstances || [];
              for (var i = 0; i < instances.length; i++) {
                  var plugin = instances[i];
                  if (plugin && typeof plugin.goToPage === 'function') {
                      plugin.goToPage(page);
                      break;
                  }
              }
          }

          if (!this.renderer || typeof this.renderer.focusCell !== 'function') return false;
          return this.renderer.focusCell(rowIndex, field, options);
      };

      // ==================== 渲染控制 ====================

      /**
       * 全量重绘
       */
      TableCore.prototype.render = function() {
          if (this._guardDestroyed('render')) return;
          this.renderer.render();
      };

      /**
       * 只重绘某行
       * @param {Number} rowIndex 行索引
       */
      TableCore.prototype.renderRow = function(rowIndex) {
          if (this._guardDestroyed('renderRow')) return;
          this.renderer.renderRow(rowIndex);
      };

      /**
       * 只重绘某格
       * @param {Number} rowIndex 行索引
       * @param {String} field 字段名
       */
      TableCore.prototype.renderCell = function(rowIndex, field) {
          if (this._guardDestroyed('renderCell')) return;
          this.renderer.renderCell(rowIndex, field);
      };

      // ==================== 插件实例 ====================

      /**
       * 取指定插件实例（同名插件注册了多个时返回第一个）
       * @param {String} name 注册时的插件名，与 plugins 配置里写的一致，如 'Export' / 'Pagination'
       * @return {Object|null} 插件实例；未注册、传参非法或实例已销毁时返回 null
       */
      TableCore.prototype.getPlugin = function(name) {
          var list = this.getPlugins(name);
          return list.length ? list[0] : null;
      };

      /**
       * 取指定插件的全部实例（同一插件注册多次的场景，如多个不同格式的 Export）
       * @param {String} name 注册时的插件名
       * @return {Array} 实例数组；未注册、传参非法或实例已销毁时返回空数组
       */
      TableCore.prototype.getPlugins = function(name) {
          if (this._guardDestroyed('getPlugins')) return [];
          if (typeof name !== 'string' || name === '') {
              if (window.console && console.warn) {
                  console.warn('[MelUi.Table] getPlugin / getPlugins 需要传入非空字符串形式的插件名');
              }
              return [];
          }
          var out = [];
          var instances = this._pluginInstances || [];
          for (var i = 0; i < instances.length; i++) {
              var plugin = instances[i];
              if (!plugin) continue;
              if (plugin._pluginName === name) out.push(plugin);
          }
          return out;
      };

      /**
       * 取全部插件实例（不分名称、不分类型）
       * 用途：调试排查（看当前表格装了哪些插件）、上层二次封装统一处理；
       *       业务代码请优先用 getPlugin / getPlugins 按名取，不要直接改插件内部属性。
       * @return {Array} 插件实例数组（副本，增删不影响组件内部），顺序与 plugins 配置一致；实例已销毁时返回空数组
       */
      TableCore.prototype.getAllPlugins = function() {
          if (this._guardDestroyed('getAllPlugins')) return [];
          return (this._pluginInstances || []).slice(0);
      };

      // ==================== 事件绑定 ====================

      /**
       * 绑定事件
       * @param {String} eventName 事件名
       * @param {Function} handler 回调
       */
      TableCore.prototype.on = function(eventName, handler) {
          if (this._guardDestroyed('on')) return;
          this.eventBus.on(eventName, handler);
      };

      /**
       * 解绑事件
       * @param {String} eventName 事件名
       * @param {Function} handler 回调
       */
      TableCore.prototype.off = function(eventName, handler) {
          if (this._guardDestroyed('off')) return;
          this.eventBus.off(eventName, handler);
      };

      // ==================== 销毁 ====================

      /**
       * 销毁表格(可选)
       * 清理window.resize、表身scroll事件监听，恢复body样式，销毁插件，清空容器DOM，同步销毁DataStore。
       * 【重要】SPA路由切换、弹窗关闭、容器复用重新new实例场景必须手动调用；整页刷新无需调用。
       * 销毁后实例的 isDestroyed 变为 true，再调用任何对外API都会被守卫拦住（开发期会打warn提示）。
       * 重复调用不会报错。
       */
      TableCore.prototype.destroy = function() {
          if (this._isDestroyed) return;
          this._isDestroyed = true;

          // 销毁插件
          if (this._pluginInstances) {
              for (var i = 0; i < this._pluginInstances.length; i++) {
                  if (this._pluginInstances[i].destroy) {
                      this._pluginInstances[i].destroy();
                  }
              }
              this._pluginInstances = [];
          }

          // renderer统一清理：移除resize/scroll监听、恢复body样式、清空容器DOM
          if (this.renderer && this.renderer._destroy) {
              this.renderer._destroy();
          }

          // 数据源同步销毁：清空rows（行对象里的_node持有DOM节点引用，必须一并释放）、
          // 清空选中集合与当前页临时插队集合，避免已销毁实例被异步闭包继续持有导致内存上涨。
          if (this.dataStore && this.dataStore.destroy) {
              this.dataStore.destroy();
          }
      };

      // 暴露到命名空间
      MelUi.Table = MelUi.Table || {};
      MelUi.Table.Core = TableCore;
      MelUi.Table.plugins = MelUi.Table.plugins || {};

  })(window.MelUi = window.MelUi || {});

  /**
   * MelUi Table 表格组件 - 插件基类
   * 所有插件继承此基类，实现统一接口
   * 兼容性：IE9 / IE10 / IE11 / Edge
   * @Version：v1.0.0
   * @Date：2026-10-10
   * @Pubdate：2026-10-10
   */

  (function(MelUi) {

      /**
       * PluginBase 插件基类构造函数
       * @param {Object} options 插件配置
       */
      function PluginBase(options) {
          this.options = options || {};
          this.table = null;
      }

      /**
       * 初始化插件（由表格主类调用）
       * @param {Object} table 表格实例
       */
      PluginBase.prototype.init = function(table) {
          this.table = table;
      };

      /**
       * 销毁插件
       */
      PluginBase.prototype.destroy = function() {
          this.table = null;
      };

      MelUi.Table = MelUi.Table || {};
      MelUi.Table.PluginBase = PluginBase;

  })(window.MelUi = window.MelUi || {});

  /**
   * MelUi Table 表格组件 - 序号列插件
   * 在表格最前面插入一列序号
   * 兼容性：IE9 / IE10 / IE11 / Edge
   * @Version：v1.4.0
   * @Date：2026-10-10
   * @Pubdate：2026-11-04
   */

   (function(MelUi) {

      /**
       * SerialNo 序号列插件
       * @param {Object} options 配置
       *   width: 列宽，默认50
       *   showNewRowSerialNumber: 新增行是否显示序号，默认false(可选)。false 新增行序号为空（便于一眼识别是新增行）；true 正常展示序号
       */
      function SerialNo(options) {
          this.options = this._extend({
              width: 50,
              showNewRowSerialNumber: false
          }, options || {});
      }

      SerialNo.prototype = new MelUi.Table.PluginBase();
      SerialNo.prototype.constructor = SerialNo;

      /**
       * 初始化
       */
      SerialNo.prototype.init = function(table) {
          this.table = table;

          // 在列配置最前面插入序号列
          table.dataStore.columns.unshift({
              field: '_serialNo',
              title: '序号',
              width: this.options.width,
              renderer: 'text',
              align: 'center'
          });

          // 监听行数据变化，更新序号
          var self = this;
          table.eventBus.on('renderBody', function() {
              self._updateSerialNumbers();
          });

          // 初始化后更新一次
          this._updateSerialNumbers();
      };

      /**
       * 更新序号列
       * 基于当前页可见行(getVisibleRows)计算：
       * 远程分页(remotePaging=true)：组件只有当前页数据，序号按
       *   (currentPage-1)*pageSize + 当前页内相对下标 + 1 计算，保证跨页连续；
       * 本地分页/不分页：序号为行在全局数组中的下标 + 1。
       * 新增行(_isTempAdd)默认不显示序号(showNewRowSerialNumber=false)，序号置空，便于一眼识别；设为true则正常展示。
       */
      SerialNo.prototype._updateSerialNumbers = function() {
          var ds = this.table.dataStore;
          var visibleRows = ds.getVisibleRows();
          var showNewNo = !!this.options.showNewRowSerialNumber;

          if (ds.remotePaging && ds.pageSize > 0) {
              // 远程分页：基于页码与页容量计算全局序号
              var base = (ds.currentPage - 1) * ds.pageSize;
              // 独立计数器：只对【非新增行】递增序号，
              // 新增行(_isTempAdd)在 showNewRowSerialNumber=false 时序号置空且【不占位】，
              // 因此即使新增行 unshift 到最前面，原有行序号仍保持 1,2,3,4 不偏移。
              var counter = 0;
              for (var i = 0; i < visibleRows.length; i++) {
                  if (!showNewNo && visibleRows[i]._isTempAdd) {
                      visibleRows[i]._serialNo = '';
                  } else {
                      counter++;
                      visibleRows[i]._serialNo = (base + counter).toString();
                  }
              }
          } else {
              for (var j = 0; j < visibleRows.length; j++) {
                  if (!showNewNo && visibleRows[j]._isTempAdd) {
                      visibleRows[j]._serialNo = '';
                  } else {
                      visibleRows[j]._serialNo = (visibleRows[j]._rowIndex + 1).toString();
                  }
              }
          }
      };

      /**
       * 简单对象合并
       */
      SerialNo.prototype._extend = function(target) {
          var sources = Array.prototype.slice.call(arguments, 1);
          for (var i = 0; i < sources.length; i++) {
              for (var key in sources[i]) {
                  if (sources[i].hasOwnProperty(key)) {
                      target[key] = sources[i][key];
                  }
              }
          }
          return target;
      };

      MelUi.Table = MelUi.Table || {};
      MelUi.Table.plugins = MelUi.Table.plugins || {};
      MelUi.Table.plugins.SerialNo = SerialNo;

  })(window.MelUi = window.MelUi || {});

  /**
   * MelUi Table 表格组件 - 多选列插件
   * 只负责修改选中状态数据，DOM 渲染由 Renderer 统一处理
   * 支持多选(multi)与单选(single)两种模式
   * 兼容性：IE9 / IE10 / IE11 / Edge
   * @Version：v1.2.2
   * @Date：2026-10-10
   * @PubDate：2026-11-10 10:45:00
   */

   (function(MelUi) {

      /**
       * Checkbox 多选列插件
       * @param {Object} options 配置
       *   width: 列宽，默认60（要放得下"合计"两个字）
       *   mode: 选择模式 'multi'多选(默认) / 'single'单选
       */
      function Checkbox(options) {
          this.options = this._extend({
              width: 60,
              mode: 'multi'
          }, options || {});
      }

      Checkbox.prototype = new MelUi.Table.PluginBase();
      Checkbox.prototype.constructor = Checkbox;

      /**
       * 初始化：记录选择模式、加列配置、监听事件改数据，不碰 DOM
       */
      Checkbox.prototype.init = function(table) {
          this.table = table;
          var self = this;

          // 记录选择模式到 dataStore（单选互斥、API保护用）
          table.dataStore.selectMode = this.options.mode;

          // 在列配置最前面插入选择列（带mode标记，供渲染器/表头判断）
          table.dataStore.columns.unshift({
              field: '_checkbox',
              title: '',
              width: this.options.width,
              renderer: 'checkbox',
              align: 'center',
              mode: this.options.mode
          });

          // 监听渲染完成后，给 tbody 加点击监听（只监听勾选框点击）
          table.eventBus.on('rendered', function() {
              self._bindClickEvent();
          });
      };

      /**
       * 绑定勾选框点击事件（此时 DOM 已就绪）
       */
      Checkbox.prototype._bindClickEvent = function() {
          var tbody = this.table.renderer.tbody;
          if (!tbody) return;

          var self = this;

          var handler = function(e) {
              var event = e || window.event;
              var target = event.target || event.srcElement;

              if (target.tagName !== 'INPUT') return;
              if (target.type !== 'checkbox' && target.type !== 'radio') return;

              var td = self._findParent(target, 'TD');
              if (!td) return;

              // 只处理本插件专属的 _checkbox 列；表格内其它列(input/radio/checkbox)点击一律忽略，互不干扰
              var field = td.getAttribute('data-field');
              if (field !== '_checkbox') return;

              var rowIndex = parseInt(td.getAttribute('data-row-index'));

              // setRowSelected 内部已处理单选互斥（选中新行自动清空其它行选中），多选只切换当前行
              self.table.dataStore.setRowSelected(rowIndex, target.checked);

              // 发事件，Renderer 收到后刷新勾选状态
              // 本事件是单行触发的（点击某一行的勾选框），因此带上 rowId / rowData / checked；
              // 全选、全不选、反选等批量操作由表格 API 发出，只有 selectedRows，不带单行参数。
              var ds = self.table.dataStore;
              var row = ds.getRow(rowIndex);
              self.table.eventBus.emit('selectChange', {
                  rowId: row ? row._rowId : '',
                  rowData: ds.getPlainRow(row),
                  checked: target.checked,
                  selectedRows: ds.getPlainRows(ds.getSelectedRows())
              });
          };

          if (tbody.addEventListener) {
              tbody.addEventListener('click', handler);
          } else if (tbody.attachEvent) {
              tbody.attachEvent('onclick', handler);
          }
      };

      Checkbox.prototype._findParent = function(node, tagName) {
          while (node && node.tagName !== tagName) {
              node = node.parentNode;
          }
          return node;
      };

      Checkbox.prototype._extend = function(target) {
          var sources = Array.prototype.slice.call(arguments, 1);
          for (var i = 0; i < sources.length; i++) {
              for (var key in sources[i]) {
                  if (sources[i].hasOwnProperty(key)) {
                      target[key] = sources[i][key];
                  }
              }
          }
          return target;
      };

      MelUi.Table = MelUi.Table || {};
      MelUi.Table.plugins = MelUi.Table.plugins || {};
      MelUi.Table.plugins.Checkbox = Checkbox;

  })(window.MelUi = window.MelUi || {});

  /**
   * MelUi Table 表格组件 - 状态列插件
   * 在表格最后插入一列状态标记（新增/修改/已保存）
   * 兼容性：IE9 / IE10 / IE11 / Edge
   * @Version：v1.2.0
   * @Date：2026-10-10
   * @Pubdate：2026-11-03
   */

   (function(MelUi) {

      /**
       * StateColumn 状态列插件
       * @param {Object} options 配置
       *   width: 列宽，默认60
       *   newText: 新增标记文字，默认 '新'
       *   unsaveText: 修改标记文字，默认 '改'
       *   savedText: 已保存标记文字，默认 ''
       *   columnPosition: 状态列显示位置(可选)。'behind'=状态列在所有数据列的最后面(默认)；'front'=状态列在checkbox/序号列之前(无这两列时在数据第1列前)
       */
      function StateColumn(options) {
          this.options = this._extend({
              width: 60,
              newText: '新',
              unsaveText: '改',
              savedText: '',
              columnPosition: 'behind'
          }, options || {});
      }

      StateColumn.prototype = new MelUi.Table.PluginBase();
      StateColumn.prototype.constructor = StateColumn;

      /**
       * 初始化
       */
      StateColumn.prototype.init = function(table) {
          this.table = table;

          var stateCol = {
              field: '_state',
              title: '状态',
              width: this.options.width,
              renderer: 'text',
              align: 'center'
          };

          // columnPosition: 'front'=插到列配置最前面(checkbox/序号列之前，若无这两列则数据第1列前)；'behind'=追加到列配置最后面(默认)
          if (this.options.columnPosition === 'front') {
              table.dataStore.columns.unshift(stateCol);
          } else {
              table.dataStore.columns.push(stateCol);
          }

          // 初始化所有行的状态字段
          var rows = table.dataStore.rows;
          for (var i = 0; i < rows.length; i++) {
              rows[i]._state = this._getStatusText(rows[i]._status);
          }

          // 监听单元格变化，更新状态
          var self = this;
          table.eventBus.on('cellChange', function(data) {
              var row = table.dataStore.getRow(data.rowIndex);
              if (row) {
                  row._state = self._getStatusText(row._status);
                  table.renderer.renderCell(data.rowIndex, '_state');
              }
          });

          // 监听新增行
          table.eventBus.on('rowAdd', function(data) {
              data.rowData._state = self._getStatusText(data.rowData._status);
          });
      };

      /**
       * 根据状态码获取显示文字
       * @param {String} status 状态码：'i' / 'u' / 's'
       * @return {String}
       */
      StateColumn.prototype._getStatusText = function(status) {
          if (status === 'i') return this.options.newText;
          if (status === 'u') return this.options.unsaveText;
          return this.options.savedText;
      };

      /**
       * 简单对象合并
       */
      StateColumn.prototype._extend = function(target) {
          var sources = Array.prototype.slice.call(arguments, 1);
          for (var i = 0; i < sources.length; i++) {
              for (var key in sources[i]) {
                  if (sources[i].hasOwnProperty(key)) {
                      target[key] = sources[i][key];
                  }
              }
          }
          return target;
      };

      MelUi.Table = MelUi.Table || {};
      MelUi.Table.plugins = MelUi.Table.plugins || {};
      MelUi.Table.plugins.StateColumn = StateColumn;

  })(window.MelUi = window.MelUi || {});

  /**
   * MelUi Table 表格组件 - 排序插件
   * 只负责修改数据模型的排序状态，DOM 渲染由 Renderer 统一处理
   * 兼容性：IE9 / IE10 / IE11 / Edge
   * @Version：v1.1.2
   * @Date：2026-10-10
   * @Pubdate：2026-11-11 18:39:02
   */

   (function(MelUi) {

      /**
       * Sort 排序插件
       * @param {Object} options 配置
       *   defaultField: 默认排序列字段名
       *   defaultOrder: 默认排序方向 'asc' / 'desc'
       *   sortCurrentPageOnly: 是否仅对当前页排序(可选)，默认true。
       *     默认 true 让本地分页与远程分页口径统一：都是"只排当前这一页"，不会出现排序后数据跑到其它页。
       *     true：只对当前页切片区间排序并回填数据源该区间，其他页数据顺序不变。
       *     false：对整个数据源排序后重新分页切片（旧行为，需要"全表排序"时才显式传 false）。
       */
      function Sort(options) {
          this.options = this._extend({
              defaultField: '',
              defaultOrder: 'asc',
              sortCurrentPageOnly: true
          }, options || {});
      }

      Sort.prototype = new MelUi.Table.PluginBase();
      Sort.prototype.constructor = Sort;

      /**
       * 初始化：只监听事件、改数据，不碰 DOM
       */
      Sort.prototype.init = function(table) {
          this.table = table;
          var self = this;

          // 供 Renderer 判断“表头是否要显示可排序光标”：只有启用了 Sort 插件才有排序能力，
          // 未启用时表头一律保持普通光标，避免光标 pointer 但点了没反应。
          if (table.renderer) {
              table.renderer.sortEnabled = true;
          }

          // 监听表头点击 → 改排序状态 → 发事件让 Renderer 重绘
          table.eventBus.on('headerClick', function(data) {
              var field = data.field;
              if (!field || field.charAt(0) === '_') return;

              // 列级排序开关：列配置 sortable:false 时该列点击表头不排序（不写该项默认可排序）
              var col = self._findColumn(field);
              if (col && col.sortable === false) return;

              // 切换排序方向
              if (table.dataStore.sortField === field) {
                  table.dataStore.sortOrder = table.dataStore.sortOrder === 'asc' ? 'desc' : 'asc';
              } else {
                  table.dataStore.sortField = field;
                  table.dataStore.sortOrder = 'asc';
              }

              // sortCurrentPageOnly 默认 true：只排当前页（远程分页 rows 本身就是当前页，口径一致）
              var onlyCurrentPage = self.options.sortCurrentPageOnly && !table.dataStore.remotePaging;

              // 执行排序（改数据）
              table.dataStore.sort(field, table.dataStore.sortOrder, onlyCurrentPage);

              // 发事件，Renderer 收到后重绘表头箭头 + 表身
              table.eventBus.emit('sortChange', {
                  field: field,
                  order: table.dataStore.sortOrder
              });
          });

          // 默认排序
          if (this.options.defaultField) {
              var onlyCurrentPage = this.options.sortCurrentPageOnly && !table.dataStore.remotePaging;
              table.dataStore.sort(this.options.defaultField, this.options.defaultOrder, onlyCurrentPage);
              table.eventBus.emit('sortChange', {
                  field: this.options.defaultField,
                  order: this.options.defaultOrder
              });
          }
      };

      /**
       * 按 field 取列配置（列级判断用）
       * @param {String} field 字段名
       * @return {Object|null}
       */
      Sort.prototype._findColumn = function(field) {
          var columns = (this.table && this.table.dataStore && this.table.dataStore.columns) || [];
          for (var i = 0; i < columns.length; i++) {
              if (columns[i] && columns[i].field === field) return columns[i];
          }
          return null;
      };

      Sort.prototype._extend = function(target) {
          var sources = Array.prototype.slice.call(arguments, 1);
          for (var i = 0; i < sources.length; i++) {
              for (var key in sources[i]) {
                  if (sources[i].hasOwnProperty(key)) {
                      target[key] = sources[i][key];
                  }
              }
          }
          return target;
      };

      MelUi.Table = MelUi.Table || {};
      MelUi.Table.plugins = MelUi.Table.plugins || {};
      MelUi.Table.plugins.Sort = Sort;

  })(window.MelUi = window.MelUi || {});

  /**
   * MelUi Table 表格组件 - 分页插件
   * 底部分页栏，支持自定义位置和对齐方式
   * 样式统一放在 index.css（.mel-pagination 系列），本插件不再写内联样式
   * 兼容性：IE9 / IE10 / IE11 / Edge
   * @Version：v1.7.1
   * @Date：2026-10-10
   * @Pubdate：2026-11-04
   */

   (function(MelUi) {

      /**
       * Pagination 分页插件
       * @param {Object} options 配置
       *   pageSize: 每页条数，默认10
       *   pageMode: 分页模式 'list' 数字列表 / 'select' 下拉选择，默认'list'
       *   pageListSize: 数字列表模式显示几个页码，默认5
       *   position: 分页栏位置 'bottom'=表格下方 / 'top'=表格上方 / 'fixed'=固定页面底部，默认'bottom'
       *   align: 分页内容对齐 'left'=居左 / 'center'=居中 / 'right'=居右，默认'right'
       *   showQuickJumper: 是否显示页码快速跳转下拉(可选)，默认true。true显示"跳至__页"下拉，可选中某页直接跳转
       *   showSizeChanger: 是否显示每页条数切换下拉(可选)，默认true。true显示"每页__条"下拉，可选候选列表中的条数
       */
      function Pagination(options) {
          this.options = this._extend({
              pageSize: 10,
              pageMode: 'list',
              pageListSize: 5,
              position: 'bottom',
              align: 'right',
              showQuickJumper: true,
              showSizeChanger: true
          }, options || {});
      }

      Pagination.prototype = new MelUi.Table.PluginBase();
      Pagination.prototype.constructor = Pagination;

      /**
       * 初始化
       */
      Pagination.prototype.init = function(table) {
          this.table = table;
          var self = this;

          // 把分页位置回填到表格options，供renderer _applyLayout判断是否扣除分页高度
          // position !== 'fixed' 时分页在普通文档流，需要预留分页位置；fixed脱离文档流不需要预留
          table.options._paginationPos = this.options.position || 'bottom';

          table.dataStore.setPageSize(this.options.pageSize);

          // 分页插件用默认 pageSize 覆盖后，需再触发一次降级对齐：
          // remotePaging=true 且 enableRemotePagingFallback=true 且后端 total 不可信时，
          // 让 pageSize 对齐为当前数据长度，保证初始化铺满一页；用户手动切换下拉后以用户选择为准。
          if (table.dataStore._alignFallbackPageSize) {
              table.dataStore._alignFallbackPageSize();
          }

          table.eventBus.on('rendered', function() {
              self._renderBar();
          });

          table.eventBus.on('rowAdd', function() {
              self._updateTotal();
          });
          table.eventBus.on('rowDelete', function() {
              self._updateTotal();
          });
      };

      /**
       * 获取每页条数下拉候选列表
       * 固定候选值，若当前 pageSize 不在候选内则追加进去（并保持升序），确保下拉默认选中当前 pageSize
       * @param {Number} currentSize 当前每页条数
       * @return {Array}
       */
      Pagination.prototype._getPageSizeOptions = function(currentSize) {
          var defaults = [5, 10, 15, 20, 30, 40, 50, 60, 70, 80, 100, 150, 200, 300, 400, 500, 1000, 2000, 5000];
          var options = [];
          var hasCurrent = false;

          for (var i = 0; i < defaults.length; i++) {
              options.push(defaults[i]);
              if (defaults[i] === currentSize) {
                  hasCurrent = true;
              }
          }

          // 当前 pageSize 不在候选列表内时，追加并升序排列
          if (!hasCurrent && currentSize && currentSize > 0) {
              options.push(currentSize);
              options.sort(function(a, b) {
                  return a - b;
              });
          }

          return options;
      };

      /**
       * 渲染分页栏
       */
      Pagination.prototype._renderBar = function() {
          var ds = this.table.dataStore;
          // 总记录数取值（统一由 DataStore 矫正，保证与总页数、每页条数下拉口径一致）：
          //   - remotePaging=true：后端 total>0 且 >= 返回列表长度 → 采用后端 total；
          //     后端 total=0 或 < 返回列表长度（数据自相矛盾）→ 降级采用本次返回实际行数 rows.length。
          //   - remotePaging=false：取本地数据行数 rows.length。
          var total = ds.getEffectiveTotal();
          if (isNaN(total)) total = 0;
          var totalPages = ds.getTotalPages();
          var curpage = ds.currentPage;

          if (this.barDom && this.barDom.parentNode) {
              this.barDom.parentNode.removeChild(this.barDom);
          }

          // 位置class：fixed脱离文档流
          var posCls = '';
          if (this.options.position === 'fixed') {
              posCls = ' mel-pagination-fixed';
          }

          // 对齐class
          var alignMap = {left: 'left', center: 'center', right: 'right'};
          var alignCls = ' mel-pagination-align-' + (alignMap[this.options.align] || 'right');

          var html = '<div class="mel-pagination' + posCls + alignCls + '">';
          html += '<span class="mel-pagination-total">共 ' + total + ' 条</span>';

          if (this.options.pageMode === 'select') {
              html += '<select class="mel-page-select">';
              for (var i = 1; i <= totalPages; i++) {
                  html += '<option value="' + i + '"' + (i === curpage ? ' selected' : '') + '>第 ' + i + ' 页</option>';
              }
              html += '</select>';
          } else {
              // 翻页按钮禁用规则：
              //   - 总页数 <=0（如 remotePaging 且 total=0）时，四个翻页按钮全部禁用
              //   - 首页/上一页：curpage<=1 时禁用
              //   - 下一页/尾页：curpage>=totalPages 时禁用
              var disableAll = (totalPages <= 0);
              var disablePrev = disableAll || (curpage <= 1);
              var disableNext = disableAll || (curpage >= totalPages);

              var disabledAttr = function(isDisabled) {
                  return isDisabled ? ' disabled' : '';
              };

              html += '<button type="button" class="mel-page-btn" data-action="first"' + disabledAttr(disablePrev) + '>首页</button>';
              html += '<button type="button" class="mel-page-btn" data-action="prev"' + disabledAttr(disablePrev) + '>上一页</button>';

              if (totalPages > 0) {
                  var start = Math.max(1, curpage - Math.floor(this.options.pageListSize / 2));
                  var end = Math.min(totalPages, start + this.options.pageListSize - 1);
                  start = Math.max(1, end - this.options.pageListSize + 1);

                  for (var i = start; i <= end; i++) {
                      var activeCls = i === curpage ? ' active' : '';
                      html += '<button type="button" class="mel-page-num' + activeCls + '" data-page="' + i + '">' + i + '</button>';
                  }
              }

              html += '<button type="button" class="mel-page-btn" data-action="next"' + disabledAttr(disableNext) + '>下一页</button>';
              html += '<button type="button" class="mel-page-btn" data-action="last"' + disabledAttr(disableNext) + '>尾页</button>';
          }

          // 每页条数切换下拉（showSizeChanger）
          if (this.options.showSizeChanger) {
              // 选中项匹配值（统一走 DataStore 矫正）：
              //   - remotePaging=true 且 total 可信 → 对齐配置的 pageSize；
              //   - remotePaging=true 且 total 降级（=0 或 < 返回列表长度）→ 对齐返回列表长度 rows.length，
              //     若该值不在候选列表则自动追加进去，且此时强制单页（下拉只有这一页可选）。
              //   - remotePaging=false → 对齐配置的 pageSize（pageSize 不在候选时同样自动追加，见 _getPageSizeOptions）。
              var sizeMatch = ds.getEffectivePageSize();
              var sizeOptions = this._getPageSizeOptions(sizeMatch);
              html += '<span class="mel-pagination-size">每页';
              html += '<select class="mel-page-size-select">';
              for (var s = 0; s < sizeOptions.length; s++) {
                  var sizeVal = sizeOptions[s];
                  html += '<option value="' + sizeVal + '"' + (sizeVal === sizeMatch ? ' selected' : '') + '>' + sizeVal + ' 条</option>';
              }
              html += '</select>';
              html += '</span>';
          }

          // 页码快速跳转下拉（showQuickJumper）
          if (this.options.showQuickJumper) {
              html += '<span class="mel-pagination-jumper">跳至';
              html += '<select class="mel-page-jumper-select">';
              if (totalPages > 0) {
                  for (var j = 1; j <= totalPages; j++) {
                      html += '<option value="' + j + '"' + (j === curpage ? ' selected' : '') + '>第 ' + j + ' 页</option>';
                  }
              } else {
                  html += '<option value="1">第 1 页</option>';
              }
              html += '</select>';
              html += '</span>';
          }

          html += '</div>';

          var tempDiv = document.createElement('div');
          tempDiv.innerHTML = html;
          this.barDom = tempDiv.firstChild;

          // 根据 position 决定插入位置
          if (this.options.position === 'top') {
              this.table.renderer.el.insertBefore(this.barDom, this.table.renderer.el.firstChild);
          } else {
              this.table.renderer.el.appendChild(this.barDom);
          }

          this._bindEvents();
      };

      /**
       * 绑定分页事件
       */
      Pagination.prototype._bindEvents = function() {
          var self = this;

          this.barDom.onclick = function(e) {
              var event = e || window.event;
              var target = event.target || event.srcElement;

              if (target.getAttribute && target.getAttribute('data-page')) {
                  var page = parseInt(target.getAttribute('data-page'));
                  self.goToPage(page);
                  return;
              }

              if (target.getAttribute && target.getAttribute('data-action')) {
                  var action = target.getAttribute('data-action');
                  var totalPages = self.table.dataStore.getTotalPages();
                  var curpage = self.table.dataStore.currentPage;

                  if (action === 'first') self.goToPage(1);
                  if (action === 'prev') self.goToPage(curpage - 1);
                  if (action === 'next') self.goToPage(curpage + 1);
                  if (action === 'last') self.goToPage(totalPages);
              }
          };

          var select = this.barDom.querySelector('.mel-page-select');
          if (select) {
              select.onchange = function() {
                  self.goToPage(parseInt(this.value));
              };
          }

          // 每页条数切换下拉（showSizeChanger）：改 pageSize，重置页码到第1页，触发 pageChange 让外部/本地重新分页
          var sizeSelect = this.barDom.querySelector('.mel-page-size-select');
          if (sizeSelect) {
              sizeSelect.onchange = function() {
                  var newSize = parseInt(this.value);
                  var ds = self.table.dataStore;
                  ds.setPageSize(newSize);
                  self.table.eventBus.emit('pageChange', {
                      curpage: ds.currentPage,
                      pagesize: newSize
                  });
                  self._renderBar();
              };
          }

          // 页码快速跳转下拉（showQuickJumper）：直接跳转到选中页
          var jumperSelect = this.barDom.querySelector('.mel-page-jumper-select');
          if (jumperSelect) {
              jumperSelect.onchange = function() {
                  self.goToPage(parseInt(this.value));
              };
          }
      };

      /**
       * 跳转到指定页
       * 边界防护：
       *   - 总页数 <=0（如 remotePaging 且 total=0）时，直接返回，不允许切换页码，避免非法页码导致切片/序号负数；
       *   - 页码越界时 clamp 到合法范围。
       */
      Pagination.prototype.goToPage = function(page) {
          var ds = this.table.dataStore;
          var totalPages = ds.getTotalPages();

          // total=0 无数据可翻页：直接拒绝，不触发分页事件
          if (totalPages <= 0) {
              return;
          }

          if (page < 1) page = 1;
          if (page > totalPages) page = totalPages;

          // 切换页码：清空当前页插队集合(addRowMode='currentPage'新增行标记)，新增行回归普通分页
          ds.clearTempAppend();

          ds.currentPage = page;

          this._renderBar();

          this.table.eventBus.emit('pageChange', {
              curpage: page,
              pagesize: this.options.pageSize
          });
      };

      /**
       * 更新总记录数
       * 远程分页(remotePaging=true)：total 由外部传入控制，新增/删除行不改变总条数，不重算；
       * 本地分页：重算 rows.length，并修正越界页码。
       */
      Pagination.prototype._updateTotal = function() {
          var ds = this.table.dataStore;
          if (ds.remotePaging) {
              this._renderBar();
              return;
          }
          var totalPages = ds.getTotalPages();
          if (ds.currentPage > totalPages) {
              ds.currentPage = totalPages;
          }
          this._renderBar();
      };

      /**
       * 简单对象合并
       */
      Pagination.prototype._extend = function(target) {
          var sources = Array.prototype.slice.call(arguments, 1);
          for (var i = 0; i < sources.length; i++) {
              for (var key in sources[i]) {
                  if (sources[i].hasOwnProperty(key)) {
                      target[key] = sources[i][key];
                  }
              }
          }
          return target;
      };

      MelUi.Table = MelUi.Table || {};
      MelUi.Table.plugins = MelUi.Table.plugins || {};
      MelUi.Table.plugins.Pagination = Pagination;

  })(window.MelUi = window.MelUi || {});

  /**
   * MelUi Table 表格组件 - 合计行插件
   * 只负责计算合计数据，DOM 渲染由 Renderer 统一处理
   * 兼容性：IE9 / IE10 / IE11 / Edge
   * @Version：v1.1.1
   * @Date：2026-10-10
   * @Pubdate：2026-11-12 17:59:30
   */

   (function(MelUi) {

      /**
       * Summary 合计行插件
       * @param {Object} options 配置
       *   columns: 需要合计的字段名数组，如 ['mj', 'scjj']
       *   title: 合计行标题，默认 '合计'
       *   titleColumn: 标题放在第几列（索引），默认0
       *   scope: 合计统计范围，默认 'currentPage'
       *          'currentPage' —— 无论本地分页还是远程分页，只统计当前页可见行（含本页新增草稿行）
       *          'all'         —— 统计全部数据：
       *                           本地分页：前端对全量数据源自动聚合；
       *                           远程分页：前端拿不到全量数据，不自动计算，只渲染 externalData，未配置则显示 "—"
       *   externalData: 外部合计对象，仅 scope='all' 且远程分页时生效，key 与 columns 字段一一对应；scope='currentPage' 时忽略
       *   fixedFooter: 是否把合计行渲染到纵向固定表尾，默认 true。
       *          true  —— 合计行渲染到独立固定层，贴在表格可视区底部，垂直滚动不动、横向滚动跟随表身（默认）
       *          false —— 旧行为：合计行是表身末尾的普通行，跟随垂直滚动
       *          仅对单条全局合计行生效；可用高度不足时渲染层会自动降级回表身末尾并 warn
       */
      function Summary(options) {
          this.options = this._extend({
              columns: [],
              title: '合计',
              titleColumn: 0,
              scope: 'currentPage',
              externalData: {},
              fixedFooter: true
          }, options || {});
      }

      Summary.prototype = new MelUi.Table.PluginBase();
      Summary.prototype.constructor = Summary;

      /**
       * 初始化：只监听事件、算数据，不碰 DOM
       */
      Summary.prototype.init = function(table) {
          this.table = table;
          this._warned = false;
          var self = this;

          // 监听 Renderer 请求合计数据（每次重绘表身后触发）
          table.eventBus.on('summaryRequest', function() {
              self._emitSums(self._calcSums());
          });

          // 单元格变化时重新计算
          table.eventBus.on('cellChange', function() {
              self._emitSums(self._calcSums());
          });
      };

      /**
       * 发出合计数据
       * 渲染层只认载荷里的 fixed 标记决定渲染目标（表身末尾 / 固定表尾），
       * 这样插件不需要去读 renderer 内部结构，耦合点只有这一个布尔值
       * @param {Object} sums 合计数据
       */
      Summary.prototype._emitSums = function(sums) {
          this.table.eventBus.emit('summaryChange', {
              sums: sums,
              fixed: this.options.fixedFooter === true
          });
      };

      /**
       * 计算各列合计值
       * @return {Object} {data, title, titleColumn, blank}
       */
      Summary.prototype._calcSums = function() {
          var opts = this.options;
          var ds = this.table.dataStore;
          var isAll = String(opts.scope).toLowerCase() === 'all';

          // 默认 currentPage：本地 / 远程一律只统计当前页可见行，externalData 不参与
          if (!isAll) {
              return this._build(this._sumRows(this._getPageRows()), false);
          }

          // scope = 'all' + 远程分页：前端无全量数据，只渲染外部传入的合计
          if (ds.remotePaging) {
              if (this._hasExternalData()) {
                  return this._build(this._pickExternal(), false);
              }
              // 未配置 externalData：控制台告警 + 合计行显示 "—"（让使用者一眼看出没配/配错）
              this._warnMissingExternal();
              return this._build(this._dashSums(), true);
          }

          // scope = 'all' + 本地分页：对全量数据源聚合
          return this._build(this._sumRows(ds.rows || []), false);
      };

      /**
       * 取当前页可见行：dataStore.getVisibleRows 已处理本地切片 / 远程 / 兜底降级 / 新增草稿行
       */
      Summary.prototype._getPageRows = function() {
          var ds = this.table.dataStore;
          if (typeof ds.getVisibleRows === 'function') {
              return ds.getVisibleRows() || [];
          }
          return ds.rows || [];
      };

      /**
       * 按行数组聚合各列合计
       * @return {Object} {字段: 合计值}
       */
      Summary.prototype._sumRows = function(rows) {
          var sums = {};
          var columns = this.options.columns;

          for (var i = 0; i < columns.length; i++) {
              var field = columns[i];
              sums[field] = 0;

              for (var j = 0; j < rows.length; j++) {
                  var val = parseFloat(rows[j][field]);
                  if (!isNaN(val)) {
                      sums[field] += val;
                  }
              }
          }

          return sums;
      };

      /**
       * 组装给 Renderer 的合计结构
       * @param {Object} sums 各列合计值
       * @param {Boolean} blank 是否无数据可算（true 时合计单元格渲染为占位符 "—"）
       */
      Summary.prototype._build = function(sums, blank) {
          return {
              data: sums,
              title: this.options.title,
              titleColumn: this.options.titleColumn,
              blank: !!blank
          };
      };

      /**
       * 合计行整行显示 "—"（远程分页 scope='all' 但没给 externalData）
       */
      Summary.prototype._dashSums = function() {
          var sums = {};
          var columns = this.options.columns;

          for (var i = 0; i < columns.length; i++) {
              sums[columns[i]] = '—';
          }

          return sums;
      };

      /**
       * 是否配置了有效的外部合计数据（对象且至少一个合计字段有值）
       */
      Summary.prototype._hasExternalData = function() {
          var ext = this.options.externalData;
          if (!ext || typeof ext !== 'object') return false;

          var columns = this.options.columns;
          for (var i = 0; i < columns.length; i++) {
              var v = ext[columns[i]];
              if (v !== undefined && v !== null && v !== '') return true;
          }
          return false;
      };

      /**
       * 取外部合计值，统一转成数字，缺失字段按 0（避免出现 NaN / 字符串 toFixed 报错）
       */
      Summary.prototype._pickExternal = function() {
          var ext = this.options.externalData || {};
          var sums = {};
          var columns = this.options.columns;

          for (var i = 0; i < columns.length; i++) {
              var field = columns[i];
              var num = parseFloat(ext[field]);
              sums[field] = isNaN(num) ? 0 : num;
          }
          return sums;
      };

      /**
       * 远程分页 + scope='all' 未配置 externalData：只告警一次
       */
      Summary.prototype._warnMissingExternal = function() {
          if (this._warned) return;
          this._warned = true;

          if (window.console && window.console.warn) {
              window.console.warn(
                  '[MelUi Table / Summary] 远程分页模式下前端无法计算全量合计。'
                  + '如需展示全部数据总合计，请配置 externalData（后端返回的合计对象）；'
                  + '如需统计当前页合计，请把 scope 改为 "currentPage"。合计行已显示为 "—"。'
              );
          }
      };

      Summary.prototype._extend = function(target) {
          var sources = Array.prototype.slice.call(arguments, 1);
          for (var i = 0; i < sources.length; i++) {
              for (var key in sources[i]) {
                  if (sources[i].hasOwnProperty(key)) {
                      target[key] = sources[i][key];
                  }
              }
          }
          return target;
      };

      MelUi.Table = MelUi.Table || {};
      MelUi.Table.plugins = MelUi.Table.plugins || {};
      MelUi.Table.plugins.Summary = Summary;

  })(window.MelUi = window.MelUi || {});

  /**
   * MelUi Table 表格组件 - 导出插件
   * 支持导出 Excel（.xls / .xlsx）与 CSV
   * 兼容性：IE9 / IE10 / IE11 / Edge
   * @Version：v1.3.0
   * @Date：2026-10-10
   * @Pubdate：2026-11-11 12:16:46
   */

   (function(MelUi) {

      // ==================== CRC32（xlsx 的 ZIP 容器用） ====================

      var _crcTable = null;

      /**
       * 构建 CRC32 查表（首次调用生成，之后复用）
       */
      function getCrcTable() {
          if (_crcTable) return _crcTable;
          var table = [];
          for (var n = 0; n < 256; n++) {
              var c = n;
              for (var k = 0; k < 8; k++) {
                  c = (c & 1) ? (0xEDB88320 ^ (c >>> 1)) : (c >>> 1);
              }
              table[n] = c >>> 0;
          }
          _crcTable = table;
          return table;
      }

      /**
       * 计算字节数组的 CRC32
       * @param {Uint8Array} bytes 数据
       * @return {Number} CRC32 值
       */
      function crc32(bytes) {
          var table = getCrcTable();
          var crc = 0xFFFFFFFF;
          for (var i = 0; i < bytes.length; i++) {
              crc = (crc >>> 8) ^ table[(crc ^ bytes[i]) & 0xFF];
          }
          return (crc ^ 0xFFFFFFFF) >>> 0;
      }

      // ==================== 字节工具 ====================

      /**
       * 字符串 → UTF-8 字节数组（不依赖 TextEncoder，IE10 可用）
       * @param {String} str 文本
       * @return {Uint8Array}
       */
      function utf8Bytes(str) {
          var text = String(str == null ? '' : str);
          var bytes = [];
          for (var i = 0; i < text.length; i++) {
              var c = text.charCodeAt(i);
              if (c < 0x80) {
                  bytes.push(c);
              } else if (c < 0x800) {
                  bytes.push(0xC0 | (c >> 6), 0x80 | (c & 0x3F));
              } else if (c >= 0xD800 && c <= 0xDBFF && i + 1 < text.length) {
                  // 代理对（emoji 等）
                  var c2 = text.charCodeAt(++i);
                  var cp = 0x10000 + ((c - 0xD800) << 10) + (c2 - 0xDC00);
                  bytes.push(0xF0 | (cp >> 18), 0x80 | ((cp >> 12) & 0x3F), 0x80 | ((cp >> 6) & 0x3F), 0x80 | (cp & 0x3F));
              } else {
                  bytes.push(0xE0 | (c >> 12), 0x80 | ((c >> 6) & 0x3F), 0x80 | (c & 0x3F));
              }
          }
          return new Uint8Array(bytes);
      }

      /**
       * 小端 16 位字节
       */
      function u16(n) {
          return new Uint8Array([n & 0xFF, (n >>> 8) & 0xFF]);
      }

      /**
       * 小端 32 位字节
       */
      function u32(n) {
          return new Uint8Array([n & 0xFF, (n >>> 8) & 0xFF, (n >>> 16) & 0xFF, (n >>> 24) & 0xFF]);
      }

      /**
       * 拼接多段字节
       */
      function concatBytes(parts) {
          var total = 0;
          for (var i = 0; i < parts.length; i++) total += parts[i].length;
          var out = new Uint8Array(total);
          var offset = 0;
          for (var j = 0; j < parts.length; j++) {
              out.set(parts[j], offset);
              offset += parts[j].length;
          }
          return out;
      }

      // ==================== 插件 ====================

      /**
       * Export 导出插件
       * @param {Object} options 配置
       *   filename: 文件名（不含扩展名），默认 '导出数据'
       *   format: 导出格式，'xlsx'（默认，真 Excel 2007+）/ 'xls'（HTML 伪装 Excel，兼容 IE9）/ 'csv'（纯文本）
       *   csvDelimiter: 仅 format='csv' 生效，单元格分隔符，默认 '\t'（制表符，Excel 双击即按列展开）；
       *                 给后端使用(导入数据时)可改成 ','（Excel 里整行显示为一条，便于当纯文本行解析）
       *   includeInnerColumns: 是否导出内部列（field 以 _ 开头的序号 / 状态 / 选择列），默认 false
       *   includeHiddenColumns: 是否导出隐藏列（列配置 visible:false 的列），默认 false
       * 说明：
       *   includeInnerColumns 管"内部列"，includeHiddenColumns 管"业务隐藏列"，两者互不相关；
       *   扩展名由 format 决定；CSV 内部固定 UTF-16LE(FF FE) 编码，不对外暴露开关。
       */
      function Export(options) {
          this.options = this._extend({
              filename: '导出数据',
              format: 'xlsx',
              csvDelimiter: '\t',
              includeInnerColumns: false,
              includeHiddenColumns: false
          }, options || {});
      }

      Export.prototype = new MelUi.Table.PluginBase();
      Export.prototype.constructor = Export;

      /**
       * 初始化
       */
      Export.prototype.init = function(table) {
          this.table = table;
      };

      /**
       * 执行导出
       * @param {String} formatOverride 可选。临时指定格式 'xls' / 'xlsx' / 'csv'，不传则用 options.format
       */
      Export.prototype.export = function(formatOverride) {
          var format = String(formatOverride || this.options.format || 'xlsx').toLowerCase();
          if (format !== 'csv' && format !== 'xlsx') format = 'xls';

          // xlsx 要二进制 Blob（ZIP），csv 要二进制 Blob（UTF-16 字节）；
          // IE9 完全没有 Blob、IE10 的 Blob 不吃二进制片段，两者都得降级成 xls（HTML，中文与分列都正常）
          if (format !== 'xls' && !this._canBinaryBlob()) {
              var tip = format === 'csv' ? '.csv' : '.xlsx';
              var ok = window.confirm('您当前是老掉牙的IE9，不能导出' + tip + '，系统将自动降级导出.xls，确认要导出吗？');
              if (!ok) return;
              format = 'xls';
          }

          var columns = this._getExportColumns();
          var rows = this.table.dataStore.rows || [];

          if (format === 'csv') {
              this._exportCsv(columns, rows);
          } else if (format === 'xlsx') {
              this._exportXlsx(columns, rows);
          } else {
              this._exportXls(columns, rows);
          }
      };

      /**
       * 当前环境是否有 Blob（IE9 没有，只能走 iframe + SaveAs 文本兜底）
       */
      Export.prototype._canBlob = function() {
          return !!(window.Blob && window.URL && window.URL.createObjectURL);
      };

      /**
       * 当前环境的 Blob 是否支持「二进制片段」（Uint8Array 作为 parts）
       * IE10 的 Blob 只支持字符串片段，塞 Uint8Array 进去会被吞掉/报错，
       * xlsx（ZIP 二进制）就是靠它，所以必须单独探一次；探不到就降级 xls。
       */
      Export.prototype._canBinaryBlob = function() {
          if (!this._canBlob()) return false;
          try {
              var probe = new Blob([new Uint8Array([0xE7, 0xBC, 0x96])]);
              return probe.size === 3;
          } catch (e) {
              return false;
          }
      };

      /**
       * 取需要导出的列
       * 按两个开关过滤：
       *   includeInnerColumns=false  → 跳过 field 以 _ 开头的内部列（序号 / 状态 / 勾选等）
       *   includeHiddenColumns=false → 跳过 visible:false 的隐藏列
       * @return {Array}
       */
      Export.prototype._getExportColumns = function() {
          var columns = this.table.dataStore.columns || [];
          var out = [];

          for (var i = 0; i < columns.length; i++) {
              var col = columns[i];
              if (!col) continue;

              if (!this.options.includeInnerColumns && col.field && col.field.charAt(0) === '_') continue;
              if (!this.options.includeHiddenColumns && col.visible === false) continue;

              out.push(col);
          }
          return out;
      };

      /**
       * 取单元格导出值：先取值，再走列 formatter，最后转字符串
       */
      Export.prototype._getCellValue = function(row, col) {
          var value = row[col.field];
          if (value === undefined || value === null) value = '';

          if (typeof col.formatter === 'function') {
              value = col.formatter(value, row);
          }
          if (value === undefined || value === null) value = '';
          return String(value);
      };

      // ==================== xls（HTML 伪装，IE9 也能用） ====================

      /**
       * 导出 Excel（.xls，HTML 伪装表格；Excel 打开可能提示"格式与扩展名不一致"）
       */
      Export.prototype._exportXls = function(columns, rows) {
          var html = '<html xmlns:x="urn:schemas-microsoft-com:office:excel">';
          html += '<head><meta charset="UTF-8"></head>';
          html += '<body>';
          html += '<table border="1">';

          // 表头
          html += '<tr>';
          for (var i = 0; i < columns.length; i++) {
              html += '<th>' + this._escapeHtml(columns[i].title || '') + '</th>';
          }
          html += '</tr>';

          // 数据行
          for (var r = 0; r < rows.length; r++) {
              html += '<tr>';
              for (var c = 0; c < columns.length; c++) {
                  html += '<td>' + this._escapeHtml(this._getCellValue(rows[r], columns[c])) + '</td>';
              }
              html += '</tr>';
          }

          html += '</table>';
          html += '</body></html>';

          if (this._canBlob()) {
              this._save(new Blob([html], {type: 'application/vnd.ms-excel;charset=UTF-8'}), this.options.filename + '.xls');
          } else {
              // IE9：没有 Blob，直接把 HTML 文本交给 iframe 兜底
              this._save(null, this.options.filename + '.xls', html);
          }
      };

      // ==================== xlsx（真 OOXML，纯 JS 手写 ZIP） ====================

      /**
       * 导出真 xlsx（Excel 2007+ 标准格式，打开无格式警告）
       * 结构：ZIP 容器 + 5 个 XML 部件，store（不压缩）方式写入
       */
      Export.prototype._exportXlsx = function(columns, rows) {
          var sheetXml = this._buildSheetXml(columns, rows);

          var contentTypes = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
              + '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types">'
              + '<Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/>'
              + '<Default Extension="xml" ContentType="application/xml"/>'
              + '<Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>'
              + '<Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>'
              + '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>'
              + '</Types>';

          var rootRels = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
              + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
              + '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/>'
              + '</Relationships>';

          var workbook = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
              + '<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"'
              + ' xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">'
              + '<sheets><sheet name="Sheet1" sheetId="1" r:id="rId1"/></sheets>'
              + '</workbook>';

          var workbookRels = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
              + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'
              + '<Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet1.xml"/>'
              + '<Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/>'
              + '</Relationships>';

          var zip = this._zip([
              {'name': '[Content_Types].xml', 'text': contentTypes},
              {'name': '_rels/.rels', 'text': rootRels},
              {'name': 'xl/workbook.xml', 'text': workbook},
              {'name': 'xl/_rels/workbook.xml.rels', 'text': workbookRels},
              {'name': 'xl/worksheets/sheet1.xml', 'text': sheetXml},
              {'name': 'xl/styles.xml', 'text': this._buildStylesXml()}
          ]);

          this._save(zip, this.options.filename + '.xlsx');
      };

      /**
       * 生成 sheet1.xml
       * 数字写数值单元格（Excel 里可直接求和），其余写内联字符串（免维护 sharedStrings）
       */
      Export.prototype._buildSheetXml = function(columns, rows) {
          var xml = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
              + '<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">';

          // 冻结首行（sheetViews 必须排在 cols / sheetData 之前）
          xml += '<sheetViews><sheetView workbookViewId="0">'
              + '<pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/>'
              + '</sheetView></sheetViews>';

          // 列宽（单位：字符宽度，约等于 px/7）
          xml += '<cols>';
          for (var i = 0; i < columns.length; i++) {
              var px = columns[i].width || 100;
              xml += '<col min="' + (i + 1) + '" max="' + (i + 1) + '" width="' + (Math.round(px / 7) || 12) + '" customWidth="1"/>';
          }
          xml += '</cols>';

          xml += '<sheetData>';

          // 表头行（加粗样式 s="1"）
          xml += '<row r="1">';
          for (var h = 0; h < columns.length; h++) {
              xml += '<c r="' + this._colName(h) + '1" t="inlineStr" s="1"><is><t>' + this._escapeXml(columns[h].title || '') + '</t></is></c>';
          }
          xml += '</row>';

          // 数据行
          for (var r = 0; r < rows.length; r++) {
              var rowNum = r + 2;
              xml += '<row r="' + rowNum + '">';
              for (var c = 0; c < columns.length; c++) {
                  var ref = this._colName(c) + rowNum;
                  var val = this._getCellValue(rows[r], columns[c]);
                  if (/^-?\d+(\.\d+)?$/.test(val)) {
                      xml += '<c r="' + ref + '"><v>' + val + '</v></c>';
                  } else if (val !== '') {
                      xml += '<c r="' + ref + '" t="inlineStr"><is><t>' + this._escapeXml(val) + '</t></is></c>';
                  }
              }
              xml += '</row>';
          }

          xml += '</sheetData>';
          xml += '</worksheet>';
          return xml;
      };

      /**
       * 生成 styles.xml
       * 注意：格式（字体/填充/边框）必须独立成 xl/styles.xml 部件，
       * 塞进 worksheet 里 Excel 会判定文件损坏（fills 也要求至少 2 项）。
       * @return {String}
       */
      Export.prototype._buildStylesXml = function() {
          return '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>'
              + '<styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main">'
              + '<fonts count="2">'
              + '<font><sz val="11"/><name val="宋体"/><charset val="134"/></font>'
              + '<font><b/><sz val="11"/><name val="宋体"/><charset val="134"/></font>'
              + '</fonts>'
              + '<fills count="2">'
              + '<fill><patternFill patternType="none"/></fill>'
              + '<fill><patternFill patternType="gray125"/></fill>'
              + '</fills>'
              + '<borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders>'
              + '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>'
              + '<cellXfs count="2">'
              + '<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>'
              + '<xf numFmtId="0" fontId="1" fillId="0" borderId="0" xfId="0" applyFont="1"/>'
              + '</cellXfs>'
              + '<cellStyles count="1"><cellStyle name="常规" xfId="0" builtinId="0"/></cellStyles>'
              + '</styleSheet>';
      };

      /**
       * 列号 → Excel 列名（0 → A，25 → Z，26 → AA）
       */
      Export.prototype._colName = function(index) {
          var name = '';
          var n = index;
          while (n >= 0) {
              name = String.fromCharCode(65 + (n % 26)) + name;
              n = Math.floor(n / 26) - 1;
          }
          return name;
      };

      /**
       * 手写 ZIP（store 方式，不压缩；xlsx 规范允许 store）
       * @param {Array} files [{name: '路径', text: '内容'}]
       * @return {Blob}
       */
      Export.prototype._zip = function(files) {
          var parts = [];
          var centralParts = [];
          var offset = 0;

          // 固定时间戳（DOS 格式）：2026-11-11 11:22
          var dosTime = ((11 & 0x1F) << 11) | ((22 & 0x3F) << 5) | 0;
          var dosDate = (((2026 - 1980) & 0x7F) << 9) | ((11 & 0x0F) << 5) | 11;

          for (var i = 0; i < files.length; i++) {
              var nameBytes = utf8Bytes(files[i].name);
              var dataBytes = utf8Bytes(files[i].text);
              var crc = crc32(dataBytes);

              // 本地文件头
              var local = concatBytes([
                  u32(0x04034b50),       // 签名
                  u16(20),               // 解压所需版本
                  u16(0),                // 标志位（文件名全 ASCII，无需 UTF-8 标志）
                  u16(0),                // 压缩方式：0 = store
                  u16(dosTime),
                  u16(dosDate),
                  u32(crc),
                  u32(dataBytes.length), // 压缩后大小
                  u32(dataBytes.length), // 原始大小
                  u16(nameBytes.length),
                  u16(0)                 // extra 长度
              ]);

              parts.push(local, nameBytes, dataBytes);

              // 中央目录项
              centralParts.push(concatBytes([
                  u32(0x02014b50),       // 签名
                  u16(20),               // 创建版本
                  u16(20),               // 解压所需版本
                  u16(0),                // 标志位
                  u16(0),                // 压缩方式
                  u16(dosTime),
                  u16(dosDate),
                  u32(crc),
                  u32(dataBytes.length),
                  u32(dataBytes.length),
                  u16(nameBytes.length),
                  u16(0),                // extra
                  u16(0),                // 注释
                  u16(0),                // 起始磁盘
                  u16(0),                // 内部属性
                  u32(0),                // 外部属性
                  u32(offset),           // 本地头偏移
                  nameBytes
              ]));

              offset += local.length + nameBytes.length + dataBytes.length;
          }

          var centralStart = offset;
          var centralSize = 0;
          for (var c = 0; c < centralParts.length; c++) {
              parts.push(centralParts[c]);
              centralSize += centralParts[c].length;
          }

          // 中央目录结束记录
          parts.push(concatBytes([
              u32(0x06054b50),
              u16(0), u16(0),
              u16(files.length), u16(files.length),
              u32(centralSize),
              u32(centralStart),
              u16(0)
          ]));

          var all = concatBytes(parts);
          return new Blob([all], {type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'});
      };

      // ==================== csv ====================

      /**
       * 导出 CSV（原生纯文本）
       * 要点：
       *   1. 编码固定 UTF-16LE + BOM(FF FE)，Excel 一看就按 Unicode 解析，中文不会乱码；
       *   2. 分隔符默认 Tab（Excel 的 Unicode 文本解析器只认 Tab，按 Tab 一列列展开）；
       *      给后端消费时把 csvDelimiter 改成 ','，Excel 里整行显示为一条，便于按纯文本行解析；
       *   3. 单元格含 分隔符 / 双引号 / 换行 时，整体用双引号包裹，内部引号翻倍；
       *   4. 行分隔用 \r\n，兼容 Windows 记事本与 Excel。
       */
      Export.prototype._exportCsv = function(columns, rows) {
          var delimiter = this._getCsvDelimiter();
          var lines = [];
          var i;

          var headCells = [];
          for (i = 0; i < columns.length; i++) {
              headCells.push(this._csvCell(columns[i].title || '', delimiter));
          }
          lines.push(headCells.join(delimiter));

          for (var r = 0; r < rows.length; r++) {
              var cells = [];
              for (i = 0; i < columns.length; i++) {
                  cells.push(this._csvCell(this._getCellValue(rows[r], columns[i]), delimiter));
              }
              lines.push(cells.join(delimiter));
          }

          var text = lines.join('\r\n');

          // 编码固定 UTF-16LE（首两字节 FF FE）：这是 Excel 无条件按 Unicode 解析的标记，
          // 不依赖 BOM 探测，也不会被"把文件当文本重编码"的下载链路吃掉；
          // 分隔符由 csvDelimiter 决定，默认 Tab —— Excel 的 Unicode 文本解析器只认 Tab，
          // 用逗号会让整行挤成一列（这就是之前"一堆文本"的原因）。
          this._save(
              new Blob([this._utf16Bytes(text)], {type: 'text/csv;charset=utf-16le'}),
              this.options.filename + '.csv'
          );
      };

      /**
       * 取 CSV 分隔符（只认单字符；非法值退回 Tab）
       * 注意：插件内部按 \t / tab / 单字符 三种写法识别
       * @return {String}
       */
      Export.prototype._getCsvDelimiter = function() {
          var d = this.options.csvDelimiter;
          if (d === '\\t' || d === 'tab') return '\t';
          if (typeof d === 'string' && d.length === 1) return d;
          return '\t';
      };

      /**
       * 文本 → UTF-16LE 字节（首两字节 FF FE，即 Unicode BOM）
       * Excel 见到 FF FE 会直接按 Unicode 解析，不用猜编码
       * @param {String} text 文本
       * @return {Uint8Array}
       */
      Export.prototype._utf16Bytes = function(text) {
          var str = String(text == null ? '' : text);
          var bytes = new Uint8Array(2 + str.length * 2);
          bytes[0] = 0xFF;
          bytes[1] = 0xFE;
          for (var i = 0; i < str.length; i++) {
              var code = str.charCodeAt(i);
              bytes[2 + i * 2] = code & 0xFF;
              bytes[3 + i * 2] = (code >> 8) & 0xFF;
          }
          return bytes;
      };

      /**
       * CSV 单元格转义
       */
      Export.prototype._csvCell = function(text, delimiter) {
          var str = String(text === undefined || text === null ? '' : text);
          var sep = delimiter || this._getCsvDelimiter();
          var quoted = str.indexOf('"') >= 0 || str.indexOf('\r') >= 0 || str.indexOf('\n') >= 0 ||
              (sep === '\t' ? str.indexOf('\t') >= 0 : str.indexOf(sep) >= 0);
          if (quoted) {
              str = '"' + str.replace(/"/g, '""') + '"';
          }
          return str;
      };

      // ==================== 通用 ====================

      /**
       * HTML 转义（.xls 分支用，防止值里的 < & 把表格结构撑坏）
       */
      Export.prototype._escapeHtml = function(text) {
          return String(text === undefined || text === null ? '' : text)
              .replace(/&/g, '&amp;')
              .replace(/</g, '&lt;')
              .replace(/>/g, '&gt;');
      };

      /**
       * XML 文本转义（xlsx 分支用）
       */
      Export.prototype._escapeXml = function(text) {
          return String(text === undefined || text === null ? '' : text)
              .replace(/&/g, '&amp;')
              .replace(/</g, '&lt;')
              .replace(/>/g, '&gt;')
              .replace(/"/g, '&quot;')
              .replace(/\r?\n/g, '&#10;');
      };

      /**
       * 触发下载
       * @param {Blob} blob 文件内容
       * @param {String} fileName 文件名（含扩展名）
       * @param {String} textFallback IE9 兜底用的文本内容（可选）
       */
      Export.prototype._save = function(blob, fileName, textFallback) {
          if (this._canBlob()) {
              // IE10 / IE11：浏览器不支持 a[download]，点 blob 链接会抛「拒绝访问」，
              // 必须走自家的 msSaveOrOpenBlob（IE10 起提供）
              if (window.navigator && window.navigator.msSaveOrOpenBlob) {
                  try {
                      window.navigator.msSaveOrOpenBlob(blob, fileName);
                      return;
                  } catch (e) {}
              }

              var link = document.createElement('a');
              if (typeof link.download === 'undefined') {
                  // 没有 download 属性（老 IE 且 msSave 也失败）：退回文本兜底，别去点它会报拒绝访问
                  this._saveByIframe(fileName, textFallback);
                  return;
              }

              link.href = window.URL.createObjectURL(blob);
              link.download = fileName;
              document.body.appendChild(link);
              link.click();
              document.body.removeChild(link);

              if (window.URL.revokeObjectURL) {
                  var href = link.href;
                  setTimeout(function() {
                      try {
                          window.URL.revokeObjectURL(href);
                      } catch (e) {}
                  }, 100);
              }
              return;
          }

          this._saveByIframe(fileName, textFallback);
      };

      /**
       * IE9 兜底：把文本写进隐藏 iframe，再调 execCommand('SaveAs')
       * @param {String} fileName 文件名
       * @param {String} text 文本内容
       */
      Export.prototype._saveByIframe = function(fileName, text) {
          var iframe = document.createElement('iframe');
          iframe.style.display = 'none';
          document.body.appendChild(iframe);
          var doc = iframe.contentWindow.document;
          doc.open();
          doc.write('<meta charset="UTF-8">' + (text || ''));
          doc.close();
          iframe.contentWindow.document.execCommand('SaveAs', true, fileName);
          document.body.removeChild(iframe);
      };

      /**
       * 简单对象合并
       */
      Export.prototype._extend = function(target) {
          var sources = Array.prototype.slice.call(arguments, 1);
          for (var i = 0; i < sources.length; i++) {
              for (var key in sources[i]) {
                  if (sources[i].hasOwnProperty(key)) {
                      target[key] = sources[i][key];
                  }
              }
          }
          return target;
      };

      MelUi.Table = MelUi.Table || {};
      MelUi.Table.plugins = MelUi.Table.plugins || {};
      MelUi.Table.plugins.Export = Export;

  })(window.MelUi = window.MelUi || {});

  /**
   * MelUi Table 表格组件 - 纯文本渲染器
   * 将单元格值渲染为纯文本显示
   * 兼容性：IE9 / IE10 / IE11 / Edge
   * @Version：v1.0.0
   * @Date：2026-10-10
   * @Pubdate：2026-10-10
   */

  (function(MelUi) {

      /**
       * 渲染纯文本单元格内容
       * @param {*} value 单元格值
       * @param {Object} column 列配置
       * @param {Object} rowData 行数据
       * @return {String} HTML字符串
       */
      function render(value, column, rowData) {
          // 如果有 formatter，先格式化
          if (typeof column.formatter === 'function') {
              value = column.formatter(value, rowData);
          }

          // 空值显示空
          if (value === null || value === undefined) value = '';

          return '<span class="mel-cell-text">' + value + '</span>';
      }

      MelUi.Table = MelUi.Table || {};
      MelUi.Table.cellRenderers = MelUi.Table.cellRenderers || {};
      MelUi.Table.cellRenderers.text = render;

  })(window.MelUi = window.MelUi || {});

  /**
   * MelUi Table 表格组件 - 单行输入框渲染器
   * 将单元格渲染为 input 输入框
   * 兼容性：IE9 / IE10 / IE11 / Edge
   * @Version：v1.0.0
   * @Date：2026-10-10
   * @Pubdate：2026-10-10
   */

  (function(MelUi) {

      /**
       * 渲染单行输入框单元格内容
       * @param {*} value 单元格值
       * @param {Object} column 列配置
       * @param {Object} rowData 行数据
       * @return {String} HTML字符串
       */
      function render(value, column, rowData) {
          // 空值处理
          if (value === null || value === undefined) value = '';

          // 数字类型，保留小数位
          if (column.digit !== undefined && column.digit !== '' && value !== '') {
              var num = parseFloat(value);
              if (!isNaN(num)) {
                  value = num.toFixed(parseInt(column.digit));
              }
          }

          var attrs = '';

          // 只读
          if (column.readonly) {
              attrs += ' readonly="readonly"';
          }

          // 禁用
          if (column.disabled) {
              attrs += ' disabled="disabled"';
          }

          // 必填提示
          var placeholder = '';
          if (column.required) {
              placeholder = ' placeholder="请输入' + column.title + '"';
          }

          return '<input type="text" class="mel-cell-input" value="' + value + '"' + attrs + placeholder + '>';
      }

      MelUi.Table = MelUi.Table || {};
      MelUi.Table.cellRenderers = MelUi.Table.cellRenderers || {};
      MelUi.Table.cellRenderers.input = render;

  })(window.MelUi = window.MelUi || {});

  /**
   * MelUi Table 表格组件 - 多行输入框渲染器
   * 将单元格渲染为 textarea 输入框
   * 兼容性：IE9 / IE10 / IE11 / Edge
   * @Version：v1.0.0
   * @Date：2026-10-10
   * @Pubdate：2026-10-10
   */

  (function(MelUi) {

      /**
       * 渲染多行输入框单元格内容
       * @param {*} value 单元格值
       * @param {Object} column 列配置
       * @param {Object} rowData 行数据
       * @return {String} HTML字符串
       */
      function render(value, column, rowData) {
          if (value === null || value === undefined) value = '';

          var attrs = '';
          if (column.readonly) attrs += ' readonly="readonly"';
          if (column.disabled) attrs += ' disabled="disabled"';

          var placeholder = '';
          if (column.required) {
              placeholder = ' placeholder="请输入' + column.title + '"';
          }

          return '<textarea class="mel-cell-textarea"' + attrs + placeholder + '>' + value + '</textarea>';
      }

      MelUi.Table = MelUi.Table || {};
      MelUi.Table.cellRenderers = MelUi.Table.cellRenderers || {};
      MelUi.Table.cellRenderers.textarea = render;

  })(window.MelUi = window.MelUi || {});

  /**
   * MelUi Table 表格组件 - 单选按钮渲染器
   * 将单元格渲染为 radio 单选按钮组
   * 兼容性：IE9 / IE10 / IE11 / Edge
   * @Version：v1.0.0
   * @Date：2026-10-10
   * @Pubdate：2026-10-10
   */

  (function(MelUi) {

      /**
       * 渲染单选按钮组单元格内容
       * @param {*} value 单元格值
       * @param {Object} column 列配置
       * @param {Object} rowData 行数据
       * @return {String} HTML字符串
       */
      function render(value, column, rowData) {
          var options = column.radioOptions || {yes: '1', no: '0'};
          var yesVal = options.yes !== undefined ? options.yes : '1';
          var noVal = options.no !== undefined ? options.no : '0';
          var yesText = column.formatter ? column.formatter(yesVal, rowData) : (yesVal === '1' ? '是' : yesVal);
          var noText = column.formatter ? column.formatter(noVal, rowData) : (noVal === '0' ? '否' : noVal);

          var name = 'mel_radio_' + column.field + '_' + (rowData._rowIndex !== undefined ? rowData._rowIndex : '0');

          var checkedYes = value == yesVal ? ' checked="checked"' : '';
          var checkedNo = value == noVal ? ' checked="checked"' : '';

          var attrs = '';
          if (column.readonly) attrs += ' readonly="readonly"';
          if (column.disabled) attrs += ' disabled="disabled"';

          var html = '';
          html += '<label class="mel-radio-item">';
          html += '<input type="radio" name="' + name + '" value="' + yesVal + '"' + checkedYes + attrs + '>';
          html += '<span>' + yesText + '</span>';
          html += '</label>';

          html += '<label class="mel-radio-item">';
          html += '<input type="radio" name="' + name + '" value="' + noVal + '"' + checkedNo + attrs + '>';
          html += '<span>' + noText + '</span>';
          html += '</label>';

          return html;
      }

      MelUi.Table = MelUi.Table || {};
      MelUi.Table.cellRenderers = MelUi.Table.cellRenderers || {};
      MelUi.Table.cellRenderers.radio = render;

  })(window.MelUi = window.MelUi || {});

  /**
   * MelUi Table 表格组件 - 勾选框单元格渲染器
   * 将单元格渲染为 checkbox(多选) 或 radio(单选)，用于选择列
   * 兼容性：IE9 / IE10 / IE11 / Edge
   * @Version：v1.1.0
   * @Date：2026-10-10
   * @Pubdate：2026-11-03
   */

   (function(MelUi) {

      /**
       * 渲染勾选框单元格内容
       * @param {*} value 单元格值
       * @param {Object} column 列配置
       * @param {Object} rowData 行数据
       * @return {String} HTML字符串
       */
      function render(value, column, rowData) {
          var checked = (rowData._selected || value == 1 || value === true) ? ' checked="checked"' : '';
          var isSingle = column && column.mode === 'single';

          if (isSingle) {
              return '<input type="radio" class="mel-cell-checkbox" name="mel-table-radio"' + checked + '>';
          }
          return '<input type="checkbox" class="mel-cell-checkbox"' + checked + '>';
      }

      MelUi.Table = MelUi.Table || {};
      MelUi.Table.cellRenderers = MelUi.Table.cellRenderers || {};
      MelUi.Table.cellRenderers.checkbox = render;

  })(window.MelUi = window.MelUi || {});

  /**
   * MelUi Table 表格组件 - 按钮渲染器
   * 将单元格渲染为操作按钮
   * 兼容性：IE9 / IE10 / IE11 / Edge
   * @Version：v1.0.0
   * @Date：2026-10-10
   * @Pubdate：2026-10-10
   */

  (function(MelUi) {

      /**
       * 渲染按钮单元格内容
       * @param {*} value 单元格值
       * @param {Object} column 列配置
       * @param {Object} rowData 行数据
       * @return {String} HTML字符串
       */
      function render(value, column, rowData) {
          var text = column.buttonText || '按钮';
          var icon = column.buttonIcon || '';

          var iconHtml = '';
          if (icon) {
              iconHtml = '<i class="fa fa-' + icon + '"></i> ';
          }

          var attrs = '';
          if (column.disabled) attrs += ' disabled="disabled"';

          return '<button type="button" class="mel-cell-button"' + attrs + '>' + iconHtml + text + '</button>';
      }

      MelUi.Table = MelUi.Table || {};
      MelUi.Table.cellRenderers = MelUi.Table.cellRenderers || {};
      MelUi.Table.cellRenderers.button = render;

  })(window.MelUi = window.MelUi || {});

  /**
   * @File    type.js
   * @Desc    MelUI Util 基础层：类型判断（纯函数，无 DOM）
   * @Version 0.1.2
   * @Date    2026-11-13
   * @PubDate 2026-11-20 15:30:00
   * @Author  ChenMufeng
   *
   * ── 层级定位：共享基础层（base）──────────────────────────
   * 与 core/internal 的私有层不是一回事，看名字就能分辨：
   *   base    = 允许多方 import 的底层公共函数
   *   internal= 只允许本模块内部 import 的私有实现
   *
   * 【可见性】可共享：core、components、util 其它模块都可以 import 本文件。
   * 【打包归属】随主包 melui.js 打包，被引用到才进包，不会整目录塞进去。
   * 【对外形态】业务方通过 melui.util.xxx 调用，不直接 import 源码文件。
   * 【硬约束】纯函数、无副作用；禁止任何 DOM 操作；禁止 import core / components。
   * ──────────────────────────────────────────────────────
   */

  /**
   * 通用类型串
   * @param {*} val
   * @return {String} 例如 '[object Object]'
   */
  function internalTag(val) {
    return Object.prototype.toString.call(val);
  }

  /**
   * 是否普通对象（排除 null、数组、DOM 节点、日期、正则）
   * @param {*} val
   * @returns {Boolean} true 表示 Object 原型对象且不是 DOM/window；null、数组、函数、日期、正则返回 false
   * @example
   * isPlainObject({ a: 1 })       // true
   * isPlainObject(Object.create(null)) // true
   * isPlainObject([])             // false
   * isPlainObject(document.body)  // false
   * isPlainObject(null)           // false
   */
  function isPlainObject(val) {
    if (val === null || typeof val !== 'object') {
      return false;
    }
    if (internalTag(val) !== '[object Object]') {
      return false;
    }
    // DOM 节点 / window 等宿主对象不算普通对象
    if (typeof val.nodeType === 'number' || val === val.window) {
      return false;
    }
    return true;
  }

  /**
   * 是否数组
   * @param {*} val
   * @returns {Boolean} true 表示 Array；类数组对象、字符串返回 false
   * @example
   * isArray([])        // true
   * isArray([1, 2])    // true
   * isArray('abc')     // false
   * isArray({ 0: 'a', length: 1 }) // false
   */
  function isArray(val) {
    return internalTag(val) === '[object Array]';
  }

  /**
   * 是否函数
   * @param {*} val
   * @returns {Boolean} true 表示 typeof 为 function
   * @example
   * isFunction(function () {}) // true
   * isFunction(() => {})       // true
   * isFunction({})             // false
   */
  function isFunction(val) {
    return typeof val === 'function';
  }

  /**
   * 是否数字（NaN 不算）
   * @param {*} val
   * @returns {Boolean} true 表示 typeof 为 number 且不是 NaN；'123' 字符串返回 false
   * @example
   * isNumber(123)  // true
   * isNumber(NaN)  // false
   * isNumber('123') // false
   */
  function isNumber(val) {
    return typeof val === 'number' && !isNaN(val);
  }

  /**
   * 是否字符串
   * @param {*} val
   * @returns {Boolean} true 表示 typeof 为 string；String 对象返回 false
   * @example
   * isString('abc')        // true
   * isString('')           // true
   * isString(new String('a')) // false
   */
  function isString(val) {
    return typeof val === 'string';
  }

  /**
   * 是否 DOM 元素节点
   * @param {*} val
   * @returns {Boolean} true 表示 nodeType 为 1；文本节点、普通对象、null 返回 false
   * @example
   * isElement(document.body) // true
   * isElement(document.createTextNode('x')) // false
   * isElement({ nodeType: 1 }) // true（只判断 nodeType，不要求真实 DOM）
   */
  function isElement$1(val) {
    return !!(val && val.nodeType === 1);
  }

  /**
   * @File    object.js
   * @Desc    MelUI Util 基础层：对象工具（深合并 / 浅拷贝，不污染入参）
   * @Version 0.1.2
   * @Date    2026-11-13
   * @PubDate 2026-11-20 15:28:00
   * @Author  ChenMufeng
   *
   * ── 层级定位：共享基础层（base）──────────────────────────
   * 与 core/internal 的私有层不是一回事，看名字就能分辨：
   *   base    = 允许多方 import 的底层公共函数
   *   internal= 只允许本模块内部 import 的私有实现
   *
   * 【可见性】可共享：core、components、util 其它模块都可以 import 本文件。
   * 【打包归属】随主包 melui.js 打包，被引用到才进包，不会整目录塞进去。
   * 【对外形态】业务方通过 melui.util.xxx 调用，不直接 import 源码文件。
   * 【硬约束】纯函数、无副作用；禁止任何 DOM 操作；禁止 import core / components。
   * ──────────────────────────────────────────────────────
   */

  /**
   * 克隆一个值：
   * 普通对象递归克隆，数组递归克隆每个元素，其它（函数 / DOM / 基本类型）原样返回
   * @param {*} val
   * @returns {*} 克隆后的值；函数、DOM、日期等非普通对象不复制，直接返回引用
   */
  function internalClone(val) {
    var result;
    var i;
    var key;
    if (isPlainObject(val)) {
      result = {};
      for (key in val) {
        if (Object.prototype.hasOwnProperty.call(val, key)) {
          result[key] = internalClone(val[key]);
        }
      }
      return result;
    }
    if (isArray(val)) {
      result = [];
      for (i = 0; i < val.length; i++) {
        result.push(internalClone(val[i]));
      }
      return result;
    }
    return val;
  }

  /**
   * 深合并多个对象，返回全新对象
   * - 不做 Object.assign（IE9 不支持）
   * - 不修改任何入参对象，避免污染调用方 options
   * - 同名属性：都为普通对象时递归合并，否则后者覆盖前者
   *
   * @param {...Object} 任意个对象，后面的覆盖前面的
   * @returns {Object} 合并后的新对象；非普通对象参数会被忽略；数组按值递归克隆，不共享引用
   * @example
   * mergeObj({ a: 1, nested: { x: 1 } }, { b: 2, nested: { y: 2 } })
   * // { a: 1, b: 2, nested: { x: 1, y: 2 } }
   * mergeObj({ a: 1 }, { a: 2 })
   * // { a: 2 }
   * mergeObj(null, { a: 1 })
   * // { a: 1 }
   */
  function mergeObj() {
    var result = {};
    var i;
    var source;
    var key;
    for (i = 0; i < arguments.length; i++) {
      source = arguments[i];
      if (!isPlainObject(source)) {
        continue;
      }
      for (key in source) {
        if (!Object.prototype.hasOwnProperty.call(source, key)) {
          continue;
        }
        if (isPlainObject(source[key]) && isPlainObject(result[key])) {
          result[key] = mergeObj(result[key], source[key]);
        } else {
          result[key] = internalClone(source[key]);
        }
      }
    }
    return result;
  }

  /**
   * 浅拷贝对象
   * @param {Object} val
   * @returns {Object} 只含自有可枚举属性的新对象；非普通对象返回 {}；属性值是引用，不递归克隆
   * @example
   * shallowCopy({ a: 1, b: { c: 2 } })
   * // { a: 1, b: { c: 2 } }（b 仍是原引用）
   * shallowCopy(null)
   * // {}
   */
  function shallowCopy(val) {
    var result = {};
    var key;
    if (!isPlainObject(val)) {
      return result;
    }
    for (key in val) {
      if (Object.prototype.hasOwnProperty.call(val, key)) {
        result[key] = val[key];
      }
    }
    return result;
  }

  /**
   * @File    dom.js
   * @Desc    MelUI Core 私有 DOM 辅助（仅 core 内部使用，不对外暴露），兼容 IE9
   * @Version 0.1.0
   * @Date    2026-11-13
   * @PubDate 2026-11-13 18:09:21
   * @Author  ChenMufeng
   */

  /**
   * 是否 IE9（IE9 不支持 @keyframes，转圈需静态降级）
   * IE10 / IE11 的 UA 里是 Trident，不走这里，按现代浏览器处理
   * @return {Boolean}
   */
   function isIE9() {
      var ua = window.navigator.userAgent;
      var match = ua.match(/MSIE\s+(\d+)/);
      return !!(match && parseInt(match[1], 10) === 9);
    }
    
    /**
     * 控制台告警
     * @param {String} msg
     */
    function warn(msg) {
      if (window.console && window.console.warn) {
        window.console.warn('[MelUI] ' + msg);
      }
    }
    
    /**
     * 创建元素
     * @param {String} tag
     * @param {String} className 可选
     * @return {HTMLElement}
     */
    function createEl(tag, className) {
      var el = document.createElement(tag);
      if (className) {
        el.className = className;
      }
      return el;
    }
    
    /**
     * 是否 DOM 元素
     * @param {*} val
     * @return {Boolean}
     */
    function isElement(val) {
      return !!(val && val.nodeType === 1);
    }
    
    /**
     * 解析挂载目标：支持选择器字符串 / DOM 元素 / 空（默认 body）
     * @param {String|HTMLElement|null} target
     * @return {HTMLElement|null}
     */
    function resolveElement(target) {
      var el;
      if (!target) {
        return document.body;
      }
      if (typeof target === 'string') {
        el = document.querySelector(target);
        if (!el) {
          warn('挂载目标不存在：' + target);
          return null;
        }
        return el;
      }
      if (isElement(target)) {
        return target;
      }
      warn('挂载目标类型不支持，已忽略本次渲染');
      return null;
    }
    
    /**
     * 添加 class（IE9 的 classList 不可靠，统一用 className 处理）
     * @param {HTMLElement} el
     * @param {String} cls
     */
    function addClass(el, cls) {
      var current;
      if (!el || !cls) {
        return;
      }
      current = ' ' + el.className + ' ';
      if (current.indexOf(' ' + cls + ' ') === -1) {
        el.className = (el.className ? el.className + ' ' : '') + cls;
      }
    }
    
    /**
     * 设置 transform，同时写 -ms- 前缀（IE9 只认 -ms-transform）
     * @param {HTMLElement} el
     * @param {String} value 例如 'rotate(90deg) translate(0, -14px)'
     */
    function setTransform(el, value) {
      if (!el) {
        return;
      }
      if ('transform' in el.style) {
        el.style.transform = value;
      }
      if ('msTransform' in el.style) {
        el.style.msTransform = value;
      }
      if ('webkitTransform' in el.style) {
        el.style.webkitTransform = value;
      }
    }
    
    /**
     * 设置文本（IE9 无 textContent，回退 innerText）
     * @param {HTMLElement} el
     * @param {String} text
     */
    function setText(el, text) {
      if (!el) {
        return;
      }
      if ('textContent' in el) {
        el.textContent = text;
      } else {
        el.innerText = text;
      }
    }
    
    /**
     * 读取计算样式（IE9 有 getComputedStyle，老 IE 回退 currentStyle）
     * @param {HTMLElement} el
     * @param {String} prop 例如 'position'
     * @return {String}
     */
    function getStyle(el, prop) {
      if (!el) {
        return '';
      }
      if (window.getComputedStyle) {
        return window.getComputedStyle(el, null)[prop] || '';
      }
      if (el.currentStyle) {
        return el.currentStyle[prop] || '';
      }
      return '';
    }
    
    /**
     * 移除节点（同时断开引用，避免内存泄漏）
     * @param {HTMLElement} el
     */
    function removeEl(el) {
      if (el && el.parentNode) {
        el.parentNode.removeChild(el);
      }
    }

  /**
   * @File    zIndex.js
   * @Desc    MelUI Core 私有 zIndex 管理器：全局自增，避免浮层互相压盖
   * @Version 0.1.2
   * @Date    2026-11-13
   * @PubDate 2026-11-16 16:42:00
   * @Author  ChenMufeng
   *
   * ── 层级定位：core 私有实现层（internal）──────────────────
   * 这里的 internal 表达的是"私有"，不是"基础/共享"：
   *   internal = 只允许 src/core/ 目录内部 import
   *   base     = 允许多方 import 的公共基础函数（在 util/base）
   *
   * 【可见性】私有：仅 core 目录内的文件可 import。
   *           components、util、业务代码一律禁止引用。
   * 【重构风险】本文件不属于对外 API，函数签名与文件名随时可调整；
   *           一旦被外部引用，后续任何改名都会变成破坏性变更。
   * ──────────────────────────────────────────────────────
   */

  // 起始层级：业务页面通常不会超过 2000
  var currentZIndex = 2000;

  /**
   * 取下一个 zIndex（每次调用自增 10，给同一层浮层的内部元素留空间）
   * @param {Number} base 可选，传了则把基数抬到该值
   * @return {Number}
   */
  function nextZIndex(base) {
    if (typeof base === 'number' && base > currentZIndex) {
      currentZIndex = base;
    }
    currentZIndex += 10;
    return currentZIndex;
  }

  /**
   * @File    scrollLock.js
   * @Desc    MelUI Core 私有滚动锁：html/body 双锁 + 滚动条补偿 + 滚动位置还原
   * @Version 0.1.1
   * @Date    2026-11-19
   * @PubDate 2026-11-20 12:14:00
   * @Author  ChenMufeng
   *
   * ── 层级定位：core 私有实现层（internal）──────────────────
   * 只允许 src/core/ 目录内部 import。
   *
   * 【为什么需要引用计数】Loading 与 Mask 可能同时打开：
   *   两者各自调用 lock / unlock，只按“最后一次解锁”还原页面，避免先关的那个把
   *   另一个的滚动锁提前解开。
   *
   * 【兼容说明】
   *   IE9：不写 const / 箭头 / passive options；addEventListener 该版本已支持。
   *   iOS：只锁 html/body 的 overflow 并不足以阻止页面拖动，Mask 会在遮罩上单独
   *        绑定 touchmove 阻止默认行为；本模块负责页面高度与滚动位置不丢。
   *   页面高度：把 html/body 高度写成内容总高再 overflow:hidden，
   *        否则 iOS 上隐藏溢出会让页面塌陷、关掉后滚动位置跳回顶部。
   * ──────────────────────────────────────────────────────
   */

  var lockCount = 0;      // 当前加锁次数
  var scrollState = null; // 首次加锁时的现场快照

  /**
   * 取当前页面纵向滚动位置（不同浏览器滚动源不同）
   * @return {Number}
   */
  function getPageTop() {
    return window.pageYOffset ||
      document.documentElement.scrollTop ||
      document.body.scrollTop ||
      0;
  }

  /**
   * 取当前页面横向滚动位置
   * @return {Number}
   */
  function getPageLeft() {
    return window.pageXOffset ||
      document.documentElement.scrollLeft ||
      document.body.scrollLeft ||
      0;
  }

  /**
   * 按当前页面内容固定 html / body 高度（iOS 上仅 overflow:hidden 会让内容塌陷）
   * @param {Object} state 现场快照
   */
  function applyPageHeight(state) {
    var html = document.documentElement;
    var body = document.body;
    var docHeight = Math.max(
      body.scrollHeight,
      html.scrollHeight,
      window.innerHeight || html.clientHeight || 0
    );

    if (docHeight > 0) {
      html.style.height = docHeight + 'px';
      body.style.height = docHeight + 'px';
      state.heightFixed = true;
    }
  }

  /**
   * 加锁：第一次调用时记录现场并锁住滚动，之后只增加计数
   * @param {Object} options 可选
   * @param {Boolean} options.preserveHeight 是否固定页面高度，默认 false
   *        Mask 需要（iOS 防塌陷）；Loading 只锁 overflow
   */
  function lockScroll(options) {
    var html = document.documentElement;
    var body = document.body;
    var scrollBarWidth;
    var preserveHeight = !!(options && options.preserveHeight === true);

    lockCount++;
    if (scrollState) {
      // 后开的浮层如果要求固定高度，补做一次；已经固定过则跳过
      if (preserveHeight && !scrollState.heightFixed) {
        applyPageHeight(scrollState);
      }
      return;
    }

    scrollState = {
      top: getPageTop(),
      left: getPageLeft(),
      htmlOverflow: html.style.overflow,
      bodyOverflow: body.style.overflow,
      htmlHeight: html.style.height,
      bodyHeight: body.style.height,
      bodyPaddingRight: body.style.paddingRight,
      heightFixed: false
    };

    // 隐藏滚动条会让页面宽度变化，补右侧 padding 防抖动
    scrollBarWidth = window.innerWidth - html.clientWidth;
    if (scrollBarWidth > 0) {
      body.style.paddingRight = scrollBarWidth + 'px';
    }

    if (preserveHeight) {
      applyPageHeight(scrollState);
    }

    html.style.overflow = 'hidden';
    body.style.overflow = 'hidden';
  }

  /**
   * 还原单条内联样式：原值为空时用 removeProperty 清掉，
   * 避免部分环境里 style.xxx = '' 不能真正移除内联样式
   * @param {HTMLElement} el
   * @param {String} prop 连字符写法，如 'padding-right'
   * @param {String} value 原始值
   */
  function restoreStyle(el, prop, value) {
    if (value) {
      el.style[prop.replace(/-([a-z])/g, function (all, letter) {
        return letter.toUpperCase();
      })] = value;
      return;
    }
    if (el.style.removeProperty) {
      el.style.removeProperty(prop);
    } else {
      el.style[prop.replace(/-([a-z])/g, function (all, letter) {
        return letter.toUpperCase();
      })] = '';
    }
  }

  /**
   * 解锁：计数归零时才还原现场
   */
  function unlockScroll() {
    var html = document.documentElement;
    var body = document.body;

    if (lockCount <= 0) {
      return;
    }
    lockCount--;
    if (lockCount > 0 || !scrollState) {
      return;
    }

    restoreStyle(html, 'overflow', scrollState.htmlOverflow);
    restoreStyle(body, 'overflow', scrollState.bodyOverflow);
    restoreStyle(html, 'height', scrollState.htmlHeight);
    restoreStyle(body, 'height', scrollState.bodyHeight);
    restoreStyle(body, 'padding-right', scrollState.bodyPaddingRight);

    // 先恢复 overflow / height 再还原位置，否则部分浏览器会跳回顶部
    window.scrollTo(scrollState.left, scrollState.top);

    scrollState = null;
  }

  /**
   * @File    loading.js
   * @Desc    MelUI Core：通用 Spinner 渲染 + 全局 Loading（遮罩 / 计数 / 滚动锁）
   * @Version 0.1.4
   * @Date    2026-11-13
   * @PubDate 2026-11-17 16:37:17
   * @Author  ChenMufeng
   *
   * ── 层级定位：core 公开能力层 ────────────────────────────
   * 本文件实现对外 API（showLoading / closeLoading / createSpinner），
   * 由 core/core.js 的 publicApi 白名单提升为 melui.xxx，业务不直接 import 本文件。
   *
   * 【依赖方向】只能依赖 util/base（共享基础函数）与 core/internal（私有实现）。
   * 【禁止】反向被 core/internal 依赖；不得引入 util 扩展工具（date/money 等）。
   * 【IE9】本文件不写 const / 箭头函数 / 对象展开，动画走 CSS class，IE9 静态降级。
   * ──────────────────────────────────────────────────────
   */

  /* ==================== 默认参数 ==================== */

  // Spinner 图形参数（只控制转圈本身）
  var spinnerDefaults = {
    size: 40,          // 尺寸，px
    color: '#1677ff',  // 圆点颜色
    speed: 1,          // 1 = 1 秒一圈
    strokeWidth: 4,    // 线宽，圆点直径 = strokeWidth * 2
    type: 'ring',      // 第一版只实现 ring
    customClass: ''
  };

  // Loading 浮层扩展参数（在 Spinner 参数之上）
  var loadingDefaults = {
    text: '加载中...',
    showText: true,
    mask: true,
    maskColor: 'rgba(0,0,0,0.4)',
    maskOpacity: 1,           // 遮罩透明度 0~1，1 为原色；只作用于遮罩，不影响转圈与文字
    textColor: '',            // 留空则按是否有遮罩自动取白色/深色
    el: null,                 // 挂载容器，null = document.body（全局）；可传 DOM 或选择器
    zIndex: 0,                // 0 = 由 Core 的 zIndex 管理器自动分配
    destroyOnClose: true      // false 时关闭只隐藏，下次复用 DOM
  };

  /* ==================== 模块私有状态 ==================== */

  var loadingCount = 0;        // 计数：show / close 必须配对
  var loadingInstance = null;  // 当前 Loading 实例（单例）

  /* ==================== 私有工具 ==================== */

  /**
   * 转数字，非法值回退默认
   * @param {*} val
   * @param {Number} def
   * @return {Number}
   */
  function toNumber(val, def) {
    var num = parseFloat(val);
    if (isNaN(num)) {
      return def;
    }
    return num;
  }

  /**
   * 销毁 Loading 实例：移除 DOM、清理引用
   */
  function internalDestroy() {
    var ins = loadingInstance;

    if (!ins) {
      return;
    }

    if (ins.spinner && ins.spinner.destroy) {
      ins.spinner.destroy();
    }

    removeEl(ins.root);

    if (ins.locked) {
      unlockScroll();
      ins.locked = false;
    }

    if (ins.hostForcedRelative && ins.host) {
      ins.host.style.position = ins.hostOriginalPosition || '';
    }

    ins.root = null;
    ins.maskEl = null;
    ins.panelEl = null;
    ins.innerEl = null;
    ins.spinner = null;
    ins.textEl = null;
    ins.host = null;
    ins.opts = null;

    loadingInstance = null;
    loadingCount = 0;
  }

  /* ==================== 对外 API：Spinner ==================== */

  /**
   * 渲染一个纯转圈图形（无遮罩、无全局状态），可嵌在任意容器里
   * @param {HTMLElement|String} el 挂载容器，支持选择器
   * @param {Object} options spinner 参数
   * @return {Object|null} { el, options, destroy }
   */
  function createSpinner(el, options) {
    var opts = mergeObj(spinnerDefaults, options);
    var host = resolveElement(el);
    var size;
    var dotSize;
    var radius;
    var root;
    var dot;
    var angle;
    var i;
    var duration;

    if (!host) {
      return null;
    }

    size = toNumber(opts.size, spinnerDefaults.size);
    if (size < 12) {
      size = 12;
    }

    dotSize = Math.round(toNumber(opts.strokeWidth, spinnerDefaults.strokeWidth) * 2);
    if (dotSize < 4) {
      dotSize = 4;
    }
    if (dotSize > size / 2) {
      dotSize = Math.floor(size / 2);
    }

    radius = (size - dotSize) / 2;

    root = createEl('div', 'mel-spinner mel-spinner-' + (opts.type || 'ring'));
    if (opts.customClass) {
      addClass(root, opts.customClass);
    }
    root.style.width = size + 'px';
    root.style.height = size + 'px';

    // 4 个圆点均匀分布，透明度递减形成旋转方向感
    for (i = 0; i < 4; i++) {
      dot = createEl('span', 'mel-spinner-dot');
      dot.style.left = '50%';
      dot.style.top = '50%';
      dot.style.width = dotSize + 'px';
      dot.style.height = dotSize + 'px';
      dot.style.marginLeft = (-dotSize / 2) + 'px';
      dot.style.marginTop = (-dotSize / 2) + 'px';
      dot.style.background = opts.color;
      dot.style.opacity = String(1 - i * 0.2);

      angle = i * 90;
      setTransform(dot, 'rotate(' + angle + 'deg) translate(0, -' + radius + 'px)');
      root.appendChild(dot);
    }

    // IE9 不支持 @keyframes：不加动画 class，静态降级
    if (!isIE9()) {
      addClass(root, 'mel-spinner-anim');
      duration = 1 / toNumber(opts.speed, spinnerDefaults.speed);
      if (duration <= 0) {
        duration = 1;
      }
      if ('animationDuration' in root.style) {
        root.style.animationDuration = duration + 's';
      }
      if ('webkitAnimationDuration' in root.style) {
        root.style.webkitAnimationDuration = duration + 's';
      }
    }

    host.appendChild(root);

    return {
      el: root,
      options: opts,
      destroy: function () {
        removeEl(root);
      }
    };
  }

  /* ==================== 对外 API：全局 Loading ==================== */

  /**
   * 打开全局 Loading
   * - 支持字符串简写：showLoading('加载中')
   * - 重复调用只加计数、复用 DOM，不会重建
   * @param {Object|String} options
   * @return {HTMLElement|null} Loading 根节点
   */
  function showLoading(options) {
    var opts;
    var ins = loadingInstance;
    var host;
    var root;
    var isGlobal;
    var maskEl;
    var panelEl;
    var innerEl;
    var spinnerIns;
    var textEl;
    var forcedRelative;
    var originalPosition;
    var maskOpacity;

    if (typeof options === 'string') {
      options = { text: options };
    }

    // 已有实例：只更新文案 + 计数，不重建 DOM
    if (ins) {
      if (options && typeof options.text === 'string' && ins.textEl) {
        setText(ins.textEl, options.text);
      }
      if (ins.root.style.display === 'none') {
        ins.root.style.display = '';
        if (ins.isGlobal && ins.opts.mask) {
          lockScroll();
          ins.locked = true;
        }
      }
      loadingCount++;
      return ins.root;
    }

    opts = mergeObj(spinnerDefaults, loadingDefaults, options);

    host = resolveElement(opts.el);
    if (!host) {
      return null;
    }

    isGlobal = host === document.body;

    root = createEl('div', 'mel-loading');
    addClass(root, isGlobal ? 'mel-loading-global' : 'mel-loading-absolute');
    if (opts.customClass) {
      addClass(root, opts.customClass);
    }
    root.style.zIndex = String(opts.zIndex > 0 ? opts.zIndex : nextZIndex());

    // 遮罩
    maskEl = null;
    if (opts.mask) {
      maskEl = createEl('div', 'mel-loading-mask');
      maskEl.style.background = opts.maskColor;

      maskOpacity = toNumber(opts.maskOpacity, loadingDefaults.maskOpacity);
      if (maskOpacity < 0) {
        maskOpacity = 0;
      }
      if (maskOpacity > 1) {
        maskOpacity = 1;
      }
      maskEl.style.opacity = String(maskOpacity);

      root.appendChild(maskEl);
    }

    // 居中面板：用 table / table-cell 居中，避免 IE9 对 translate 百分比支持不稳
    panelEl = createEl('div', 'mel-loading-panel');
    innerEl = createEl('div', 'mel-loading-panel-inner');
    panelEl.appendChild(innerEl);
    root.appendChild(panelEl);

    // 转圈复用 createSpinner，不重复写转圈渲染
    spinnerIns = createSpinner(innerEl, opts);
    if (!spinnerIns) {
      removeEl(root);
      return null;
    }

    // 文字
    textEl = null;
    if (opts.showText && opts.text) {
      textEl = createEl('div', 'mel-loading-text');
      setText(textEl, opts.text);
      textEl.style.color = opts.textColor || (opts.mask ? '#FFFFFF' : '#333333');
      innerEl.appendChild(textEl);
    }

    // 非 body 宿主：绝对定位要求宿主是定位上下文，static 时临时改成 relative
    forcedRelative = false;
    originalPosition = '';
    if (!isGlobal && getStyle(host, 'position') === 'static') {
      originalPosition = host.style.position;
      host.style.position = 'relative';
      forcedRelative = true;
    }

    host.appendChild(root);

    loadingInstance = {
      root: root,
      maskEl: maskEl,
      panelEl: panelEl,
      innerEl: innerEl,
      spinner: spinnerIns,
      textEl: textEl,
      host: host,
      hostForcedRelative: forcedRelative,
      hostOriginalPosition: originalPosition,
      isGlobal: isGlobal,
      locked: false,
      opts: opts
    };

    // 只对全局 Loading 锁页面滚动；局部 Loading 不锁，避免影响其他区域
    if (isGlobal && opts.mask) {
      lockScroll();
      loadingInstance.locked = true;
    }

    loadingCount = 1;
    return root;
  }

  /**
   * 关闭全局 Loading（计数归零才真正销毁 / 隐藏）
   * @return {Boolean} 是否执行成功
   */
  function closeLoading() {
    var ins = loadingInstance;

    if (loadingCount <= 0 || !ins) {
      warn('closeLoading 的调用次数多于 showLoading');
      return false;
    }

    loadingCount--;

    if (loadingCount > 0) {
      return true;
    }

    if (ins.locked) {
      unlockScroll();
      ins.locked = false;
    }

    if (ins.opts.destroyOnClose) {
      internalDestroy();
    } else {
      ins.root.style.display = 'none';
    }

    return true;
  }

  /**
   * 当前是否有 Loading 在显示
   * @return {Boolean}
   */
  function isLoading() {
    return loadingCount > 0;
  }

  /**
   * @File    mask.js
   * @Desc    MelUI Core：通用遮罩（多层叠放 / 滚动锁 / 点击关闭）
   * @Version 0.1.0
   * @Date    2026-11-19
   * @PubDate 2026-11-19 15:45:00
   * @Author  ChenMufeng
   *
   * ── 层级定位：core 公开能力层 ────────────────────────────
   * 由 core/core.js 的 publicApi 白名单提升为 melui.openMask / melui.closeMask，
   * 业务不直接 import 本文件。
   *
   * 【依赖方向】只能依赖 util/base 与 core/internal。
   * 【兼容说明】
   *   IE9：不写 const / 箭头 / 对象展开 / passive options；定位用 top/right/bottom/left，
   *        不用 inset；不使用 classList。
   *   iOS：只在遮罩上绑 touchmove 并 preventDefault，阻止页面被拖动；
   *        滚动锁交给 internal/scrollLock.js（含页面高度固定与位置还原），
   *        不直接操作业务页面的 html/body 内联样式之外的东西。
   *   多层：openMask 可重复调用，zIndex 自增；closeMask 按“后开先关”或指定 id 关闭，
   *        滚动锁引用计数归零才真正解锁。
   * ──────────────────────────────────────────────────────
   */

  /* ==================== 默认参数 ==================== */

  var maskDefaults = {
    id: '',                              // 遮罩 id，留空自动生成 mel-mask-N
    zIndex: 0,                           // 0 = 由 Core 的 zIndex 管理器分配
    color: 'rgba(0,0,0,0.4)',            // 遮罩底色
    opacity: 1,                          // 0~1，叠加在底色之上
    lockScroll: true,                    // 是否锁定页面滚动
    clickClose: false,                   // 点击遮罩是否关闭自己
    className: '',                       // 附加 class
    onClose: null                        // 关闭回调，参数 { id, el }
  };

  /* ==================== 模块私有状态 ==================== */

  var maskSeed = 0;      // 自动 id 序号
  var instances$1 = [];    // 当前打开的遮罩，后开的在末尾

  /* ==================== 私有工具 ==================== */

  /**
   * 限制在 0~1
   * @param {*} val
   * @param {Number} def
   * @return {Number}
   */
  function toOpacity(val, def) {
    var num = parseFloat(val);
    if (isNaN(num)) {
      return def;
    }
    if (num < 0) {
      return 0;
    }
    if (num > 1) {
      return 1;
    }
    return num;
  }

  /**
   * 规范化 id：允许传 '#xxx'
   * @param {String} id
   * @return {String}
   */
  function normalizeId(id) {
    return String(id).replace(/^#/, '');
  }

  /**
   * 按 id 查找已打开的遮罩
   * @param {String} id
   * @return {Object|null}
   */
  function findById$1(id) {
    var i;
    for (i = 0; i < instances$1.length; i++) {
      if (instances$1[i].id === id) {
        return instances$1[i];
      }
    }
    return null;
  }

  /**
   * 阻止 touchmove 默认行为（iOS 页面拖动）
   * @param {Event} e
   */
  function preventTouchMove(e) {
    if (e && e.cancelable !== false && e.preventDefault) {
      e.preventDefault();
    }
  }

  /**
   * 绑定非 passive 的 touchmove：新浏览器用 options，老浏览器退回布尔值
   * @param {HTMLElement} el
   * @param {Function} fn
   */
  function bindTouchMove(el, fn) {
    if (!('ontouchstart' in window)) {
      return;
    }
    try {
      el.addEventListener('touchmove', fn, { passive: false });
    } catch (e) {
      el.addEventListener('touchmove', fn, false);
    }
  }

  /**
   * 解绑 touchmove
   * @param {HTMLElement} el
   * @param {Function} fn
   */
  function unbindTouchMove(el, fn) {
    if (!('ontouchstart' in window)) {
      return;
    }
    el.removeEventListener('touchmove', fn, false);
  }

  /**
   * 关闭单个实例：解绑事件、解锁滚动、移除节点
   * @param {Object} ins
   */
  function closeInstance$1(ins) {
    var idx;
    if (!ins) {
      return;
    }
    if (ins.touchHandler) {
      unbindTouchMove(ins.el, ins.touchHandler);
    }
    if (ins.clickHandler) {
      ins.el.removeEventListener('click', ins.clickHandler, false);
    }
    if (ins.locked) {
      unlockScroll();
      ins.locked = false;
    }
    removeEl(ins.el);

    idx = instances$1.indexOf(ins);
    if (idx > -1) {
      instances$1.splice(idx, 1);
    }

    if (typeof ins.opts.onClose === 'function') {
      ins.opts.onClose({ id: ins.id, el: ins.el });
    }
  }

  /* ==================== 对外 API ==================== */

  /**
   * 打开遮罩
   * @param {Object} options 可选
   * @param {String} options.id 遮罩 id，留空自动生成
   * @param {Number} options.zIndex 层级，0 = 自动
   * @param {String} options.color 底色，默认 rgba(0,0,0,0.4)
   * @param {Number} options.opacity 透明度 0~1，默认 1
   * @param {Boolean} options.lockScroll 是否锁滚动，默认 true
   * @param {Boolean} options.clickClose 点击遮罩是否关闭，默认 false
   * @param {String} options.className 附加 class
   * @param {Function} options.onClose 关闭回调
   * @return {HTMLElement|null} 遮罩节点
   */
  function openMask(options) {
    var opts = mergeObj(maskDefaults, options);
    var id = opts.id ? normalizeId(opts.id) : '';
    var existing;
    var el;
    var ins;

    if (id) {
      existing = findById$1(id);
      if (existing) {
        return existing.el;
      }
    } else {
      maskSeed++;
      id = 'mel-mask-' + maskSeed;
    }

    el = createEl('div', 'mel-mask' + (opts.className ? ' ' + opts.className : ''));
    el.id = id;
    el.setAttribute('aria-hidden', 'true');
    el.style.position = 'fixed';
    el.style.top = '0';
    el.style.right = '0';
    el.style.bottom = '0';
    el.style.left = '0';
    el.style.width = '100%';
    el.style.height = '100%';
    el.style.backgroundColor = opts.color;
    el.style.opacity = toOpacity(opts.opacity, maskDefaults.opacity);
    el.style.zIndex = typeof opts.zIndex === 'number' && opts.zIndex > 0
      ? opts.zIndex
      : nextZIndex();
    el.style.touchAction = 'none';
    el.style.webkitTapHighlightColor = 'transparent';
    el.style.webkitUserSelect = 'none';

    document.body.appendChild(el);

    ins = {
      id: id,
      el: el,
      opts: opts,
      locked: false,
      lastTouchMove: 0,
      touchHandler: null,
      clickHandler: null
    };

    if (opts.lockScroll !== false) {
      lockScroll({ preserveHeight: true });
      ins.locked = true;
    }

    // iOS / Android：在遮罩上阻断 touchmove，防止页面被拖着走
    ins.touchHandler = function (e) {
      ins.lastTouchMove = new Date().getTime();
      preventTouchMove(e);
    };
    bindTouchMove(el, ins.touchHandler);

    if (opts.clickClose === true) {
      ins.clickHandler = function (e) {
        // 刚在遮罩上拖动过，浏览器可能仍补发一次 click，这里忽略，避免误关
        if (new Date().getTime() - ins.lastTouchMove < 500) {
          return;
        }
        if (e.target === el) {
          closeMask(id);
        }
      };
      el.addEventListener('click', ins.clickHandler, false);
    }

    instances$1.push(ins);
    return el;
  }

  /**
   * 关闭遮罩
   * @param {String|HTMLElement} target 可选
   *       不传：关闭最后打开的一层
   *       传 'all'：关闭全部
   *       传 id 或节点：关闭指定遮罩
   * @return {Boolean} 是否关闭成功
   */
  function closeMask(target) {
    var ins = null;
    var i;

    if (target === 'all') {
      while (instances$1.length) {
        closeInstance$1(instances$1[instances$1.length - 1]);
      }
      return true;
    }

    if (target == null) {
      ins = instances$1.length ? instances$1[instances$1.length - 1] : null;
    } else if (isElement(target)) {
      for (i = 0; i < instances$1.length; i++) {
        if (instances$1[i].el === target) {
          ins = instances$1[i];
          break;
        }
      }
    } else if (typeof target === 'string') {
      ins = findById$1(normalizeId(target));
    }

    if (!ins) {
      warn('未找到要关闭的遮罩：' + target);
      return false;
    }
    closeInstance$1(ins);
    return true;
  }

  /**
   * @File    iframe.js
   * @Desc    MelUI Core：iframe 弹窗（标题 / 打叉 / 按钮 / 遮罩 / 内嵌模式）
   * @Version 0.1.1
   * @Date    2026-11-19
   * @PubDate 2026-11-20 12:14:00
   * @Author  ChenMufeng
   *
   * ── 层级定位：core 公开能力层 ────────────────────────────
   * 由 core/core.js 的 publicApi 白名单提升为 melui.openIframe / melui.closeIframe。
   *
   * 【依赖方向】只能依赖 util/base 与 core/internal；遮罩复用 core/mask.js，
   *            不另建一套锁滚动和遮罩单例。
   *
   * 【兼容说明】
   *   IE9：纯 ES5；不用 classList / inset / flex；高度按 px 计算，内容区高度实测后写入；
   *        按钮与标题全部用 textContent 赋值，避免拼接 HTML 造成注入。
   *   iOS：iframe 加载完成后，尝试把子页面 html/body 改成 relative/fixed + 全屏，
   *        解决部分机型 iframe 被内容撑开、子页面 fixed 元素贴不住底部的问题；
   *        同源访问失败时静默跳过，不影响主流程。
   *   HTTPS：当前页为 https、目标地址明确为 http 时，浏览器会拦截混合内容，
   *        打开前直接提示，不创建弹窗。
   * ──────────────────────────────────────────────────────
   */

  /* ==================== 默认参数 ==================== */

  var iframeDefaults = {
    url: '',
    caption: '',
    top: '1%',
    width: '98%',
    titleHeight: 35,
    titleFontSize: '',
    showCross: true,
    crossDirection: 'right',
    buttons: [],
    btnTheme: '',
    btnBgColor: [],
    btnDirection: 'horizontal',
    btnClickClose: false,
    btnCallBack: null,
    element: '',
    position: 'fixed',
    mask: true,
    params: {
      frameId: '',
      frameName: 'mel-frame-name',
      frameZindex: 0,
      frameRadius: true,
      frameBorder: true,
      maskId: '',
      maskZindex: 0,
      animation: {
        enable: true,
        direction: 'top'
      }
    },
    openCallBack: null,
    closeCallBack: null
  };

  /* ==================== 模块私有状态 ==================== */

  var iframeSeed = 0;
  var instances = [];

  /* ==================== 私有工具 ==================== */

  /**
   * 是否 iOS（含 iPad / iPod）
   * @return {Boolean}
   */
  function isIOS() {
    return /iphone|ipad|ipod/i.test(navigator.userAgent);
  }

  /**
   * 当前页面是否 HTTPS
   * @return {Boolean}
   */
  function isCurrentPageHttps() {
    return window.location.protocol === 'https:';
  }

  /**
   * 判断链接协议：true=https，false=http，null=相对路径 / 协议相对地址
   * @param {String} url
   * @return {Boolean|null}
   */
  function isUrlHttps(url) {
    var match;
    var proto;

    if (!url || typeof url !== 'string') {
      return false;
    }
    match = url.match(/^(https?:)\/\/|^\/\//i);
    if (!match) {
      return null;
    }
    proto = match[1];
    if (proto) {
      return proto.toLowerCase() === 'https:';
    }
    return null;
  }

  /**
   * 是否会被浏览器按混合内容拦截
   * @param {String} url
   * @return {Boolean}
   */
  function checkMixedContentRisk(url) {
    var pageHttps = isCurrentPageHttps();
    var urlHttps = isUrlHttps(url);

    if (!pageHttps) {
      return false;
    }
    if (urlHttps === true || urlHttps === null) {
      return false;
    }
    return true;
  }

  /**
   * 提示：优先 dialog 组件的 melui.alert，缺失时退回原生 alert
   * @param {String} message
   */
  function internalTip(message) {
    var plain;

    if (window.melui && typeof window.melui.alert === 'function') {
      try {
        window.melui.alert({
          message: String(message),
          buttons: [{ text: '知道了，马上修改', type: 'warning' }]
        });
        return;
      } catch (e) {
        /* 组件异常时退回原生提示 */
      }
    }
    plain = String(message)
      .replace(/<br\s*\/?>/gi, '\n')
      .replace(/<[^>]+>/g, '');
    window.alert(plain);
  }

  /**
   * 解析尺寸：百分比 / px / 纯数字
   * @param {String|Number} val
   * @param {Number} base 百分比的基准
   * @return {Object} { percent, px, style }
   */
  function parseSize(val, base) {
    var str = String(val == null ? '' : val).replace(/^\s+|\s+$/g, '');
    var num;

    if (str === '') {
      return { percent: null, px: 0, style: '0px' };
    }
    if (str.indexOf('%') > -1) {
      num = parseFloat(str.replace(/%/g, ''));
      if (isNaN(num)) {
        num = 0;
      }
      return { percent: num, px: base * num / 100, style: num + '%' };
    }
    num = parseFloat(str.replace(/px/g, ''));
    if (isNaN(num)) {
      num = 0;
    }
    return { percent: null, px: num, style: num + 'px' };
  }

  /**
   * 取窗口高度
   * @return {Number}
   */
  function getWinHeight() {
    return window.innerHeight ||
      document.documentElement.clientHeight ||
      document.body.clientHeight ||
      0;
  }

  /**
   * 按 id 查找 iframe 实例
   * @param {String} id
   * @return {Object|null}
   */
  function findById(id) {
    var i;
    for (i = 0; i < instances.length; i++) {
      if (instances[i].id === id) {
        return instances[i];
      }
    }
    return null;
  }

  /**
   * 遍历子页面 html / body，修正 iOS iframe 被内容撑开的问题
   * 同源限制访问失败时静默跳过
   * @param {HTMLElement} frame
   */
  function fixIOSFrame(frame) {
    var doc;
    var html;
    var body;

    try {
      doc = frame.contentDocument || (frame.contentWindow && frame.contentWindow.document);
      if (!doc) {
        return;
      }
      html = doc.documentElement;
      body = doc.body;
      if (html) {
        html.style.position = 'relative';
        html.style.width = '100%';
        html.style.height = '100%';
        html.style.overflow = 'hidden';
      }
      if (body) {
        body.style.position = 'fixed';
        body.style.top = '0';
        body.style.left = '0';
        body.style.width = '100%';
        body.style.height = '100%';
        body.style.overflowY = 'auto';
        body.style.webkitOverflowScrolling = 'touch';
      }
    } catch (e) {
      /* 跨域子页面无权访问，保持原样 */
    }
  }

  /**
   * 关闭单个实例
   * @param {Object} ins
   */
  function closeInstance(ins) {
    var idx;

    if (!ins) {
      return;
    }
    if (ins.resizeHandler) {
      if (window.removeEventListener) {
        window.removeEventListener('resize', ins.resizeHandler, false);
      } else if (window.detachEvent) {
        window.detachEvent('onresize', ins.resizeHandler);
      }
    }
    if (ins.maskId) {
      closeMask(ins.maskId);
    }
    removeEl(ins.root);

    idx = instances.indexOf(ins);
    if (idx > -1) {
      instances.splice(idx, 1);
    }

    if (typeof ins.opts.closeCallBack === 'function') {
      ins.opts.closeCallBack({ id: ins.id, el: ins.root });
    }
  }

  /* ==================== 对外 API ==================== */

  /**
   * 打开 iframe 弹窗
   * @param {Object} options 参数，沿用 openIframe 的命名习惯
   * @param {String} options.url 链接地址
   * @param {String} options.caption 标题
   * @param {String|Number} options.top 距顶部距离，默认 1%
   * @param {String|Number} options.width 宽度，默认 98%
   * @param {Number} options.titleHeight 标题栏高度，默认 35
   * @param {String} options.titleFontSize 标题字号，可空
   * @param {Boolean} options.showCross 是否显示打叉，默认 true
   * @param {String} options.crossDirection left / right，默认 right
   * @param {Array} options.buttons 按钮文字数组
   * @param {String} options.btnTheme 按钮主题，空 / back
   * @param {Array} options.btnBgColor 按钮背景色数组
   * @param {String} options.btnDirection horizontal / vertical
   * @param {Boolean} options.btnClickClose 点按钮是否关闭，默认 false
   * @param {Function} options.btnCallBack 按钮回调，ret 从 1 开始
   * @param {String|HTMLElement} options.element 挂载节点，默认 body
   * @param {String} options.position fixed / relative
   * @param {Boolean} options.mask 是否显示遮罩，默认 true
   * @param {Object} options.params 内部参数（frameId / frameName / frameZindex /
   *        frameRadius / frameBorder / maskId / maskZindex / animation）
   * @param {Function} options.openCallBack 打开完成回调
   * @param {Function} options.closeCallBack 关闭回调
   * @return {Object|null} { id, el, iframe, close }
   */
  function openIframe(options) {
    var userOpts = options || {};
    var opts = mergeObj(iframeDefaults, userOpts);
    var frameSeed = iframeSeed + 1;
    var params;
    var host;
    var position;
    var topInfo;
    var widthInfo;
    var baseHeight;
    var rootHeight;
    var frameZ;
    var maskZ;
    var maskId;
    var root;
    var cross;
    var infoBar;
    var title;
    var btnBar;
    var content;
    var frame;
    var frameId;
    var ins;
    var infoH;
    var i;
    var btn;

    opts.params = mergeObj(iframeDefaults.params, userOpts.params || {});
    opts.params.animation = mergeObj(
      iframeDefaults.params.animation,
      (userOpts.params && userOpts.params.animation) || {}
    );

    // 按钮只接受数组：传字符串时按数组下标取值会变成逐字符渲染
    if (Object.prototype.toString.call(opts.buttons) !== '[object Array]') {
      opts.buttons = [];
    }
    if (Object.prototype.toString.call(opts.btnBgColor) !== '[object Array]') {
      opts.btnBgColor = [];
    }

    if (!opts.url || typeof opts.url !== 'string') {
      warn('openIframe 缺少 url');
      return null;
    }
    if (checkMixedContentRisk(opts.url)) {
      internalTip('打开链接失败！<br>原因：目标链接为 HTTP 协议，当前页面为 HTTPS 协议，无法直接嵌入。请将目标链接升级为 HTTPS。');
      return null;
    }

    host = opts.element ? resolveElement(opts.element) : document.body;
    if (!host) {
      return null;
    }

    position = opts.position === 'relative' ? 'relative' : 'fixed';
    params = opts.params;

    iframeSeed = frameSeed;
    frameId = params.frameId
      ? String(params.frameId).replace(/[.#]/g, '')
      : 'mel-frame-' + frameSeed;
    // 同一页面重复传同一个 frameId 时避免生成重复 DOM id
    if (document.getElementById(frameId)) {
      frameId = frameId + '-' + frameSeed;
    }
    maskId = opts.mask === false
      ? ''
      : (params.maskId ? String(params.maskId).replace(/^#/, '') : 'mel-iframe-mask-' + frameSeed);

    frameZ = parseInt(params.frameZindex, 10);
    if (isNaN(frameZ) || frameZ <= 0) {
      frameZ = nextZIndex();
    }
    maskZ = parseInt(params.maskZindex, 10);
    if (isNaN(maskZ) || maskZ <= 0) {
      maskZ = Math.max(frameZ - 10, 1);
    }

    baseHeight = position === 'fixed'
      ? getWinHeight()
      : (host.clientHeight || getWinHeight());
    topInfo = parseSize(opts.top, baseHeight);
    widthInfo = parseSize(opts.width, host.clientWidth || getWinHeight());
    rootHeight = baseHeight - 2 * topInfo.px;
    if (rootHeight < 0) {
      rootHeight = 0;
    }

    root = createEl('div', 'mel-iframe');
    root.id = 'mel-iframe-' + frameSeed;
    // 按钮回调里可通过 this.close() 关闭当前窗口
    opts.close = function () {
      closeIframe(root.id);
    };
    root.style.position = position;
    root.style.boxSizing = 'border-box';
    root.style.top = topInfo.style;
    root.style.width = widthInfo.style;
    root.style.height = rootHeight + 'px';
    root.style.zIndex = frameZ;
    if (widthInfo.percent !== null) {
      root.style.left = ((100 - widthInfo.percent) / 2) + '%';
    } else {
      root.style.left = '50%';
      root.style.marginLeft = (-widthInfo.px / 2) + 'px';
    }
    if (params.frameBorder === false) {
      root.className += ' mel-iframe-no-border';
    }
    if (params.frameRadius === false) {
      root.className += ' mel-iframe-no-radius';
    }
    if (opts.btnTheme) {
      root.className += ' mel-iframe-theme-' + opts.btnTheme;
    }
    if (params.animation && params.animation.enable === true) {
      root.className += ' mel-iframe-animation-' + (params.animation.direction || 'top');
    }

    // 打叉
    if (opts.showCross !== false) {
      cross = createEl('div', 'mel-iframe-close ' + (opts.crossDirection === 'left' ? 'left' : 'right'));
      setText(cross, '×');
      cross.addEventListener('click', function () {
        closeIframe(root.id);
      }, false);
      root.appendChild(cross);
    }

    // 标题 + 按钮
    infoBar = null;
    if (opts.caption !== '' || (opts.buttons && opts.buttons.length)) {
      infoBar = createEl('div', 'mel-iframe-info');

      if (opts.caption !== '') {
        title = createEl('div', 'mel-iframe-title');
        var titleH = parseInt(opts.titleHeight, 10);
        if (isNaN(titleH) || titleH < 0) {
          titleH = 35;
        }
        title.style.height = titleH + 'px';
        title.style.lineHeight = titleH + 'px';
        if (opts.titleFontSize) {
          title.style.fontSize = String(opts.titleFontSize).replace(/px/g, '') + 'px';
        }
        setText(title, opts.caption);
        infoBar.appendChild(title);
      }

      if (opts.buttons && opts.buttons.length) {
        btnBar = createEl('div', 'mel-iframe-buttons ' + (opts.btnDirection === 'vertical' ? 'vertical' : 'horizontal'));
        for (i = 0; i < opts.buttons.length; i++) {
          btn = createEl('button', 'mel-iframe-btn mel-iframe-btn-' + (i + 1));
          btn.type = 'button';
          setText(btn, opts.buttons[i]);
          if (opts.btnBgColor && opts.btnBgColor[i]) {
            btn.style.backgroundColor = opts.btnBgColor[i];
          }
          btn.setAttribute('data-index', String(i + 1));
          btn.addEventListener('click', (function (index) {
            return function () {
              if (opts.btnClickClose) {
                closeIframe(root.id);
              }
              if (typeof opts.btnCallBack === 'function') {
                opts.btnCallBack.call(opts, index);
              }
            };
          })(i + 1), false);
          btnBar.appendChild(btn);
        }
        infoBar.appendChild(btnBar);
      }
      root.appendChild(infoBar);
    }

    // iframe 内容区
    content = createEl('div', 'mel-iframe-content');
    frame = document.createElement('iframe');
    frame.className = 'mel-iframe-frame';
    frame.id = frameId;
    frame.name = params.frameName || 'mel-frame-name';
    frame.setAttribute('frameborder', '0');
    frame.style.width = '100%';
    frame.style.height = '100%';
    frame.style.border = '0';
    frame.style.display = 'block';

    if (isIOS()) {
      frame.addEventListener('load', function () {
        fixIOSFrame(frame);
      }, false);
    }
    content.appendChild(frame);
    root.appendChild(content);
    host.appendChild(root);

    frame.src = opts.url;

    // 内容区高度 = 弹窗内高 - 标题按钮区高度（IE9 不支持 flex，只能实测后写 px）
    infoH = infoBar ? (infoBar.offsetHeight || 0) : 0;
    content.style.height = Math.max(0, (root.clientHeight || rootHeight) - infoH) + 'px';

    if (opts.mask !== false) {
      openMask({
        id: maskId,
        zIndex: maskZ,
        color: 'rgba(0,0,0,0.3)',
        lockScroll: true,
        clickClose: false
      });
    }

    ins = {
      id: root.id,
      root: root,
      iframe: frame,
      maskId: maskId,
      opts: opts,
      resizeHandler: null,
      close: function () {
        closeIframe(root.id);
      }
    };

    // 尺寸随窗口变化重算，避免缩小窗口后内容区还是旧高度
    ins.resizeHandler = function () {
      var newBase = position === 'fixed'
        ? getWinHeight()
        : (host.clientHeight || getWinHeight());
      var newTop = parseSize(opts.top, newBase);
      var newRootH = newBase - 2 * newTop.px;
      var newInfoH = infoBar ? (infoBar.offsetHeight || 0) : 0;
      if (newRootH < 0) {
        newRootH = 0;
      }

      root.style.top = newTop.style;
      root.style.height = newRootH + 'px';
      content.style.height = Math.max(0, (root.clientHeight || newRootH) - newInfoH) + 'px';
    };
    if (window.addEventListener) {
      window.addEventListener('resize', ins.resizeHandler, false);
    } else if (window.attachEvent) {
      window.attachEvent('onresize', ins.resizeHandler);
    }

    instances.push(ins);

    if (typeof opts.openCallBack === 'function') {
      opts.openCallBack.call(opts);
    }
    return {
      id: ins.id,
      el: root,
      iframe: frame,
      close: ins.close
    };
  }

  /**
   * 关闭 iframe 弹窗
   * @param {String|HTMLElement} target 可选
   *        不传：关闭最后打开的一个
   *        'all'：关闭全部
   *        id / 节点：关闭指定
   * @return {Boolean}
   */
  function closeIframe(target) {
    var ins = null;
    var i;

    if (target === 'all') {
      var snapshot = instances.slice();
      for (i = 0; i < snapshot.length; i++) {
        closeInstance(snapshot[i]);
      }
      return true;
    }

    if (target == null) {
      ins = instances.length ? instances[instances.length - 1] : null;
    } else if (target.nodeType === 1) {
      for (i = 0; i < instances.length; i++) {
        if (instances[i].root === target || instances[i].iframe === target) {
          ins = instances[i];
          break;
        }
      }
    } else if (typeof target === 'string') {
      ins = findById(target.replace(/^#/, ''));
    }

    if (!ins) {
      // 不传 target 且已经没有实例时属于正常情况（例如 btnClickClose 后再手动 close），
      // 只有明确指定了 id / 节点却找不到才提示
      if (target != null) {
        warn('未找到要关闭的 iframe：' + target);
      }
      return false;
    }
    closeInstance(ins);
    return true;
  }

  /**
   * @File    core.js
   * @Desc    MelUI Core 对外出口：只登记 publicApi 白名单，不导出、不暴露 Core 对象
   * @Version 0.1.6
   * @Date    2026-11-13
   * @PubDate 2026-11-19 15:49:00
   * @Author  ChenMufeng
   *
   * ── 文件职责：core 的对外出口（与 core.css 同目录同名，一眼对应）────
   * 只做两件事：import 各模块、登记 publicApi。本文件不写任何函数实现。
   *
   * 【命名规则】本项目入口文件与目录同名（core/core.js、util/util.js、
   *            util/base/base.js），不再使用 index.js，
   *            让文件名自带语义，避免一堆同名 index.js 分不清。
   *
   * 【对外形态】只导出 publicApi 白名单，由 src/index.js 挂到 melui 顶层。
   *            不导出 Core 对象 —— 业务侧不存在 melui.Core，
   *            内部实现不构成对外契约，将来重构不受限制。
   * 【内部复用】组件若需要 loading/遮罩，直接 import './loading.js' 的函数，
   *            不要绕到全局 melui 上取，避免被业务覆盖或受加载顺序影响。
   * ──────────────────────────────────────────────────────
   */

  /**
   * 唯一白名单：登记要提升到 melui.xxx 顶层的 API。
   * 只填真的在 core 里实现过、且允许业务直接用的函数。
   */
  var publicApi = {
    showLoading: showLoading,
    closeLoading: closeLoading,
    createSpinner: createSpinner,
    isLoading: isLoading,
    openMask: openMask,
    closeMask: closeMask,
    openIframe: openIframe,
    closeIframe: closeIframe
  };

  /**
   * @File    base.js
   * @Desc    MelUI Util 基础层出口：汇总类型判断与对象工具，供 core 与 components 共用
   * @Version 0.1.2
   * @Date    2026-11-13
   * @PubDate 2026-11-16 16:42:00
   * @Author  ChenMufeng
   *
   * ── 层级定位：共享基础层（base）──────────────────────────
   * 与 core/internal 的私有层不是一回事，看名字就能分辨：
   *   base    = 允许多方 import 的底层公共函数
   *   internal= 只允许本模块内部 import 的私有实现
   *
   * 【可见性】可共享：core、components、util 其它模块都可以 import 本文件。
   * 【打包归属】随主包 melui.js 打包，被引用到才进包，不会整目录塞进去。
   * 【对外形态】业务方通过 melui.util.xxx 调用，不直接 import 源码文件。
   * 【硬约束】纯函数、无副作用；禁止任何 DOM 操作；禁止 import core / components。
   *
   * 【命名规则】入口文件与目录同名（base/base.js），不用 index.js。
   * 【导入写法】本项目一律写完整文件名 + .js 后缀，不做目录简写：
   *            import * as UtilBase from './util/base/base.js';
   * ──────────────────────────────────────────────────────
   */

  var UtilBase = /*#__PURE__*/Object.freeze({
    __proto__: null,
    isPlainObject: isPlainObject,
    isArray: isArray,
    isFunction: isFunction,
    isNumber: isNumber,
    isString: isString,
    isElement: isElement$1,
    mergeObj: mergeObj,
    shallowCopy: shallowCopy
  });

  /**
   * @File    index.js
   * @Desc    MelUI 全量入口：CSS 集中导入 + 组件 JS 引入 + core/util 装配
   * @Version 0.1.6
   * @Date    2026-11-13
   * @PubDate 2026-11-19 15:49:00
   * @Author  ChenMufeng
   *
   * ── 文件职责：全量打包入口 ───────────────────────────────
   * 1. 顶部集中导入全部 CSS，决定 melui.css 的输出顺序；
   * 2. 下方引入全部组件 JS（组件执行时自己挂到 window.MelUi）；
   * 3. 最后装配 core 白名单与 util/base，并把 window.melui 指向同一对象。
   *
   * 【CSS 标记】CSS 导入包在 __ROLLUP_ONLY__ 块注释里：
   *  - 浏览器 ESM 调试时整块是注释，不会请求 css，不报 MIME 错；
   *  - rollup 构建时由 activateRollupOnly 插件解开，交给 postcss 收集合并。
   *  该块内只允许写 css import，JS import 一律放块外。
   * 【导入写法】一律写完整文件名 + .js 后缀，不做目录简写。
   * ──────────────────────────────────────────────────────
   */

  // 复用组件已经建好的命名空间，不要新建
  var MelUiNS = window.MelUi || (window.MelUi = {});
  var key;

  // 若页面先加载了 melui-util.js，melui.util 里已经有全套扩展工具，
  // 这里要把它们保留下来，不能被主包的 util/base 覆盖掉
  var existedUtil = (window.melui && window.melui.util) || null;

  // 白名单里的高频 API 扁平到顶层：melui.showLoading()，不用写 .Core
  // 注意：core/core.js 不再导出 Core 对象，对外不存在 melui.Core
  for (key in publicApi) {
    if (Object.prototype.hasOwnProperty.call(publicApi, key)) {
      MelUiNS[key] = publicApi[key];
    }
  }

  // 主包内置基础工具：来自 util/base（共享层，不是私有层）
  // ⚠️ 不能把 UtilBase 直接赋给 melui.util：`import * as` 在 rollup 产物里是
  //    Object.freeze 出来的只读命名空间对象，一旦挂上去，util 扩展包再按 key
  //    合并就会报 Cannot assign to read only property，业务也改不动。
  //    这里先复制成普通对象，再合并进已有的 util。
  var baseUtil = {};
  for (key in UtilBase) {
    if (Object.prototype.hasOwnProperty.call(UtilBase, key)) {
      baseUtil[key] = UtilBase[key];
    }
  }

  var mergedUtil = existedUtil || {};
  for (key in baseUtil) {
    if (Object.prototype.hasOwnProperty.call(baseUtil, key)) {
      mergedUtil[key] = baseUtil[key];
    }
  }
  MelUiNS.util = mergedUtil;

  // 小写 melui 只是别名，指向同一个对象，不产生第二份状态
  window.melui = MelUiNS;


  //~~~~~~~~~~~~~~~~~~~~~~~~
  // · 导出
  //~~~~~~~~~~~~~~~~~~~~~~~~
  // 写到 export default 这一行入口就结束了。里面看不到任何 window.MelUi.Table = Table，
  // 因为组件自己挂好了，入口再挂一遍就是重复。
  var index = window.MelUi;

  return index;

}));
