/* ==================================================================
   FWRT v10.0 — MODEL-BASED SVG/PNG/PRINT EXPORT & BIDIRECTIONAL MERMAID
   Dual-mode Zero-Build IIFE namespace: window.Fwrt.IO
================================================================== */
(function (global) {
  'use strict';

  var Fwrt = (global.Fwrt = global.Fwrt || {});
  var Store = Fwrt.Store;
  var Shapes = Fwrt.Shapes;
  var Canvas = Fwrt.Canvas;
  var svgEl = Store.svgEl;
  var clamp = Store.clamp;

  var MAX_FILE_BYTES = 10 * 1024 * 1024;
  var MAX_PNG_DIM = 8192;

  function downloadBlob(blob, filename) {
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1500);
  }

  /* ---------- Model-based Export SVG (Zero viewport-cull loss!) ---------- */
  function buildExportSVG(options) {
    var opts = options || {};
    var st = Store.state;
    var nodeList = opts.nodes || st.nodes;
    var edgeList = opts.edges || st.edges;
    var groupList = opts.groups || st.groups;
    var layersList = opts.layers || st.layers;
    var wm = Store.normalizeWatermark(opts.watermark !== undefined ? opts.watermark : st.watermark);

    var bgMode = opts.bg || 'white'; // 'white' | 'dark' | 'transparent'
    var isDark = bgMode === 'dark';
    var pad = 44;
    var b = Canvas.contentBounds(nodeList, edgeList, groupList, layersList);
    var W = Math.max(120, Math.round(b.w + pad * 2));
    var H = Math.max(120, Math.round(b.h + pad * 2));
    var vx = Math.round(b.x - pad), vy = Math.round(b.y - pad);

    var out = svgEl('svg', {
      xmlns: Store.NS,
      width: W,
      height: H,
      viewBox: vx + ' ' + vy + ' ' + W + ' ' + H
    });

    var defs = svgEl('defs');
    out.appendChild(defs);

    if (bgMode !== 'transparent') {
      out.appendChild(svgEl('rect', {
        x: vx, y: vy, width: W, height: H,
        fill: isDark ? '#0d1117' : '#ffffff',
        class: 'export-bg'
      }));
    }

    var groupsL = svgEl('g', { id: 'exportGroups' });
    var edgesL = svgEl('g', { id: 'exportEdges' });
    var nodesL = svgEl('g', { id: 'exportNodes' });
    var markerCache = Shapes.createMarkerCache();

    Canvas.renderSceneToLayers({
      nodesLayer: nodesL,
      edgesLayer: edgesL,
      groupsLayer: groupsL,
      defsEl: defs,
      markerCache: markerCache,
      nodeList: nodeList,
      edgeList: edgeList,
      groupList: groupList,
      layersList: layersList,
      isDark: isDark,
      interactive: false,
      lineJumps: st.lineJumps,
      cull: false
    });

    out.appendChild(groupsL);
    out.appendChild(edgesL);
    out.appendChild(nodesL);

    if (wm && wm.text) {
      var cx = vx + W / 2, cy = vy + H / 2;
      var wmSize = clamp(Math.min(W, H) * 0.085, 22, 72);
      var wmText = svgEl('text', {
        x: cx, y: cy,
        'text-anchor': 'middle', 'dominant-baseline': 'middle',
        'font-family': Store.FONT, 'font-size': wmSize, 'font-weight': 800,
        'letter-spacing': '0.12em',
        fill: isDark ? '#e2e8f0' : '#0f172a',
        'fill-opacity': wm.opacity || 0.14,
        transform: 'rotate(' + (wm.angle || -28) + ' ' + cx + ' ' + cy + ')',
        'pointer-events': 'none'
      });
      wmText.textContent = wm.text;
      out.appendChild(wmText);
    }

    return { svg: out, bounds: b, width: W, height: H, vx: vx, vy: vy };
  }

  function exportSVGFile(bgMode) {
    var res = buildExportSVG({ bg: bgMode || 'white' });
    var str = '<?xml version="1.0" encoding="UTF-8"?>\n' + new XMLSerializer().serializeToString(res.svg);
    downloadBlob(new Blob([str], { type: 'image/svg+xml;charset=utf-8' }), 'fwrt-flowchart.svg');
    Store.toast('Đã xuất SVG (không cắt xén node)', 'success');
  }

  function exportPNG(transparent, bgMode) {
    var bg = transparent ? 'transparent' : (bgMode || (Store.state.darkMode ? 'dark' : 'white'));
    var res = buildExportSVG({ bg: bg });
    var str = new XMLSerializer().serializeToString(res.svg);
    var url = URL.createObjectURL(new Blob([str], { type: 'image/svg+xml;charset=utf-8' }));
    var img = new Image();
    img.onload = function () {
      var maxScale = Math.min(2, MAX_PNG_DIM / Math.max(1, res.width), MAX_PNG_DIM / Math.max(1, res.height));
      var scale = Math.max(0.5, maxScale);
      var cw = Math.max(1, Math.round(res.width * scale));
      var ch = Math.max(1, Math.round(res.height * scale));
      var canvas = document.createElement('canvas');
      canvas.width = cw;
      canvas.height = ch;
      var ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0, cw, ch);
      canvas.toBlob(function (blob) {
        URL.revokeObjectURL(url);
        if (blob) {
          downloadBlob(blob, 'fwrt-flowchart.png');
          Store.toast('Đã xuất PNG (' + cw + '×' + ch + 'px)', 'success');
        }
      }, 'image/png');
    };
    img.onerror = function () {
      URL.revokeObjectURL(url);
      Store.toast('Không thể kết xuất PNG', 'danger');
    };
    img.src = url;
  }

  function printFlowchart() {
    var res = buildExportSVG({ bg: 'white' });
    var str = new XMLSerializer().serializeToString(res.svg);
    var w = global.open('', '_blank');
    if (!w) {
      Store.toast('Trình duyệt đang chặn popup in', 'warning');
      return;
    }
    var doc = w.document;
    doc.open();
    doc.write('<!DOCTYPE html><html><head><meta charset="utf-8"><title>Fwrt Print</title><style>@page{size:A4 landscape;margin:10mm}body{margin:0;display:grid;place-items:center;min-height:100vh;background:#fff}svg{max-width:100%;max-height:95vh;height:auto}</style></head><body></body></html>');
    doc.close();
    var parser = new DOMParser();
    var svgDoc = parser.parseFromString(str, 'image/svg+xml');
    if (svgDoc && svgDoc.documentElement) {
      doc.body.appendChild(doc.importNode(svgDoc.documentElement, true));
    }
    setTimeout(function () { w.print(); }, 250);
  }

  /* ---------- JSON Project Save / Open ---------- */
  function saveJSON() {
    var doc = Store.serializeDocument();
    downloadBlob(new Blob([JSON.stringify(doc, null, 2)], { type: 'application/json;charset=utf-8' }), 'fwrt-flowchart.json');
    Store.toast('Đã lưu file JSON (bao gồm groups, layers & watermark)', 'success');
  }

  function openJSON(text) {
    try {
      var parsed = JSON.parse(text);
      if (!Store.loadPagesFromPayload(parsed)) throw new Error('Cấu trúc JSON không hợp lệ');
      var st = Store.state;
      st.selected.nodes.clear();
      st.selected.edges.clear();
      st.history = [];
      st.hIndex = -1;
      st.hooks.applyWatermark();
      st.hooks.renderTabs();
      Canvas.render();
      Store.pushHistory();
      Store.updateUndoButtons();
      setTimeout(Canvas.fitView, 40);
      Store.toast('Đã mở ' + st.pages.length + ' trang', 'success');
      return true;
    } catch (err) {
      Store.showAlert('Lỗi khi mở file: ' + err.message, { title: 'Không đọc được file' });
      return false;
    }
  }

  /* ---------- Bidirectional Mermaid (.mmd) Export & Import ---------- */
  function exportMermaid(customState) {
    var st = customState || Store.state;
    if (!st.nodes || !st.nodes.length) {
      Store.toast('Chưa có nội dung để xuất Mermaid', 'warning');
      return '';
    }
    var idMap = new Map();
    st.nodes.forEach(function (n, i) { idMap.set(n.id, 'N' + i); });
    var out = ['flowchart TD'];

    st.nodes.forEach(function (n) {
      var id = idMap.get(n.id);
      var label = String(n.text || '').replace(/[\r\n]+/g, ' ').replace(/"/g, "'").trim() || ' ';
      var open = '[', close = ']';
      switch (n.type) {
        case 'oval': case 'circle': open = '(['; close = '])'; break;
        case 'diamond': open = '{'; close = '}'; break;
        case 'parallelogram': case 'parallelogram_inv': open = '[/'; close = '/]'; break;
        case 'hexagon': open = '{{'; close = '}}'; break;
        case 'cylinder': open = '[('; close = ')]'; break;
        case 'predefined': open = '[['; close = ']]'; break;
        case 'or_node': case 'summing': case 'merge': open = '(('; close = '))'; break;
      }
      out.push('    ' + id + open + '"' + label + '"' + close);
    });

    (st.edges || []).forEach(function (e) {
      var f = idMap.get(e.from), t = idMap.get(e.to);
      if (!f || !t) return;
      var lab = e.label ? '|"' + String(e.label).replace(/["\n\r|]/g, '') + '"|' : '';
      var dashed = (e.lineStyle && e.lineStyle !== 'solid') || e.dashed;
      var arr = e.arrowEnd === false ? (dashed ? '-.-' : '---') : (dashed ? '-.->' : '-->');
      out.push('    ' + f + ' ' + arr + lab + ' ' + t);
    });

    var result = out.join('\n') + '\n';
    if (!customState && typeof document !== 'undefined') {
      downloadBlob(new Blob([result], { type: 'text/plain;charset=utf-8' }), 'fwrt-flowchart.mmd');
      Store.toast('Đã xuất Mermaid (.mmd)', 'success');
    }
    return result;
  }

  function parseMermaidShapeToken(token) {
    var m;
    var cleanLabel = function (s) {
      s = String(s || '').trim();
      if ((s[0] === '"' && s[s.length - 1] === '"') || (s[0] === "'" && s[s.length - 1] === "'")) {
        return s.slice(1, -1);
      }
      return s;
    };
    if ((m = token.match(/^([A-Za-z0-9_.-]+)\(\[([\s\S]+?)\]\)$/))) return { key: m[1], type: 'oval', label: cleanLabel(m[2]) };
    if ((m = token.match(/^([A-Za-z0-9_.-]+)\[\(([\s\S]+?)\)\]$/))) return { key: m[1], type: 'cylinder', label: cleanLabel(m[2]) };
    if ((m = token.match(/^([A-Za-z0-9_.-]+)\[\[([\s\S]+?)\]\]$/))) return { key: m[1], type: 'predefined', label: cleanLabel(m[2]) };
    if ((m = token.match(/^([A-Za-z0-9_.-]+)\{\{([\s\S]+?)\}\}$/))) return { key: m[1], type: 'hexagon', label: cleanLabel(m[2]) };
    if ((m = token.match(/^([A-Za-z0-9_.-]+)\(\(([\s\S]+?)\)\)$/))) return { key: m[1], type: 'circle', label: cleanLabel(m[2]) };
    if ((m = token.match(/^([A-Za-z0-9_.-]+)\[\/([\s\S]+?)\/\]$/))) return { key: m[1], type: 'parallelogram', label: cleanLabel(m[2]) };
    if ((m = token.match(/^([A-Za-z0-9_.-]+)\{([\s\S]+?)\}$/))) return { key: m[1], type: 'diamond', label: cleanLabel(m[2]) };
    if ((m = token.match(/^([A-Za-z0-9_.-]+)\(([\s\S]+?)\)$/))) return { key: m[1], type: 'rect_round', label: cleanLabel(m[2]) };
    if ((m = token.match(/^([A-Za-z0-9_.-]+)\[([\s\S]+?)\]$/))) return { key: m[1], type: 'rect', label: cleanLabel(m[2]) };
    if ((m = token.match(/^([A-Za-z0-9_.-]+)$/))) return { key: m[1], type: null, label: null };
    return null;
  }

  function importMermaid(text, options) {
    var opts = options || {};
    var lines = String(text || '').split(/\r?\n/).map(function (l) { return l.trim(); })
      .filter(function (l) { return l && l.indexOf('%%') !== 0 && !/^(flowchart|graph|subgraph|end|classDef|class|style|linkStyle)\b/i.test(l); });
    if (!lines.length) throw new Error('Không tìm thấy node/cạnh hợp lệ trong mã Mermaid');

    var nodesByKey = new Map();
    var rawEdges = [];

    var ensureNode = function (tok) {
      var parsed = parseMermaidShapeToken(tok.trim());
      if (!parsed) return null;
      var cur = nodesByKey.get(parsed.key);
      if (!cur) {
        cur = { key: parsed.key, type: parsed.type || 'rect', text: parsed.label != null ? parsed.label : parsed.key };
        nodesByKey.set(parsed.key, cur);
      } else {
        if (parsed.type) cur.type = parsed.type;
        if (parsed.label != null) cur.text = parsed.label;
      }
      return cur;
    };

    var connRe = /^(.+?)\s+(--+>|-.+->|==+>|---|-.-)\s*(?:\|([^|]+)\|)?\s*(.+)$/;
    lines.forEach(function (line) {
      var clean = line.replace(/;$/, '').trim();
      var cm = clean.match(connRe);
      if (cm) {
        var leftNode = ensureNode(cm[1]);
        var rightNode = ensureNode(cm[4]);
        if (leftNode && rightNode) {
          var arrowTok = cm[2];
          var lbl = cm[3] ? cm[3].replace(/^["']|["']$/g, '').trim() : '';
          rawEdges.push({
            fromKey: leftNode.key,
            toKey: rightNode.key,
            label: lbl,
            lineStyle: arrowTok.indexOf('.') >= 0 ? 'dashed' : 'solid',
            arrowEnd: arrowTok.indexOf('>') >= 0
          });
        }
      } else {
        ensureNode(clean);
      }
    });

    if (!nodesByKey.size) throw new Error('Không phân tích được node nào từ Mermaid');
    var st = Store.state;
    if (!opts.dryRun) {
      st.nodes = [];
      st.edges = [];
      st.groups = [];
      st.selected.nodes.clear();
      st.selected.edges.clear();
    }

    var createdNodes = [];
    var createdEdges = [];
    var keyToId = new Map();
    var i = 0;
    nodesByKey.forEach(function (info) {
      var def = Shapes.SHAPES[info.type] || Shapes.SHAPES.rect;
      var nodeObj = {
        id: Store.uid(),
        type: info.type,
        x: 60 + (i % 4) * 240,
        y: 60 + Math.floor(i / 4) * 140,
        w: def.w, h: def.h,
        text: info.text,
        fill: def.fill, stroke: def.stroke, textColor: '#1e2433',
        fontSize: 14, strokeWidth: 2, bold: false, italic: false, autoFit: true,
        hAlign: 'center', vAlign: 'middle', locked: false, sticky: false,
        layerId: st.currentLayerId || 'default', tags: [], groupId: null
      };
      keyToId.set(info.key, nodeObj.id);
      createdNodes.push(nodeObj);
      if (!opts.dryRun) st.nodes.push(nodeObj);
      i++;
    });

    rawEdges.forEach(function (re) {
      var fromId = keyToId.get(re.fromKey);
      var toId = keyToId.get(re.toKey);
      if (!fromId || !toId || fromId === toId) return;
      var eObj = {
        id: Store.uid(), from: fromId, to: toId,
        fromSide: 'auto', toSide: 'auto',
        label: re.label, color: '#7c869e', width: 2,
        arrowEnd: re.arrowEnd, arrowStart: false,
        arrowStyle: 'solid', arrowStyleStart: 'solid',
        routing: 'orthogonal', cornerRadius: 12, lineStyle: re.lineStyle,
        labelFontSize: 11.5, labelColor: '#475569',
        labelBold: false, labelItalic: false, labelBg: true,
        bendOffset: 0, labelT: 0.5, portSplitMode: 'auto'
      };
      createdEdges.push(eObj);
      if (!opts.dryRun) st.edges.push(eObj);
    });

    if (!opts.dryRun) {
      if (Fwrt.Analyzer && Fwrt.Analyzer.autoLayoutHierarchical) Fwrt.Analyzer.autoLayoutHierarchical(true);
      Canvas.render();
      setTimeout(Canvas.fitView, 40);
      Store.pushHistory();
      Store.toast('Đã nhập Mermaid (' + createdNodes.length + ' hình, ' + createdEdges.length + ' nối)', 'success');
    }
    return { nodes: createdNodes, edges: createdEdges };
  }

  /* ---------- Text-to-Flowchart Outline Parser ---------- */
  function inferNodeShape(label) {
    var s = String(label || '').trim();
    if (/^\?/.test(s) || /\?$/.test(s)) return { type: 'diamond', text: s.replace(/^\?\s*/, '') };
    if (/^(bắt đầu|start|kết thúc|end|done|hoàn tất)$/i.test(s)) return { type: 'oval', text: s };
    if (/^(db|database|cơ sở dữ liệu|lưu trữ)/i.test(s)) return { type: 'cylinder', text: s };
    if (/^(nhập|input|xuất|output)/i.test(s)) return { type: 'parallelogram', text: s };
    return { type: 'rect_round', text: s };
  }

  function parseOutlineToFlowchart(text) {
    var lines = String(text || '').split(/\r?\n/).map(function (l) { return l.trim(); }).filter(Boolean);
    var nodeMap = new Map();
    var parsedNodes = [];
    var parsedEdges = [];

    var ensureLabelNode = function (raw) {
      var info = inferNodeShape(raw);
      var key = info.text.toLowerCase();
      if (nodeMap.has(key)) return nodeMap.get(key);
      var def = Shapes.SHAPES[info.type] || Shapes.SHAPES.rect_round;
      var n = {
        id: Store.uid(), type: info.type,
        x: 60 + parsedNodes.length * 40, y: 60 + parsedNodes.length * 110,
        w: def.w, h: def.h, text: info.text,
        fill: def.fill, stroke: def.stroke, textColor: '#1e2433',
        fontSize: 14, strokeWidth: 2, bold: false, italic: false, autoFit: true,
        hAlign: 'center', vAlign: 'middle', locked: false, sticky: false,
        layerId: Store.state.currentLayerId || 'default', tags: [], groupId: null
      };
      nodeMap.set(key, n);
      parsedNodes.push(n);
      return n;
    };

    var prevLinear = null;
    lines.forEach(function (line) {
      var cleaned = line.replace(/^[-*•\d.)]+\s*/, '').trim();
      if (!cleaned) return;
      if (cleaned.indexOf('->') >= 0 || cleaned.indexOf('→') >= 0) {
        var parts = cleaned.split(/\s*(?:->|→)\s*/).filter(Boolean);
        for (var i = 0; i < parts.length; i++) {
          var part = parts[i];
          var label = '';
          var lblMatch = part.match(/^\[([^\]]+)\]\s*(.+)$/);
          if (lblMatch) { label = lblMatch[1].trim(); part = lblMatch[2].trim(); }
          var cur = ensureLabelNode(part);
          if (i > 0) {
            var prev = ensureLabelNode(parts[i - 1].replace(/^\[[^\]]+\]\s*/, ''));
            if (prev.id !== cur.id) {
              parsedEdges.push({ from: prev.id, to: cur.id, label: label });
            }
          }
        }
        prevLinear = null;
      } else {
        var node = ensureLabelNode(cleaned);
        if (prevLinear && prevLinear.id !== node.id) {
          parsedEdges.push({ from: prevLinear.id, to: node.id, label: '' });
        }
        prevLinear = node;
      }
    });

    return {
      nodes: parsedNodes,
      edges: parsedEdges.map(function (pe) {
        return {
          id: Store.uid(), from: pe.from, to: pe.to,
          fromSide: 'auto', toSide: 'auto', label: pe.label || '',
          color: '#7c869e', width: 2, arrowEnd: true, arrowStart: false,
          arrowStyle: 'solid', arrowStyleStart: 'solid',
          routing: 'orthogonal', cornerRadius: 12, lineStyle: 'solid',
          labelFontSize: 11.5, labelColor: '#475569',
          labelBold: false, labelItalic: false, labelBg: true,
          bendOffset: 0, labelT: 0.5, portSplitMode: 'auto'
        };
      })
    };
  }

  function applyOutlineText(text) {
    var built = parseOutlineToFlowchart(text);
    if (!built.nodes.length) {
      Store.toast('Vui lòng nhập ít nhất 1 bước', 'warning');
      return false;
    }
    var st = Store.state;
    st.nodes = built.nodes;
    st.edges = built.edges;
    st.groups = [];
    st.selected.nodes.clear();
    st.selected.edges.clear();
    if (Fwrt.Analyzer && Fwrt.Analyzer.autoLayoutHierarchical) Fwrt.Analyzer.autoLayoutHierarchical(true);
    Canvas.render();
    setTimeout(Canvas.fitView, 40);
    Store.pushHistory();
    Store.toast('Đã tạo sơ đồ từ dàn ý (' + st.nodes.length + ' bước)', 'success');
    return true;
  }

  function handleFileImport(file) {
    if (!file) return;
    if (file.size > MAX_FILE_BYTES) {
      Store.toast('File quá lớn (tối đa 10MB)', 'danger');
      return;
    }
    var name = String(file.name || '').toLowerCase();
    if (!name.endsWith('.json') && !name.endsWith('.mmd') && !name.endsWith('.txt')) {
      Store.toast('Chỉ hỗ trợ file .json hoặc .mmd', 'warning');
      return;
    }
    var reader = new FileReader();
    reader.onload = function () {
      var content = String(reader.result || '');
      if (name.endsWith('.mmd') || /^\s*(flowchart|graph)\s+/i.test(content)) {
        try { importMermaid(content); } catch (err) { Store.showAlert(err.message, { title: 'Lỗi Mermaid' }); }
      } else {
        openJSON(content);
      }
    };
    reader.readAsText(file);
  }

  Fwrt.IO = {
    downloadBlob: downloadBlob,
    buildExportSVG: buildExportSVG,
    exportSVGFile: exportSVGFile,
    exportPNG: exportPNG,
    printFlowchart: printFlowchart,
    saveJSON: saveJSON,
    openJSON: openJSON,
    exportMermaid: exportMermaid,
    importMermaid: importMermaid,
    parseOutlineToFlowchart: parseOutlineToFlowchart,
    applyOutlineText: applyOutlineText,
    handleFileImport: handleFileImport
  };
})(window);
