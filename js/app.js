/* ==================================================================
   FWRT v10.0 — THIN BOOTSTRAP, THEME SYNC & GLOBAL WIRING
   Dual-mode Zero-Build IIFE namespace: window.Fwrt.App
================================================================== */
(function (global) {
  'use strict';

  var Fwrt = (global.Fwrt = global.Fwrt || {});
  var Store = Fwrt.Store;
  var Canvas = Fwrt.Canvas;
  var Interaction = Fwrt.Interaction;
  var UI = Fwrt.UI;
  var IO = Fwrt.IO;
  var Analyzer = Fwrt.Analyzer;
  var $ = Store.$;

  function syncHubLink() {
    var a = $('hubBackLink');
    if (!a) return;
    if (global.location && global.location.hostname && global.location.hostname.endsWith('github.io')) {
      a.href = 'https://baobao247.github.io/in4/';
    } else {
      a.href = '../in4/index.html';
    }
  }

  function applyTheme() {
    var dark = Store.state.darkMode;
    document.body.classList.toggle('dark', dark);
    document.documentElement.dataset.theme = dark ? 'dark' : 'light';
    var meta = document.querySelector('meta[name="color-scheme"]');
    if (meta) meta.setAttribute('content', dark ? 'dark' : 'light');
    var btn = $('btnTheme');
    if (btn) btn.textContent = dark ? '☀️' : '🌙';
    Canvas.updateGrid();
    Canvas.render(true);
  }

  function toggleTheme() {
    Store.state.darkMode = !Store.state.darkMode;
    Store.safeStorage.set('fwrt-dark', Store.state.darkMode ? '1' : '0');
    Store.safeStorage.set('bari_theme', Store.state.darkMode ? 'dark' : 'light');
    applyTheme();
  }

  function applyWatermark() {
    var wm = Store.normalizeWatermark(Store.state.watermark);
    var wrap = $('canvasWrap');
    if (!wrap) return;
    var el = $('canvasWatermark');
    if (!wm.text) {
      if (el) el.remove();
      return;
    }
    if (!el) {
      el = document.createElement('div');
      el.id = 'canvasWatermark';
      el.className = 'watermark-overlay';
      wrap.appendChild(el);
    }
    el.textContent = wm.text;
  }

  function wireDialog(dialogId, closeBtnId) {
    var dlg = $(dialogId);
    if (!dlg) return;
    Store.setupDialog(dlg);
    var cbtn = closeBtnId ? $(closeBtnId) : null;
    if (cbtn) cbtn.addEventListener('click', function () { if (dlg.open) dlg.close('close-btn'); });
  }

  function wireToolbar() {
    var click = function (id, fn) { var e = $(id); if (e) e.addEventListener('click', fn); };

    click('btnTogglePalette', UI.togglePalette);
    click('btnToggleInspector', UI.toggleMobileInspector);
    click('drawerBackdrop', UI.closeMobileDrawers);
    click('btnUndo', Store.undo);
    click('btnRedo', Store.redo);
    click('btnSearch', Analyzer.openSearch);
    click('btnSearchClose', Analyzer.closeSearch);
    click('btnMetrics', Analyzer.showMetricsModal);
    click('btnWatermark', Analyzer.promptWatermarkModal);
    click('btnLayers', UI.openLayersPanel);
    click('btnQuickFlow', Analyzer.openQuickFlowModal);
    click('btnCmd', Analyzer.openCmd);
    click('btnHelp', Analyzer.showHelpModal);
    click('btnAbout', Analyzer.showAboutModal);
    click('btnBackup', Analyzer.showBackupModal);
    click('btnZoomOut', function () { Canvas.zoomBy(0.84); });
    click('btnZoomIn', function () { Canvas.zoomBy(1.18); });
    click('btnFit', Canvas.fitView);
    click('btnTheme', toggleTheme);
    click('btnSave', IO.saveJSON);
    click('btnPng', function () { IO.exportPNG(false); });
    click('btnOpen', function () { var fi = $('fileInput'); if (fi) fi.click(); });
    click('btnAddPage', Store.addPage);
    click('tabScrollLeft', function () { UI.scrollTabsBy(-1); });
    click('tabScrollRight', function () { UI.scrollTabsBy(1); });
    click('tabDropdownBtn', UI.openTabDropdown);
    click('mmFit', Canvas.fitView);
    click('mmCenter', function () {
      var wrap = $('canvasWrap');
      if (!wrap || !Store.state.nodes.length) return;
      var b = Canvas.contentBounds();
      Store.state.view.x = wrap.clientWidth / 2 - (b.x + b.w / 2) * Store.state.view.k;
      Store.state.view.y = wrap.clientHeight / 2 - (b.y + b.h / 2) * Store.state.view.k;
      Canvas.render(true);
    });

    click('btnFullscreen', function () {
      try {
        if (!document.fullscreenElement) document.documentElement.requestFullscreen();
        else document.exitFullscreen();
      } catch (_) {}
    });

    click('btnNew', function () {
      var st = Store.state;
      var p = st.nodes.length ? Store.showConfirm('Tạo lưu đồ mới? Nội dung trang hiện tại sẽ bị xoá.', { title: 'Tạo mới', okText: 'Tạo mới' }) : Promise.resolve(true);
      p.then(function (ok) {
        if (!ok) return;
        st.nodes = []; st.edges = []; st.groups = [];
        st.selected.nodes.clear(); st.selected.edges.clear();
        var wrap = $('canvasWrap');
        st.view.x = wrap ? wrap.clientWidth / 2 : 0;
        st.view.y = wrap ? wrap.clientHeight / 2 : 0;
        st.view.k = 1;
        st.history = []; st.hIndex = -1;
        Canvas.render();
        Store.pushHistory();
        Store.toast('Đã tạo lưu đồ mới', 'success');
      });
    });

    click('btnExport', function () {
      var btn = $('btnExport');
      if (!btn) return;
      var r = btn.getBoundingClientRect();
      Analyzer.showCtxMenu([
        { type: 'header', label: 'Xuất file (Model-based 100%)' },
        { icon: '🖼', label: 'PNG (nền trắng)', action: function () { IO.exportPNG(false, 'white'); } },
        { icon: '🌑', label: 'PNG (nền tối)', action: function () { IO.exportPNG(false, 'dark'); } },
        { icon: '💎', label: 'PNG (nền trong suốt)', action: function () { IO.exportPNG(true); } },
        { icon: '📐', label: 'SVG chuẩn Vector', action: function () { IO.exportSVGFile('white'); } },
        { icon: '🧜', label: 'Xuất Mermaid (.mmd)', action: function () { IO.exportMermaid(); } },
        { icon: '📥', label: 'Nhập Mermaid (.mmd)', action: Analyzer.openMermaidImportModal },
        { icon: '💾', label: 'Lưu dự án (.json)', action: IO.saveJSON },
        { type: 'sep' },
        { icon: '🖨', label: 'In / Xuất PDF A4', kbd: 'Ctrl+P', action: IO.printFlowchart }
      ], { clientX: r.left, clientY: r.bottom + 4 });
    });

    click('btnAutoLayout', function () {
      var btn = $('btnAutoLayout');
      if (!btn) return;
      var r = btn.getBoundingClientRect();
      Analyzer.showCtxMenu([
        { type: 'header', label: 'Sắp xếp tự động' },
        { icon: '⇣', label: 'Phân cấp lưu đồ (BFS)', action: function () { Analyzer.autoLayoutHierarchical(); } },
        { icon: '▦', label: 'Sắp xếp dạng lưới', action: Analyzer.autoLayoutGrid }
      ], { clientX: r.left, clientY: r.bottom + 4 });
    });

    click('btnTemplates', function () {
      var btn = $('btnTemplates');
      if (!btn) return;
      var r = btn.getBoundingClientRect();
      Analyzer.showCtxMenu([
        { type: 'header', label: '12 Mẫu Lưu Đồ Chuẩn' },
        { type: 'templates' }
      ], { clientX: r.left, clientY: r.bottom + 4 });
    });

    var sInp = $('searchInput'), rInp = $('replaceInput');
    if (sInp) sInp.addEventListener('input', function (e) { Analyzer.runSearch(e.target.value); });
    click('btnReplaceNext', function () { Analyzer.replaceNext(sInp ? sInp.value.trim() : '', rInp ? rInp.value : '', false); });
    click('btnReplaceAll', function () { Analyzer.batchReplaceText(sInp ? sInp.value.trim() : '', rInp ? rInp.value : '', false); });

    click('btnApplyQuickFlow', function () {
      var txt = $('quickFlowInput') ? $('quickFlowInput').value : '';
      if (IO.applyOutlineText(txt)) {
        var dlg = $('quickFlowModal');
        if (dlg && dlg.open) dlg.close('ok');
      }
    });

    click('btnApplyMermaid', function () {
      var txt = $('mermaidInput') ? $('mermaidInput').value : '';
      try {
        IO.importMermaid(txt);
        var dlg = $('mermaidModal');
        if (dlg && dlg.open) dlg.close('ok');
      } catch (err) {
        Store.showAlert(err.message, { title: 'Lỗi cú pháp Mermaid' });
      }
    });

    var chkGrid = $('chkGrid'), chkSnap = $('chkSnap'), chkSplit = $('chkSplitPorts'), chkGuides = $('chkGuides');
    if (chkGrid) chkGrid.addEventListener('change', Canvas.updateGrid);
    if (chkSnap) chkSnap.addEventListener('change', function () { Store.state.snapToGrid = chkSnap.checked; });
    if (chkSplit) chkSplit.addEventListener('change', function () { Store.state.splitPorts = chkSplit.checked; Canvas.render(true); });
    if (chkGuides) chkGuides.addEventListener('change', function () { Store.state.showGuides = chkGuides.checked; Store.state.currentGuides = []; Canvas.render(true); });

    var fi = $('fileInput');
    if (fi) {
      fi.addEventListener('change', function (e) {
        if (e.target.files && e.target.files[0]) IO.handleFileImport(e.target.files[0]);
        fi.value = '';
      });
    }

    window.addEventListener('dragover', function (e) { e.preventDefault(); });
    window.addEventListener('drop', function (e) {
      e.preventDefault();
      if (e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0]) {
        IO.handleFileImport(e.dataTransfer.files[0]);
      }
    });

    document.addEventListener('pointerdown', function (e) {
      var ctx = $('ctxMenu');
      if (ctx && !ctx.contains(e.target)) Analyzer.hideCtxMenu();
      var dd = $('tabDropdown'), ddb = $('tabDropdownBtn');
      if (dd && dd.classList.contains('show') && !dd.contains(e.target) && ddb && !ddb.contains(e.target)) {
        UI.closeTabDropdown();
      }
    }, true);
  }

  function registerSW() {
    if (!('serviceWorker' in navigator)) return;
    var okProto = global.location && (global.location.protocol === 'https:' || global.location.hostname === 'localhost' || global.location.hostname === '127.0.0.1');
    if (okProto) navigator.serviceWorker.register('./sw.js').catch(function () {});
  }

  function init() {
    if (document.body) {
      document.body.classList.toggle('is-mobile', ('ontouchstart' in window) || (navigator.maxTouchPoints > 0));
    }
    syncHubLink();
    Store.state.hooks.applyWatermark = applyWatermark;

    wireDialog('helpModal', 'helpClose');
    wireDialog('aboutModal', 'aboutClose');
    wireDialog('backupModal', 'backupClose');
    wireDialog('metricsModal', 'metricsClose');
    wireDialog('quickFlowModal', 'quickFlowClose');
    wireDialog('mermaidModal', 'mermaidClose');
    wireDialog('cmdOverlay', null);

    UI.buildPalette();
    Analyzer.wireCommandPaletteInput();
    wireToolbar();
    Interaction.initPointerEvents();
    Interaction.initKeyboardShortcuts();

    var loaded = Store.loadAutoSave();
    if (!loaded) {
      var st = Store.state;
      var first = Store.newPage('Trang 1');
      var wrap = $('canvasWrap');
      first.view.x = wrap ? wrap.clientWidth / 2 : 200;
      first.view.y = wrap ? wrap.clientHeight / 2 : 150;
      st.pages = [first];
      st.activePageId = first.id;
      st.nodes = first.nodes;
      st.edges = first.edges;
      st.groups = first.groups;
      st.layers = first.layers;
      st.view.x = first.view.x;
      st.view.y = first.view.y;
      st.view.k = 1;
    }

    applyTheme();
    applyWatermark();
    UI.applyPaletteVisibility();
    UI.renderTabs();
    Canvas.render();
    Store.pushHistory();
    Store.updateUndoButtons();

    var resizeTimer = null;
    window.addEventListener('resize', function () {
      UI.updateTabScrollButtons();
      clearTimeout(resizeTimer);
      resizeTimer = setTimeout(function () {
        Canvas.drawMinimap();
        Canvas.updateGrid();
      }, 150);
    });

    // Cross-tab theme sync
    window.addEventListener('storage', function (e) {
      if (e.key === 'bari_theme' && (e.newValue === 'dark' || e.newValue === 'light')) {
        Store.state.darkMode = e.newValue === 'dark';
        Store.safeStorage.set('fwrt-dark', Store.state.darkMode ? '1' : '0');
        applyTheme();
      }
    });

    var flushSync = function () {
      Store.autoSaveSync();
    };
    window.addEventListener('pagehide', flushSync);
    window.addEventListener('beforeunload', function () {
      flushSync();
      var st = Store.state;
      var last = Store.listBackups()[0];
      if (st.nodes.length && (!last || Date.now() - last.ts > 60000)) {
        Store.saveBackup('Trước khi đóng');
      }
    });
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) flushSync();
    });
    setInterval(function () {
      var st = Store.state;
      var last = Store.listBackups()[0];
      if (st.nodes.length && (!last || Date.now() - last.ts > 5 * 60 * 1000)) {
        Store.saveBackup('Tự động ' + new Date().toLocaleTimeString('vi-VN'));
      }
    }, 5 * 60 * 1000);

    registerSW();
  }

  Fwrt.App = { applyTheme: applyTheme, toggleTheme: toggleTheme, init: init };
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})(window);
