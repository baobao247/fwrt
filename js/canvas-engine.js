/* ==================================================================
   FWRT v10.0 — 120FPS TRANSFORM ENGINE, ROUTING, JUMP ARCS & SCENE RENDERER
   Dual-mode Zero-Build IIFE namespace: window.Fwrt.Canvas
================================================================== */
(function (global) {
  'use strict';

  var Fwrt = (global.Fwrt = global.Fwrt || {});
  var Store = Fwrt.Store;
  var Shapes = Fwrt.Shapes;
  var $ = Store.$;
  var svgEl = Store.svgEl;
  var clamp = Store.clamp;

  /* ---------- Edge Routing & Geometry ---------- */
  function buildOrthogonalPolyline(p1, s1, p2, s2, offset) {
    offset = offset || 0;
    var gap = Math.max(22, Math.min(34, 8 + Math.abs(offset) * 0.25));
    var e1 = Shapes.shiftPt(p1, s1, gap);
    var e2 = Shapes.shiftPt(p2, s2, gap);
    var h1 = s1 === 'left' || s1 === 'right';
    var h2 = s2 === 'left' || s2 === 'right';
    var pts = [p1, e1];
    if (h1 && h2) {
      var mx = (e1.x + e2.x) / 2 + offset;
      pts.push({ x: mx, y: e1.y }, { x: mx, y: e2.y });
    } else if (!h1 && !h2) {
      var my = (e1.y + e2.y) / 2 + offset;
      pts.push({ x: e1.x, y: my }, { x: e2.x, y: my });
    } else if (h1) {
      pts.push({ x: e2.x + offset, y: e1.y });
    } else {
      pts.push({ x: e1.x, y: e2.y + offset });
    }
    pts.push(e2, p2);
    var filt = [pts[0]];
    for (var i = 1; i < pts.length; i++) {
      var l = filt[filt.length - 1];
      if (Math.abs(pts[i].x - l.x) > 0.5 || Math.abs(pts[i].y - l.y) > 0.5) filt.push(pts[i]);
    }
    return filt;
  }

  function segmentIntersectsRect(x1, y1, x2, y2, rect) {
    var minX = Math.min(x1, x2), maxX = Math.max(x1, x2);
    var minY = Math.min(y1, y2), maxY = Math.max(y1, y2);
    return !(maxX < rect.x || minX > rect.x + rect.w || maxY < rect.y || minY > rect.y + rect.h);
  }

  function avoidObstacles(filt, obstacles, padding) {
    if (!filt || filt.length < 2 || !obstacles || !obstacles.length) return filt;
    padding = padding || 14;
    var out = [filt[0]];
    for (var i = 0; i < filt.length - 1; i++) {
      var pA = filt[i], pB = filt[i + 1];
      var hitObs = null;
      for (var oi = 0; oi < obstacles.length; oi++) {
        var obs = obstacles[oi];
        var box = { x: obs.x - padding, y: obs.y - padding, w: obs.w + padding * 2, h: obs.h + padding * 2 };
        if (segmentIntersectsRect(pA.x, pA.y, pB.x, pB.y, box)) {
          hitObs = box;
          break;
        }
      }
      if (hitObs) {
        var isHoriz = Math.abs(pA.y - pB.y) < 1;
        var isVert = Math.abs(pA.x - pB.x) < 1;
        if (isHoriz) {
          var goUp = Math.abs(pA.y - hitObs.y) <= Math.abs(hitObs.y + hitObs.h - pA.y);
          var detY = goUp ? hitObs.y : hitObs.y + hitObs.h;
          out.push({ x: pA.x, y: detY }, { x: pB.x, y: detY });
        } else if (isVert) {
          var goLeft = Math.abs(pA.x - hitObs.x) <= Math.abs(hitObs.x + hitObs.w - pA.x);
          var detX = goLeft ? hitObs.x : hitObs.x + hitObs.w;
          out.push({ x: detX, y: pA.y }, { x: detX, y: pB.y });
        }
      }
      out.push(pB);
    }
    var cleaned = [out[0]];
    for (var j = 1; j < out.length; j++) {
      var last = cleaned[cleaned.length - 1];
      if (Math.hypot(out[j].x - last.x, out[j].y - last.y) > 0.5) cleaned.push(out[j]);
    }
    return cleaned;
  }

  function polylinePoint(filt, ratio) {
    if (!filt || !filt.length) return { x: 0, y: 0 };
    if (filt.length === 1) return filt[0];
    var total = 0;
    var segs = [];
    for (var i = 0; i < filt.length - 1; i++) {
      var len = Math.hypot(filt[i + 1].x - filt[i].x, filt[i + 1].y - filt[i].y);
      segs.push(len);
      total += len;
    }
    if (total <= 0) return filt[0];
    var target = total * clamp(ratio, 0, 1);
    var acc = 0;
    for (var j = 0; j < segs.length; j++) {
      if (acc + segs[j] >= target || j === segs.length - 1) {
        var frac = segs[j] > 0 ? (target - acc) / segs[j] : 0;
        return {
          x: filt[j].x + (filt[j + 1].x - filt[j].x) * frac,
          y: filt[j].y + (filt[j + 1].y - filt[j].y) * frac
        };
      }
      acc += segs[j];
    }
    return filt[filt.length - 1];
  }

  function polylineMidpoint(filt) {
    return polylinePoint(filt, 0.5);
  }

  function cubicBezierPoint(p0, p1, p2, p3, t) {
    t = clamp(t, 0, 1);
    var mt = 1 - t;
    return {
      x: mt * mt * mt * p0.x + 3 * mt * mt * t * p1.x + 3 * mt * t * t * p2.x + t * t * t * p3.x,
      y: mt * mt * mt * p0.y + 3 * mt * mt * t * p1.y + 3 * mt * t * t * p2.y + t * t * t * p3.y
    };
  }

  function buildOrthoPathWithJumps(filt, cornerRadius, jumpCrossings, enableRounding) {
    if (!filt || filt.length < 2) return '';
    if (!enableRounding || cornerRadius <= 0 || filt.length < 3) {
      var d = 'M ' + filt[0].x.toFixed(2) + ' ' + filt[0].y.toFixed(2);
      for (var i = 0; i < filt.length - 1; i++) {
        var a = filt[i], b = filt[i + 1];
        var hits = jumpCrossings && jumpCrossings.get(i);
        if (hits && hits.length && Math.abs(a.y - b.y) < 0.8) {
          var dir = b.x >= a.x ? 1 : -1;
          hits.sort(function (u, v) { return dir > 0 ? u - v : v - u; });
          var jr = 5;
          hits.forEach(function (jx) {
            if (Math.abs(jx - a.x) > jr + 4 && Math.abs(b.x - jx) > jr + 4) {
              d += ' L ' + (jx - dir * jr).toFixed(2) + ' ' + a.y.toFixed(2);
              d += ' A ' + jr + ' ' + jr + ' 0 0 ' + (dir > 0 ? 1 : 0) + ' ' + (jx + dir * jr).toFixed(2) + ' ' + a.y.toFixed(2);
            }
          });
        }
        d += ' L ' + b.x.toFixed(2) + ' ' + b.y.toFixed(2);
      }
      return d;
    }

    var rd = 'M ' + filt[0].x.toFixed(2) + ' ' + filt[0].y.toFixed(2);
    for (var j = 1; j < filt.length - 1; j++) {
      var prev = filt[j - 1], cur = filt[j], next = filt[j + 1];
      var dPrev = Math.hypot(cur.x - prev.x, cur.y - prev.y);
      var dNext = Math.hypot(next.x - cur.x, next.y - cur.y);
      var r = Math.min(cornerRadius, dPrev / 2, dNext / 2);
      var t1 = dPrev > 0 ? r / dPrev : 0;
      var before = { x: cur.x - (cur.x - prev.x) * t1, y: cur.y - (cur.y - prev.y) * t1 };
      var t2 = dNext > 0 ? r / dNext : 0;
      var after = { x: cur.x + (next.x - cur.x) * t2, y: cur.y + (next.y - cur.y) * t2 };
      rd += ' L ' + before.x.toFixed(2) + ' ' + before.y.toFixed(2);
      rd += ' Q ' + cur.x.toFixed(2) + ' ' + cur.y.toFixed(2) + ' ' + after.x.toFixed(2) + ' ' + after.y.toFixed(2);
    }
    rd += ' L ' + filt[filt.length - 1].x.toFixed(2) + ' ' + filt[filt.length - 1].y.toFixed(2);
    return rd;
  }

  function buildEdgePath(p1, s1, p2, s2, routing, cornerRadius, offset) {
    cornerRadius = cornerRadius || 0;
    offset = offset || 0;
    if (routing === 'straight') {
      var dx = p2.x - p1.x, dy = p2.y - p1.y;
      var L = Math.hypot(dx, dy) || 1;
      var nx = (-dy / L) * offset * 0.5, ny = (dx / L) * offset * 0.5;
      var sp1 = { x: p1.x + nx, y: p1.y + ny };
      var sp2 = { x: p2.x + nx, y: p2.y + ny };
      return {
        d: 'M ' + sp1.x.toFixed(2) + ' ' + sp1.y.toFixed(2) + ' L ' + sp2.x.toFixed(2) + ' ' + sp2.y.toFixed(2),
        mid: { x: (sp1.x + sp2.x) / 2, y: (sp1.y + sp2.y) / 2 },
        p1: sp1, p2: sp2
      };
    }
    if (routing === 'orthogonal' || routing === 'orthogonal_rounded') {
      var filt = buildOrthogonalPolyline(p1, s1, p2, s2, offset);
      var mid = polylineMidpoint(filt);
      var d = buildOrthoPathWithJumps(filt, cornerRadius, null, routing === 'orthogonal_rounded');
      return { d: d, mid: mid, filt: filt };
    }

    var cdx = p2.x - p1.x, cdy = p2.y - p1.y;
    var dist = Math.hypot(cdx, cdy);
    var h1 = s1 === 'left' || s1 === 'right';
    var h2 = s2 === 'left' || s2 === 'right';
    var d1, d2;
    if (h1 && h2) {
      d1 = Math.max(36, Math.abs(cdx) * 0.5);
      d2 = Math.max(36, Math.abs(cdx) * 0.5);
    } else if (!h1 && !h2) {
      d1 = Math.max(36, Math.abs(cdy) * 0.5);
      d2 = Math.max(36, Math.abs(cdy) * 0.5);
    } else {
      d1 = Math.max(36, Math.min(dist * 0.5, (h1 ? Math.abs(cdx) : Math.abs(cdy)) + 30));
      d2 = Math.max(36, Math.min(dist * 0.5, (h2 ? Math.abs(cdx) : Math.abs(cdy)) + 30));
    }
    d1 = Math.min(d1, 200);
    d2 = Math.min(d2, 200);
    var c1Base = Shapes.shiftPt(p1, s1, d1);
    var c2Base = Shapes.shiftPt(p2, s2, d2);
    var cL = dist || 1;
    var cnx = (-cdy / cL) * offset * 0.65, cny = (cdx / cL) * offset * 0.65;
    var c1 = { x: c1Base.x + cnx, y: c1Base.y + cny };
    var c2 = { x: c2Base.x + cnx, y: c2Base.y + cny };
    return {
      d: 'M ' + p1.x.toFixed(2) + ' ' + p1.y.toFixed(2) +
        ' C ' + c1.x.toFixed(2) + ' ' + c1.y.toFixed(2) + ' ' + c2.x.toFixed(2) + ' ' + c2.y.toFixed(2) + ' ' + p2.x.toFixed(2) + ' ' + p2.y.toFixed(2),
      mid: cubicBezierPoint(p1, c1, c2, p2, 0.5),
      curve: { p1: p1, c1: c1, c2: c2, p2: p2 }
    };
  }

  function resolveEdgeGeometry(ed, nodeMap, nodeList, edgeList, portData, visibleLayers) {
    var a = nodeMap.get(ed.from), b = nodeMap.get(ed.to);
    if (!a || !b) return null;
    if (visibleLayers) {
      if (!visibleLayers.has(a.layerId || 'default') || !visibleLayers.has(b.layerId || 'default')) return null;
    }
    var sides = Shapes.autoSides(a, b);
    var s1 = (ed.fromSide && ed.fromSide !== 'auto') ? ed.fromSide : sides[0];
    var s2 = (ed.toSide && ed.toSide !== 'auto') ? ed.toSide : sides[1];
    var slots = Shapes.getEffectivePortSlots(ed, portData);
    var p1 = Shapes.portPosWithSlot(a, s1, slots.slot1, slots.total1);
    var p2 = Shapes.portPosWithSlot(b, s2, slots.slot2, slots.total2);
    var routing = ed.routing || 'orthogonal';
    var cornerRadius = ed.cornerRadius != null ? ed.cornerRadius : 12;
    var parallelOffset = Shapes.getParallelOffset(ed, edgeList);
    var built = buildEdgePath(p1, s1, p2, s2, routing, cornerRadius, parallelOffset);

    if ((routing === 'orthogonal' || routing === 'orthogonal_rounded') && built.filt && built.filt.length >= 2) {
      var obstacles = nodeList.filter(function (n) {
        if (n.id === ed.from || n.id === ed.to) return false;
        if (n.fill === 'transparent') return false;
        return !visibleLayers || visibleLayers.has(n.layerId || 'default');
      });
      if (obstacles.length) {
        var padded = avoidObstacles(built.filt, obstacles, 14);
        if (padded.length !== built.filt.length) {
          built = {
            d: buildOrthoPathWithJumps(padded, cornerRadius, null, routing === 'orthogonal_rounded'),
            mid: polylineMidpoint(padded),
            filt: padded
          };
        }
      }
    }
    return { built: built, p1: p1, p2: p2, s1: s1, s2: s2, routing: routing, cornerRadius: cornerRadius };
  }

  function computeEdgeGeom(ed) {
    var st = Store.state;
    var nodeMap = new Map(st.nodes.map(function (n) { return [n.id, n]; }));
    var a = nodeMap.get(ed.from), b = nodeMap.get(ed.to);
    if (!a || !b) return null;
    var sides = Shapes.autoSides(a, b);
    var s1 = (ed.fromSide && ed.fromSide !== 'auto') ? ed.fromSide : sides[0];
    var s2 = (ed.toSide && ed.toSide !== 'auto') ? ed.toSide : sides[1];
    var p1 = Shapes.portPos(a, s1), p2 = Shapes.portPos(b, s2);
    var routing = ed.routing || 'orthogonal';
    var built = buildEdgePath(p1, s1, p2, s2, routing, ed.cornerRadius != null ? ed.cornerRadius : 12, Shapes.getParallelOffset(ed, st.edges));
    return { p1: p1, p2: p2, s1: s1, s2: s2, built: built, routing: routing };
  }

  /* ---------- Shared Model-to-SVG Scene Renderer ---------- */
  function buildGroupSvgEl(g, nodeMap, visibleLayers, interactive) {
    var members = (g.memberIds || []).map(function (id) { return nodeMap.get(id); }).filter(function (n) {
      if (!n) return false;
      return !visibleLayers || visibleLayers.has(n.layerId || 'default');
    });
    if (!members.length) return null;
    var minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    members.forEach(function (n) {
      minX = Math.min(minX, n.x);
      minY = Math.min(minY, n.y);
      maxX = Math.max(maxX, n.x + n.w);
      maxY = Math.max(maxY, n.y + n.h);
    });
    var pad = 16;
    var gx = minX - pad, gy = minY - pad - 18, gw = (maxX - minX) + pad * 2, gh = (maxY - minY) + pad * 2 + 18;
    var grp = svgEl('g', { class: interactive ? 'group-frame' : 'export-group-frame', 'data-gid': g.id });
    var col = g.color || '#6366f1';
    grp.appendChild(svgEl('rect', {
      x: gx, y: gy, width: gw, height: gh, rx: 12,
      fill: col, 'fill-opacity': 0.06,
      stroke: col, 'stroke-width': 1.5, 'stroke-dasharray': '6 4', 'stroke-opacity': 0.72
    }));
    var lbl = svgEl('text', {
      x: gx + 12, y: gy + 14,
      fill: col, 'font-size': 11, 'font-weight': 700, 'font-family': Store.FONT
    });
    lbl.textContent = g.name || 'Nhóm';
    grp.appendChild(lbl);
    return grp;
  }

  function buildNodeSvgEl(n, opts) {
    var st = Store.state;
    var layerLocked = !!(opts.lockedLayers && opts.lockedLayers.has(n.layerId || 'default'));
    var cls = 'node';
    if (opts.interactive) {
      if (st.selected.nodes.has(n.id)) cls += ' selected';
      if (n.locked || layerLocked) cls += ' locked';
      if (n.sticky) cls += ' sticky';
      if (st.searchHighlightIds.has(n.id)) cls += ' search-hit';
    }
    var g = svgEl('g', { class: cls, 'data-id': n.id });

    if (opts.interactive && st.linkTargetId === n.id) {
      var hp = Shapes.shapePaths(n.type, n.x - 5, n.y - 5, n.w + 10, n.h + 10, n)[0];
      g.appendChild(svgEl('path', { d: hp, class: 'target-highlight' }));
    }

    var paths = Shapes.shapePaths(n.type, n.x, n.y, n.w, n.h, n);
    paths.forEach(function (d, i) {
      g.appendChild(svgEl('path', {
        d: d,
        class: i === 0 ? 'node-shape' : '',
        fill: i === 0 ? n.fill : 'none',
        stroke: n.stroke,
        'stroke-width': n.strokeWidth || 2,
        'stroke-linejoin': 'round',
        'stroke-linecap': 'round'
      }));
    });

    if (opts.interactive && st.selected.nodes.has(n.id)) {
      var b = Shapes.shapePaths(n.type, n.x - 3, n.y - 3, n.w + 6, n.h + 6, n)[0];
      g.appendChild(svgEl('path', { d: b, class: 'sel-outline' }));
    }

    var layout = Shapes.computeTextLayout(n);
    if (layout) {
      var fs = layout.fs, lines = layout.lines, weight = layout.weight, fstyle = layout.fstyle, lineH = layout.lineH;
      var totalH = (lines.length - 1) * lineH;
      var vAlign = n.vAlign || 'middle';
      var startY = n.y + n.h / 2 - totalH / 2;
      if (vAlign === 'top') startY = n.y + 8 + fs * 0.5;
      else if (vAlign === 'bottom') startY = n.y + n.h - 8 - totalH - fs * 0.5;

      var hAlign = n.hAlign || 'center';
      var pad = Shapes.shapeInnerPad(n.type, n.w, n.h, n);
      var tx = n.x + n.w / 2, anchor = 'middle';
      if (hAlign === 'left') { tx = n.x + pad; anchor = 'start'; }
      else if (hAlign === 'right') { tx = n.x + n.w - pad; anchor = 'end'; }

      var t = svgEl('text', {
        x: tx, y: startY,
        'text-anchor': anchor, 'dominant-baseline': 'middle',
        'font-size': fs, 'font-family': Store.FONT,
        'font-weight': weight, 'font-style': fstyle || 'normal',
        fill: n.textColor || '#1e2433',
        style: 'pointer-events:none;user-select:none'
      });
      lines.forEach(function (ln, i) {
        var ts = svgEl('tspan', { x: tx, dy: i === 0 ? 0 : lineH });
        ts.textContent = ln;
        t.appendChild(ts);
      });
      g.appendChild(t);
    }

    if (opts.interactive && (n.locked || layerLocked)) {
      var lk = svgEl('text', { x: n.x + n.w - 10, y: n.y + 12, 'font-size': 10, opacity: 0.65, style: 'pointer-events:none' });
      lk.textContent = '🔒';
      g.appendChild(lk);
    }
    if (opts.interactive && n.tags && n.tags.length) {
      var tg = svgEl('text', { x: n.x + 6, y: n.y - 6, 'font-size': 10, fill: '#6366f1', 'font-weight': 600, style: 'pointer-events:none' });
      tg.textContent = '#' + n.tags.slice(0, 2).join(' #') + (n.tags.length > 2 ? '…' : '');
      g.appendChild(tg);
    }
    return g;
  }

  function buildEdgeSvgEl(ed, geom, jumpCrossings, opts) {
    var st = Store.state;
    var built = geom.built;
    var dStr = built.filt
      ? buildOrthoPathWithJumps(built.filt, geom.cornerRadius, jumpCrossings, geom.routing === 'orthogonal_rounded')
      : built.d;

    var g = svgEl('g', {
      class: 'edge' + (opts.interactive && st.selected.edges.has(ed.id) ? ' selected' : ''),
      'data-id': ed.id
    });
    var color = ed.color || '#7c869e';
    var width = ed.width || 2;
    if (opts.interactive) g.appendChild(svgEl('path', { d: dStr, class: 'hit' }));

    var lineAttrs = {
      d: dStr,
      class: 'line',
      fill: 'none',
      stroke: color,
      'stroke-width': width,
      'stroke-linecap': 'round',
      'stroke-linejoin': 'round'
    };
    var endStyle = ed.arrowStyle || 'solid';
    var startStyle = ed.arrowStyleStart || endStyle;
    if (ed.arrowEnd !== false) {
      lineAttrs['marker-end'] = 'url(#' + Shapes.getMarker(color, endStyle, opts.defsEl, opts.markerCache) + ')';
    }
    if (ed.arrowStart === true) {
      lineAttrs['marker-start'] = 'url(#' + Shapes.getMarker(color, startStyle, opts.defsEl, opts.markerCache) + ')';
    }
    var lineStyle = ed.lineStyle || (ed.dashed ? 'dashed' : 'solid');
    if (lineStyle === 'dashed') lineAttrs['stroke-dasharray'] = '8 6';
    else if (lineStyle === 'dotted') lineAttrs['stroke-dasharray'] = '2 4';
    else if (lineStyle === 'dashdot') lineAttrs['stroke-dasharray'] = '8 4 2 4';
    g.appendChild(svgEl('path', lineAttrs));

    if (ed.label) {
      var fs = clamp(ed.labelFontSize || 11.5, Store.MIN_FONT, Store.MAX_FONT);
      var weight = ed.labelBold ? 700 : 500;
      var fstyle = ed.labelItalic ? 'italic' : 'normal';
      Shapes.setMeasureFont(fs, weight, fstyle);
      var tw = Shapes.measureTextWidth(ed.label);
      var lh = fs * 1.35;
      var pad = ed.labelBg !== false ? 5 : 2;
      var t = clamp(ed.labelT != null ? ed.labelT : 0.5, 0.05, 0.95);
      var lp = built.mid;
      if (built.filt) lp = polylinePoint(built.filt, t);
      else if (built.curve) lp = cubicBezierPoint(built.curve.p1, built.curve.c1, built.curve.c2, built.curve.p2, t);
      else if (built.p1 && built.p2) lp = { x: built.p1.x + (built.p2.x - built.p1.x) * t, y: built.p1.y + (built.p2.y - built.p1.y) * t };

      var lg = svgEl('g', { class: 'label-group' });
      var isDark = !!opts.isDark;
      if (ed.labelBg !== false) {
        lg.appendChild(svgEl('rect', {
          class: 'label-bg',
          x: lp.x - tw / 2 - pad, y: lp.y - lh / 2 - 2,
          width: tw + pad * 2, height: lh + 4, rx: 6,
          fill: isDark ? '#1f2738' : '#ffffff',
          stroke: isDark ? '#2a3145' : '#e3e7f0',
          'stroke-width': 1
        }));
      }
      var defaultLabelColor = isDark ? '#e2e8f0' : '#475569';
      var lblFill = ed.labelColor || defaultLabelColor;
      if (!isDark && lblFill.toLowerCase() === '#ffffff' && ed.labelBg !== false) lblFill = '#475569';
      var tEl = svgEl('text', {
        x: lp.x, y: lp.y, 'text-anchor': 'middle', 'dominant-baseline': 'middle',
        fill: lblFill, 'font-size': fs, 'font-weight': weight, 'font-style': fstyle, 'font-family': Store.FONT
      });
      tEl.textContent = ed.label;
      lg.appendChild(tEl);
      g.appendChild(lg);
    }
    return g;
  }

  function renderSceneToLayers(opts) {
    var nodeList = opts.nodeList || [];
    var edgeList = opts.edgeList || [];
    var groupList = opts.groupList || [];
    var layersList = opts.layersList || Store.defaultLayers();

    var visibleLayers = new Set();
    var lockedLayers = new Set();
    layersList.forEach(function (l) {
      if (l.visible !== false) visibleLayers.add(l.id);
      if (l.locked) lockedLayers.add(l.id);
    });

    var nodeMap = new Map();
    nodeList.forEach(function (n) { nodeMap.set(n.id, n); });
    var portData = Shapes.precomputePorts(edgeList, nodeMap);

    opts.groupsLayer.textContent = '';
    opts.edgesLayer.textContent = '';
    opts.nodesLayer.textContent = '';

    groupList.forEach(function (gr) {
      var gel = buildGroupSvgEl(gr, nodeMap, visibleLayers, opts.interactive);
      if (gel) opts.groupsLayer.appendChild(gel);
    });

    // Compute geometries & collect vertical orthogonal segments for line-jump arcs
    var edgeGeoms = [];
    var vertSegs = [];
    edgeList.forEach(function (ed) {
      var geom = resolveEdgeGeometry(ed, nodeMap, nodeList, edgeList, portData, visibleLayers);
      if (!geom) return;
      if (opts.cull && opts.isInViewport) {
        var a = nodeMap.get(ed.from), b = nodeMap.get(ed.to);
        if (a && b && !opts.isInViewport(a) && !opts.isInViewport(b)) return;
      }
      edgeGeoms.push({ ed: ed, geom: geom });
      if (opts.lineJumps && geom.built.filt && geom.routing === 'orthogonal') {
        var f = geom.built.filt;
        for (var i = 0; i < f.length - 1; i++) {
          if (Math.abs(f[i].x - f[i + 1].x) < 0.8 && Math.abs(f[i].y - f[i + 1].y) > 4) {
            vertSegs.push({
              edId: ed.id, x: f[i].x,
              y1: Math.min(f[i].y, f[i + 1].y),
              y2: Math.max(f[i].y, f[i + 1].y)
            });
          }
        }
      }
    });

    edgeGeoms.forEach(function (item) {
      var ed = item.ed, geom = item.geom;
      var jumps = null;
      if (opts.lineJumps && geom.built.filt && geom.routing === 'orthogonal' && vertSegs.length) {
        jumps = new Map();
        var flt = geom.built.filt;
        for (var i = 0; i < flt.length - 1; i++) {
          if (Math.abs(flt[i].y - flt[i + 1].y) < 0.8) {
            var y = flt[i].y;
            var hx1 = Math.min(flt[i].x, flt[i + 1].x);
            var hx2 = Math.max(flt[i].x, flt[i + 1].x);
            for (var vi = 0; vi < vertSegs.length; vi++) {
              var vs = vertSegs[vi];
              if (vs.edId === ed.id) continue;
              if (vs.x > hx1 + 6 && vs.x < hx2 - 6 && y > vs.y1 + 6 && y < vs.y2 - 6) {
                if (!jumps.has(i)) jumps.set(i, []);
                jumps.get(i).push(vs.x);
              }
            }
          }
        }
      }
      var el = buildEdgeSvgEl(ed, geom, jumps, opts);
      if (el) opts.edgesLayer.appendChild(el);
    });

    nodeList.forEach(function (n) {
      if (!visibleLayers.has(n.layerId || 'default')) return;
      if (opts.cull && opts.isInViewport && !opts.isInViewport(n)) return;
      var nel = buildNodeSvgEl(n, {
        interactive: opts.interactive,
        lockedLayers: lockedLayers
      });
      if (nel) opts.nodesLayer.appendChild(nel);
    });
  }

  /* ---------- Overlay & Viewport Controls ---------- */
  function handlePos(n, h) {
    switch (h) {
      case 'nw': return { x: n.x, y: n.y };
      case 'n':  return { x: n.x + n.w / 2, y: n.y };
      case 'ne': return { x: n.x + n.w, y: n.y };
      case 'e':  return { x: n.x + n.w, y: n.y + n.h / 2 };
      case 'se': return { x: n.x + n.w, y: n.y + n.h };
      case 's':  return { x: n.x + n.w / 2, y: n.y + n.h };
      case 'sw': return { x: n.x, y: n.y + n.h };
      case 'w':  return { x: n.x, y: n.y + n.h / 2 };
      default:   return { x: n.x, y: n.y };
    }
  }

  function drawOverlay(dragState) {
    var overlayLayer = $('overlayLayer');
    if (!overlayLayer) return;
    overlayLayer.textContent = '';
    var st = Store.state;

    if (st.currentGuides && st.currentGuides.length) {
      st.currentGuides.forEach(function (g) {
        if (g.type === 'v') {
          overlayLayer.appendChild(svgEl('line', { class: 'guide-line', x1: g.pos, y1: g.from, x2: g.pos, y2: g.to }));
        } else {
          overlayLayer.appendChild(svgEl('line', { class: 'guide-line', x1: g.from, y1: g.pos, x2: g.to, y2: g.pos }));
        }
      });
    }

    if (st.selected.nodes.size === 1) {
      var n = Store.getNode(Array.from(st.selected.nodes)[0]);
      var layer = n && Store.getLayer(n.layerId || 'default');
      if (n && !n.locked && !(layer && layer.locked)) {
        ['top', 'right', 'bottom', 'left'].forEach(function (side) {
          var p = Shapes.portPos(n, side);
          overlayLayer.appendChild(svgEl('circle', {
            cx: p.x, cy: p.y, r: 5.5,
            class: 'port', 'data-node': n.id, 'data-side': side
          }));
        });
        ['nw', 'n', 'ne', 'e', 'se', 's', 'sw', 'w'].forEach(function (h) {
          var hp = handlePos(n, h);
          overlayLayer.appendChild(svgEl('rect', {
            x: hp.x - 4, y: hp.y - 4, width: 8, height: 8, rx: 1.5,
            class: 'resize-handle', 'data-node': n.id, 'data-handle': h
          }));
        });
      }
    }

    if (st.selected.edges.size === 1 && st.selected.nodes.size === 0) {
      var ed = Store.getEdge(Array.from(st.selected.edges)[0]);
      if (ed) {
        var geom = computeEdgeGeom(ed);
        if (geom && geom.built && geom.built.mid) {
          var m = geom.built.mid;
          var bh = svgEl('circle', {
            cx: m.x, cy: m.y, r: 6.5,
            class: 'bend-handle', 'data-edge': ed.id
          });
          overlayLayer.appendChild(bh);
        }
      }
    }

    if (dragState && dragState.type === 'link' && dragState.preview) {
      overlayLayer.appendChild(svgEl('path', { d: dragState.preview, class: 'link-preview' }));
    }
    if (dragState && dragState.type === 'marquee' && dragState.box) {
      overlayLayer.appendChild(svgEl('rect', {
        x: dragState.box.x, y: dragState.box.y,
        width: dragState.box.w, height: dragState.box.h,
        class: 'marquee'
      }));
    }
  }

  function updateGrid() {
    var wrap = $('canvasWrap');
    var chk = $('chkGrid');
    if (!wrap) return;
    var show = chk ? chk.checked : true;
    var k = Store.state.view.k;
    if (show && k >= 0.3) {
      wrap.classList.remove('no-grid');
      var step = Store.GRID * k;
      wrap.style.backgroundSize = step + 'px ' + step + 'px';
      wrap.style.backgroundPosition = Store.state.view.x + 'px ' + Store.state.view.y + 'px';
    } else {
      wrap.classList.add('no-grid');
    }
  }

  function updateMinimapViewportOnly() {
    var mm = $('minimapSvg');
    var wrap = $('canvasWrap');
    if (!mm || !wrap) return;
    var vp = mm.querySelector('.mm-vp');
    if (!vp) return;
    var r = wrap.getBoundingClientRect();
    var k = Store.state.view.k;
    vp.setAttribute('x', (-Store.state.view.x) / k);
    vp.setAttribute('y', (-Store.state.view.y) / k);
    vp.setAttribute('width', r.width / k);
    vp.setAttribute('height', r.height / k);
  }

  function drawMinimap() {
    var mm = $('minimapSvg');
    var wrap = $('canvasWrap');
    if (!mm || !wrap) return;
    mm.textContent = '';
    var r = wrap.getBoundingClientRect();
    var k = Store.state.view.k;
    var vx = -Store.state.view.x / k, vy = -Store.state.view.y / k;
    var vw = r.width / k, vh = r.height / k;
    var minX = vx, minY = vy, maxX = vx + vw, maxY = vy + vh;

    Store.state.nodes.forEach(function (n) {
      minX = Math.min(minX, n.x);
      minY = Math.min(minY, n.y);
      maxX = Math.max(maxX, n.x + n.w);
      maxY = Math.max(maxY, n.y + n.h);
    });
    var pad = 120;
    mm.setAttribute('viewBox', (minX - pad) + ' ' + (minY - pad) + ' ' + Math.max(100, maxX - minX + pad * 2) + ' ' + Math.max(100, maxY - minY + pad * 2));

    var nodeMap = new Map(Store.state.nodes.map(function (n) { return [n.id, n]; }));
    Store.state.edges.forEach(function (e) {
      var a = nodeMap.get(e.from), b = nodeMap.get(e.to);
      if (!a || !b) return;
      mm.appendChild(svgEl('line', {
        x1: a.x + a.w / 2, y1: a.y + a.h / 2,
        x2: b.x + b.w / 2, y2: b.y + b.h / 2,
        stroke: Store.state.darkMode ? '#475569' : '#cbd5e1', 'stroke-width': 4
      }));
    });
    Store.state.nodes.forEach(function (n) {
      mm.appendChild(svgEl('rect', {
        x: n.x, y: n.y, width: n.w, height: n.h, rx: 4,
        fill: n.fill === 'transparent' ? 'none' : n.fill,
        stroke: n.stroke, 'stroke-width': 3
      }));
    });
    mm.appendChild(svgEl('rect', { x: vx, y: vy, width: vw, height: vh, class: 'mm-vp' }));
  }

  function updateViewportTransform() {
    var st = Store.state;
    var viewport = $('viewport');
    if (viewport) {
      viewport.setAttribute('transform', 'translate(' + st.view.x + ' ' + st.view.y + ') scale(' + st.view.k + ')');
    }
    updateGrid();
    updateMinimapViewportOnly();
    var pct = Math.round(st.view.k * 100) + '%';
    var z1 = $('zoomLabel'), z2 = $('zoomLabel2');
    if (z1) z1.textContent = pct;
    if (z2) z2.textContent = pct;
  }

  var _rafId = null;
  var _rafSkip = true;
  function renderRAF(skipInspector) {
    if (!skipInspector) _rafSkip = false;
    if (_rafId) cancelAnimationFrame(_rafId);
    _rafId = requestAnimationFrame(function () {
      _rafId = null;
      var sk = _rafSkip;
      _rafSkip = true;
      render(sk);
    });
  }

  function render(skipInspector, dragState) {
    var viewport = $('viewport');
    var wrap = $('canvasWrap');
    var groupsLayer = $('groupsLayer');
    var edgesLayer = $('edgesLayer');
    var nodesLayer = $('nodesLayer');
    var defs = $('defs');
    if (!viewport || !wrap || !edgesLayer || !nodesLayer) return;

    var t0 = typeof performance !== 'undefined' ? performance.now() : 0;
    var st = Store.state;
    viewport.setAttribute('transform', 'translate(' + st.view.x + ' ' + st.view.y + ') scale(' + st.view.k + ')');

    var wrapRect = wrap.getBoundingClientRect();
    var margin = 220;
    var x1 = (-st.view.x) / st.view.k - margin;
    var y1 = (-st.view.y) / st.view.k - margin;
    var x2 = (wrapRect.width - st.view.x) / st.view.k + margin;
    var y2 = (wrapRect.height - st.view.y) / st.view.k + margin;
    var isInViewport = function (n) {
      return !(n.x + n.w < x1 || n.x > x2 || n.y + n.h < y1 || n.y > y2);
    };

    var isMobile = typeof document !== 'undefined' && document.body.classList.contains('is-mobile');
    var cullThreshold = isMobile ? 70 : 140;

    renderSceneToLayers({
      nodesLayer: nodesLayer,
      edgesLayer: edgesLayer,
      groupsLayer: groupsLayer || svgEl('g'),
      defsEl: defs,
      markerCache: null,
      nodeList: st.nodes,
      edgeList: st.edges,
      groupList: st.groups,
      layersList: st.layers,
      isDark: st.darkMode,
      interactive: true,
      lineJumps: st.lineJumps,
      cull: st.nodes.length > cullThreshold,
      isInViewport: isInViewport
    });

    drawOverlay(dragState);
    updateGrid();
    if (skipInspector) updateMinimapViewportOnly();
    else drawMinimap();
    if (!skipInspector && Fwrt.UI && Fwrt.UI.updateInspector) Fwrt.UI.updateInspector();

    var pct = Math.round(st.view.k * 100) + '%';
    var z1 = $('zoomLabel'), z2 = $('zoomLabel2');
    var sn = $('statNodes'), se = $('statEdges');
    if (z1) z1.textContent = pct;
    if (z2) z2.textContent = pct;
    if (sn) sn.textContent = st.nodes.length;
    if (se) se.textContent = st.edges.length;

    var badge = $('perfBadge');
    if (badge) {
      if (st.showPerfBadge) {
        var dt = (typeof performance !== 'undefined' ? performance.now() : 0) - t0;
        badge.textContent = '⚡ ' + dt.toFixed(1) + 'ms · ' + st.nodes.length + ' hình · ' + st.edges.length + ' nối';
        badge.classList.add('show');
      } else {
        badge.classList.remove('show');
      }
    }
  }

  /* ---------- Bounds, Zoom & CRUD ---------- */
  function contentBounds(nodeList, edgeList, groupList, layersList) {
    var st = Store.state;
    var ns = nodeList || st.nodes;
    var es = edgeList || st.edges;
    var gs = groupList || st.groups;
    var ls = layersList || st.layers;
    var visible = new Set(ls.filter(function (l) { return l.visible !== false; }).map(function (l) { return l.id; }));
    var visNodes = ns.filter(function (n) { return visible.has(n.layerId || 'default'); });
    if (!visNodes.length) return { x: 0, y: 0, w: 600, h: 400 };

    var minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    var nodeMap = new Map();
    visNodes.forEach(function (n) {
      nodeMap.set(n.id, n);
      minX = Math.min(minX, n.x);
      minY = Math.min(minY, n.y);
      maxX = Math.max(maxX, n.x + n.w);
      maxY = Math.max(maxY, n.y + n.h);
    });

    (gs || []).forEach(function (g) {
      var hasMem = (g.memberIds || []).some(function (id) { return nodeMap.has(id); });
      if (hasMem) {
        minX -= 16; minY -= 32; maxX += 16; maxY += 16;
      }
    });

    var portData = Shapes.precomputePorts(es, nodeMap);
    es.forEach(function (ed) {
      var geom = resolveEdgeGeometry(ed, nodeMap, visNodes, es, portData, visible);
      if (!geom || !geom.built) return;
      if (geom.built.mid) {
        minX = Math.min(minX, geom.built.mid.x - 40);
        maxX = Math.max(maxX, geom.built.mid.x + 40);
        minY = Math.min(minY, geom.built.mid.y - 24);
        maxY = Math.max(maxY, geom.built.mid.y + 24);
      }
      if (geom.built.filt) {
        geom.built.filt.forEach(function (p) {
          minX = Math.min(minX, p.x); maxX = Math.max(maxX, p.x);
          minY = Math.min(minY, p.y); maxY = Math.max(maxY, p.y);
        });
      }
    });

    return { x: minX, y: minY, w: Math.max(80, maxX - minX), h: Math.max(80, maxY - minY) };
  }

  function fitView() {
    var wrap = $('canvasWrap');
    if (!wrap) return;
    var st = Store.state;
    var pad = 64;
    var b = contentBounds();
    var cw = wrap.clientWidth || 800, ch = wrap.clientHeight || 600;
    var k = clamp(Math.min((cw - pad * 2) / Math.max(1, b.w), (ch - pad * 2) / Math.max(1, b.h)), 0.12, 2.2);
    st.view.k = k;
    st.view.x = cw / 2 - (b.x + b.w / 2) * k;
    st.view.y = ch / 2 - (b.y + b.h / 2) * k;
    render(true);
  }

  function zoomToSelection() {
    var wrap = $('canvasWrap');
    var st = Store.state;
    if (!wrap || !st.selected.nodes.size) { fitView(); return; }
    var minX = Infinity, minY = Infinity, maxX = -Infinity, maxY = -Infinity;
    st.selected.nodes.forEach(function (id) {
      var n = Store.getNode(id);
      if (!n) return;
      minX = Math.min(minX, n.x); minY = Math.min(minY, n.y);
      maxX = Math.max(maxX, n.x + n.w); maxY = Math.max(maxY, n.y + n.h);
    });
    if (!Number.isFinite(minX)) return;
    var b = { x: minX, y: minY, w: maxX - minX, h: maxY - minY };
    var cw = wrap.clientWidth, ch = wrap.clientHeight;
    var k = clamp(Math.min((cw - 140) / Math.max(1, b.w), (ch - 140) / Math.max(1, b.h)), 0.12, 3.5);
    st.view.k = k;
    st.view.x = cw / 2 - (b.x + b.w / 2) * k;
    st.view.y = ch / 2 - (b.y + b.h / 2) * k;
    render(true);
  }

  function zoomBy(factor) {
    var wrap = $('canvasWrap');
    var st = Store.state;
    if (!wrap) return;
    var cw = wrap.clientWidth / 2, ch = wrap.clientHeight / 2;
    var oldK = st.view.k;
    var k = clamp(oldK * factor, 0.12, 4);
    st.view.x = cw - (cw - st.view.x) * (k / oldK);
    st.view.y = ch - (ch - st.view.y) * (k / oldK);
    st.view.k = k;
    updateViewportTransform();
  }

  function toWorld(e) {
    var svg = $('svg');
    var r = svg ? svg.getBoundingClientRect() : { left: 0, top: 0 };
    var st = Store.state;
    return {
      x: (e.clientX - r.left - st.view.x) / st.view.k,
      y: (e.clientY - r.top - st.view.y) / st.view.k
    };
  }

  function centerWorld() {
    var svg = $('svg');
    var r = svg ? svg.getBoundingClientRect() : { width: 800, height: 600 };
    var st = Store.state;
    return {
      x: (r.width / 2 - st.view.x) / st.view.k,
      y: (r.height / 2 - st.view.y) / st.view.k
    };
  }

  function centerFromMinimap(e) {
    var mm = $('minimapSvg');
    var wrap = $('canvasWrap');
    if (!mm || !wrap) return;
    var vb = mm.getAttribute('viewBox');
    if (!vb) return;
    var parts = vb.split(' ').map(Number);
    var r = mm.getBoundingClientRect();
    var wx = parts[0] + ((e.clientX - r.left) / Math.max(1, r.width)) * parts[2];
    var wy = parts[1] + ((e.clientY - r.top) / Math.max(1, r.height)) * parts[3];
    var st = Store.state;
    st.view.x = wrap.clientWidth / 2 - wx * st.view.k;
    st.view.y = wrap.clientHeight / 2 - wy * st.view.k;
    updateViewportTransform();
  }

  function addNode(type, cx, cy, text) {
    var st = Store.state;
    var s = Shapes.SHAPES[type] || Shapes.SHAPES.rect;
    var template = Store.getStyleTemplate();
    var W = s.w, H = s.h;
    var fill = s.fill, stroke = s.stroke;
    var textColor = '#1e2433', fontSize = 14, strokeWidth = 2;
    var bold = false, italic = false, autoFit = true;
    var hAlign = 'center', vAlign = 'middle';
    if (template) {
      fill = template.fill; stroke = template.stroke; strokeWidth = template.strokeWidth || 2;
      textColor = template.textColor || '#1e2433'; fontSize = template.fontSize || 14;
      bold = !!template.bold; italic = !!template.italic; autoFit = template.autoFit !== false;
      hAlign = template.hAlign || 'center'; vAlign = template.vAlign || 'middle';
      if (template.srcType === type && template.w && template.h) { W = template.w; H = template.h; }
    }
    var n = {
      id: Store.uid(), type: type,
      x: Math.round(cx - W / 2), y: Math.round(cy - H / 2),
      w: W, h: H,
      text: text !== undefined ? text : '',
      fill: fill, stroke: stroke, textColor: textColor, fontSize: fontSize,
      strokeWidth: strokeWidth, bold: bold, italic: italic, autoFit: autoFit,
      hAlign: hAlign, vAlign: vAlign, locked: false, sticky: false,
      layerId: st.currentLayerId || 'default', tags: [], groupId: null
    };
    if (s.capStart) n.capStart = s.capStart;
    if (s.capEnd) n.capEnd = s.capEnd;
    if (type === 'tag') n.capLinked = s.capStart === s.capEnd;
    if (st.snapToGrid) {
      n.x = Math.round(n.x / Store.GRID) * Store.GRID;
      n.y = Math.round(n.y / Store.GRID) * Store.GRID;
    }
    st.nodes.push(n);
    return n;
  }

  function addEdge(from, to, fromSide, toSide) {
    if (from === to) return null;
    var st = Store.state;
    var dup = st.edges.find(function (e) {
      return e.from === from && e.to === to &&
        (e.fromSide || 'auto') === (fromSide || 'auto') &&
        (e.toSide || 'auto') === (toSide || 'auto');
    });
    if (dup) return dup;
    var base = Object.assign({
      lineStyle: 'solid', routing: 'orthogonal', cornerRadius: 12,
      arrowStyle: 'solid', arrowStyleStart: 'solid', arrowEnd: true, arrowStart: false,
      labelFontSize: 11.5, labelColor: '#475569', labelBold: false, labelItalic: false, labelBg: true
    }, st.lastEdgeStyle || {});
    var edge = Object.assign({
      id: Store.uid(), from: from, to: to,
      fromSide: fromSide || 'auto', toSide: toSide || 'auto',
      label: '', color: '#7c869e', width: 2,
      bendOffset: 0, labelT: 0.5, portSplitMode: 'auto'
    }, base);
    st.edges.push(edge);
    return edge;
  }

  function deleteSelection() {
    var st = Store.state;
    if (!st.selected.nodes.size && !st.selected.edges.size) return;
    var delNodes = new Set(st.selected.nodes);
    st.edges = st.edges.filter(function (e) {
      return !delNodes.has(e.from) && !delNodes.has(e.to) && !st.selected.edges.has(e.id);
    });
    st.nodes = st.nodes.filter(function (n) { return !delNodes.has(n.id); });
    st.groups.forEach(function (g) {
      g.memberIds = (g.memberIds || []).filter(function (id) { return !delNodes.has(id); });
    });
    st.groups = st.groups.filter(function (g) { return g.memberIds.length > 0; });
    st.selected.nodes.clear();
    st.selected.edges.clear();
    render();
    Store.pushHistory();
  }

  function duplicateSelection() {
    var st = Store.state;
    if (!st.selected.nodes.size) return;
    var map = new Map();
    var newIds = [];
    Array.from(st.selected.nodes).forEach(function (id) {
      var n = Store.getNode(id);
      if (!n) return;
      var c = JSON.parse(JSON.stringify(n));
      c.id = Store.uid();
      c.x += 26; c.y += 26;
      c.groupId = null;
      st.nodes.push(c);
      map.set(id, c.id);
      newIds.push(c.id);
    });
    st.edges.slice().forEach(function (e) {
      if (map.has(e.from) && map.has(e.to)) {
        var ce = JSON.parse(JSON.stringify(e));
        ce.id = Store.uid();
        ce.from = map.get(e.from);
        ce.to = map.get(e.to);
        st.edges.push(ce);
      }
    });
    st.selected.nodes.clear();
    st.selected.edges.clear();
    newIds.forEach(function (id) { st.selected.nodes.add(id); });
    render();
    Store.pushHistory();
  }

  function groupSelection() {
    var st = Store.state;
    if (st.selected.nodes.size < 2) {
      Store.toast('Chọn từ 2 hình trở lên để gộp nhóm', 'warning');
      return;
    }
    var memberIds = Array.from(st.selected.nodes);
    var gid = Store.uid();
    st.groups.forEach(function (g) {
      g.memberIds = g.memberIds.filter(function (id) { return !st.selected.nodes.has(id); });
    });
    st.groups = st.groups.filter(function (g) { return g.memberIds.length > 0; });
    memberIds.forEach(function (id) {
      var n = Store.getNode(id);
      if (n) n.groupId = gid;
    });
    st.groups.push({
      id: gid,
      name: 'Nhóm ' + (st.groups.length + 1),
      memberIds: memberIds,
      color: '#6366f1'
    });
    render();
    Store.pushHistory();
    Store.toast('Đã gộp nhóm ' + memberIds.length + ' hình', 'success');
  }

  function ungroupSelection() {
    var st = Store.state;
    if (!st.selected.nodes.size) return;
    var removed = 0;
    st.groups = st.groups.filter(function (g) {
      var hits = g.memberIds.some(function (id) { return st.selected.nodes.has(id); });
      if (hits) {
        g.memberIds.forEach(function (id) {
          var n = Store.getNode(id);
          if (n) n.groupId = null;
        });
        removed++;
        return false;
      }
      return true;
    });
    if (removed) {
      render();
      Store.pushHistory();
      Store.toast('Đã tách nhóm', 'info');
    }
  }

  Store.state.hooks.render = render;

  Fwrt.Canvas = {
    buildOrthogonalPolyline: buildOrthogonalPolyline,
    buildEdgePath: buildEdgePath,
    avoidObstacles: avoidObstacles,
    polylineMidpoint: polylineMidpoint,
    polylinePoint: polylinePoint,
    cubicBezierPoint: cubicBezierPoint,
    resolveEdgeGeometry: resolveEdgeGeometry,
    computeEdgeGeom: computeEdgeGeom,
    renderSceneToLayers: renderSceneToLayers,
    updateViewportTransform: updateViewportTransform,
    render: render,
    renderRAF: renderRAF,
    drawOverlay: drawOverlay,
    updateGrid: updateGrid,
    drawMinimap: drawMinimap,
    updateMinimapViewportOnly: updateMinimapViewportOnly,
    centerFromMinimap: centerFromMinimap,
    contentBounds: contentBounds,
    fitView: fitView,
    zoomToSelection: zoomToSelection,
    zoomBy: zoomBy,
    toWorld: toWorld,
    centerWorld: centerWorld,
    addNode: addNode,
    addEdge: addEdge,
    deleteSelection: deleteSelection,
    duplicateSelection: duplicateSelection,
    groupSelection: groupSelection,
    ungroupSelection: ungroupSelection
  };
})(window);
