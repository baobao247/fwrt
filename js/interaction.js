/* ==================================================================
   FWRT v10.0 — POINTER/TOUCH INTERACTION, INLINE TEXT EDIT & SHORTCUTS
   Dual-mode Zero-Build IIFE namespace: window.Fwrt.Interaction
================================================================== */
(function (global) {
  'use strict';

  var Fwrt = (global.Fwrt = global.Fwrt || {});
  var Store = Fwrt.Store;
  var Shapes = Fwrt.Shapes;
  var Canvas = Fwrt.Canvas;
  var $ = Store.$;
  var clamp = Store.clamp;

  var drag = null;
  var spacePressed = false;
  var touchPointers = new Map();
  var pinchState = null;
  var zoomRenderTimer = null;

  /* ---------- Alignment Guides ---------- */
  function computeGuides(movingIds, dx, dy, origMap) {
    var st = Store.state;
    if (!st.showGuides) return { dx: dx, dy: dy, guides: [] };
    var moving = Array.from(movingIds).map(Store.getNode).filter(Boolean);
    if (!moving.length) return { dx: dx, dy: dy, guides: [] };

    var minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    moving.forEach(function (n) {
      var o = origMap.get(n.id);
      if (!o) return;
      minX = Math.min(minX, o.x + dx);
      minY = Math.min(minY, o.y + dy);
      maxX = Math.max(maxX, o.x + dx + n.w);
      maxY = Math.max(maxY, o.y + dy + n.h);
    });
    var midX = (minX + maxX) / 2, midY = (minY + maxY) / 2;
    var tol = 6 / st.view.k;
    var bestDx = null, bestDistX = tol;
    var bestDy = null, bestDistY = tol;
    var guides = [];

    st.nodes.forEach(function (other) {
      if (movingIds.has(other.id)) return;
      var ox = [other.x, other.x + other.w / 2, other.x + other.w];
      var mx = [minX, midX, maxX];
      ox.forEach(function (ov) {
        mx.forEach(function (mv) {
          var d = ov - mv;
          if (Math.abs(d) < bestDistX) { bestDistX = Math.abs(d); bestDx = d; }
        });
      });
      var oy = [other.y, other.y + other.h / 2, other.y + other.h];
      var my = [minY, midY, maxY];
      oy.forEach(function (ov) {
        my.forEach(function (mv) {
          var d = ov - mv;
          if (Math.abs(d) < bestDistY) { bestDistY = Math.abs(d); bestDy = d; }
        });
      });
    });

    var adjDx = bestDx !== null ? dx + bestDx : dx;
    var adjDy = bestDy !== null ? dy + bestDy : dy;
    if (bestDx !== null) guides.push({ type: 'v', pos: minX + (bestDx || 0), from: minY - 80, to: maxY + 80 });
    if (bestDy !== null) guides.push({ type: 'h', pos: minY + (bestDy || 0), from: minX - 80, to: maxX + 80 });
    return { dx: adjDx, dy: adjDy, guides: guides };
  }

  /* ---------- Inline On-Canvas Text Editing ---------- */
  var _inlineBox = null;
  var _inlineTarget = null; // { kind: 'node'|'edge', obj }

  function ensureInlineEditor() {
    if (_inlineBox) return _inlineBox;
    var wrap = $('canvasWrap');
    if (!wrap) return null;
    var ta = document.createElement('textarea');
    ta.id = 'inlineTextEditor';
    ta.className = 'inline-editor';
    ta.setAttribute('aria-label', 'Chỉnh sửa chữ trực tiếp');
    ta.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') {
        e.stopPropagation();
        cancelInlineEdit();
      } else if (e.key === 'Enter' && (e.ctrlKey || e.metaKey || (_inlineTarget && _inlineTarget.kind === 'edge'))) {
        e.preventDefault();
        e.stopPropagation();
        commitInlineEdit();
      }
    });
    ta.addEventListener('blur', function () {
      if (_inlineTarget) commitInlineEdit();
    });
    wrap.appendChild(ta);
    _inlineBox = ta;
    return ta;
  }

  function startInlineEditNode(n) {
    if (!n) return;
    var layer = Store.getLayer(n.layerId || 'default');
    if (n.locked || (layer && layer.locked)) {
      Store.toast('Hình đang bị khoá', 'warning');
      return;
    }
    var ta = ensureInlineEditor();
    var svg = $('svg');
    if (!ta || !svg) return;
    var st = Store.state;
    var r = svg.getBoundingClientRect();
    var sx = r.left - svg.parentElement.getBoundingClientRect().left + n.x * st.view.k + st.view.x;
    var sy = r.top - svg.parentElement.getBoundingClientRect().top + n.y * st.view.k + st.view.y;
    var sw = Math.max(80, n.w * st.view.k);
    var sh = Math.max(36, n.h * st.view.k);

    _inlineTarget = { kind: 'node', obj: n, prevText: n.text || '' };
    st.editingNodeId = n.id;
    ta.value = n.text || '';
    ta.style.left = sx + 'px';
    ta.style.top = sy + 'px';
    ta.style.width = sw + 'px';
    ta.style.height = sh + 'px';
    ta.style.fontSize = clamp((n.fontSize || 14) * st.view.k, 11, 42) + 'px';
    ta.style.fontWeight = n.bold ? '700' : '500';
    ta.style.fontStyle = n.italic ? 'italic' : 'normal';
    ta.style.textAlign = n.hAlign || 'center';
    ta.style.display = 'block';
    ta.focus();
    ta.select();
  }

  function startInlineEditEdge(ed, clientX, clientY) {
    if (!ed) return;
    var ta = ensureInlineEditor();
    var wrap = $('canvasWrap');
    if (!ta || !wrap) return;
    var wr = wrap.getBoundingClientRect();
    _inlineTarget = { kind: 'edge', obj: ed, prevText: ed.label || '' };
    ta.value = ed.label || '';
    ta.style.left = Math.max(12, Math.min(wr.width - 170, clientX - wr.left - 80)) + 'px';
    ta.style.top = Math.max(12, Math.min(wr.height - 46, clientY - wr.top - 18)) + 'px';
    ta.style.width = '160px';
    ta.style.height = '36px';
    ta.style.fontSize = '13px';
    ta.style.fontWeight = ed.labelBold ? '700' : '500';
    ta.style.fontStyle = ed.labelItalic ? 'italic' : 'normal';
    ta.style.textAlign = 'center';
    ta.style.display = 'block';
    ta.focus();
    ta.select();
  }

  function commitInlineEdit() {
    if (!_inlineTarget || !_inlineBox) return;
    var t = _inlineTarget;
    var val = _inlineBox.value;
    _inlineTarget = null;
    Store.state.editingNodeId = null;
    _inlineBox.style.display = 'none';

    if (t.kind === 'node') {
      if (t.obj.text !== val) {
        t.obj.text = val;
        Canvas.render();
        Store.pushHistory();
      }
    } else if (t.kind === 'edge') {
      if ((t.obj.label || '') !== val) {
        t.obj.label = val;
        Canvas.render();
        Store.pushHistory();
      }
    }
  }

  function cancelInlineEdit() {
    if (!_inlineBox) return;
    _inlineTarget = null;
    Store.state.editingNodeId = null;
    _inlineBox.style.display = 'none';
  }

  /* ---------- Insert Intermediate Node on Ctrl+Click Edge ---------- */
  function insertNodeOnEdge(ed, worldPt) {
    var st = Store.state;
    var fromNode = Store.getNode(ed.from);
    var toNode = Store.getNode(ed.to);
    if (!fromNode || !toNode) return;
    var midNode = Canvas.addNode('rect', worldPt.x, worldPt.y, 'Bước mới');
    var e1 = Canvas.addEdge(fromNode.id, midNode.id, ed.fromSide, 'auto');
    var e2 = Canvas.addEdge(midNode.id, toNode.id, 'auto', ed.toSide);
    if (e1) { e1.color = ed.color; e1.routing = ed.routing; e1.label = ed.label; }
    if (e2) { e2.color = ed.color; e2.routing = ed.routing; }
    st.edges = st.edges.filter(function (x) { return x.id !== ed.id; });
    st.selected.edges.clear();
    st.selected.nodes.clear();
    st.selected.nodes.add(midNode.id);
    Canvas.render();
    Store.pushHistory();
    Store.toast('Đã chèn node vào giữa đường nối', 'success');
  }

  /* ---------- Pointer Down / Move / Up ---------- */
  function onPointerDown(e) {
    if (_inlineTarget) commitInlineEdit();
    if (Fwrt.Analyzer && Fwrt.Analyzer.hideCtxMenu) Fwrt.Analyzer.hideCtxMenu();
    if (e.button === 2) return;

    var st = Store.state;
    var t = e.target;

    if (e.button === 1 || spacePressed) {
      drag = { type: 'pan', sx: e.clientX, sy: e.clientY, vx: st.view.x, vy: st.view.y, moved: false };
      return;
    }

    if (t.classList && t.classList.contains('port')) {
      var nid = t.dataset.node, side = t.dataset.side;
      var n = Store.getNode(nid);
      if (n) {
        drag = { type: 'link', from: nid, fromSide: side, p1: Shapes.portPos(n, side), preview: '' };
      }
      return;
    }

    if (t.classList && t.classList.contains('resize-handle')) {
      var rn = Store.getNode(t.dataset.node);
      if (rn) {
        drag = {
          type: 'resize', node: rn, handle: t.dataset.handle,
          orig: { x: rn.x, y: rn.y, w: rn.w, h: rn.h },
          start: Canvas.toWorld(e)
        };
      }
      return;
    }

    if (t.classList && t.classList.contains('bend-handle')) {
      var bed = Store.getEdge(t.dataset.edge);
      var bgeom = bed && Canvas.computeEdgeGeom(bed);
      if (bed && bgeom) {
        var axis = Shapes.edgeOffsetAxis(bgeom.s1, bgeom.s2, bgeom.routing, bgeom.p1, bgeom.p2);
        drag = {
          type: 'edge-bend', edge: bed, start: Canvas.toWorld(e),
          origOffset: bed.bendOffset || 0, axis: axis
        };
      }
      return;
    }

    var lblGrp = t.closest ? t.closest('.label-group') : null;
    if (lblGrp) {
      var edgeEl = lblGrp.closest('.edge');
      var led = edgeEl && Store.getEdge(edgeEl.dataset.id);
      if (led) {
        st.selected.nodes.clear();
        st.selected.edges.clear();
        st.selected.edges.add(led.id);
        drag = { type: 'edge-label', edge: led, origT: led.labelT != null ? led.labelT : 0.5, start: Canvas.toWorld(e) };
        Canvas.render();
        return;
      }
    }

    var nodeEl = t.closest ? t.closest('.node') : null;
    if (nodeEl) {
      var clicked = Store.getNode(nodeEl.dataset.id);
      if (!clicked) return;
      var grp = clicked.groupId ? st.groups.find(function (g) { return g.id === clicked.groupId; }) : null;
      if (e.ctrlKey || e.metaKey || e.shiftKey) {
        if (st.selected.nodes.has(clicked.id)) st.selected.nodes.delete(clicked.id);
        else st.selected.nodes.add(clicked.id);
        st.selected.edges.clear();
      } else if (!st.selected.nodes.has(clicked.id)) {
        st.selected.nodes.clear();
        st.selected.edges.clear();
        if (grp && !e.altKey) grp.memberIds.forEach(function (mid) { st.selected.nodes.add(mid); });
        else st.selected.nodes.add(clicked.id);
      }
      var layer = Store.getLayer(clicked.layerId || 'default');
      if (clicked.locked || (layer && layer.locked)) {
        Canvas.render();
        return;
      }
      var origMap = new Map();
      st.selected.nodes.forEach(function (id) {
        var sn = Store.getNode(id);
        if (sn) {
          var sl = Store.getLayer(sn.layerId || 'default');
          if (!sn.locked && !(sl && sl.locked)) origMap.set(id, { x: sn.x, y: sn.y });
        }
      });
      drag = { type: 'move', orig: origMap, start: Canvas.toWorld(e), moved: false };
      Canvas.render();
      return;
    }

    var eEl = t.closest ? t.closest('.edge') : null;
    if (eEl) {
      var edge = Store.getEdge(eEl.dataset.id);
      if (edge && (e.ctrlKey || e.metaKey)) {
        insertNodeOnEdge(edge, Canvas.toWorld(e));
        return;
      }
      st.selected.nodes.clear();
      st.selected.edges.clear();
      if (edge) st.selected.edges.add(edge.id);
      Canvas.render();
      return;
    }

    // Clicked empty canvas -> marquee or pan
    if (!e.shiftKey && !e.ctrlKey && !e.metaKey) {
      st.selected.nodes.clear();
      st.selected.edges.clear();
    }
    var wp = Canvas.toWorld(e);
    if (e.shiftKey || e.pointerType === 'mouse') {
      drag = { type: 'marquee', start: wp, box: { x: wp.x, y: wp.y, w: 0, h: 0 } };
    } else {
      drag = { type: 'pan', sx: e.clientX, sy: e.clientY, vx: st.view.x, vy: st.view.y, moved: false };
    }
    Canvas.render();
  }

  function onPointerMove(e) {
    if (!drag) return;
    var st = Store.state;
    if (drag.type === 'pan') {
      st.view.x = drag.vx + (e.clientX - drag.sx);
      st.view.y = drag.vy + (e.clientY - drag.sy);
      drag.moved = true;
      Canvas.updateViewportTransform();
      return;
    }

    var w = Canvas.toWorld(e);
    if (drag.type === 'move') {
      var rawDx = w.x - drag.start.x, rawDy = w.y - drag.start.y;
      if (Math.hypot(rawDx, rawDy) > 2) drag.moved = true;
      if (!drag.moved) return;
      var res = computeGuides(new Set(drag.orig.keys()), rawDx, rawDy, drag.orig);
      st.currentGuides = res.guides;
      drag.orig.forEach(function (pos, id) {
        var n = Store.getNode(id);
        if (!n) return;
        var nx = pos.x + res.dx, ny = pos.y + res.dy;
        if (st.snapToGrid) {
          nx = Math.round(nx / Store.GRID) * Store.GRID;
          ny = Math.round(ny / Store.GRID) * Store.GRID;
        }
        n.x = Math.round(nx);
        n.y = Math.round(ny);
      });
      Canvas.renderRAF(true);
    } else if (drag.type === 'resize') {
      var rn = drag.node, o = drag.orig, h = drag.handle;
      var ddx = w.x - drag.start.x, ddy = w.y - drag.start.y;
      var x = o.x, y = o.y, nw = o.w, nh = o.h;
      if (h.indexOf('e') >= 0) nw = Math.max(40, o.w + ddx);
      if (h.indexOf('s') >= 0) nh = Math.max(30, o.h + ddy);
      if (h.indexOf('w') >= 0) { nw = Math.max(40, o.w - ddx); x = o.x + (o.w - nw); }
      if (h.indexOf('n') >= 0) { nh = Math.max(30, o.h - ddy); y = o.y + (o.h - nh); }
      if (st.snapToGrid) {
        x = Math.round(x / Store.GRID) * Store.GRID;
        y = Math.round(y / Store.GRID) * Store.GRID;
        nw = Math.max(40, Math.round(nw / Store.GRID) * Store.GRID);
        nh = Math.max(30, Math.round(nh / Store.GRID) * Store.GRID);
      }
      rn.x = Math.round(x); rn.y = Math.round(y);
      rn.w = Math.round(nw); rn.h = Math.round(nh);
      drag.moved = true;
      Canvas.renderRAF(true);
    } else if (drag.type === 'link') {
      var hoverNode = null, nearestSide = 'auto', endPt = w;
      for (var i = st.nodes.length - 1; i >= 0; i--) {
        var cand = st.nodes[i];
        if (cand.id === drag.from) continue;
        if (w.x >= cand.x - 16 && w.x <= cand.x + cand.w + 16 && w.y >= cand.y - 16 && w.y <= cand.y + cand.h + 16) {
          hoverNode = cand;
          var near = Shapes.findNearestPort(cand, w);
          nearestSide = near.side;
          endPt = near.pos;
          break;
        }
      }
      st.linkTargetId = hoverNode ? hoverNode.id : null;
      drag.targetId = st.linkTargetId;
      drag.toSide = nearestSide;
      drag.preview = 'M ' + drag.p1.x + ' ' + drag.p1.y + ' L ' + endPt.x + ' ' + endPt.y;
      Canvas.render(true, drag);
    } else if (drag.type === 'edge-bend') {
      var proj = (w.x - drag.start.x) * drag.axis.x + (w.y - drag.start.y) * drag.axis.y;
      drag.edge.bendOffset = Math.round(clamp(drag.origOffset + proj, -500, 500));
      drag.moved = true;
      Canvas.renderRAF(true);
    } else if (drag.type === 'edge-label') {
      var geom = Canvas.computeEdgeGeom(drag.edge);
      if (geom) {
        var p1 = geom.p1, p2 = geom.p2;
        var dx = p2.x - p1.x, dy = p2.y - p1.y;
        var len2 = dx * dx + dy * dy;
        if (len2 > 1) {
          var t = ((w.x - p1.x) * dx + (w.y - p1.y) * dy) / len2;
          drag.edge.labelT = Number(clamp(t, 0.08, 0.92).toFixed(2));
          drag.moved = true;
          Canvas.renderRAF(true);
        }
      }
    } else if (drag.type === 'marquee') {
      drag.box = {
        x: Math.min(drag.start.x, w.x),
        y: Math.min(drag.start.y, w.y),
        w: Math.abs(w.x - drag.start.x),
        h: Math.abs(w.y - drag.start.y)
      };
      Canvas.drawOverlay(drag);
    }
  }

  function onPointerUp() {
    if (!drag) return;
    var d = drag;
    drag = null;
    var st = Store.state;
    st.currentGuides = [];
    st.linkTargetId = null;

    if (d.type === 'link') {
      if (d.targetId) {
        var ne = Canvas.addEdge(d.from, d.targetId, d.fromSide, d.toSide);
        if (ne) {
          st.selected.nodes.clear();
          st.selected.edges.clear();
          st.selected.edges.add(ne.id);
        }
        Canvas.render();
        Store.pushHistory();
      } else {
        Canvas.render(true);
      }
      return;
    }

    if (d.type === 'marquee' && d.box && (d.box.w > 4 || d.box.h > 4)) {
      st.nodes.forEach(function (n) {
        var l = Store.getLayer(n.layerId || 'default');
        if (l && !l.visible) return;
        if (n.x + n.w >= d.box.x && n.x <= d.box.x + d.box.w && n.y + n.h >= d.box.y && n.y <= d.box.y + d.box.h) {
          st.selected.nodes.add(n.id);
        }
      });
      Canvas.render();
      return;
    }

    if (d.type === 'pan') {
      Canvas.render(true);
      return;
    }

    if (d.moved) {
      Canvas.render();
      Store.pushHistory();
    } else {
      Canvas.drawOverlay();
    }
  }

  function initPointerEvents() {
    var svg = $('svg');
    var wrap = $('canvasWrap');
    var mm = $('minimapSvg');
    if (!svg || !wrap) return;

    svg.addEventListener('pointerdown', function (e) {
      if (e.pointerType === 'touch') {
        touchPointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
        if (touchPointers.size === 2) {
          e.preventDefault();
          var pts = Array.from(touchPointers.values());
          pinchState = {
            dist: Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y),
            cx: (pts[0].x + pts[1].x) / 2,
            cy: (pts[0].y + pts[1].y) / 2,
            k: Store.state.view.k,
            vx: Store.state.view.x,
            vy: Store.state.view.y
          };
          drag = null;
          return;
        }
      }
      onPointerDown(e);
    });

    svg.addEventListener('pointermove', function (e) {
      if (e.pointerType === 'touch' && touchPointers.has(e.pointerId)) {
        touchPointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
        if (pinchState && touchPointers.size >= 2) {
          e.preventDefault();
          var pts = Array.from(touchPointers.values());
          var newDist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
          var newCx = (pts[0].x + pts[1].x) / 2, newCy = (pts[0].y + pts[1].y) / 2;
          var ratio = newDist / Math.max(10, pinchState.dist);
          var nk = clamp(pinchState.k * ratio, 0.12, 4);
          var rect = svg.getBoundingClientRect();
          var localX = newCx - rect.left, localY = newCy - rect.top;
          var st = Store.state;
          st.view.x = localX - ((pinchState.cx - rect.left - pinchState.vx) * (nk / pinchState.k));
          st.view.y = localY - ((pinchState.cy - rect.top - pinchState.vy) * (nk / pinchState.k));
          st.view.k = nk;
          Canvas.updateViewportTransform();
          return;
        }
      }
      onPointerMove(e);
    });

    var endTouch = function (e) {
      if (e.pointerType === 'touch') {
        touchPointers.delete(e.pointerId);
        if (touchPointers.size < 2 && pinchState) {
          pinchState = null;
          Canvas.render(true);
        }
      }
      onPointerUp();
    };
    window.addEventListener('pointerup', endTouch);
    window.addEventListener('pointercancel', endTouch);

    svg.addEventListener('dblclick', function (e) {
      var nodeEl = e.target.closest ? e.target.closest('.node') : null;
      if (nodeEl) {
        var n = Store.getNode(nodeEl.dataset.id);
        if (n) startInlineEditNode(n);
        return;
      }
      var edgeEl = e.target.closest ? e.target.closest('.edge') : null;
      if (edgeEl) {
        var ed = Store.getEdge(edgeEl.dataset.id);
        if (ed) startInlineEditEdge(ed, e.clientX, e.clientY);
        return;
      }
      // Double-click blank canvas creates a quick node
      var wp = Canvas.toWorld(e);
      var newN = Canvas.addNode(Store.state.lastCreatedShape || 'rect', wp.x, wp.y, 'Bước mới');
      Store.state.selected.nodes.clear();
      Store.state.selected.edges.clear();
      Store.state.selected.nodes.add(newN.id);
      Canvas.render();
      Store.pushHistory();
      startInlineEditNode(newN);
    });

    svg.addEventListener('contextmenu', function (e) {
      e.preventDefault();
      if (!Fwrt.Analyzer || !Fwrt.Analyzer.showCtxMenu) return;
      var nodeEl = e.target.closest ? e.target.closest('.node') : null;
      var edgeEl = e.target.closest ? e.target.closest('.edge') : null;
      var st = Store.state;

      if (nodeEl) {
        var nid = nodeEl.dataset.id;
        if (!st.selected.nodes.has(nid)) {
          st.selected.nodes.clear();
          st.selected.edges.clear();
          st.selected.nodes.add(nid);
          Canvas.render();
        }
        var n = Store.getNode(nid);
        Fwrt.Analyzer.showCtxMenu([
          { icon: '✏️', label: 'Sửa chữ tại chỗ', kbd: 'F2', action: function () { startInlineEditNode(n); } },
          { icon: '📋', label: 'Sao chép', kbd: 'Ctrl+C', action: Store.copySelection },
          { icon: '⧉', label: 'Nhân bản', kbd: 'Ctrl+D', action: Canvas.duplicateSelection },
          { icon: '🎨', label: 'Sao chép định dạng', kbd: 'Ctrl+Shift+C', action: Store.copyFormat },
          { type: 'sep' },
          { icon: '📦', label: st.selected.nodes.size > 1 ? 'Gộp thành Nhóm' : 'Tách Nhóm', action: function () { if (st.selected.nodes.size > 1) Canvas.groupSelection(); else Canvas.ungroupSelection(); } },
          { icon: n && n.locked ? '🔓' : '🔒', label: n && n.locked ? 'Mở khoá' : 'Khoá vị trí', action: function () { if (n) { n.locked = !n.locked; Canvas.render(); Store.pushHistory(); } } },
          { type: 'sep' },
          { icon: '🗑', label: 'Xoá', kbd: 'Del', danger: true, action: Canvas.deleteSelection }
        ], e);
      } else if (edgeEl) {
        var ed = Store.getEdge(edgeEl.dataset.id);
        st.selected.nodes.clear();
        st.selected.edges.clear();
        if (ed) st.selected.edges.add(ed.id);
        Canvas.render();
        var wp = Canvas.toWorld(e);
        Fwrt.Analyzer.showCtxMenu([
          { icon: '✏️', label: 'Sửa nhãn đường nối', action: function () { startInlineEditEdge(ed, e.clientX, e.clientY); } },
          { icon: '➕', label: 'Chèn node giữa đường', kbd: 'Ctrl+Click', action: function () { insertNodeOnEdge(ed, wp); } },
          { icon: '⇄', label: 'Đổi chiều mũi tên', action: function () { var t = ed.from, fs = ed.fromSide; ed.from = ed.to; ed.to = t; ed.fromSide = ed.toSide; ed.toSide = fs; Canvas.render(); Store.pushHistory(); } },
          { type: 'sep' },
          { icon: '🗑', label: 'Xoá đường nối', kbd: 'Del', danger: true, action: Canvas.deleteSelection }
        ], e);
      } else {
        var canvasPt = Canvas.toWorld(e);
        Fwrt.Analyzer.showCtxMenu([
          { icon: '➕', label: 'Thêm hình mới tại đây', action: function () {
            var created = Canvas.addNode(st.lastCreatedShape || 'rect', canvasPt.x, canvasPt.y, 'Bước mới');
            st.selected.nodes.clear(); st.selected.edges.clear(); st.selected.nodes.add(created.id);
            Canvas.render(); Store.pushHistory();
          } },
          { icon: '📋', label: 'Dán', kbd: 'Ctrl+V', action: Store.pasteClipboard },
          { icon: '⛶', label: 'Vừa khung', kbd: 'Ctrl+0', action: Canvas.fitView },
          { type: 'sep' },
          { icon: '⚡', label: 'Sắp xếp tự động (BFS)', action: function () { Fwrt.Analyzer.autoLayoutHierarchical(); } }
        ], e);
      }
    });

    wrap.addEventListener('wheel', function (e) {
      e.preventDefault();
      var st = Store.state;
      if (e.ctrlKey || e.metaKey || !e.shiftKey) {
        var rect = svg.getBoundingClientRect();
        var cx = e.clientX - rect.left, cy = e.clientY - rect.top;
        var factor = e.deltaY < 0 ? 1.1 : 0.91;
        var oldK = st.view.k;
        var k = clamp(oldK * factor, 0.12, 4);
        st.view.x = cx - (cx - st.view.x) * (k / oldK);
        st.view.y = cy - (cy - st.view.y) * (k / oldK);
        st.view.k = k;
        Canvas.updateViewportTransform();
        clearTimeout(zoomRenderTimer);
        zoomRenderTimer = setTimeout(function () { Canvas.render(true); }, 140);
      } else {
        st.view.x -= e.deltaY;
        Canvas.updateViewportTransform();
      }
    }, { passive: false });

    if (mm) {
      var mmDrag = false;
      mm.addEventListener('pointerdown', function (e) { mmDrag = true; Canvas.centerFromMinimap(e); });
      window.addEventListener('pointermove', function (e) { if (mmDrag) Canvas.centerFromMinimap(e); });
      window.addEventListener('pointerup', function () {
        if (mmDrag) { mmDrag = false; Canvas.render(true); }
      });
    }
  }

  function initKeyboardShortcuts() {
    window.addEventListener('keydown', function (e) {
      if (e.code === 'Space' && !/^(INPUT|TEXTAREA|SELECT)$/.test((e.target && e.target.tagName) || '')) {
        spacePressed = true;
      }
      var tag = e.target && e.target.tagName;
      var inField = tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT';
      var ctrl = e.ctrlKey || e.metaKey;
      var st = Store.state;

      if (e.key === 'Escape') {
        if (_inlineTarget) { cancelInlineEdit(); return; }
        if (Fwrt.Analyzer && Fwrt.Analyzer.hideCtxMenu) Fwrt.Analyzer.hideCtxMenu();
        var cmd = $('cmdOverlay');
        if (cmd && cmd.open) { Fwrt.Analyzer.closeCmd(); return; }
        var sr = $('searchPanel');
        if (sr && sr.classList.contains('show')) { Fwrt.Analyzer.closeSearch(); return; }
        var lp = $('layersPanel');
        if (lp && lp.classList.contains('show')) { Fwrt.UI.closeLayersPanel(); return; }
        if (st.selected.nodes.size || st.selected.edges.size) {
          st.selected.nodes.clear();
          st.selected.edges.clear();
          Canvas.render();
        }
        return;
      }

      if (inField) return;

      if (ctrl && e.shiftKey && e.key === 'Tab') { e.preventDefault(); Store.prevPage(); return; }
      if (ctrl && !e.shiftKey && e.key === 'Tab') { e.preventDefault(); Store.nextPage(); return; }

      var keyLower = (e.key || '').toLowerCase();
      if (ctrl && !e.shiftKey && keyLower === 'z') { e.preventDefault(); Store.undo(); return; }
      if (ctrl && (keyLower === 'y' || (e.shiftKey && keyLower === 'z'))) { e.preventDefault(); Store.redo(); return; }
      if (ctrl && keyLower === 's') { e.preventDefault(); Fwrt.IO.saveJSON(); return; }
      if (ctrl && keyLower === 'p') { e.preventDefault(); Fwrt.IO.printFlowchart(); return; }
      if (ctrl && keyLower === 'f') { e.preventDefault(); Fwrt.Analyzer.openSearch(); return; }
      if (ctrl && keyLower === 'k') { e.preventDefault(); Fwrt.Analyzer.openCmd(); return; }
      if (ctrl && keyLower === 'b') { e.preventDefault(); Fwrt.UI.togglePalette(); return; }
      if (ctrl && keyLower === '0') { e.preventDefault(); Canvas.fitView(); return; }
      if (ctrl && keyLower === 't') { e.preventDefault(); Store.addPage(); return; }
      if (ctrl && !e.shiftKey && keyLower === 'c') { e.preventDefault(); Store.copySelection(); return; }
      if (ctrl && !e.shiftKey && keyLower === 'x') { e.preventDefault(); Store.cutSelection(); return; }
      if (ctrl && !e.shiftKey && keyLower === 'v') { e.preventDefault(); Store.pasteClipboard(); return; }
      if (ctrl && e.shiftKey && keyLower === 'c') { e.preventDefault(); Store.copyFormat(); return; }
      if (ctrl && e.shiftKey && keyLower === 'v') { e.preventDefault(); Store.pasteFormat(); return; }
      if (ctrl && keyLower === 'd') { e.preventDefault(); Canvas.duplicateSelection(); return; }
      if (ctrl && !e.shiftKey && keyLower === 'g') { e.preventDefault(); Canvas.groupSelection(); return; }
      if (ctrl && e.shiftKey && keyLower === 'g') { e.preventDefault(); Canvas.ungroupSelection(); return; }
      if (ctrl && keyLower === 'a') {
        e.preventDefault();
        st.selected.nodes.clear();
        st.nodes.forEach(function (n) { st.selected.nodes.add(n.id); });
        Canvas.render();
        return;
      }

      if (e.altKey && keyLower === 'm') { e.preventDefault(); Fwrt.Analyzer.showMetricsModal(); return; }
      if (e.key === '?' || (e.key === '/' && e.shiftKey)) { e.preventDefault(); Fwrt.Analyzer.showHelpModal(); return; }
      if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); Canvas.deleteSelection(); return; }
      if (e.key === 'F2' || (e.key === 'Enter' && st.selected.nodes.size === 1)) {
        var selNode = Store.getNode(Array.from(st.selected.nodes)[0]);
        if (selNode) { e.preventDefault(); startInlineEditNode(selNode); }
        return;
      }

      if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].indexOf(e.key) >= 0 && st.selected.nodes.size) {
        e.preventDefault();
        var step = e.shiftKey ? 10 : 1;
        var dx = e.key === 'ArrowRight' ? step : (e.key === 'ArrowLeft' ? -step : 0);
        var dy = e.key === 'ArrowDown' ? step : (e.key === 'ArrowUp' ? -step : 0);
        st.selected.nodes.forEach(function (id) {
          var n = Store.getNode(id);
          if (n && !n.locked) { n.x += dx; n.y += dy; }
        });
        Canvas.render();
        Store.pushHistory();
      }
    });

    window.addEventListener('keyup', function (e) {
      if (e.code === 'Space') spacePressed = false;
    });
  }

  Fwrt.Interaction = {
    initPointerEvents: initPointerEvents,
    initKeyboardShortcuts: initKeyboardShortcuts,
    startInlineEditNode: startInlineEditNode,
    startInlineEditEdge: startInlineEditEdge,
    commitInlineEdit: commitInlineEdit,
    cancelInlineEdit: cancelInlineEdit,
    insertNodeOnEdge: insertNodeOnEdge
  };
})(window);
