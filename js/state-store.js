/* ==================================================================
   FWRT v10.0 — STATE STORE, STORAGE, PAGES, HISTORY & CLIPBOARD
   Dual-mode Zero-Build IIFE namespace: window.Fwrt.Store
================================================================== */
(function (global) {
  'use strict';

  var Fwrt = (global.Fwrt = global.Fwrt || {});
  var NS = 'http://www.w3.org/2000/svg';
  var FONT = "Inter, 'Plus Jakarta Sans', system-ui, -apple-system, 'Segoe UI', Roboto, Arial, sans-serif";
  var GRID = 20;
  var MIN_FONT = 5;
  var MAX_FONT = 72;
  var STORAGE_KEY = 'fwrt-flowchart-v8';
  var LEGACY_KEYS = ['fwrt-flowchart-v8', 'fwrt-flowchart-v7', 'fwrt-flowchart-v6', 'fwrt-flowchart-v5', 'fwrt-flowchart-v4', 'fwrt-flowchart'];
  var BACKUP_KEY = 'fwrt-backups';
  var BACKUP_MAX = 8;

  var COLOR_RE = /^(#[0-9a-f]{3,8}|rgb\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}\s*\)|rgba\(\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*\d{1,3}\s*,\s*(0|1|0?\.\d+)\s*\)|transparent|none|currentColor)$/i;

  function sanitizeColor(val, fallback) {
    if (typeof val !== 'string') return fallback;
    var t = val.trim();
    return COLOR_RE.test(t) ? t : fallback;
  }

  function sanitizeHexInput(val, fallback) {
    if (typeof val !== 'string') return fallback || '#2563eb';
    var t = val.trim();
    if (/^#[0-9a-f]{6}$/i.test(t)) return t;
    if (/^#[0-9a-f]{3}$/i.test(t)) {
      return '#' + t[1] + t[1] + t[2] + t[2] + t[3] + t[3];
    }
    return fallback || '#2563eb';
  }

  function $(id) {
    return typeof document !== 'undefined' ? document.getElementById(id) : null;
  }

  function el(tag, attrs, children) {
    var node = document.createElement(tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (k) {
        var v = attrs[k];
        if (v === undefined || v === null) return;
        if (k === 'className') node.className = v;
        else if (k === 'textContent') node.textContent = v;
        else if (k === 'style' && typeof v === 'object') Object.assign(node.style, v);
        else if (k.indexOf('on') === 0 && typeof v === 'function') node.addEventListener(k.slice(2).toLowerCase(), v);
        else if (k === 'dataset' && typeof v === 'object') {
          Object.keys(v).forEach(function (dk) { node.dataset[dk] = v[dk]; });
        } else if (k === 'checked' || k === 'disabled' || k === 'selected' || k === 'readOnly') {
          node[k] = !!v;
        } else {
          node.setAttribute(k, String(v));
        }
      });
    }
    if (children !== undefined && children !== null) {
      var list = Array.isArray(children) ? children : [children];
      list.forEach(function (c) {
        if (c === undefined || c === null) return;
        if (typeof c === 'string' || typeof c === 'number') node.appendChild(document.createTextNode(String(c)));
        else node.appendChild(c);
      });
    }
    return node;
  }

  function svgEl(tag, attrs) {
    var e = document.createElementNS(NS, tag);
    if (attrs) {
      Object.keys(attrs).forEach(function (k) {
        if (attrs[k] !== undefined && attrs[k] !== null) e.setAttribute(k, String(attrs[k]));
      });
    }
    return e;
  }

  function uid() {
    return 'n' + Math.random().toString(36).slice(2, 9) + Date.now().toString(36).slice(-3);
  }

  function clamp(v, a, b) {
    var num = Number(v);
    if (!Number.isFinite(num)) return a;
    return Math.min(b, Math.max(a, num));
  }

  var _storageWarnShown = false;
  var safeStorage = {
    get: function (k, d) {
      try {
        var v = global.localStorage ? global.localStorage.getItem(k) : null;
        return v == null ? d : v;
      } catch (_) {
        return d;
      }
    },
    set: function (k, v) {
      try {
        if (global.localStorage) global.localStorage.setItem(k, String(v));
        return true;
      } catch (err) {
        if (!_storageWarnShown) {
          _storageWarnShown = true;
          toast('Bộ nhớ trình duyệt sắp đầy, hãy tải file JSON để sao lưu!', 'warning');
        }
        return false;
      }
    },
    remove: function (k) {
      try {
        if (global.localStorage) global.localStorage.removeItem(k);
        return true;
      } catch (_) {
        return false;
      }
    }
  };

  var _toastTimer = null;
  function toast(text, type) {
    if (typeof document === 'undefined') return;
    var t = $('toast');
    if (!t) return;
    var cls = type || 'info';
    var icons = { success: '✓', warning: '⚠', danger: '✕', info: 'ℹ' };
    t.className = 'toast show ' + cls;
    var ic = t.querySelector('.toast-icon');
    var tx = t.querySelector('.toast-text');
    if (ic) ic.textContent = icons[cls] || 'ℹ';
    if (tx) tx.textContent = String(text || '');
    clearTimeout(_toastTimer);
    _toastTimer = setTimeout(function () {
      t.classList.remove('show');
    }, 2600);
  }

  /* ---------- Native <dialog> Helper with Safari backdrop fallback ---------- */
  function setupDialog(dialogEl, onCancelCb) {
    if (!dialogEl) return;
    var downInside = false;
    dialogEl.addEventListener('pointerdown', function (e) {
      var r = dialogEl.getBoundingClientRect();
      downInside = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
    });
    dialogEl.addEventListener('pointerup', function (e) {
      if (downInside) return;
      var r = dialogEl.getBoundingClientRect();
      var upInside = e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom;
      if (!upInside && dialogEl.open && e.target === dialogEl) {
        dialogEl.close('backdrop');
      }
    });
    dialogEl.addEventListener('close', function () {
      if (typeof onCancelCb === 'function' && dialogEl.returnValue !== 'ok') {
        onCancelCb(dialogEl.returnValue);
      }
      dialogEl.returnValue = '';
    });
  }

  var _dlgResolver = null;
  var _dlgKind = 'alert';

  function showDialog(opts) {
    var modal = $('dlgModal');
    if (!modal) return Promise.resolve(opts.kind === 'prompt' ? null : false);
    if (_dlgResolver) {
      var prev = _dlgResolver;
      _dlgResolver = null;
      prev(opts.kind === 'prompt' ? null : false);
    }
    _dlgKind = opts.kind || 'alert';
    var titleEl = $('dlgTitle');
    var msgEl = $('dlgMessage');
    var inpEl = $('dlgInput');
    var cancelBtn = $('dlgCancel');
    var okBtn = $('dlgOk');
    if (titleEl) titleEl.textContent = opts.title || (_dlgKind === 'confirm' ? 'Xác nhận' : _dlgKind === 'prompt' ? 'Nhập thông tin' : 'Thông báo');
    if (msgEl) msgEl.textContent = opts.message || '';
    if (inpEl) {
      if (_dlgKind === 'prompt') {
        inpEl.style.display = 'block';
        inpEl.value = opts.defaultValue != null ? String(opts.defaultValue) : '';
        inpEl.placeholder = opts.placeholder || '';
      } else {
        inpEl.style.display = 'none';
      }
    }
    if (cancelBtn) cancelBtn.style.display = _dlgKind === 'alert' ? 'none' : '';
    if (okBtn) okBtn.textContent = opts.okText || 'OK';

    if (!modal.dataset.fwrtBound) {
      modal.dataset.fwrtBound = '1';
      setupDialog(modal, function () {
        if (_dlgResolver) {
          var r = _dlgResolver;
          _dlgResolver = null;
          r(_dlgKind === 'prompt' ? null : false);
        }
      });
      if (okBtn) okBtn.addEventListener('click', okDialog);
      if (cancelBtn) cancelBtn.addEventListener('click', cancelDialog);
      var xBtn = $('dlgClose');
      if (xBtn) xBtn.addEventListener('click', cancelDialog);
      if (inpEl) {
        inpEl.addEventListener('keydown', function (e) {
          if (e.key === 'Enter') { e.preventDefault(); okDialog(); }
        });
      }
    }

    if (!modal.open) modal.showModal();
    if (_dlgKind === 'prompt' && inpEl) {
      setTimeout(function () { inpEl.focus(); inpEl.select(); }, 30);
    } else if (okBtn) {
      setTimeout(function () { okBtn.focus(); }, 30);
    }
    return new Promise(function (resolve) { _dlgResolver = resolve; });
  }

  function okDialog() {
    var modal = $('dlgModal');
    var inpEl = $('dlgInput');
    var r = _dlgResolver;
    _dlgResolver = null;
    var val = _dlgKind === 'prompt' ? (inpEl ? inpEl.value : '') : true;
    if (modal && modal.open) modal.close('ok');
    if (r) r(val);
  }

  function cancelDialog() {
    var modal = $('dlgModal');
    var r = _dlgResolver;
    _dlgResolver = null;
    if (modal && modal.open) modal.close('cancel');
    if (r) r(_dlgKind === 'prompt' ? null : false);
  }

  function showConfirm(msg, opts) { return showDialog(Object.assign({ kind: 'confirm', message: msg }, opts || {})); }
  function showPrompt(msg, def, opts) { return showDialog(Object.assign({ kind: 'prompt', message: msg, defaultValue: def }, opts || {})); }
  function showAlert(msg, opts) { return showDialog(Object.assign({ kind: 'alert', message: msg }, opts || {})); }

  /* ---------- Mutable Application State ---------- */
  function readJsonPref(key, fallback) {
    try {
      var raw = safeStorage.get(key, null);
      if (!raw) return fallback;
      var parsed = JSON.parse(raw);
      return parsed != null ? parsed : fallback;
    } catch (_) {
      return fallback;
    }
  }

  function initDarkMode() {
    var bari = safeStorage.get('bari_theme', null);
    if (bari === 'dark' || bari === 'light') return bari === 'dark';
    var fw = safeStorage.get('fwrt-dark', null);
    if (fw === '1' || fw === '0') return fw === '1';
    return typeof global.matchMedia === 'function' && global.matchMedia('(prefers-color-scheme: dark)').matches;
  }

  var state = {
    pages: [],
    activePageId: null,
    nodes: [],
    edges: [],
    groups: [],
    layers: [{ id: 'default', name: 'Mặc định', visible: true, locked: false }],
    watermark: { text: '', opacity: 0.14, angle: -28 },
    view: { x: 0, y: 0, k: 1 },
    selected: { nodes: new Set(), edges: new Set() },
    currentLayerId: 'default',
    darkMode: initDarkMode(),
    lastCreatedShape: safeStorage.get('fwrt-last-shape', 'rect'),
    lastStyle: readJsonPref('fwrt-last-style', {}),
    lastEdgeStyle: readJsonPref('fwrt-last-edge-style', {}),
    recentColors: readJsonPref('fwrt-recent-colors', []),
    paletteHidden: safeStorage.get('fwrt-palette-hidden', '0') === '1',
    snapToGrid: false,
    splitPorts: true,
    showGuides: true,
    lineJumps: true,
    showPerfBadge: false,
    linkTargetId: null,
    styleClipboard: null,
    clipboard: null,
    currentGuides: [],
    searchHighlightIds: new Set(),
    searchMatches: [],
    searchCursor: -1,
    editingNodeId: null,
    history: [],
    hIndex: -1,
    hooks: {
      render: function () {},
      renderTabs: function () {},
      updateInspector: function () {},
      applyWatermark: function () {}
    }
  };

  function defaultLayers() {
    return [{ id: 'default', name: 'Mặc định', visible: true, locked: false }];
  }

  function normalizeWatermark(wm) {
    if (!wm) return { text: '', opacity: 0.14, angle: -28 };
    if (typeof wm === 'string') return { text: wm.trim(), opacity: 0.14, angle: -28 };
    return {
      text: String(wm.text || '').trim(),
      opacity: clamp(wm.opacity != null ? wm.opacity : 0.14, 0.04, 0.5),
      angle: clamp(wm.angle != null ? wm.angle : -28, -75, 75)
    };
  }

  function normalizeLayers(list) {
    if (!Array.isArray(list) || !list.length) return defaultLayers();
    var out = list.map(function (l) {
      return {
        id: String((l && l.id) || uid()),
        name: String((l && l.name) || 'Layer'),
        visible: l && l.visible !== undefined ? !!l.visible : true,
        locked: l && l.locked !== undefined ? !!l.locked : false
      };
    });
    if (!out.some(function (l) { return l.id === 'default'; })) {
      out.unshift({ id: 'default', name: 'Mặc định', visible: true, locked: false });
    }
    return out;
  }

  function normalizeGroups(list, validNodeIds) {
    if (!Array.isArray(list)) return [];
    return list.map(function (g) {
      var members = Array.isArray(g && g.memberIds) ? g.memberIds.map(String) : [];
      if (validNodeIds) members = members.filter(function (id) { return validNodeIds.has(id); });
      return {
        id: String((g && g.id) || uid()),
        name: String((g && g.name) || 'Nhóm'),
        memberIds: members,
        color: sanitizeColor(g && g.color, '#6366f1')
      };
    }).filter(function (g) { return g.memberIds.length > 0; });
  }

  function getNode(id) {
    for (var i = 0; i < state.nodes.length; i++) {
      if (state.nodes[i].id === id) return state.nodes[i];
    }
    return null;
  }

  function getEdge(id) {
    for (var i = 0; i < state.edges.length; i++) {
      if (state.edges[i].id === id) return state.edges[i];
    }
    return null;
  }

  function getLayer(id) {
    var target = id || 'default';
    for (var i = 0; i < state.layers.length; i++) {
      if (state.layers[i].id === target) return state.layers[i];
    }
    return state.layers[0] || { id: 'default', name: 'Mặc định', visible: true, locked: false };
  }

  function migrateNode(n) {
    if (!n || typeof n !== 'object') return;
    var Shapes = Fwrt.Shapes;
    var def = (Shapes && Shapes.SHAPES[n.type]) || { w: 172, h: 70, fill: '#dbeafe', stroke: '#2563eb' };
    var keyMap = {
      rectangle: 'rect', rounded: 'rect_round', rounded_rect: 'rect_round',
      terminator: 'oval', process: 'rect', decision: 'diamond',
      io: 'parallelogram', data: 'parallelogram', database: 'cylinder',
      db: 'cylinder', subroutine: 'predefined', comment: 'note', sticky: 'note'
    };
    if (n.type && keyMap[n.type]) n.type = keyMap[n.type];
    if (Shapes && !Shapes.SHAPES[n.type]) n.type = 'rect';

    n.id = String(n.id || uid());
    n.x = Number.isFinite(Number(n.x)) ? Number(n.x) : 0;
    n.y = Number.isFinite(Number(n.y)) ? Number(n.y) : 0;
    n.w = clamp(n.w != null ? n.w : def.w, 24, 3000);
    n.h = clamp(n.h != null ? n.h : def.h, 20, 3000);
    n.text = String(n.text != null ? n.text : '');
    n.fill = sanitizeColor(n.fill, def.fill);
    n.stroke = sanitizeColor(n.stroke, def.stroke);
    n.textColor = sanitizeColor(n.textColor, '#1e2433');
    n.fontSize = clamp(n.fontSize != null ? n.fontSize : 14, MIN_FONT, MAX_FONT);
    n.strokeWidth = clamp(n.strokeWidth != null ? n.strokeWidth : 2, 0.5, 16);
    n.bold = !!n.bold;
    n.italic = !!n.italic;
    if (n.autoFit === undefined) n.autoFit = true;
    n.hAlign = (n.hAlign === 'left' || n.hAlign === 'right') ? n.hAlign : 'center';
    n.vAlign = (n.vAlign === 'top' || n.vAlign === 'bottom') ? n.vAlign : 'middle';
    n.locked = !!n.locked;
    n.sticky = !!n.sticky;
    if (!n.layerId) n.layerId = 'default';
    if (!Array.isArray(n.tags)) n.tags = [];
    else n.tags = n.tags.map(function (t) { return String(t).trim(); }).filter(Boolean);
    if (n.groupId === undefined) n.groupId = null;
    if (n.type === 'tag') {
      if (!n.capStart) n.capStart = 'point';
      if (!n.capEnd) n.capEnd = 'round';
      if (n.capLinked === undefined) n.capLinked = n.capStart === n.capEnd;
    }
  }

  function migrateEdge(e) {
    if (!e || typeof e !== 'object') return;
    e.id = String(e.id || uid());
    e.from = String(e.from || '');
    e.to = String(e.to || '');
    e.fromSide = e.fromSide || 'auto';
    e.toSide = e.toSide || 'auto';
    e.label = String(e.label != null ? e.label : '');
    e.color = sanitizeColor(e.color, '#7c869e');
    e.width = clamp(e.width != null ? e.width : 2, 1, 12);
    if (e.arrowEnd === undefined) e.arrowEnd = true;
    if (e.arrowStart === undefined) e.arrowStart = false;
    e.arrowStyle = e.arrowStyle || 'solid';
    e.arrowStyleStart = e.arrowStyleStart || e.arrowStyle;
    if (!e.lineStyle) e.lineStyle = e.dashed ? 'dashed' : 'solid';
    e.routing = e.routing || 'orthogonal';
    e.labelFontSize = clamp(e.labelFontSize != null ? e.labelFontSize : 11.5, MIN_FONT, MAX_FONT);
    e.labelColor = sanitizeColor(e.labelColor, '#475569');
    e.labelBold = !!e.labelBold;
    e.labelItalic = !!e.labelItalic;
    if (e.labelBg === undefined) e.labelBg = true;
    if (e.cornerRadius === undefined) e.cornerRadius = 12;
    else e.cornerRadius = clamp(e.cornerRadius, 0, 48);
    e.bendOffset = clamp(e.bendOffset != null ? e.bendOffset : 0, -600, 600);
    if (e.labelT === undefined) e.labelT = 0.5;
    else e.labelT = clamp(e.labelT, 0.05, 0.95);
    e.portSplitMode = (e.portSplitMode === 'split' || e.portSplitMode === 'merge') ? e.portSplitMode : 'auto';
  }

  /* ---------- Pages ---------- */
  function newPage(name) {
    return {
      id: 'p' + Date.now() + Math.random().toString(36).slice(2, 6),
      name: name || ('Trang ' + (state.pages.length + 1)),
      nodes: [],
      edges: [],
      groups: [],
      layers: defaultLayers(),
      watermark: { text: '', opacity: 0.14, angle: -28 },
      view: { x: 0, y: 0, k: 1 }
    };
  }

  function saveCurrentPage() {
    var p = state.pages.find(function (x) { return x.id === state.activePageId; });
    if (p) {
      p.nodes = state.nodes;
      p.edges = state.edges;
      p.groups = state.groups;
      p.layers = state.layers;
      p.watermark = normalizeWatermark(state.watermark);
      p.view = { x: state.view.x, y: state.view.y, k: state.view.k };
    }
  }

  function loadPage(id) {
    saveCurrentPage();
    var p = state.pages.find(function (x) { return x.id === id; });
    if (!p) return;
    state.activePageId = id;
    state.nodes = p.nodes || [];
    state.edges = p.edges || [];
    state.layers = normalizeLayers(p.layers);
    var nodeIds = new Set(state.nodes.map(function (n) { return n.id; }));
    state.groups = normalizeGroups(p.groups, nodeIds);
    state.watermark = normalizeWatermark(p.watermark);
    state.view.x = p.view ? p.view.x : 0;
    state.view.y = p.view ? p.view.y : 0;
    state.view.k = p.view ? clamp(p.view.k, 0.12, 4) : 1;
    if (!state.layers.some(function (l) { return l.id === state.currentLayerId; })) {
      state.currentLayerId = state.layers[0].id;
    }
    state.selected.nodes.clear();
    state.selected.edges.clear();
    state.history = [];
    state.hIndex = -1;
    state.hooks.applyWatermark();
    state.hooks.render();
    pushHistory();
    updateUndoButtons();
    state.hooks.renderTabs();
  }

  function addPage() {
    saveCurrentPage();
    var p = newPage();
    var wrap = $('canvasWrap');
    if (wrap) {
      p.view.x = wrap.clientWidth / 2;
      p.view.y = wrap.clientHeight / 2;
    }
    state.pages.push(p);
    loadPage(p.id);
    toast('Đã tạo ' + p.name, 'success');
  }

  function removePage(id) {
    if (state.pages.length <= 1) {
      toast('Không thể xoá trang cuối', 'warning');
      return;
    }
    var idx = state.pages.findIndex(function (p) { return p.id === id; });
    if (idx < 0) return;
    var wasActive = state.activePageId === id;
    state.pages.splice(idx, 1);
    if (wasActive) loadPage(state.pages[Math.min(idx, state.pages.length - 1)].id);
    else {
      state.hooks.renderTabs();
      autoSave();
    }
    toast('Đã đóng tab', 'success');
  }

  function renamePage(id) {
    var p = state.pages.find(function (x) { return x.id === id; });
    if (!p) return Promise.resolve();
    return showPrompt('Đổi tên trang:', p.name, { title: 'Đổi tên trang', okText: 'Lưu' }).then(function (name) {
      if (name !== null && name.trim()) {
        p.name = name.trim();
        state.hooks.renderTabs();
        autoSave();
        toast('Đã đổi tên', 'success');
      }
    });
  }

  function duplicatePage(id) {
    saveCurrentPage();
    var p = state.pages.find(function (x) { return x.id === id; });
    if (!p) return;
    var np = newPage(p.name + ' (copy)');
    var idMap = new Map();
    var groupMap = new Map();
    np.layers = normalizeLayers(JSON.parse(JSON.stringify(p.layers || defaultLayers())));
    np.watermark = normalizeWatermark(p.watermark);
    np.groups = (p.groups || []).map(function (g) {
      var ngid = uid();
      groupMap.set(g.id, ngid);
      return { id: ngid, name: g.name, memberIds: [], color: g.color || '#6366f1' };
    });
    np.nodes = JSON.parse(JSON.stringify(p.nodes || []));
    np.nodes.forEach(function (n) {
      var old = n.id;
      n.id = uid();
      idMap.set(old, n.id);
      if (n.groupId && groupMap.has(n.groupId)) n.groupId = groupMap.get(n.groupId);
      else n.groupId = null;
    });
    np.groups.forEach(function (ng, idx) {
      var orig = p.groups[idx];
      ng.memberIds = (orig.memberIds || []).map(function (mid) { return idMap.get(mid); }).filter(Boolean);
    });
    np.groups = np.groups.filter(function (g) { return g.memberIds.length > 0; });
    np.edges = JSON.parse(JSON.stringify(p.edges || []));
    np.edges.forEach(function (e) {
      e.id = uid();
      e.from = idMap.get(e.from) || e.from;
      e.to = idMap.get(e.to) || e.to;
    });
    np.view = { x: p.view.x, y: p.view.y, k: p.view.k };
    state.pages.push(np);
    state.hooks.renderTabs();
    autoSave();
    toast('Đã nhân bản → ' + np.name, 'success');
  }

  function closeOtherPages(keepId, dir) {
    saveCurrentPage();
    var idx = state.pages.findIndex(function (p) { return p.id === keepId; });
    if (idx < 0) return;
    if (dir === 'right') state.pages = state.pages.slice(0, idx + 1);
    else if (dir === 'left') state.pages = state.pages.slice(idx);
    else state.pages = [state.pages[idx]];

    if (!state.pages.some(function (p) { return p.id === state.activePageId; })) {
      state.activePageId = state.pages[0].id;
      var active = state.pages[0];
      state.nodes = active.nodes;
      state.edges = active.edges;
      state.groups = active.groups || [];
      state.layers = normalizeLayers(active.layers);
      state.watermark = normalizeWatermark(active.watermark);
      state.view.x = active.view.x;
      state.view.y = active.view.y;
      state.view.k = active.view.k;
      state.selected.nodes.clear();
      state.selected.edges.clear();
      state.history = [];
      state.hIndex = -1;
      state.hooks.applyWatermark();
      state.hooks.render();
      pushHistory();
      updateUndoButtons();
    } else {
      autoSave();
    }
    state.hooks.renderTabs();
    toast('Đã đóng các tab khác', 'success');
  }

  function reorderPages(dragId, targetId) {
    var fromIdx = state.pages.findIndex(function (p) { return p.id === dragId; });
    var toIdx = state.pages.findIndex(function (p) { return p.id === targetId; });
    if (fromIdx < 0 || toIdx < 0 || fromIdx === toIdx) return;
    var moved = state.pages.splice(fromIdx, 1)[0];
    state.pages.splice(toIdx, 0, moved);
    state.hooks.renderTabs();
    autoSave();
  }

  function gotoPageIndex(i) {
    if (i >= 0 && i < state.pages.length) loadPage(state.pages[i].id);
  }
  function nextPage() {
    var i = state.pages.findIndex(function (p) { return p.id === state.activePageId; });
    if (state.pages.length > 1) gotoPageIndex((i + 1) % state.pages.length);
  }
  function prevPage() {
    var i = state.pages.findIndex(function (p) { return p.id === state.activePageId; });
    if (state.pages.length > 1) gotoPageIndex((i - 1 + state.pages.length) % state.pages.length);
  }

  /* ---------- History (Undo / Redo) ---------- */
  function snapshot() {
    return JSON.stringify({
      nodes: state.nodes,
      edges: state.edges,
      groups: state.groups,
      layers: state.layers,
      watermark: state.watermark
    });
  }

  function pushHistory() {
    var s = snapshot();
    if (state.history[state.hIndex] === s) return;
    state.history = state.history.slice(0, state.hIndex + 1);
    state.history.push(s);
    if (state.history.length > 150) state.history.shift();
    state.hIndex = state.history.length - 1;
    updateUndoButtons();
    autoSave();
  }

  function applySnapshot(s) {
    var d = JSON.parse(s);
    state.nodes = d.nodes || [];
    state.edges = d.edges || [];
    state.groups = d.groups || [];
    state.layers = normalizeLayers(d.layers);
    state.watermark = normalizeWatermark(d.watermark);
    state.selected.nodes.clear();
    state.selected.edges.clear();
    state.hooks.applyWatermark();
    state.hooks.render();
    autoSave();
  }

  function undo() {
    if (state.hIndex > 0) {
      state.hIndex--;
      applySnapshot(state.history[state.hIndex]);
      updateUndoButtons();
    }
  }

  function redo() {
    if (state.hIndex < state.history.length - 1) {
      state.hIndex++;
      applySnapshot(state.history[state.hIndex]);
      updateUndoButtons();
    }
  }

  function updateUndoButtons() {
    var bu = $('btnUndo');
    var br = $('btnRedo');
    if (bu) bu.disabled = state.hIndex <= 0;
    if (br) br.disabled = state.hIndex >= state.history.length - 1;
  }

  /* ---------- Persistence (AutoSave + Sync Flush + Backup) ---------- */
  function serializeDocument() {
    saveCurrentPage();
    return {
      app: 'Fwrt',
      version: 10,
      savedAt: new Date().toISOString(),
      activePageId: state.activePageId,
      pages: state.pages.map(function (p) {
        return {
          id: p.id,
          name: p.name,
          nodes: p.nodes || [],
          edges: p.edges || [],
          groups: p.groups || [],
          layers: normalizeLayers(p.layers),
          watermark: normalizeWatermark(p.watermark),
          view: p.view || { x: 0, y: 0, k: 1 }
        };
      })
    };
  }

  var _autoSaveTimer = null;
  function autoSaveSync() {
    clearTimeout(_autoSaveTimer);
    try {
      var payload = serializeDocument();
      safeStorage.set(STORAGE_KEY, JSON.stringify(payload));
    } catch (_) {}
  }

  function autoSave() {
    clearTimeout(_autoSaveTimer);
    _autoSaveTimer = setTimeout(autoSaveSync, 350);
  }

  function loadPagesFromPayload(d) {
    if (!d || typeof d !== 'object') return false;
    var loadedPages = [];
    if (Array.isArray(d.pages) && d.pages.length) {
      loadedPages = d.pages.map(function (p, idx) {
        var ns = Array.isArray(p.nodes) ? p.nodes : [];
        var es = Array.isArray(p.edges) ? p.edges : [];
        ns.forEach(migrateNode);
        es.forEach(migrateEdge);
        var validIds = new Set(ns.map(function (n) { return n.id; }));
        return {
          id: String(p.id || ('p' + Date.now() + '_' + idx)),
          name: String(p.name || ('Trang ' + (idx + 1))),
          nodes: ns,
          edges: es,
          groups: normalizeGroups(p.groups, validIds),
          layers: normalizeLayers(p.layers),
          watermark: normalizeWatermark(p.watermark || d.watermark),
          view: p.view && Number.isFinite(p.view.x) ? p.view : { x: 0, y: 0, k: 1 }
        };
      });
    } else if (Array.isArray(d.nodes)) {
      var singleNodes = d.nodes;
      var singleEdges = Array.isArray(d.edges) ? d.edges : [];
      singleNodes.forEach(migrateNode);
      singleEdges.forEach(migrateEdge);
      var singleIds = new Set(singleNodes.map(function (n) { return n.id; }));
      loadedPages = [{
        id: 'p' + Date.now(),
        name: 'Trang 1',
        nodes: singleNodes,
        edges: singleEdges,
        groups: normalizeGroups(d.groups, singleIds),
        layers: normalizeLayers(d.layers),
        watermark: normalizeWatermark(d.watermark),
        view: d.view || { x: 0, y: 0, k: 1 }
      }];
    } else {
      return false;
    }
    if (!loadedPages.length) return false;

    state.pages = loadedPages;
    var found = d.activePageId && state.pages.find(function (p) { return p.id === d.activePageId; });
    state.activePageId = found ? found.id : state.pages[0].id;
    var active = state.pages.find(function (p) { return p.id === state.activePageId; });
    state.nodes = active.nodes;
    state.edges = active.edges;
    state.groups = active.groups || [];
    state.layers = normalizeLayers(active.layers);
    state.watermark = normalizeWatermark(active.watermark);
    state.view.x = active.view.x;
    state.view.y = active.view.y;
    state.view.k = clamp(active.view.k || 1, 0.12, 4);
    state.currentLayerId = state.layers[0].id;
    return true;
  }

  function loadAutoSave() {
    try {
      var raw = null;
      for (var i = 0; i < LEGACY_KEYS.length; i++) {
        raw = safeStorage.get(LEGACY_KEYS[i], null);
        if (raw) break;
      }
      if (!raw) return false;
      var parsed = JSON.parse(raw);
      return loadPagesFromPayload(parsed);
    } catch (_) {
      return false;
    }
  }

  function listBackups() {
    try {
      var parsed = JSON.parse(safeStorage.get(BACKUP_KEY, '[]'));
      return Array.isArray(parsed) ? parsed : [];
    } catch (_) {
      return [];
    }
  }

  function saveBackup(label) {
    try {
      var doc = serializeDocument();
      var snap = {
        ts: Date.now(),
        label: String(label || 'Thủ công'),
        pages: JSON.parse(JSON.stringify(doc.pages)),
        activePageId: doc.activePageId
      };
      var list = listBackups();
      list.unshift(snap);
      if (list.length > BACKUP_MAX) list = list.slice(0, BACKUP_MAX);
      safeStorage.set(BACKUP_KEY, JSON.stringify(list));
      return snap;
    } catch (_) {
      return null;
    }
  }

  function doRestoreBackup(b) {
    if (!b) return false;
    saveBackup('Trước khi khôi phục');
    var ok = loadPagesFromPayload({ pages: b.pages, activePageId: b.activePageId });
    if (!ok) return false;
    state.selected.nodes.clear();
    state.selected.edges.clear();
    state.history = [];
    state.hIndex = -1;
    state.hooks.applyWatermark();
    state.hooks.renderTabs();
    state.hooks.render();
    pushHistory();
    updateUndoButtons();
    return true;
  }

  function deleteBackup(idx) {
    var list = listBackups();
    if (idx < 0 || idx >= list.length) return;
    list.splice(idx, 1);
    safeStorage.set(BACKUP_KEY, JSON.stringify(list));
  }

  function clearBackups() {
    safeStorage.remove(BACKUP_KEY);
  }

  /* ---------- Style Memory & Clipboard ---------- */
  function pushRecentColor(fill, stroke) {
    if (!fill || fill === 'transparent') return;
    var key = fill + '|' + stroke;
    state.recentColors = state.recentColors.filter(function (c) { return (c.fill + '|' + c.stroke) !== key; });
    state.recentColors.unshift({ fill: fill, stroke: stroke });
    if (state.recentColors.length > 8) state.recentColors.length = 8;
    safeStorage.set('fwrt-recent-colors', JSON.stringify(state.recentColors));
  }

  function captureStyleFrom(node) {
    state.lastStyle = {
      srcType: node.type, w: node.w, h: node.h,
      fill: node.fill, stroke: node.stroke, strokeWidth: node.strokeWidth,
      textColor: node.textColor, fontSize: node.fontSize,
      bold: !!node.bold, italic: !!node.italic,
      autoFit: node.autoFit !== false,
      hAlign: node.hAlign || 'center', vAlign: node.vAlign || 'middle'
    };
    safeStorage.set('fwrt-last-style', JSON.stringify(state.lastStyle));
  }

  function captureEdgeStyle(edge) {
    state.lastEdgeStyle = {
      color: edge.color, width: edge.width,
      lineStyle: edge.lineStyle || 'solid',
      routing: edge.routing || 'orthogonal',
      cornerRadius: edge.cornerRadius != null ? edge.cornerRadius : 12,
      arrowStyle: edge.arrowStyle || 'solid',
      arrowStyleStart: edge.arrowStyleStart || edge.arrowStyle || 'solid',
      arrowEnd: edge.arrowEnd !== false, arrowStart: !!edge.arrowStart,
      labelFontSize: edge.labelFontSize || 11.5,
      labelColor: edge.labelColor || '#475569',
      labelBold: !!edge.labelBold, labelItalic: !!edge.labelItalic,
      labelBg: edge.labelBg !== false
    };
    safeStorage.set('fwrt-last-edge-style', JSON.stringify(state.lastEdgeStyle));
  }

  function getStyleTemplate() {
    if (state.lastStyle && state.lastStyle.fill) return state.lastStyle;
    return null;
  }

  function copySelection() {
    if (!state.selected.nodes.size) return false;
    var selNodes = [];
    state.selected.nodes.forEach(function (id) {
      var n = getNode(id);
      if (n) selNodes.push(JSON.parse(JSON.stringify(n)));
    });
    var selEdges = state.edges.filter(function (e) {
      return state.selected.nodes.has(e.from) && state.selected.nodes.has(e.to);
    }).map(function (e) { return JSON.parse(JSON.stringify(e)); });
    state.clipboard = { nodes: selNodes, edges: selEdges, pasteCount: 0 };
    toast('Đã sao chép ' + selNodes.length + ' hình', 'info');
    return true;
  }

  function cutSelection() {
    if (!copySelection()) return;
    if (Fwrt.Canvas && Fwrt.Canvas.deleteSelection) Fwrt.Canvas.deleteSelection();
  }

  function pasteClipboard() {
    if (!state.clipboard || !state.clipboard.nodes.length) return false;
    state.clipboard.pasteCount = (state.clipboard.pasteCount || 0) + 1;
    var off = state.clipboard.pasteCount * 28;
    var idMap = new Map();
    state.selected.nodes.clear();
    state.selected.edges.clear();

    state.clipboard.nodes.forEach(function (orig) {
      var clone = JSON.parse(JSON.stringify(orig));
      var oldId = clone.id;
      clone.id = uid();
      clone.x += off;
      clone.y += off;
      clone.groupId = null;
      clone.layerId = state.currentLayerId || 'default';
      idMap.set(oldId, clone.id);
      state.nodes.push(clone);
      state.selected.nodes.add(clone.id);
    });

    state.clipboard.edges.forEach(function (origE) {
      var e = JSON.parse(JSON.stringify(origE));
      e.id = uid();
      e.from = idMap.get(e.from) || e.from;
      e.to = idMap.get(e.to) || e.to;
      if (getNode(e.from) && getNode(e.to)) state.edges.push(e);
    });

    state.hooks.render();
    pushHistory();
    toast('Đã dán ' + state.clipboard.nodes.length + ' hình', 'success');
    return true;
  }

  function copyFormat() {
    if (state.selected.nodes.size !== 1) {
      toast('Chọn đúng 1 hình để sao chép định dạng', 'warning');
      return;
    }
    var n = getNode(Array.from(state.selected.nodes)[0]);
    if (!n) return;
    state.styleClipboard = {
      fill: n.fill, stroke: n.stroke, strokeWidth: n.strokeWidth,
      textColor: n.textColor, fontSize: n.fontSize,
      bold: !!n.bold, italic: !!n.italic, autoFit: n.autoFit !== false,
      hAlign: n.hAlign || 'center', vAlign: n.vAlign || 'middle'
    };
    toast('Đã sao chép định dạng (Ctrl+Shift+V để dán)', 'info');
  }

  function pasteFormat() {
    if (!state.styleClipboard || !state.selected.nodes.size) {
      toast('Chưa có định dạng sao chép hoặc chưa chọn hình', 'warning');
      return;
    }
    state.selected.nodes.forEach(function (id) {
      var n = getNode(id);
      if (!n) return;
      Object.assign(n, state.styleClipboard);
    });
    state.hooks.render();
    pushHistory();
    toast('Đã dán định dạng', 'success');
  }

  Fwrt.Store = {
    NS: NS, FONT: FONT, GRID: GRID, MIN_FONT: MIN_FONT, MAX_FONT: MAX_FONT,
    STORAGE_KEY: STORAGE_KEY, BACKUP_KEY: BACKUP_KEY,
    $: $, el: el, svgEl: svgEl, uid: uid, clamp: clamp,
    sanitizeColor: sanitizeColor, sanitizeHexInput: sanitizeHexInput,
    safeStorage: safeStorage, toast: toast,
    setupDialog: setupDialog, showDialog: showDialog,
    showConfirm: showConfirm, showPrompt: showPrompt, showAlert: showAlert,
    state: state, getNode: getNode, getEdge: getEdge, getLayer: getLayer,
    migrateNode: migrateNode, migrateEdge: migrateEdge,
    defaultLayers: defaultLayers, normalizeLayers: normalizeLayers,
    normalizeGroups: normalizeGroups, normalizeWatermark: normalizeWatermark,
    newPage: newPage, saveCurrentPage: saveCurrentPage, loadPage: loadPage,
    addPage: addPage, removePage: removePage, renamePage: renamePage,
    duplicatePage: duplicatePage, closeOtherPages: closeOtherPages,
    reorderPages: reorderPages, nextPage: nextPage, prevPage: prevPage,
    snapshot: snapshot, pushHistory: pushHistory, undo: undo, redo: redo,
    updateUndoButtons: updateUndoButtons,
    serializeDocument: serializeDocument, autoSave: autoSave, autoSaveSync: autoSaveSync,
    loadPagesFromPayload: loadPagesFromPayload, loadAutoSave: loadAutoSave,
    listBackups: listBackups, saveBackup: saveBackup, doRestoreBackup: doRestoreBackup,
    deleteBackup: deleteBackup, clearBackups: clearBackups,
    pushRecentColor: pushRecentColor, captureStyleFrom: captureStyleFrom,
    captureEdgeStyle: captureEdgeStyle, getStyleTemplate: getStyleTemplate,
    copySelection: copySelection, cutSelection: cutSelection, pasteClipboard: pasteClipboard,
    copyFormat: copyFormat, pasteFormat: pasteFormat
  };
})(window);
