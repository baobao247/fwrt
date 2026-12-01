/* ==================================================================
   FWRT v10.0 — PALETTE, TABS, INSPECTOR (SAFE DOM) & LAYERS PANEL
   Dual-mode Zero-Build IIFE namespace: window.Fwrt.UI
================================================================== */
(function (global) {
  'use strict';

  var Fwrt = (global.Fwrt = global.Fwrt || {});
  var Store = Fwrt.Store;
  var Shapes = Fwrt.Shapes;
  var Canvas = Fwrt.Canvas;
  var $ = Store.$;
  var el = Store.el;
  var clamp = Store.clamp;

  /* ---------- Palette & Mobile Drawers ---------- */
  function buildPalette(filterQuery) {
    var palette = $('palette');
    if (!palette) return;
    palette.textContent = '';

    var headerRow = el('div', { className: 'palette-top' }, [
      el('input', {
        type: 'search',
        id: 'paletteSearch',
        className: 'palette-search',
        placeholder: 'Tìm hình khối… (42 hình)',
        value: filterQuery || ''
      })
    ]);
    palette.appendChild(headerRow);

    var searchEl = headerRow.querySelector('#paletteSearch');
    searchEl.addEventListener('input', function (e) {
      buildPaletteGrid(gridContainer, e.target.value);
    });

    var gridContainer = el('div', { className: 'palette-groups', id: 'paletteGroups' });
    palette.appendChild(gridContainer);
    buildPaletteGrid(gridContainer, filterQuery || '');

    var hint = el('div', { className: 'palette-hint' }, [
      el('strong', { textContent: 'Mẹo nhanh: ' }),
      'Click hình để chèn hoặc double-click lên vùng vẽ. Nhấn ',
      el('kbd', { textContent: 'Ctrl+K' }),
      ' mở Command Palette.'
    ]);
    palette.appendChild(hint);
  }

  function buildPaletteGrid(container, query) {
    container.textContent = '';
    var q = String(query || '').trim().toLowerCase();
    var st = Store.state;

    Object.keys(Shapes.GROUPS).forEach(function (groupName) {
      var keys = Shapes.GROUPS[groupName].filter(function (k) {
        if (!q) return true;
        var s = Shapes.SHAPES[k];
        return k.toLowerCase().indexOf(q) >= 0 || (s && s.label.toLowerCase().indexOf(q) >= 0);
      });
      if (!keys.length) return;

      container.appendChild(el('div', { className: 'pal-title', textContent: groupName }));
      var grid = el('div', { className: 'pal-grid' });
      keys.forEach(function (k) {
        var s = Shapes.SHAPES[k];
        var item = el('button', {
          type: 'button',
          className: 'pal-item',
          title: s.label,
          'aria-label': 'Thêm ' + s.label
        });
        item.appendChild(Shapes.paletteIcon(k));
        item.appendChild(el('span', { textContent: s.label }));
        item.addEventListener('click', function () {
          var c = Canvas.centerWorld();
          var n = Canvas.addNode(k, c.x, c.y);
          st.lastCreatedShape = k;
          Store.safeStorage.set('fwrt-last-shape', k);
          st.selected.nodes.clear();
          st.selected.edges.clear();
          st.selected.nodes.add(n.id);
          Canvas.render();
          Store.pushHistory();
          closeMobileDrawers();
        });
        grid.appendChild(item);
      });
      container.appendChild(grid);
    });
  }

  function applyPaletteVisibility() {
    var palette = $('palette');
    var btn = $('btnTogglePalette');
    var hidden = Store.state.paletteHidden;
    if (palette) palette.classList.toggle('collapsed', hidden);
    if (btn) {
      btn.textContent = hidden ? '▶' : '◀';
      btn.setAttribute('aria-pressed', String(!hidden));
    }
  }

  function togglePalette() {
    if (window.innerWidth <= 1024) {
      var palette = $('palette');
      var opening = palette ? !palette.classList.contains('drawer-open') : true;
      closeMobileDrawers();
      if (opening && palette) {
        palette.classList.add('drawer-open');
        var backdrop = $('drawerBackdrop');
        if (backdrop) backdrop.classList.add('show');
      }
      return;
    }
    Store.state.paletteHidden = !Store.state.paletteHidden;
    Store.safeStorage.set('fwrt-palette-hidden', Store.state.paletteHidden ? '1' : '0');
    applyPaletteVisibility();
  }

  function toggleMobileInspector() {
    var insp = $('inspector');
    if (!insp) return;
    var opening = !insp.classList.contains('drawer-open');
    closeMobileDrawers();
    if (opening) {
      insp.classList.add('drawer-open');
      var backdrop = $('drawerBackdrop');
      if (backdrop) backdrop.classList.add('show');
    }
  }

  function closeMobileDrawers() {
    var pal = $('palette');
    var insp = $('inspector');
    var backdrop = $('drawerBackdrop');
    if (pal) pal.classList.remove('drawer-open');
    if (insp) insp.classList.remove('drawer-open');
    if (backdrop) backdrop.classList.remove('show');
  }

  /* ---------- Tabs Bar ---------- */
  function scrollTabsBy(dir) {
    var list = $('tabsList');
    if (list) list.scrollBy({ left: dir * 180, behavior: 'smooth' });
  }

  function updateTabScrollButtons() {
    var list = $('tabsList');
    var bl = $('tabScrollLeft'), br = $('tabScrollRight');
    if (!list || !bl || !br) return;
    var overflow = list.scrollWidth > list.clientWidth + 4;
    bl.classList.toggle('visible', overflow);
    br.classList.toggle('visible', overflow);
    bl.disabled = list.scrollLeft <= 2;
    br.disabled = list.scrollLeft + list.clientWidth >= list.scrollWidth - 2;
  }

  function closeTabDropdown() {
    var dd = $('tabDropdown');
    if (dd) dd.classList.remove('show');
  }

  function openTabDropdown() {
    var dd = $('tabDropdown');
    var btn = $('tabDropdownBtn');
    if (!dd || !btn) return;
    if (dd.classList.contains('show')) { closeTabDropdown(); return; }
    var st = Store.state;
    dd.textContent = '';
    dd.appendChild(el('div', { className: 'tab-dropdown-header' }, [
      el('span', { textContent: 'Danh sách trang' }),
      el('span', { className: 'count', textContent: st.pages.length + ' trang' })
    ]));
    st.pages.forEach(function (p, idx) {
      var item = el('button', {
        type: 'button',
        className: 'tab-dd-item' + (p.id === st.activePageId ? ' active' : '')
      }, [
        el('span', { className: 'tab-dd-name', textContent: (idx + 1) + '. ' + p.name }),
        el('span', { className: 'tab-dd-meta', textContent: (p.nodes || []).length + ' hình' })
      ]);
      item.addEventListener('click', function () {
        closeTabDropdown();
        Store.loadPage(p.id);
      });
      dd.appendChild(item);
    });
    var r = btn.getBoundingClientRect();
    dd.style.left = Math.max(8, Math.min(window.innerWidth - 280, r.left - 180)) + 'px';
    dd.style.top = (r.bottom + 6) + 'px';
    dd.classList.add('show');
  }

  function renderTabs() {
    var list = $('tabsList');
    if (!list) return;
    var st = Store.state;
    list.textContent = '';
    st.pages.forEach(function (p) {
      var tab = el('div', {
        className: 'tab' + (p.id === st.activePageId ? ' active' : ''),
        draggable: 'true',
        title: p.name + ' (Double-click để đổi tên)'
      });
      var nameSpan = el('span', { className: 'tab-name', textContent: p.name });
      tab.appendChild(nameSpan);
      if (st.pages.length > 1) {
        var closeBtn = el('button', {
          type: 'button',
          className: 'tab-close',
          textContent: '×',
          title: 'Đóng trang',
          'aria-label': 'Đóng trang ' + p.name
        });
        closeBtn.addEventListener('click', function (e) {
          e.stopPropagation();
          Store.removePage(p.id);
        });
        tab.appendChild(closeBtn);
      }
      tab.addEventListener('click', function () { Store.loadPage(p.id); });
      tab.addEventListener('dblclick', function () { Store.renamePage(p.id); });
      tab.addEventListener('contextmenu', function (e) {
        e.preventDefault();
        if (!Fwrt.Analyzer || !Fwrt.Analyzer.showCtxMenu) return;
        Fwrt.Analyzer.showCtxMenu([
          { icon: '✏️', label: 'Đổi tên trang', action: function () { Store.renamePage(p.id); } },
          { icon: '⧉', label: 'Nhân bản trang', action: function () { Store.duplicatePage(p.id); } },
          { type: 'sep' },
          { icon: '✕', label: 'Đóng các trang khác', action: function () { Store.closeOtherPages(p.id, 'all'); } },
          { icon: '🗑', label: 'Xoá trang này', danger: true, action: function () { Store.removePage(p.id); } }
        ], e);
      });
      tab.addEventListener('dragstart', function (e) {
        tab.classList.add('dragging');
        if (e.dataTransfer) e.dataTransfer.setData('text/plain', p.id);
      });
      tab.addEventListener('dragend', function () { tab.classList.remove('dragging'); });
      tab.addEventListener('dragover', function (e) { e.preventDefault(); tab.classList.add('drag-over'); });
      tab.addEventListener('dragleave', function () { tab.classList.remove('drag-over'); });
      tab.addEventListener('drop', function (e) {
        e.preventDefault();
        tab.classList.remove('drag-over');
        var dragId = e.dataTransfer ? e.dataTransfer.getData('text/plain') : '';
        if (dragId && dragId !== p.id) Store.reorderPages(dragId, p.id);
      });
      list.appendChild(tab);
    });
    updateTabScrollButtons();
  }

  /* ---------- Layers Floating Panel (Never Self-Closes on Inner Actions) ---------- */
  function openLayersPanel() {
    var panel = $('layersPanel');
    if (panel && panel.classList.contains('show')) {
      closeLayersPanel();
      return;
    }
    renderLayersPanel(true);
  }

  function closeLayersPanel() {
    var panel = $('layersPanel');
    if (panel) panel.classList.remove('show');
  }

  function renderLayersPanel(openIfClosed) {
    var panel = $('layersPanel');
    if (!panel) {
      panel = el('div', { className: 'layers-panel', id: 'layersPanel' });
      document.body.appendChild(panel);
    }
    if (!openIfClosed && !panel.classList.contains('show')) return;

    var st = Store.state;
    panel.textContent = '';

    var header = el('div', { className: 'layers-header' }, [
      el('h3', { textContent: '📚 Layers (' + st.layers.length + ')' }),
      el('button', {
        type: 'button', className: 'modal-close', textContent: '✕', 'aria-label': 'Đóng Layers',
        onClick: closeLayersPanel
      })
    ]);
    panel.appendChild(header);

    var body = el('div', { className: 'layers-body' });
    st.layers.forEach(function (l) {
      var isCur = l.id === st.currentLayerId;
      var count = st.nodes.filter(function (n) { return (n.layerId || 'default') === l.id; }).length;
      var row = el('div', { className: 'layer-row' + (isCur ? ' active' : '') });

      row.appendChild(el('button', {
        type: 'button', className: 'layer-icon',
        textContent: l.visible !== false ? '👁' : '🚫',
        title: l.visible !== false ? 'Ẩn layer' : 'Hiện layer',
        onClick: function (ev) {
          ev.stopPropagation();
          l.visible = !(l.visible !== false);
          Canvas.render();
          Store.pushHistory();
          renderLayersPanel(false);
        }
      }));

      row.appendChild(el('button', {
        type: 'button', className: 'layer-icon',
        textContent: l.locked ? '🔒' : '🔓',
        title: l.locked ? 'Mở khoá layer' : 'Khoá layer',
        onClick: function (ev) {
          ev.stopPropagation();
          l.locked = !l.locked;
          Canvas.render();
          Store.pushHistory();
          renderLayersPanel(false);
        }
      }));

      row.appendChild(el('span', {
        className: 'layer-name',
        textContent: l.name + ' (' + count + ')',
        title: 'Click để chọn làm layer hiện tại',
        onClick: function () {
          st.currentLayerId = l.id;
          renderLayersPanel(false);
          updateInspector();
        }
      }));

      if (l.id !== 'default') {
        row.appendChild(el('button', {
          type: 'button', className: 'layer-icon',
          textContent: '🗑', title: 'Xoá layer (chuyển hình về Mặc định)',
          onClick: function (ev) {
            ev.stopPropagation();
            st.nodes.forEach(function (n) { if (n.layerId === l.id) n.layerId = 'default'; });
            st.layers = st.layers.filter(function (x) { return x.id !== l.id; });
            if (st.currentLayerId === l.id) st.currentLayerId = 'default';
            Canvas.render();
            Store.pushHistory();
            renderLayersPanel(false);
            Store.toast('Đã xoá layer', 'info');
          }
        }));
      }
      body.appendChild(row);
    });
    panel.appendChild(body);

    var footer = el('div', { className: 'layers-footer' }, [
      el('button', {
        type: 'button', className: 'primary', textContent: '+ Thêm Layer mới', style: { width: '100%', justifyContent: 'center' },
        onClick: function () {
          var newL = { id: Store.uid(), name: 'Layer ' + (st.layers.length + 1), visible: true, locked: false };
          st.layers.push(newL);
          st.currentLayerId = newL.id;
          Store.pushHistory();
          renderLayersPanel(false);
        }
      })
    ]);
    panel.appendChild(footer);
    panel.classList.add('show');
  }

  /* ---------- Inspector Panel (100% Safe DOM Creation) ---------- */
  function mkField(labelText, control) {
    return el('label', { className: 'fld' }, [
      el('span', { textContent: labelText }),
      control
    ]);
  }

  function updateInspector() {
    var insp = $('inspector');
    if (!insp) return;
    var st = Store.state;
    insp.textContent = '';

    if (st.selected.nodes.size === 1 && st.selected.edges.size === 0) {
      var n = Store.getNode(Array.from(st.selected.nodes)[0]);
      if (n) { renderNodeInspector(insp, n); return; }
    }
    if (st.selected.nodes.size > 1) {
      var sel = Array.from(st.selected.nodes).map(Store.getNode).filter(Boolean);
      renderMultiInspector(insp, sel);
      return;
    }
    if (st.selected.edges.size === 1) {
      var ed = Store.getEdge(Array.from(st.selected.edges)[0]);
      if (ed) { renderEdgeInspector(insp, ed); return; }
    }
    renderCanvasInspector(insp);
  }

  function renderCanvasInspector(insp) {
    var st = Store.state;
    var page = st.pages.find(function (p) { return p.id === st.activePageId; });
    insp.appendChild(el('div', { className: 'insp-title', textContent: 'Tổng quan trang' }));
    insp.appendChild(el('div', { className: 'insp-card' }, [
      el('div', { className: 'insp-kv' }, [el('span', { textContent: 'Trang:' }), el('strong', { textContent: page ? page.name : 'Trang 1' })]),
      el('div', { className: 'insp-kv' }, [el('span', { textContent: 'Số hình:' }), el('strong', { textContent: String(st.nodes.length) })]),
      el('div', { className: 'insp-kv' }, [el('span', { textContent: 'Đường nối:' }), el('strong', { textContent: String(st.edges.length) })]),
      el('div', { className: 'insp-kv' }, [el('span', { textContent: 'Nhóm / Layer:' }), el('strong', { textContent: st.groups.length + ' / ' + st.layers.length })])
    ]));

    insp.appendChild(el('div', { className: 'insp-title', textContent: 'Công cụ nhanh' }));
    var btnGrid = el('div', { className: 'align-grid cols2' }, [
      el('button', { type: 'button', textContent: '📚 Layers', onClick: openLayersPanel }),
      el('button', { type: 'button', textContent: '💧 Watermark', onClick: function () { Fwrt.Analyzer.promptWatermarkModal(); } }),
      el('button', { type: 'button', textContent: '📝 Dàn ý → Sơ đồ', onClick: function () { Fwrt.Analyzer.openQuickFlowModal(); } }),
      el('button', { type: 'button', textContent: '🧜 Nhập Mermaid', onClick: function () { Fwrt.Analyzer.openMermaidImportModal(); } }),
      el('button', { type: 'button', textContent: '📊 McCabe', onClick: function () { Fwrt.Analyzer.showMetricsModal(); } }),
      el('button', { type: 'button', textContent: '✅ Kiểm lỗi', onClick: function () { Fwrt.Analyzer.validateDiagram(true); } })
    ]);
    insp.appendChild(btnGrid);

    insp.appendChild(el('div', { className: 'insp-title', textContent: 'Tạo đường nối nâng cao' }));
    var jumpChk = el('input', { type: 'checkbox', checked: st.lineJumps });
    jumpChk.addEventListener('change', function (ev) {
      st.lineJumps = ev.target.checked;
      Canvas.render(true);
    });
    insp.appendChild(el('label', { className: 'chk', style: { marginBottom: '8px' } }, [
      jumpChk,
      el('span', { textContent: 'Nhịp cầu khi đường nối giao cắt' })
    ]));

    insp.appendChild(el('p', {
      className: 'insp-empty',
      textContent: 'Chọn 1 hình hoặc 1 đường nối trên canvas để chỉnh sửa chi tiết. Kéo từ dấu chấm trên cạnh hình để tạo kết nối mới.'
    }));
  }

  function renderNodeInspector(insp, n) {
    var st = Store.state;
    insp.appendChild(el('div', { className: 'insp-title', textContent: 'Nội dung & Định dạng' }));

    var ta = el('textarea', { id: 'i-text', rows: 3, placeholder: 'Nhập nhãn của hình…' });
    ta.value = n.text || '';
    ta.addEventListener('input', function (ev) { n.text = ev.target.value; Canvas.render(true); });
    ta.addEventListener('change', function () { Store.pushHistory(); });
    insp.appendChild(mkField('Văn bản', ta));

    var styleRow = el('div', { className: 'row2', style: { marginBottom: '8px' } }, [
      el('button', {
        type: 'button', id: 'i-bold', textContent: 'B',
        className: n.bold ? 'active' : '', style: { justifyContent: 'center', fontWeight: '700' },
        onClick: function () { n.bold = !n.bold; Canvas.render(); Store.pushHistory(); }
      }),
      el('button', {
        type: 'button', id: 'i-italic', textContent: 'I',
        className: n.italic ? 'active' : '', style: { justifyContent: 'center', fontStyle: 'italic' },
        onClick: function () { n.italic = !n.italic; Canvas.render(); Store.pushHistory(); }
      })
    ]);
    insp.appendChild(styleRow);

    var shapeSel = el('select', { id: 'i-type' });
    Object.keys(Shapes.SHAPES).forEach(function (k) {
      shapeSel.appendChild(el('option', { value: k, textContent: Shapes.SHAPES[k].label, selected: n.type === k }));
    });
    shapeSel.addEventListener('change', function (ev) {
      n.type = ev.target.value;
      st.lastCreatedShape = n.type;
      Store.safeStorage.set('fwrt-last-shape', n.type);
      Canvas.render();
      Store.pushHistory();
    });
    insp.appendChild(mkField('Loại hình (42 mẫu)', shapeSel));

    if (n.type === 'tag') {
      var capStartSel = el('select', { id: 'i-cap-start' });
      var capEndSel = el('select', { id: 'i-cap-end' });
      Shapes.CAP_STYLES.forEach(function (c) {
        capStartSel.appendChild(el('option', { value: c.v, textContent: c.label, selected: (n.capStart || 'point') === c.v }));
        capEndSel.appendChild(el('option', { value: c.v, textContent: c.label, selected: (n.capEnd || 'round') === c.v }));
      });
      capStartSel.addEventListener('change', function (ev) { n.capStart = ev.target.value; Canvas.render(); Store.pushHistory(); });
      capEndSel.addEventListener('change', function (ev) { n.capEnd = ev.target.value; Canvas.render(); Store.pushHistory(); });
      insp.appendChild(el('div', { className: 'row2' }, [mkField('Đầu trái', capStartSel), mkField('Đuôi phải', capEndSel)]));
    }

    var fillInp = el('input', { type: 'color', id: 'i-fill', value: Store.sanitizeHexInput(n.fill, '#dbeafe') });
    fillInp.addEventListener('input', function (ev) { n.fill = ev.target.value; Store.captureStyleFrom(n); Canvas.render(true); });
    fillInp.addEventListener('change', function () { Store.pushRecentColor(n.fill, n.stroke); Store.pushHistory(); });

    var strokeInp = el('input', { type: 'color', id: 'i-stroke', value: Store.sanitizeHexInput(n.stroke, '#2563eb') });
    strokeInp.addEventListener('input', function (ev) { n.stroke = ev.target.value; Store.captureStyleFrom(n); Canvas.render(true); });
    strokeInp.addEventListener('change', function () { Store.pushRecentColor(n.fill, n.stroke); Store.pushHistory(); });

    var txtInp = el('input', { type: 'color', id: 'i-textcolor', value: Store.sanitizeHexInput(n.textColor, '#1e2433') });
    txtInp.addEventListener('input', function (ev) { n.textColor = ev.target.value; Store.captureStyleFrom(n); Canvas.render(true); });
    txtInp.addEventListener('change', function () { Store.pushHistory(); });

    insp.appendChild(el('div', { className: 'row3' }, [
      mkField('Màu nền', fillInp),
      mkField('Màu viền', strokeInp),
      mkField('Màu chữ', txtInp)
    ]));

    var swatches = el('div', { className: 'swatches' });
    Shapes.COLOR_PAIRS.forEach(function (cp) {
      swatches.appendChild(el('button', {
        type: 'button',
        className: 'swatch',
        title: cp.fill,
        style: { background: cp.fill, borderColor: cp.stroke },
        onClick: function () {
          n.fill = cp.fill; n.stroke = cp.stroke;
          Store.pushRecentColor(n.fill, n.stroke);
          Store.captureStyleFrom(n);
          Canvas.render();
          Store.pushHistory();
        }
      }));
    });
    insp.appendChild(swatches);

    var fsInp = el('input', { type: 'number', id: 'i-fs', min: Store.MIN_FONT, max: Store.MAX_FONT, step: 0.5, value: n.fontSize || 14 });
    fsInp.addEventListener('input', function (ev) { n.fontSize = clamp(ev.target.value, Store.MIN_FONT, Store.MAX_FONT); Canvas.render(true); });
    fsInp.addEventListener('change', function () { Store.pushHistory(); });

    var swInp = el('input', { type: 'number', id: 'i-sw', min: 0.5, max: 12, step: 0.5, value: n.strokeWidth || 2 });
    swInp.addEventListener('input', function (ev) { n.strokeWidth = clamp(ev.target.value, 0.5, 12); Canvas.render(true); });
    swInp.addEventListener('change', function () { Store.pushHistory(); });
    insp.appendChild(el('div', { className: 'row2' }, [mkField('Cỡ chữ', fsInp), mkField('Độ dày viền', swInp)]));

    var hAlignSel = el('select', { id: 'i-halign' }, [
      el('option', { value: 'left', textContent: 'Trái', selected: n.hAlign === 'left' }),
      el('option', { value: 'center', textContent: 'Giữa', selected: !n.hAlign || n.hAlign === 'center' }),
      el('option', { value: 'right', textContent: 'Phải', selected: n.hAlign === 'right' })
    ]);
    hAlignSel.addEventListener('change', function (ev) { n.hAlign = ev.target.value; Canvas.render(); Store.pushHistory(); });

    var vAlignSel = el('select', { id: 'i-valign' }, [
      el('option', { value: 'top', textContent: 'Trên', selected: n.vAlign === 'top' }),
      el('option', { value: 'middle', textContent: 'Giữa', selected: !n.vAlign || n.vAlign === 'middle' }),
      el('option', { value: 'bottom', textContent: 'Dưới', selected: n.vAlign === 'bottom' })
    ]);
    vAlignSel.addEventListener('change', function (ev) { n.vAlign = ev.target.value; Canvas.render(); Store.pushHistory(); });
    insp.appendChild(el('div', { className: 'row2' }, [mkField('Canh ngang', hAlignSel), mkField('Canh dọc', vAlignSel)]));

    var autoFitSel = el('select', { id: 'i-autofit' }, [
      el('option', { value: '1', textContent: 'Tự co vừa hình', selected: n.autoFit !== false }),
      el('option', { value: '0', textContent: 'Giữ nguyên cỡ chữ', selected: n.autoFit === false })
    ]);
    autoFitSel.addEventListener('change', function (ev) { n.autoFit = ev.target.value === '1'; Canvas.render(); Store.pushHistory(); });
    insp.appendChild(mkField('Co chữ tự động', autoFitSel));

    insp.appendChild(el('div', { className: 'insp-title', textContent: 'Vị trí & Kích thước' }));
    var bindNum = function (id, prop, minVal) {
      var inp = el('input', { type: 'number', id: id, value: Math.round(n[prop]) });
      inp.addEventListener('input', function (ev) {
        var v = Number(ev.target.value);
        if (Number.isFinite(v)) { n[prop] = minVal != null ? Math.max(minVal, v) : v; Canvas.render(true); }
      });
      inp.addEventListener('change', function () { Store.pushHistory(); });
      return inp;
    };
    insp.appendChild(el('div', { className: 'row2' }, [
      mkField('X', bindNum('i-x', 'x')),
      mkField('Y', bindNum('i-y', 'y'))
    ]));
    insp.appendChild(el('div', { className: 'row2' }, [
      mkField('Rộng (W)', bindNum('i-w', 'w', 24)),
      mkField('Cao (H)', bindNum('i-h', 'h', 20))
    ]));

    var tagsInp = el('input', {
      type: 'text', id: 'i-tags',
      placeholder: 'api, auth, critical (cách nhau dấu phẩy)',
      value: (n.tags || []).join(', ')
    });
    tagsInp.addEventListener('change', function (ev) {
      n.tags = ev.target.value.split(',').map(function (t) { return t.trim(); }).filter(Boolean);
      Canvas.render();
      Store.pushHistory();
    });
    insp.appendChild(mkField('Tags (tìm tag:xxx)', tagsInp));

    var layerSel = el('select', { id: 'i-layer' });
    st.layers.forEach(function (l) {
      layerSel.appendChild(el('option', { value: l.id, textContent: l.name, selected: (n.layerId || 'default') === l.id }));
    });
    layerSel.addEventListener('change', function (ev) { n.layerId = ev.target.value; Canvas.render(); Store.pushHistory(); });
    insp.appendChild(mkField('Layer', layerSel));

    var stickyChk = el('input', { type: 'checkbox', checked: !!n.sticky });
    stickyChk.addEventListener('change', function (ev) { n.sticky = ev.target.checked; Canvas.render(); Store.pushHistory(); });
    insp.appendChild(el('label', { className: 'chk', style: { marginBottom: '8px' } }, [
      stickyChk,
      el('span', { textContent: 'Ghi chú (loại trừ khỏi McCabe)' })
    ]));

    insp.appendChild(el('div', { className: 'row2' }, [
      el('button', {
        type: 'button', id: 'i-lock',
        textContent: n.locked ? '🔓 Mở khoá' : '🔒 Khoá',
        onClick: function () { n.locked = !n.locked; Canvas.render(); Store.pushHistory(); }
      }),
      el('button', {
        type: 'button', textContent: '⧉ Nhân bản',
        onClick: Canvas.duplicateSelection
      })
    ]));
    insp.appendChild(el('button', { type: 'button', className: 'danger', id: 'i-del', textContent: 'Xoá hình (Del)', onClick: Canvas.deleteSelection }));
  }

  function renderMultiInspector(insp, sel) {
    insp.appendChild(el('div', { className: 'insp-title', textContent: 'Đã chọn ' + sel.length + ' hình' }));

    var alignFn = function (mode) {
      var minX = Math.min.apply(null, sel.map(function (n) { return n.x; }));
      var maxX = Math.max.apply(null, sel.map(function (n) { return n.x + n.w; }));
      var minY = Math.min.apply(null, sel.map(function (n) { return n.y; }));
      var maxY = Math.max.apply(null, sel.map(function (n) { return n.y + n.h; }));
      var midX = (minX + maxX) / 2, midY = (minY + maxY) / 2;
      sel.forEach(function (n) {
        if (n.locked) return;
        if (mode === 'left') n.x = minX;
        else if (mode === 'cx') n.x = Math.round(midX - n.w / 2);
        else if (mode === 'right') n.x = maxX - n.w;
        else if (mode === 'top') n.y = minY;
        else if (mode === 'cy') n.y = Math.round(midY - n.h / 2);
        else if (mode === 'bottom') n.y = maxY - n.h;
      });
      Canvas.render();
      Store.pushHistory();
    };

    insp.appendChild(el('div', { className: 'insp-title', textContent: 'Căn lề nhanh' }));
    insp.appendChild(el('div', { className: 'align-grid cols3' }, [
      el('button', { type: 'button', className: 'align-btn sm', textContent: '⫷ Trái', onClick: function () { alignFn('left'); } }),
      el('button', { type: 'button', className: 'align-btn sm', textContent: '⫶ Giữa X', onClick: function () { alignFn('cx'); } }),
      el('button', { type: 'button', className: 'align-btn sm', textContent: '⫸ Phải', onClick: function () { alignFn('right'); } }),
      el('button', { type: 'button', className: 'align-btn sm', textContent: '⊤ Trên', onClick: function () { alignFn('top'); } }),
      el('button', { type: 'button', className: 'align-btn sm', textContent: '═ Giữa Y', onClick: function () { alignFn('cy'); } }),
      el('button', { type: 'button', className: 'align-btn sm', textContent: '⊥ Dưới', onClick: function () { alignFn('bottom'); } })
    ]));

    insp.appendChild(el('div', { className: 'insp-title', textContent: 'Nhóm & Hàng loạt' }));
    insp.appendChild(el('div', { className: 'row2', style: { marginBottom: '8px' } }, [
      el('button', { type: 'button', textContent: '📦 Gộp Nhóm', onClick: Canvas.groupSelection }),
      el('button', { type: 'button', textContent: '🔓 Tách Nhóm', onClick: Canvas.ungroupSelection })
    ]));
    insp.appendChild(el('button', {
      type: 'button', textContent: '🔢 Đánh số thứ tự (1. 2. 3.)', style: { width: '100%', justifyContent: 'center', marginBottom: '8px' },
      onClick: function () {
        var sorted = sel.slice().sort(function (a, b) { return Math.abs(a.y - b.y) > 20 ? a.y - b.y : a.x - b.x; });
        sorted.forEach(function (n, idx) {
          var clean = String(n.text || '').replace(/^\d+\.\s*/, '');
          n.text = (idx + 1) + '. ' + clean;
        });
        Canvas.render();
        Store.pushHistory();
      }
    }));

    var sw = el('div', { className: 'swatches' });
    Shapes.COLOR_PAIRS.forEach(function (cp) {
      sw.appendChild(el('button', {
        type: 'button', className: 'swatch', style: { background: cp.fill, borderColor: cp.stroke },
        onClick: function () {
          sel.forEach(function (n) { n.fill = cp.fill; n.stroke = cp.stroke; });
          Canvas.render();
          Store.pushHistory();
        }
      }));
    });
    insp.appendChild(sw);
    insp.appendChild(el('button', { type: 'button', className: 'danger', textContent: 'Xoá ' + sel.length + ' hình (Del)', onClick: Canvas.deleteSelection }));
  }

  function renderEdgeInspector(insp, ed) {
    var routing = ed.routing || 'orthogonal';
    var lineStyle = ed.lineStyle || (ed.dashed ? 'dashed' : 'solid');
    var arrStyle = ed.arrowStyle || 'solid';
    var labelFS = ed.labelFontSize || 11.5;
    var cornerR = ed.cornerRadius != null ? ed.cornerRadius : 12;

    insp.appendChild(el('div', { className: 'insp-title', textContent: 'Thuộc tính đường nối' }));
    var lblInp = el('input', { type: 'text', id: 'e-label', placeholder: 'VD: Có / Không', value: ed.label || '' });
    lblInp.addEventListener('input', function (ev) { ed.label = ev.target.value; Store.captureEdgeStyle(ed); Canvas.render(true); });
    lblInp.addEventListener('change', function () { Store.pushHistory(); });
    insp.appendChild(mkField('Nhãn đường nối', lblInp));

    insp.appendChild(el('div', { className: 'insp-title', textContent: 'Định tuyến' }));
    var routingGrid = el('div', { className: 'align-grid cols4', id: 'e-routing' });
    [['curve', '〜 Cong'], ['straight', '╱ Thẳng'], ['orthogonal', '⌐ Gấp'], ['orthogonal_rounded', '◜ Bo']].forEach(function (pair) {
      routingGrid.appendChild(el('button', {
        type: 'button', className: 'align-btn sm' + (routing === pair[0] ? ' active' : ''),
        textContent: pair[1],
        onClick: function () { ed.routing = pair[0]; Store.captureEdgeStyle(ed); Canvas.render(); Store.pushHistory(); }
      }));
    });
    insp.appendChild(routingGrid);

    if (routing === 'orthogonal_rounded') {
      var crSpan = el('span', { textContent: 'Bán kính bo góc · ' + cornerR + 'px' });
      var crInp = el('input', { type: 'range', id: 'e-corner', min: 0, max: 40, step: 1, value: cornerR });
      crInp.addEventListener('input', function (ev) {
        ed.cornerRadius = clamp(ev.target.value, 0, 40);
        crSpan.textContent = 'Bán kính bo góc · ' + ed.cornerRadius + 'px';
        Canvas.render(true);
      });
      crInp.addEventListener('change', function () { Store.pushHistory(); });
      insp.appendChild(el('label', { className: 'fld' }, [crSpan, crInp]));
    }

    insp.appendChild(el('div', { className: 'insp-title', textContent: 'Kiểu nét & Độ dày' }));
    var lsGrid = el('div', { className: 'align-grid cols4', id: 'e-linestyle' });
    [['solid', '━ Liền'], ['dashed', '┅ Đứt'], ['dotted', '┈ Chấm'], ['dashdot', '┉ Gạch']].forEach(function (pair) {
      lsGrid.appendChild(el('button', {
        type: 'button', className: 'align-btn sm' + (lineStyle === pair[0] ? ' active' : ''),
        textContent: pair[1],
        onClick: function () { ed.lineStyle = pair[0]; Store.captureEdgeStyle(ed); Canvas.render(); Store.pushHistory(); }
      }));
    });
    insp.appendChild(lsGrid);

    var ecInp = el('input', { type: 'color', id: 'e-color', value: Store.sanitizeHexInput(ed.color, '#7c869e') });
    ecInp.addEventListener('input', function (ev) { ed.color = ev.target.value; Store.captureEdgeStyle(ed); Canvas.render(true); });
    ecInp.addEventListener('change', function () { Store.pushHistory(); });

    var ewInp = el('input', { type: 'number', id: 'e-width', min: 1, max: 10, step: 0.5, value: ed.width || 2 });
    ewInp.addEventListener('input', function (ev) { ed.width = clamp(ev.target.value, 1, 10); Store.captureEdgeStyle(ed); Canvas.render(true); });
    ewInp.addEventListener('change', function () { Store.pushHistory(); });
    insp.appendChild(el('div', { className: 'row2' }, [mkField('Màu đường', ecInp), mkField('Độ dày', ewInp)]));

    insp.appendChild(el('div', { className: 'insp-title', textContent: 'Mũi tên · Vị trí & Kiểu (5 kiểu)' }));
    var posGrid = el('div', { className: 'align-grid cols4', id: 'e-arrowpos' });
    [
      ['end', '→', ed.arrowEnd !== false && !ed.arrowStart],
      ['start', '←', ed.arrowEnd === false && !!ed.arrowStart],
      ['both', '↔', ed.arrowEnd !== false && !!ed.arrowStart],
      ['none', '—', ed.arrowEnd === false && !ed.arrowStart]
    ].forEach(function (item) {
      posGrid.appendChild(el('button', {
        type: 'button', className: 'align-btn' + (item[2] ? ' active' : ''),
        textContent: item[1],
        onClick: function () {
          ed.arrowEnd = (item[0] === 'end' || item[0] === 'both');
          ed.arrowStart = (item[0] === 'start' || item[0] === 'both');
          Store.captureEdgeStyle(ed);
          Canvas.render();
          Store.pushHistory();
        }
      }));
    });
    insp.appendChild(posGrid);

    var arrGrid = el('div', { className: 'align-grid cols5', id: 'e-arrstyle' });
    [['solid', '➤'], ['open', '＞'], ['diamond', '◆'], ['circle', '●'], ['bar', '┃']].forEach(function (pair) {
      arrGrid.appendChild(el('button', {
        type: 'button', className: 'align-btn' + (arrStyle === pair[0] ? ' active' : ''),
        textContent: pair[1], title: pair[0],
        onClick: function () {
          ed.arrowStyle = pair[0];
          ed.arrowStyleStart = pair[0];
          Store.captureEdgeStyle(ed);
          Canvas.render();
          Store.pushHistory();
        }
      }));
    });
    insp.appendChild(arrGrid);

    insp.appendChild(el('div', { className: 'insp-title', textContent: 'Nhãn đường nối' }));
    insp.appendChild(el('div', { className: 'row2', style: { marginBottom: '8px' } }, [
      el('button', {
        type: 'button', id: 'e-lb', textContent: 'B', className: ed.labelBold ? 'active' : '',
        style: { justifyContent: 'center', fontWeight: '700' },
        onClick: function () { ed.labelBold = !ed.labelBold; Canvas.render(); Store.pushHistory(); }
      }),
      el('button', {
        type: 'button', id: 'e-li', textContent: 'I', className: ed.labelItalic ? 'active' : '',
        style: { justifyContent: 'center', fontStyle: 'italic' },
        onClick: function () { ed.labelItalic = !ed.labelItalic; Canvas.render(); Store.pushHistory(); }
      })
    ]));

    var lbgSel = el('select', { id: 'e-lbg' }, [
      el('option', { value: '1', textContent: 'Có nền', selected: ed.labelBg !== false }),
      el('option', { value: '0', textContent: 'Không nền', selected: ed.labelBg === false })
    ]);
    lbgSel.addEventListener('change', function (ev) { ed.labelBg = ev.target.value === '1'; Canvas.render(); Store.pushHistory(); });

    // Preserve #ffffff explicitly when user selects white label text!
    var lcolInp = el('input', { type: 'color', id: 'e-lcolor', value: Store.sanitizeHexInput(ed.labelColor, '#475569') });
    lcolInp.addEventListener('input', function (ev) { ed.labelColor = ev.target.value; Store.captureEdgeStyle(ed); Canvas.render(true); });
    lcolInp.addEventListener('change', function () { Store.pushHistory(); });
    insp.appendChild(el('div', { className: 'row2' }, [mkField('Nền nhãn', lbgSel), mkField('Màu chữ nhãn', lcolInp)]));

    var lfsInp = el('input', { type: 'number', id: 'e-lfs', min: 5, max: 72, step: 0.5, value: labelFS });
    lfsInp.addEventListener('input', function (ev) { ed.labelFontSize = clamp(ev.target.value, 5, 72); Canvas.render(true); });
    lfsInp.addEventListener('change', function () { Store.pushHistory(); });
    insp.appendChild(mkField('Cỡ chữ nhãn (px)', lfsInp));

    var ltSpan = el('span', { textContent: 'Vị trí nhãn dọc đường · ' + Math.round((ed.labelT != null ? ed.labelT : 0.5) * 100) + '%' });
    var ltInp = el('input', { type: 'range', id: 'e-labelt', min: 0.08, max: 0.92, step: 0.02, value: ed.labelT != null ? ed.labelT : 0.5 });
    ltInp.addEventListener('input', function (ev) {
      ed.labelT = clamp(ev.target.value, 0.08, 0.92);
      ltSpan.textContent = 'Vị trí nhãn dọc đường · ' + Math.round(ed.labelT * 100) + '%';
      Canvas.render(true);
    });
    ltInp.addEventListener('change', function () { Store.pushHistory(); });
    insp.appendChild(el('label', { className: 'fld' }, [ltSpan, ltInp]));

    insp.appendChild(el('div', { className: 'insp-title', textContent: 'Cổng nối & Độ lệch tuyến' }));
    var sideOpts = [['auto', 'Tự động'], ['top', 'Trên'], ['right', 'Phải'], ['bottom', 'Dưới'], ['left', 'Trái']];
    var mkSideSel = function (id, curVal, prop) {
      var s = el('select', { id: id });
      sideOpts.forEach(function (pair) { s.appendChild(el('option', { value: pair[0], textContent: pair[1], selected: (curVal || 'auto') === pair[0] })); });
      s.addEventListener('change', function (ev) { ed[prop] = ev.target.value; Canvas.render(); Store.pushHistory(); });
      return s;
    };
    insp.appendChild(el('div', { className: 'row2' }, [
      mkField('Đầu nối', mkSideSel('e-from', ed.fromSide, 'fromSide')),
      mkField('Cuối nối', mkSideSel('e-to', ed.toSide, 'toSide'))
    ]));

    var pmGrid = el('div', { className: 'align-grid cols3', id: 'e-portmode' });
    [['auto', 'Tự động'], ['split', 'Tách riêng'], ['merge', 'Gộp chung']].forEach(function (pair) {
      pmGrid.appendChild(el('button', {
        type: 'button', className: 'align-btn sm' + ((ed.portSplitMode || 'auto') === pair[0] ? ' active' : ''),
        textContent: pair[1],
        onClick: function () { ed.portSplitMode = pair[0]; Canvas.render(); Store.pushHistory(); }
      }));
    });
    insp.appendChild(pmGrid);

    var bendSpan = el('span', { textContent: 'Độ lệch đoạn giữa · ' + Math.round(ed.bendOffset || 0) + 'px' });
    var bendInp = el('input', { type: 'range', id: 'e-bend', min: -300, max: 300, step: 1, value: ed.bendOffset || 0 });
    bendInp.addEventListener('input', function (ev) {
      ed.bendOffset = Number(ev.target.value);
      bendSpan.textContent = 'Độ lệch đoạn giữa · ' + Math.round(ed.bendOffset) + 'px';
      Canvas.render(true);
    });
    bendInp.addEventListener('change', function () { Store.pushHistory(); });
    insp.appendChild(el('label', { className: 'fld' }, [bendSpan, bendInp]));

    insp.appendChild(el('button', {
      type: 'button', id: 'e-bend-reset', textContent: '⟲ Reset độ lệch',
      style: { width: '100%', justifyContent: 'center', marginBottom: '6px' },
      onClick: function () { ed.bendOffset = 0; Canvas.render(); Store.pushHistory(); }
    }));
    insp.appendChild(el('button', {
      type: 'button', className: 'danger', id: 'e-del', textContent: 'Xoá đường nối (Del)',
      onClick: Canvas.deleteSelection
    }));
  }

  Store.state.hooks.renderTabs = renderTabs;
  Store.state.hooks.updateInspector = updateInspector;

  Fwrt.UI = {
    buildPalette: buildPalette,
    applyPaletteVisibility: applyPaletteVisibility,
    togglePalette: togglePalette,
    toggleMobileInspector: toggleMobileInspector,
    closeMobileDrawers: closeMobileDrawers,
    renderTabs: renderTabs,
    scrollTabsBy: scrollTabsBy,
    updateTabScrollButtons: updateTabScrollButtons,
    openTabDropdown: openTabDropdown,
    closeTabDropdown: closeTabDropdown,
    openLayersPanel: openLayersPanel,
    renderLayersPanel: renderLayersPanel,
    closeLayersPanel: closeLayersPanel,
    updateInspector: updateInspector
  };
})(window);
