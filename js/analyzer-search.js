/* ==================================================================
   FWRT v10.0 — ANALYZER, MCCABE, SEARCH/REPLACE, LAYOUT & MODALS
   Dual-mode Zero-Build IIFE namespace: window.Fwrt.Analyzer
================================================================== */
(function (global) {
  'use strict';

  var Fwrt = (global.Fwrt = global.Fwrt || {});
  var Store = Fwrt.Store;
  var Shapes = Fwrt.Shapes;
  var Canvas = Fwrt.Canvas;
  var $ = Store.$;
  var el = Store.el;

  function escapeRegExp(s) {
    return String(s).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  }

  /* ---------- McCabe Cyclomatic Complexity & Structural Validation ---------- */
  function isLogicNode(n, visibleLayerSet) {
    if (!n) return false;
    if (n.sticky) return false;
    if (n.type === 'annotation' || n.type === 'note') return false;
    if (n.fill === 'transparent' && n.locked) return false;
    if (visibleLayerSet && !visibleLayerSet.has(n.layerId || 'default')) return false;
    return true;
  }

  function analyzeDiagram(customNodes, customEdges, customLayers) {
    var st = Store.state;
    var allNodes = customNodes || st.nodes;
    var allEdges = customEdges || st.edges;
    var allLayers = customLayers || st.layers;

    var visibleLayerSet = new Set(allLayers.filter(function (l) { return l.visible !== false; }).map(function (l) { return l.id; }));
    var logicNodes = allNodes.filter(function (n) { return isLogicNode(n, visibleLayerSet); });
    var logicIds = new Set(logicNodes.map(function (n) { return n.id; }));
    var logicEdges = allEdges.filter(function (e) { return logicIds.has(e.from) && logicIds.has(e.to); });

    var nCount = logicNodes.length;
    var eCount = logicEdges.length;

    if (nCount === 0) {
      return {
        nodesCount: 0, edgesCount: 0, rawNodesCount: allNodes.length,
        componentsCount: 0, cyclomatic: 0, rating: 'Trống', riskClass: 'risk-low',
        recommendation: 'Chưa có node logic nào trên trang này (các sticky note / khung nền đã được loại trừ).',
        typeBreakdown: {}, deadEnds: [], sources: [], orphans: [], cycles: [],
        wordCount: 0, charCount: 0
      };
    }

    // Union-Find for Connected Components P
    var parent = new Map();
    logicNodes.forEach(function (node) { parent.set(node.id, node.id); });
    var find = function (x) {
      while (parent.get(x) !== x) {
        parent.set(x, parent.get(parent.get(x)));
        x = parent.get(x);
      }
      return x;
    };
    logicEdges.forEach(function (edge) {
      var rx = find(edge.from), ry = find(edge.to);
      if (rx !== ry) parent.set(rx, ry);
    });
    var roots = new Set();
    logicNodes.forEach(function (node) { roots.add(find(node.id)); });
    var P = roots.size;
    var M = Math.max(1, eCount - nCount + 2 * P);

    var rating = 'Chuẩn (Độ phức tạp thấp)';
    var riskClass = 'risk-low';
    var recommendation = 'Cấu trúc lưu đồ mạch lạc, dễ kiểm thử và vận hành logic.';
    if (M > 20) {
      rating = 'Rất phức tạp (Nguy cơ lỗi cao)';
      riskClass = 'risk-high';
      recommendation = 'Lưu đồ có quá nhiều nhánh điều kiện chồng chéo. Nên tách thành các Sub-Process hoặc module con.';
    } else if (M > 10) {
      rating = 'Trung bình (Phân nhánh vừa phải)';
      riskClass = 'risk-medium';
      recommendation = 'Quy trình có độ phân nhánh vừa phải. Cần kiểm thử kỹ các nhánh ngoại lệ.';
    }

    var typeBreakdown = {};
    var wordCount = 0, charCount = 0;
    var inDeg = new Map(), outDeg = new Map();
    var adj = new Map();

    logicNodes.forEach(function (node) {
      var t = node.type || 'rect';
      typeBreakdown[t] = (typeBreakdown[t] || 0) + 1;
      inDeg.set(node.id, 0);
      outDeg.set(node.id, 0);
      adj.set(node.id, []);
      var txt = String(node.text || '').trim();
      if (txt) {
        charCount += txt.length;
        wordCount += txt.split(/\s+/).filter(Boolean).length;
      }
    });

    logicEdges.forEach(function (edge) {
      outDeg.set(edge.from, (outDeg.get(edge.from) || 0) + 1);
      inDeg.set(edge.to, (inDeg.get(edge.to) || 0) + 1);
      if (adj.has(edge.from)) adj.get(edge.from).push(edge.to);
    });

    var deadEnds = [], sources = [], orphans = [];
    logicNodes.forEach(function (node) {
      var inD = inDeg.get(node.id) || 0;
      var outD = outDeg.get(node.id) || 0;
      if (inD === 0 && outD === 0 && logicNodes.length > 1) orphans.push(node);
      else if (inD > 0 && outD === 0 && node.type !== 'oval' && node.type !== 'circle') deadEnds.push(node);
      else if (inD === 0 && outD > 0 && node.type !== 'oval' && node.type !== 'circle') sources.push(node);
    });

    // Cycle detection (DFS 3-color)
    var color = new Map();
    var cycleNodes = new Set();
    var dfs = function (u) {
      color.set(u, 1);
      var list = adj.get(u) || [];
      for (var i = 0; i < list.length; i++) {
        var v = list[i];
        var c = color.get(v) || 0;
        if (c === 1) cycleNodes.add(v);
        else if (c === 0) dfs(v);
      }
      color.set(u, 2);
    };
    logicNodes.forEach(function (n) { if (!color.get(n.id)) dfs(n.id); });

    return {
      nodesCount: nCount,
      edgesCount: eCount,
      rawNodesCount: allNodes.length,
      componentsCount: P,
      cyclomatic: M,
      rating: rating,
      riskClass: riskClass,
      recommendation: recommendation,
      typeBreakdown: typeBreakdown,
      deadEnds: deadEnds,
      sources: sources,
      orphans: orphans,
      cycles: Array.from(cycleNodes).map(function (id) { return logicNodes.find(function (n) { return n.id === id; }); }).filter(Boolean),
      wordCount: wordCount,
      charCount: charCount
    };
  }

  function focusNode(n) {
    if (!n) return;
    var st = Store.state;
    st.selected.nodes.clear();
    st.selected.edges.clear();
    st.selected.nodes.add(n.id);
    Canvas.zoomToSelection();
    Canvas.render();
  }

  function showMetricsModal() {
    var modal = $('metricsModal');
    var body = $('metricsBody');
    if (!modal || !body) return;
    var m = analyzeDiagram();
    body.textContent = '';

    var cards = el('div', { className: 'metrics-grid' }, [
      el('div', { className: 'metric-box' }, [el('div', { className: 'm-val', textContent: String(m.nodesCount) }), el('div', { className: 'm-lbl', textContent: 'Node logic (/' + m.rawNodesCount + ')' })]),
      el('div', { className: 'metric-box' }, [el('div', { className: 'm-val', textContent: String(m.edgesCount) }), el('div', { className: 'm-lbl', textContent: 'Đường nối' })]),
      el('div', { className: 'metric-box' }, [el('div', { className: 'm-val', textContent: String(m.componentsCount) }), el('div', { className: 'm-lbl', textContent: 'Khối độc lập (P)' })]),
      el('div', { className: 'metric-box ' + m.riskClass }, [el('div', { className: 'm-val', textContent: String(m.cyclomatic) }), el('div', { className: 'm-lbl', textContent: 'McCabe (M)' })])
    ]);
    body.appendChild(cards);

    body.appendChild(el('div', { className: 'metric-callout ' + m.riskClass }, [
      el('strong', { textContent: m.rating + ': ' }),
      m.recommendation
    ]));

    body.appendChild(el('div', { className: 'insp-title', textContent: 'Thống kê nội dung & Cảnh báo' }));
    body.appendChild(el('p', { textContent: 'Tổng từ: ' + m.wordCount + ' · Tổng ký tự: ' + m.charCount + ' · Nhánh cụt: ' + m.deadEnds.length + ' · Cô lập: ' + m.orphans.length + ' · Điểm vòng lặp: ' + m.cycles.length }));

    var copyBtn = el('button', {
      type: 'button', className: 'primary', textContent: '📋 Sao chép báo cáo Markdown',
      onClick: function () {
        var md = [
          '# Báo Cáo McCabe — Fwrt v10',
          '- **Node logic:** ' + m.nodesCount + ' (tổng ' + m.rawNodesCount + ')',
          '- **Đường nối:** ' + m.edgesCount,
          '- **Khối độc lập (P):** ' + m.componentsCount,
          '- **Độ phức tạp McCabe (M = E - N + 2P):** ' + m.cyclomatic + ' (' + m.rating + ')',
          '- **Nhận xét:** ' + m.recommendation
        ].join('\n');
        if (navigator.clipboard && navigator.clipboard.writeText) {
          navigator.clipboard.writeText(md).then(function () { Store.toast('Đã sao chép Markdown', 'success'); });
        }
      }
    });
    body.appendChild(copyBtn);
    if (!modal.open) modal.showModal();
  }

  function validateDiagram(openModal) {
    var m = analyzeDiagram();
    var issues = [];
    m.orphans.forEach(function (n) { issues.push({ kind: 'Cô lập', node: n, desc: 'Không có kết nối vào/ra' }); });
    m.deadEnds.forEach(function (n) { issues.push({ kind: 'Nhánh cụt', node: n, desc: 'Có đầu vào nhưng thiếu đường đi tiếp' }); });
    m.sources.forEach(function (n) { issues.push({ kind: 'Thiếu đầu vào', node: n, desc: 'Không phải Oval bắt đầu nhưng thiếu luồng vào' }); });
    m.cycles.forEach(function (n) { issues.push({ kind: 'Vòng lặp', node: n, desc: 'Nằm trong chu trình luồng' }); });

    if (!openModal) return issues;
    var modal = $('metricsModal');
    var body = $('metricsBody');
    if (!modal || !body) return issues;
    body.textContent = '';

    if (!issues.length) {
      body.appendChild(el('div', { className: 'metric-callout risk-low' }, [
        el('strong', { textContent: '✓ Sơ đồ đạt chuẩn! ' }),
        'Không phát hiện node cô lập, nhánh cụt hay điểm lỗi luồng logic.'
      ]));
    } else {
      body.appendChild(el('div', { className: 'metric-callout risk-medium' }, [
        el('strong', { textContent: 'Phát hiện ' + issues.length + ' điểm cần lưu ý:' })
      ]));
      var list = el('div', { className: 'validate-list' });
      issues.forEach(function (iss) {
        var row = el('button', {
          type: 'button', className: 'validate-item',
          onClick: function () {
            if (modal.open) modal.close();
            focusNode(iss.node);
          }
        }, [
          el('strong', { textContent: '[' + iss.kind + '] ' + (iss.node.text || iss.node.type) }),
          el('span', { textContent: iss.desc })
        ]);
        list.appendChild(row);
      });
      body.appendChild(list);
    }
    if (!modal.open) modal.showModal();
    return issues;
  }

  /* ---------- Advanced Search & Single / Batch Replace ---------- */
  function parseSearchQuery(raw) {
    var tags = [], types = [], colors = [], textTokens = [];
    String(raw || '').trim().split(/\s+/).filter(Boolean).forEach(function (tok) {
      var low = tok.toLowerCase();
      if (low.indexOf('tag:') === 0) tags.push(low.slice(4));
      else if (low.indexOf('type:') === 0) types.push(low.slice(5));
      else if (low.indexOf('color:') === 0) colors.push(low.slice(6));
      else textTokens.push(low);
    });
    return { tags: tags, types: types, colors: colors, textTokens: textTokens };
  }

  function nodeMatchesQuery(n, parsed) {
    if (parsed.tags.length) {
      var nTags = (n.tags || []).map(function (t) { return t.toLowerCase(); });
      for (var i = 0; i < parsed.tags.length; i++) {
        if (!nTags.some(function (t) { return t.indexOf(parsed.tags[i]) >= 0; })) return false;
      }
    }
    if (parsed.types.length && parsed.types.indexOf(String(n.type || '').toLowerCase()) < 0) return false;
    if (parsed.colors.length) {
      var f = String(n.fill || '').toLowerCase(), s = String(n.stroke || '').toLowerCase();
      if (!parsed.colors.some(function (c) { return f.indexOf(c) >= 0 || s.indexOf(c) >= 0; })) return false;
    }
    if (parsed.textTokens.length) {
      var label = Shapes.SHAPES[n.type] ? Shapes.SHAPES[n.type].label : '';
      var hay = (String(n.text || '') + ' ' + (n.tags || []).join(' ') + ' ' + label).toLowerCase();
      for (var j = 0; j < parsed.textTokens.length; j++) {
        if (hay.indexOf(parsed.textTokens[j]) < 0) return false;
      }
    }
    return true;
  }

  function runSearch(query) {
    var st = Store.state;
    var q = String(query || '').trim();
    st.searchHighlightIds.clear();
    st.searchMatches = [];
    if (!q) {
      st.searchCursor = -1;
      renderSearchResults();
      Canvas.render(true);
      return [];
    }

    var parsed = parseSearchQuery(q);
    st.nodes.forEach(function (n) {
      if (nodeMatchesQuery(n, parsed)) {
        st.searchHighlightIds.add(n.id);
        st.searchMatches.push({ kind: 'node', id: n.id, ref: n, preview: n.text || (Shapes.SHAPES[n.type] ? Shapes.SHAPES[n.type].label : n.type) });
      }
    });
    if (!parsed.tags.length && !parsed.types.length && !parsed.colors.length && parsed.textTokens.length) {
      st.edges.forEach(function (ed) {
        var hay = String(ed.label || '').toLowerCase();
        if (hay && parsed.textTokens.every(function (t) { return hay.indexOf(t) >= 0; })) {
          st.searchMatches.push({ kind: 'edge', id: ed.id, ref: ed, preview: 'Cạnh: ' + ed.label });
        }
      });
    }
    if (st.searchCursor >= st.searchMatches.length) st.searchCursor = 0;
    else if (st.searchCursor < 0 && st.searchMatches.length) st.searchCursor = 0;

    renderSearchResults();
    Canvas.render(true);
    return st.searchMatches;
  }

  function renderSearchResults() {
    var box = $('searchResults');
    if (!box) return;
    box.textContent = '';
    var st = Store.state;
    var matches = st.searchMatches;
    if (!matches.length) {
      if ($('searchInput') && $('searchInput').value.trim()) {
        box.appendChild(el('div', { className: 'sr-empty', textContent: 'Không có kết quả khớp' }));
      }
      return;
    }
    matches.slice(0, 25).forEach(function (m, idx) {
      box.appendChild(el('button', {
        type: 'button',
        className: 'sr-item' + (idx === st.searchCursor ? ' active' : ''),
        textContent: (idx + 1) + '. ' + m.preview,
        onClick: function () {
          st.searchCursor = idx;
          if (m.kind === 'node') focusNode(m.ref);
          else {
            st.selected.nodes.clear(); st.selected.edges.clear(); st.selected.edges.add(m.id);
            Canvas.render();
          }
          renderSearchResults();
        }
      }));
    });
  }

  function replaceNext(findText, replaceText, matchCase) {
    if (!findText) {
      Store.toast('Nhập từ khóa cần tìm để thay thế', 'warning');
      return false;
    }
    var st = Store.state;
    var matches = st.searchMatches.length ? st.searchMatches : runSearch(findText);
    var re = new RegExp(escapeRegExp(findText), matchCase ? '' : 'i');
    var repVal = String(replaceText != null ? replaceText : '');

    // Look through items starting at searchCursor (wrap around once)
    var total = st.nodes.length + st.edges.length;
    var items = st.nodes.map(function (n) { return { kind: 'node', obj: n, field: 'text' }; })
      .concat(st.edges.map(function (e) { return { kind: 'edge', obj: e, field: 'label' }; }));
    if (!items.length) return false;

    var startIdx = 0;
    if (matches.length && st.searchCursor >= 0 && st.searchCursor < matches.length) {
      var curId = matches[st.searchCursor].id;
      var found = items.findIndex(function (it) { return it.obj.id === curId; });
      if (found >= 0) startIdx = found;
    }

    for (var offset = 0; offset < total; offset++) {
      var it = items[(startIdx + offset) % total];
      var val = String(it.obj[it.field] || '');
      if (val && re.test(val)) {
        it.obj[it.field] = val.replace(re, function () { return repVal; });
        Canvas.render();
        Store.pushHistory(); // Push AFTER mutation so Undo restores previous state cleanly!
        runSearch(findText);
        if (it.kind === 'node') focusNode(it.obj);
        Store.toast('Đã thay thế 1 vị trí', 'success');
        return true;
      }
    }
    Store.toast('Không tìm thấy từ khóa khớp để thay thế', 'info');
    return false;
  }

  function batchReplaceText(findText, replaceText, matchCase) {
    if (!findText) {
      Store.toast('Vui lòng nhập từ khóa cần tìm để thay thế', 'warning');
      return 0;
    }
    var st = Store.state;
    var repVal = String(replaceText != null ? replaceText : '');
    var re = new RegExp(escapeRegExp(findText), matchCase ? 'g' : 'gi');
    var count = 0;

    st.nodes.forEach(function (n) {
      if (typeof n.text === 'string' && n.text) {
        re.lastIndex = 0;
        if (re.test(n.text)) {
          n.text = n.text.replace(re, function () { return repVal; });
          count++;
        }
      }
    });
    st.edges.forEach(function (e) {
      if (typeof e.label === 'string' && e.label) {
        re.lastIndex = 0;
        if (re.test(e.label)) {
          e.label = e.label.replace(re, function () { return repVal; });
          count++;
        }
      }
    });

    if (count > 0) {
      Canvas.render();
      Store.pushHistory(); // Push AFTER mutation so Undo works cleanly!
      if ($('searchInput') && $('searchInput').value) runSearch($('searchInput').value);
      Store.toast('Đã thay thế tại ' + count + ' vị trí!', 'success');
    } else {
      Store.toast('Không tìm thấy từ khóa khớp để thay thế', 'info');
    }
    return count;
  }

  function openSearch() {
    var p = $('searchPanel');
    var inp = $('searchInput');
    if (!p) return;
    p.classList.add('show');
    if (inp) { inp.focus(); inp.select(); }
  }

  function closeSearch() {
    var p = $('searchPanel');
    if (p) p.classList.remove('show');
    Store.state.searchHighlightIds.clear();
    Canvas.render(true);
  }

  /* ---------- Auto-Layout Engines ---------- */
  function autoLayoutHierarchical(silent) {
    var st = Store.state;
    if (!st.nodes.length) return;
    var layerMap = new Map();
    var inDeg = new Map();
    var adj = new Map();
    st.nodes.forEach(function (n) {
      inDeg.set(n.id, 0);
      adj.set(n.id, []);
    });
    st.edges.forEach(function (e) {
      if (adj.has(e.from) && inDeg.has(e.to)) {
        adj.get(e.from).push(e.to);
        inDeg.set(e.to, inDeg.get(e.to) + 1);
      }
    });

    var queue = [];
    st.nodes.forEach(function (n) {
      if (inDeg.get(n.id) === 0) { queue.push(n.id); layerMap.set(n.id, 0); }
    });
    if (!queue.length) { queue.push(st.nodes[0].id); layerMap.set(st.nodes[0].id, 0); }

    var head = 0;
    while (head < queue.length) {
      var u = queue[head++];
      var curLvl = layerMap.get(u) || 0;
      (adj.get(u) || []).forEach(function (v) {
        if (!layerMap.has(v)) {
          layerMap.set(v, curLvl + 1);
          queue.push(v);
        }
      });
    }
    var maxLvl = 0;
    layerMap.forEach(function (lv) { if (lv > maxLvl) maxLvl = lv; });
    st.nodes.forEach(function (n) {
      if (!layerMap.has(n.id)) layerMap.set(n.id, maxLvl + 1);
    });

    var buckets = new Map();
    st.nodes.forEach(function (n) {
      if (n.locked) return;
      var lv = layerMap.get(n.id) || 0;
      if (!buckets.has(lv)) buckets.set(lv, []);
      buckets.get(lv).push(n);
    });

    var rowY = 60;
    Array.from(buckets.keys()).sort(function (a, b) { return a - b; }).forEach(function (lv) {
      var list = buckets.get(lv);
      var totalW = list.reduce(function (s, n) { return s + n.w; }, 0) + Math.max(0, list.length - 1) * 60;
      var curX = 400 - totalW / 2;
      var maxH = 0;
      list.forEach(function (n) {
        n.x = Math.round(curX);
        n.y = Math.round(rowY);
        curX += n.w + 60;
        if (n.h > maxH) maxH = n.h;
      });
      rowY += maxH + 74;
    });

    if (!silent) {
      Canvas.render();
      setTimeout(Canvas.fitView, 30);
      Store.pushHistory();
      Store.toast('Đã sắp xếp theo phân cấp', 'success');
    }
  }

  function autoLayoutGrid() {
    var st = Store.state;
    var movable = st.nodes.filter(function (n) { return !n.locked; });
    if (!movable.length) return;
    var cols = Math.max(1, Math.ceil(Math.sqrt(movable.length)));
    movable.forEach(function (n, idx) {
      var col = idx % cols, row = Math.floor(idx / cols);
      n.x = 60 + col * 230;
      n.y = 60 + row * 140;
    });
    Canvas.render();
    setTimeout(Canvas.fitView, 30);
    Store.pushHistory();
    Store.toast('Đã sắp xếp dạng lưới', 'success');
  }

  /* ---------- Context Menus (Zero undefined items!) ---------- */
  function hideCtxMenu() {
    var m = $('ctxMenu');
    if (m) { m.classList.remove('show'); m.textContent = ''; }
  }

  function showCtxMenu(items, ev) {
    var m = $('ctxMenu');
    if (!m) return;
    m.textContent = '';
    items.forEach(function (it) {
      if (!it || it.type === 'sep' || it.type === 'separator') {
        m.appendChild(el('div', { className: 'ctx-sep' }));
        return;
      }
      if (it.type === 'header') {
        m.appendChild(el('div', { className: 'ctx-header', textContent: it.label || '' }));
        return;
      }
      if (it.type === 'templates') {
        var grid = el('div', { className: 'ctx-tpl-grid' });
        Object.keys(Fwrt.Templates.TEMPLATES).forEach(function (tk) {
          var meta = Fwrt.Templates.TEMPLATES[tk];
          grid.appendChild(el('button', {
            type: 'button', className: 'ctx-tpl-btn',
            textContent: meta.icon + ' ' + meta.label,
            onClick: function () { hideCtxMenu(); Fwrt.Templates.applyTemplate(tk); }
          }));
        });
        m.appendChild(grid);
        return;
      }
      var row = el('button', {
        type: 'button',
        className: 'ctx-item' + (it.danger ? ' danger' : ''),
        onClick: function () { hideCtxMenu(); if (typeof it.action === 'function') it.action(); }
      }, [
        el('span', { className: 'ctx-ic', textContent: it.icon || '' }),
        el('span', { className: 'ctx-lb', textContent: it.label || '' }),
        it.kbd ? el('kbd', { className: 'ctx-kbd', textContent: it.kbd }) : null
      ]);
      m.appendChild(row);
    });

    m.classList.add('show');
    var r = m.getBoundingClientRect();
    var px = Math.min(ev.clientX, window.innerWidth - r.width - 10);
    var py = Math.min(ev.clientY, window.innerHeight - r.height - 10);
    m.style.left = Math.max(8, px) + 'px';
    m.style.top = Math.max(8, py) + 'px';
  }

  /* ---------- Command Palette & Modals (<dialog>) ---------- */
  function getCommands() {
    var st = Store.state;
    return [
      { icon: '📝', label: 'Tạo sơ đồ từ dàn ý văn bản (Text-to-Flowchart)', kbd: '', action: openQuickFlowModal },
      { icon: '🧜', label: 'Nhập mã Mermaid (.mmd) thành sơ đồ', kbd: '', action: openMermaidImportModal },
      { icon: '🧜', label: 'Xuất Mermaid (.mmd)', kbd: '', action: function () { Fwrt.IO.exportMermaid(); } },
      { icon: '📐', label: 'Xuất SVG chuẩn vector', kbd: '', action: function () { Fwrt.IO.exportSVGFile('white'); } },
      { icon: '🖼', label: 'Xuất PNG (nền trắng)', kbd: '', action: function () { Fwrt.IO.exportPNG(false, 'white'); } },
      { icon: '🖼', label: 'Xuất PNG (nền trong suốt)', kbd: '', action: function () { Fwrt.IO.exportPNG(true); } },
      { icon: '🖨', label: 'In / Xuất PDF A4', kbd: 'Ctrl+P', action: Fwrt.IO.printFlowchart },
      { icon: '⚡', label: 'Sắp xếp phân cấp (BFS)', kbd: '', action: function () { autoLayoutHierarchical(); } },
      { icon: '▦', label: 'Sắp xếp dạng lưới', kbd: '', action: autoLayoutGrid },
      { icon: '📊', label: 'Thống kê & Độ phức tạp McCabe', kbd: 'Alt+M', action: showMetricsModal },
      { icon: '✅', label: 'Kiểm lỗi cấu trúc sơ đồ', kbd: '', action: function () { validateDiagram(true); } },
      { icon: '💧', label: 'Đóng dấu bản quyền / Watermark', kbd: '', action: promptWatermarkModal },
      { icon: '📚', label: 'Mở bảng Layers', kbd: '', action: function () { Fwrt.UI.openLayersPanel(); } },
      { icon: '📦', label: 'Gộp nhóm hình đã chọn', kbd: 'Ctrl+G', action: Canvas.groupSelection },
      { icon: '⛶', label: 'Vừa khung nhìn', kbd: 'Ctrl+0', action: Canvas.fitView },
      { icon: '💾', label: 'Sao lưu & Khôi phục', kbd: '', action: showBackupModal },
      { icon: '⚡', label: 'Bật/tắt chỉ số hiệu năng (Perf Badge)', kbd: '', action: function () { st.showPerfBadge = !st.showPerfBadge; Canvas.render(true); } },
      { icon: '🌙', label: 'Chuyển chế độ Sáng / Tối', kbd: '', action: function () { if (Fwrt.App && Fwrt.App.toggleTheme) Fwrt.App.toggleTheme(); } },
      { icon: '?', label: 'Trợ giúp & Phím tắt', kbd: '?', action: showHelpModal }
    ];
  }

  var _cmdIndex = 0;
  var _cmdFiltered = [];
  function renderCmdList() {
    var list = $('cmdList');
    if (!list) return;
    list.textContent = '';
    if (!_cmdFiltered.length) {
      list.appendChild(el('div', { className: 'sr-empty', textContent: 'Không tìm thấy lệnh phù hợp' }));
      return;
    }
    _cmdFiltered.forEach(function (cmd, idx) {
      var btn = el('button', {
        type: 'button',
        className: 'cmd-item' + (idx === _cmdIndex ? ' active' : ''),
        onClick: function () { closeCmd(); cmd.action(); }
      }, [
        el('span', { className: 'cmd-ic', textContent: cmd.icon }),
        el('span', { className: 'cmd-lb', textContent: cmd.label }),
        cmd.kbd ? el('kbd', { textContent: cmd.kbd }) : null
      ]);
      list.appendChild(btn);
    });
  }

  function openCmd() {
    var dlg = $('cmdOverlay');
    var inp = $('cmdInput');
    if (!dlg || !inp) return;
    _cmdFiltered = getCommands();
    _cmdIndex = 0;
    inp.value = '';
    renderCmdList();
    if (!dlg.open) dlg.showModal();
    setTimeout(function () { inp.focus(); }, 25);
  }

  function closeCmd() {
    var dlg = $('cmdOverlay');
    if (dlg && dlg.open) dlg.close();
  }

  function openQuickFlowModal() {
    var dlg = $('quickFlowModal');
    if (!dlg) return;
    if (!dlg.open) dlg.showModal();
  }

  function openMermaidImportModal() {
    var dlg = $('mermaidModal');
    if (!dlg) return;
    if (!dlg.open) dlg.showModal();
  }

  function promptWatermarkModal() {
    var wm = Store.state.watermark || { text: '', opacity: 0.14, angle: -28 };
    Store.showPrompt('Nhập chữ đóng dấu Watermark (để trống để xoá):', wm.text || 'BẢN THẢO - BẢO MẬT', {
      title: 'Đóng dấu Watermark (có mặt trong SVG/PNG/In)', okText: 'Áp dụng'
    }).then(function (val) {
      if (val === null) return;
      Store.state.watermark = { text: String(val).trim(), opacity: 0.14, angle: -28 };
      Store.state.hooks.applyWatermark();
      Store.pushHistory();
      Store.toast(Store.state.watermark.text ? 'Đã bật Watermark' : 'Đã xoá Watermark', 'info');
    });
  }

  function showBackupModal() {
    var dlg = $('backupModal');
    var body = $('backupBody');
    if (!dlg || !body) return;
    body.textContent = '';

    var list = Store.listBackups();
    var bar = el('div', { style: { display: 'flex', gap: '8px', marginBottom: '12px' } }, [
      el('button', {
        type: 'button', className: 'primary', textContent: '💾 Tạo bản sao lưu ngay',
        onClick: function () { Store.saveBackup('Thủ công ' + new Date().toLocaleTimeString('vi-VN')); showBackupModal(); }
      }),
      el('button', {
        type: 'button', textContent: '🗑 Xoá tất cả',
        onClick: function () { Store.clearBackups(); showBackupModal(); Store.toast('Đã xoá toàn bộ backup', 'info'); }
      })
    ]);
    body.appendChild(bar);

    if (!list.length) {
      body.appendChild(el('p', { className: 'insp-empty', textContent: 'Chưa có bản sao lưu cục bộ nào.' }));
    } else {
      var wrap = el('div', { className: 'backup-list' });
      list.forEach(function (b, idx) {
        var dt = new Date(b.ts).toLocaleString('vi-VN');
        var row = el('div', { className: 'backup-row' }, [
          el('div', {}, [
            el('strong', { textContent: b.label || 'Sao lưu' }),
            el('div', { className: 'backup-meta', textContent: dt + ' · ' + (b.pages ? b.pages.length : 1) + ' trang' })
          ]),
          el('div', { style: { display: 'flex', gap: '6px' } }, [
            el('button', {
              type: 'button', textContent: 'Khôi phục',
              onClick: function () {
                if (dlg.open) dlg.close();
                Store.doRestoreBackup(b);
                Store.toast('Đã khôi phục bản backup', 'success');
              }
            }),
            el('button', {
              type: 'button', textContent: '⬇ JSON',
              onClick: function () {
                var data = { app: 'Fwrt', version: 10, savedAt: new Date(b.ts).toISOString(), pages: b.pages, activePageId: b.activePageId };
                Fwrt.IO.downloadBlob(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }), 'fwrt-backup-' + b.ts + '.json');
              }
            }),
            el('button', {
              type: 'button', textContent: '✕', title: 'Xoá bản này',
              onClick: function () { Store.deleteBackup(idx); showBackupModal(); }
            })
          ])
        ]);
        wrap.appendChild(row);
      });
      body.appendChild(wrap);
    }
    if (!dlg.open) dlg.showModal();
  }

  function showHelpModal() {
    var dlg = $('helpModal');
    var body = $('helpBody');
    if (!dlg || !body) return;
    body.textContent = '';

    var shortcuts = [
      ['Double-click / F2', 'Sửa chữ trực tiếp trên hình / cạnh (Inline Edit)'],
      ['Ctrl + Click cạnh', 'Chèn nhanh một hình bước mới vào giữa đường nối'],
      ['Kéo từ chấm cổng', 'Nối dây giữa 2 hình với tự động tránh vật cản'],
      ['Space + Kéo / Chuột giữa', 'Di chuyển (Pan) canvas mượt 120fps'],
      ['Ctrl + K', 'Mở Command Palette (gọi nhanh mọi lệnh)'],
      ['Ctrl + F', 'Tìm kiếm (hỗ trợ tag:, type:, color:) & Thay thế từng bước'],
      ['Ctrl + G / Ctrl + Shift + G', 'Gộp nhóm / Tách nhóm các hình đang chọn'],
      ['Ctrl + C / X / V / D', 'Sao chép / Cắt / Dán / Nhân bản hình & đường nối'],
      ['Ctrl + Shift + C / V', 'Copy Format / Paste Format (Sao chép định dạng)'],
      ['Ctrl + Z / Ctrl + Y', 'Hoàn tác / Làm lại (150 bước lịch sử)'],
      ['Ctrl + T / Ctrl + Tab', 'Thêm trang mới / Chuyển giữa các tab']
    ];
    var grid = el('div', { className: 'help-grid' });
    shortcuts.forEach(function (pair) {
      grid.appendChild(el('div', { className: 'help-row' }, [
        el('kbd', { textContent: pair[0] }),
        el('span', { textContent: pair[1] })
      ]));
    });
    body.appendChild(grid);
    if (!dlg.open) dlg.showModal();
  }

  function showAboutModal() {
    var dlg = $('aboutModal');
    var body = $('aboutBody');
    if (!dlg || !body) return;
    var st = Store.state;
    var totalNodes = 0, totalEdges = 0, totalGroups = 0;
    st.pages.forEach(function (p) {
      totalNodes += (p.nodes || []).length;
      totalEdges += (p.edges || []).length;
      totalGroups += (p.groups || []).length;
    });
    var sizeKB = (JSON.stringify({ pages: st.pages }).length / 1024).toFixed(1);

    body.textContent = '';
    body.appendChild(el('div', { className: 'about-head' }, [
      el('div', { className: 'about-logo', textContent: 'Fw' }),
      el('div', {}, [
        el('h3', { textContent: 'Fwrt Diagram Studio v10.0' }),
        el('p', { textContent: 'Trình vẽ lưu đồ SVG thuần không phụ thuộc thư viện · Chạy offline 100%.' })
      ])
    ]));

    body.appendChild(el('div', { className: 'about-stats' }, [
      el('div', { className: 'about-stat' }, [el('strong', { textContent: String(st.pages.length) }), el('span', { textContent: 'Trang' })]),
      el('div', { className: 'about-stat' }, [el('strong', { textContent: String(totalNodes) }), el('span', { textContent: 'Hình khối' })]),
      el('div', { className: 'about-stat' }, [el('strong', { textContent: String(totalEdges) }), el('span', { textContent: 'Đường nối' })]),
      el('div', { className: 'about-stat' }, [el('strong', { textContent: String(totalGroups) }), el('span', { textContent: 'Nhóm' })]),
      el('div', { className: 'about-stat' }, [el('strong', { textContent: sizeKB + ' KB' }), el('span', { textContent: 'Dung lượng' })])
    ]));

    body.appendChild(el('p', {
      className: 'about-credit',
      textContent: 'Phát triển bởi Dương Gia Bảo (bari0xit) · Hỗ trợ 42 hình khối, McCabe, Mermaid 2 chiều & Export Model-based.'
    }));
    if (!dlg.open) dlg.showModal();
  }

  function wireCommandPaletteInput() {
    var inp = $('cmdInput');
    if (!inp) return;
    inp.addEventListener('input', function (e) {
      var q = e.target.value.trim().toLowerCase();
      var all = getCommands();
      _cmdFiltered = !q ? all : all.filter(function (c) { return c.label.toLowerCase().indexOf(q) >= 0; });
      _cmdIndex = 0;
      renderCmdList();
    });
    inp.addEventListener('keydown', function (e) {
      if (e.key === 'ArrowDown') {
        e.preventDefault();
        _cmdIndex = (_cmdIndex + 1) % Math.max(1, _cmdFiltered.length);
        renderCmdList();
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        _cmdIndex = (_cmdIndex - 1 + Math.max(1, _cmdFiltered.length)) % Math.max(1, _cmdFiltered.length);
        renderCmdList();
      } else if (e.key === 'Enter' && _cmdFiltered[_cmdIndex]) {
        e.preventDefault();
        var act = _cmdFiltered[_cmdIndex].action;
        closeCmd();
        act();
      }
    });
  }

  Fwrt.Analyzer = {
    analyzeDiagram: analyzeDiagram,
    validateDiagram: validateDiagram,
    showMetricsModal: showMetricsModal,
    runSearch: runSearch,
    replaceNext: replaceNext,
    batchReplaceText: batchReplaceText,
    openSearch: openSearch,
    closeSearch: closeSearch,
    autoLayoutHierarchical: autoLayoutHierarchical,
    autoLayoutGrid: autoLayoutGrid,
    showCtxMenu: showCtxMenu,
    hideCtxMenu: hideCtxMenu,
    openCmd: openCmd,
    closeCmd: closeCmd,
    openQuickFlowModal: openQuickFlowModal,
    openMermaidImportModal: openMermaidImportModal,
    promptWatermarkModal: promptWatermarkModal,
    showBackupModal: showBackupModal,
    showHelpModal: showHelpModal,
    showAboutModal: showAboutModal,
    wireCommandPaletteInput: wireCommandPaletteInput
  };
})(window);
