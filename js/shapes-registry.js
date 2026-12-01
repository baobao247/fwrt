/* ==================================================================
   FWRT v10.0 — 42 VECTOR SHAPES, BINARY-SEARCH TEXT LAYOUT & PORTS
   Dual-mode Zero-Build IIFE namespace: window.Fwrt.Shapes
================================================================== */
(function (global) {
  'use strict';

  var Fwrt = (global.Fwrt = global.Fwrt || {});
  var Store = Fwrt.Store;
  var svgEl = Store.svgEl;
  var clamp = Store.clamp;

  var SHAPES = {
    rect:              { label: 'Chữ nhật', w: 172, h: 70, fill: '#dbeafe', stroke: '#2563eb' },
    rect_round:        { label: 'Chữ nhật bo góc', w: 172, h: 70, fill: '#dbeafe', stroke: '#2563eb' },
    square:            { label: 'Vuông', w: 90, h: 90, fill: '#dbeafe', stroke: '#2563eb' },
    oval:              { label: 'Bầu dục', w: 152, h: 56, fill: '#dcfce7', stroke: '#16a34a' },
    circle:            { label: 'Tròn', w: 76, h: 76, fill: '#f1f5f9', stroke: '#64748b' },
    diamond:           { label: 'Thoi', w: 164, h: 104, fill: '#fef3c7', stroke: '#d97706' },
    triangle:          { label: 'Tam giác', w: 120, h: 100, fill: '#fef3c7', stroke: '#d97706' },
    triangle_down:     { label: 'Tam giác ngược', w: 120, h: 100, fill: '#fef3c7', stroke: '#d97706' },
    triangle_left:     { label: 'Tam giác trái', w: 110, h: 100, fill: '#fef3c7', stroke: '#d97706' },
    triangle_right:    { label: 'Tam giác phải', w: 110, h: 100, fill: '#fef3c7', stroke: '#d97706' },
    pentagon:          { label: 'Ngũ giác', w: 110, h: 100, fill: '#e0e7ff', stroke: '#4f46e5' },
    hexagon:           { label: 'Lục giác', w: 130, h: 100, fill: '#e0e7ff', stroke: '#4f46e5' },
    heptagon:          { label: 'Thất giác', w: 110, h: 100, fill: '#e0e7ff', stroke: '#4f46e5' },
    octagon:           { label: 'Bát giác', w: 110, h: 100, fill: '#e0e7ff', stroke: '#4f46e5' },
    star:              { label: 'Ngôi sao', w: 110, h: 110, fill: '#fef3c7', stroke: '#d97706' },
    parallelogram:     { label: 'Bình hành', w: 172, h: 70, fill: '#f3e8ff', stroke: '#9333ea' },
    parallelogram_inv: { label: 'Bình hành ngược', w: 172, h: 70, fill: '#f3e8ff', stroke: '#9333ea' },
    trapezoid:         { label: 'Thang', w: 172, h: 70, fill: '#f5f5f4', stroke: '#78716c' },
    trapezoid_inv:     { label: 'Thang ngược', w: 172, h: 70, fill: '#f5f5f4', stroke: '#78716c' },
    cross:             { label: 'Chữ thập', w: 90, h: 90, fill: '#fee2e2', stroke: '#dc2626' },
    chevron:           { label: 'Chevron', w: 140, h: 70, fill: '#dbeafe', stroke: '#2563eb' },
    arrow_right:       { label: 'Mũi tên phải', w: 160, h: 60, fill: '#dbeafe', stroke: '#2563eb' },
    arrow_left:        { label: 'Mũi tên trái', w: 160, h: 60, fill: '#dbeafe', stroke: '#2563eb' },
    arrow_up:          { label: 'Mũi tên lên', w: 60, h: 160, fill: '#dbeafe', stroke: '#2563eb' },
    arrow_down:        { label: 'Mũi tên xuống', w: 60, h: 160, fill: '#dbeafe', stroke: '#2563eb' },
    arrow_double:      { label: 'Mũi tên 2 chiều', w: 180, h: 60, fill: '#dbeafe', stroke: '#2563eb' },
    document:          { label: 'Tài liệu', w: 172, h: 80, fill: '#fce7f3', stroke: '#db2777' },
    cylinder:          { label: 'Trụ', w: 152, h: 90, fill: '#cffafe', stroke: '#0891b2' },
    predefined:        { label: 'Định nghĩa', w: 184, h: 70, fill: '#dbeafe', stroke: '#2563eb' },
    note:              { label: 'Ghi chú', w: 162, h: 80, fill: '#fefce8', stroke: '#ca8a04' },
    internal_storage:  { label: 'Lưu nội bộ', w: 166, h: 82, fill: '#f1f5f9', stroke: '#64748b' },
    stored_data:       { label: 'Dữ liệu lưu', w: 172, h: 70, fill: '#cffafe', stroke: '#0891b2' },
    manual_input:      { label: 'Nhập tay', w: 172, h: 70, fill: '#fef3c7', stroke: '#d97706' },
    display:           { label: 'Màn hình', w: 172, h: 70, fill: '#f3e8ff', stroke: '#9333ea' },
    delay:             { label: 'Trễ', w: 172, h: 70, fill: '#fee2e2', stroke: '#dc2626' },
    loop_limit:        { label: 'Giới hạn lặp', w: 172, h: 70, fill: '#e0e7ff', stroke: '#4f46e5' },
    merge:             { label: 'Hợp nhất', w: 100, h: 84, fill: '#fce7f3', stroke: '#db2777' },
    or_node:           { label: 'OR', w: 76, h: 76, fill: '#dcfce7', stroke: '#16a34a' },
    summing:           { label: 'Tổng', w: 76, h: 76, fill: '#fee2e2', stroke: '#dc2626' },
    offpage:           { label: 'Off-page', w: 154, h: 82, fill: '#dcfce7', stroke: '#16a34a' },
    annotation:        { label: 'Chú thích', w: 154, h: 82, fill: 'transparent', stroke: '#64748b' },
    tag:               { label: 'Thẻ (Tag)', w: 176, h: 64, fill: '#e0e7ff', stroke: '#4f46e5', capStart: 'point', capEnd: 'round' }
  };

  var GROUPS = {
    'Cơ bản':     ['rect', 'rect_round', 'square', 'oval', 'circle', 'diamond', 'triangle', 'triangle_down', 'triangle_left', 'triangle_right'],
    'Đa giác':    ['pentagon', 'hexagon', 'heptagon', 'octagon', 'star'],
    'Đặc biệt':   ['parallelogram', 'parallelogram_inv', 'trapezoid', 'trapezoid_inv', 'cross', 'chevron', 'tag'],
    'Mũi tên':    ['arrow_right', 'arrow_left', 'arrow_up', 'arrow_down', 'arrow_double'],
    'Tiêu chuẩn': ['document', 'cylinder', 'predefined', 'note', 'internal_storage', 'stored_data', 'manual_input'],
    'Quy trình':  ['display', 'delay', 'loop_limit', 'merge', 'or_node', 'summing', 'offpage', 'annotation']
  };

  var CAP_STYLES = [
    { v: 'point', label: 'Nhọn (mũi tên)' },
    { v: 'round', label: 'Bo tròn' },
    { v: 'flat',  label: 'Thẳng (vuông)' }
  ];

  var COLOR_PAIRS = [
    { fill: '#dbeafe', stroke: '#2563eb' }, { fill: '#dcfce7', stroke: '#16a34a' },
    { fill: '#fef3c7', stroke: '#d97706' }, { fill: '#fce7f3', stroke: '#db2777' },
    { fill: '#f3e8ff', stroke: '#9333ea' }, { fill: '#cffafe', stroke: '#0891b2' },
    { fill: '#fee2e2', stroke: '#dc2626' }, { fill: '#f1f5f9', stroke: '#64748b' },
    { fill: '#e0e7ff', stroke: '#4f46e5' }, { fill: '#fefce8', stroke: '#ca8a04' }
  ];

  var EDGE_COLORS = ['#7c869e', '#2563eb', '#16a34a', '#dc2626', '#d97706', '#9333ea', '#db2777', '#0891b2', '#4f46e5', '#1e2433'];
  var LABEL_COLORS = ['#475569', '#1e2433', '#2563eb', '#16a34a', '#dc2626', '#d97706', '#9333ea', '#db2777', '#0891b2', '#ffffff'];
  var SIZE_PRESETS = { XS: 0.55, S: 0.75, M: 1.00, L: 1.35, XL: 1.75 };
  var FONT_PRESETS = { XS: 9, S: 11, M: 14, L: 18, XL: 22 };
  var LABEL_FONT_PRESETS = { XS: 9, S: 10.5, M: 11.5, L: 14, XL: 18 };
  var ICON_PRESETS = ['✓', '✗', '⚠', '🔒', '📁', '💾', '⚙️', '📊', '📝', '🔍', '⭐', '❤️', '🔥', '💡', '❓', '❗', '✨', '🎯', '🚀', '👍', '👎', '⏱', '📅', '📌', '🔔', '💬', '🏆', '🎉'];
  var NUMBER_STYLES = {
    dot:     { label: '1. ', format: function (n) { return n + '. '; } },
    paren:   { label: '(1)', format: function (n) { return '(' + n + ') '; } },
    bracket: { label: '[1]', format: function (n) { return '[' + n + '] '; } },
    circle:  { label: '①②③', format: function (n) { var arr = '①②③④⑤⑥⑦⑧⑨⑩⑪⑫⑬⑭⑮⑯⑰⑱⑲⑳'; return n <= 20 ? arr[n - 1] + ' ' : n + '. '; } }
  };

  function regularPolygon(cx, cy, rx, ry, n) {
    var pts = [];
    for (var i = 0; i < n; i++) {
      var angle = (i / n) * Math.PI * 2 - Math.PI / 2;
      pts.push([cx + Math.cos(angle) * rx, cy + Math.sin(angle) * ry]);
    }
    var d = 'M ' + pts[0][0].toFixed(2) + ' ' + pts[0][1].toFixed(2);
    for (var j = 1; j < pts.length; j++) d += ' L ' + pts[j][0].toFixed(2) + ' ' + pts[j][1].toFixed(2);
    return d + ' Z';
  }

  function starPath(cx, cy, rx, ry, points, innerRatio) {
    var pts = [];
    var n = points * 2;
    for (var i = 0; i < n; i++) {
      var r = i % 2 === 0 ? 1 : innerRatio;
      var angle = (i / n) * Math.PI * 2 - Math.PI / 2;
      pts.push([cx + Math.cos(angle) * rx * r, cy + Math.sin(angle) * ry * r]);
    }
    var d = 'M ' + pts[0][0].toFixed(2) + ' ' + pts[0][1].toFixed(2);
    for (var j = 1; j < pts.length; j++) d += ' L ' + pts[j][0].toFixed(2) + ' ' + pts[j][1].toFixed(2);
    return d + ' Z';
  }

  function tagPath(x, y, w, h, capStart, capEnd) {
    var cy = y + h / 2;
    var r = Math.min(h / 2, w / 2);
    var pointDepth = Math.min(w * 0.26, h * 0.75);
    var leftX = capStart === 'point' ? x + pointDepth : (capStart === 'round' ? x + r : x);
    var rightX = capEnd === 'point' ? x + w - pointDepth : (capEnd === 'round' ? x + w - r : x + w);
    if (leftX > rightX) {
      var mid = (leftX + rightX) / 2;
      leftX = mid;
      rightX = mid;
    }
    var d = 'M ' + leftX + ' ' + y + ' L ' + rightX + ' ' + y;
    if (capEnd === 'point') d += ' L ' + (x + w) + ' ' + cy + ' L ' + rightX + ' ' + (y + h);
    else if (capEnd === 'round') d += ' A ' + r + ' ' + r + ' 0 0 1 ' + rightX + ' ' + (y + h);
    else d += ' L ' + rightX + ' ' + (y + h);
    d += ' L ' + leftX + ' ' + (y + h);
    if (capStart === 'point') d += ' L ' + x + ' ' + cy + ' L ' + leftX + ' ' + y + ' Z';
    else if (capStart === 'round') d += ' A ' + r + ' ' + r + ' 0 0 1 ' + leftX + ' ' + y + ' Z';
    else d += ' Z';
    return d;
  }

  function shapePaths(type, x, y, w, h, node) {
    var rr = function (rad) {
      rad = Math.min(rad, w / 2, h / 2);
      return 'M ' + (x + rad) + ' ' + y + ' H ' + (x + w - rad) + ' A ' + rad + ' ' + rad + ' 0 0 1 ' + (x + w) + ' ' + (y + rad) +
        ' V ' + (y + h - rad) + ' A ' + rad + ' ' + rad + ' 0 0 1 ' + (x + w - rad) + ' ' + (y + h) +
        ' H ' + (x + rad) + ' A ' + rad + ' ' + rad + ' 0 0 1 ' + x + ' ' + (y + h - rad) +
        ' V ' + (y + rad) + ' A ' + rad + ' ' + rad + ' 0 0 1 ' + (x + rad) + ' ' + y + ' Z';
    };
    var cx = x + w / 2, cy = y + h / 2;
    switch (type) {
      case 'rect': return ['M ' + x + ' ' + y + ' H ' + (x + w) + ' V ' + (y + h) + ' H ' + x + ' Z'];
      case 'rect_round': return [rr(Math.min(14, w * 0.1, h * 0.2))];
      case 'square': return [rr(8)];
      case 'oval': return [rr(h / 2)];
      case 'circle': return [regularPolygon(cx, cy, w / 2, h / 2, 64)];
      case 'diamond': return ['M ' + cx + ' ' + y + ' L ' + (x + w) + ' ' + cy + ' L ' + cx + ' ' + (y + h) + ' L ' + x + ' ' + cy + ' Z'];
      case 'triangle': return ['M ' + cx + ' ' + y + ' L ' + (x + w) + ' ' + (y + h) + ' L ' + x + ' ' + (y + h) + ' Z'];
      case 'triangle_down': return ['M ' + x + ' ' + y + ' L ' + (x + w) + ' ' + y + ' L ' + cx + ' ' + (y + h) + ' Z'];
      case 'triangle_left': return ['M ' + (x + w) + ' ' + y + ' L ' + (x + w) + ' ' + (y + h) + ' L ' + x + ' ' + cy + ' Z'];
      case 'triangle_right': return ['M ' + x + ' ' + y + ' L ' + (x + w) + ' ' + cy + ' L ' + x + ' ' + (y + h) + ' Z'];
      case 'pentagon': return [regularPolygon(cx, cy, w / 2, h / 2, 5)];
      case 'hexagon': return [regularPolygon(cx, cy, w / 2, h / 2, 6)];
      case 'heptagon': return [regularPolygon(cx, cy, w / 2, h / 2, 7)];
      case 'octagon': return [regularPolygon(cx, cy, w / 2, h / 2, 8)];
      case 'star': return [starPath(cx, cy, w / 2, h / 2, 5, 0.42)];
      case 'parallelogram': {
        var op = Math.min(w * 0.18, 26);
        return ['M ' + (x + op) + ' ' + y + ' L ' + (x + w) + ' ' + y + ' L ' + (x + w - op) + ' ' + (y + h) + ' L ' + x + ' ' + (y + h) + ' Z'];
      }
      case 'parallelogram_inv': {
        var opi = Math.min(w * 0.18, 26);
        return ['M ' + x + ' ' + y + ' L ' + (x + w - opi) + ' ' + y + ' L ' + (x + w) + ' ' + (y + h) + ' L ' + (x + opi) + ' ' + (y + h) + ' Z'];
      }
      case 'trapezoid': {
        var ot = Math.min(w * 0.14, 26);
        return ['M ' + x + ' ' + y + ' L ' + (x + w) + ' ' + y + ' L ' + (x + w - ot) + ' ' + (y + h) + ' L ' + (x + ot) + ' ' + (y + h) + ' Z'];
      }
      case 'trapezoid_inv': {
        var oti = Math.min(w * 0.14, 26);
        return ['M ' + (x + oti) + ' ' + y + ' L ' + (x + w - oti) + ' ' + y + ' L ' + (x + w) + ' ' + (y + h) + ' L ' + x + ' ' + (y + h) + ' Z'];
      }
      case 'cross': {
        var c = Math.min(w, h) * 0.28;
        return ['M ' + (x + c) + ' ' + y + ' L ' + (x + w - c) + ' ' + y + ' L ' + (x + w - c) + ' ' + (y + c) + ' L ' + (x + w) + ' ' + (y + c) + ' L ' + (x + w) + ' ' + (y + h - c) + ' L ' + (x + w - c) + ' ' + (y + h - c) + ' L ' + (x + w - c) + ' ' + (y + h) + ' L ' + (x + c) + ' ' + (y + h) + ' L ' + (x + c) + ' ' + (y + h - c) + ' L ' + x + ' ' + (y + h - c) + ' L ' + x + ' ' + (y + c) + ' L ' + (x + c) + ' ' + (y + c) + ' Z'];
      }
      case 'chevron': {
        var ch = w * 0.18;
        return ['M ' + x + ' ' + y + ' L ' + (x + w - ch) + ' ' + y + ' L ' + (x + w) + ' ' + cy + ' L ' + (x + w - ch) + ' ' + (y + h) + ' L ' + x + ' ' + (y + h) + ' L ' + (x + ch) + ' ' + cy + ' Z'];
      }
      case 'arrow_right': {
        var bh = Math.max(h * 0.4, 12), hh = h / 2, bw = w * 0.55;
        var yT = y + hh - bh / 2, yB = y + hh + bh / 2;
        return ['M ' + x + ' ' + yT + ' L ' + (x + bw) + ' ' + yT + ' L ' + (x + bw) + ' ' + y + ' L ' + (x + w) + ' ' + hh + ' L ' + (x + bw) + ' ' + (y + h) + ' L ' + (x + bw) + ' ' + yB + ' L ' + x + ' ' + yB + ' Z'];
      }
      case 'arrow_left': {
        var bhl = Math.max(h * 0.4, 12), hhl = h / 2, bwl = w * 0.55;
        var yTl = y + hhl - bhl / 2, yBl = y + hhl + bhl / 2;
        return ['M ' + (x + w) + ' ' + yTl + ' L ' + (x + w - bwl) + ' ' + yTl + ' L ' + (x + w - bwl) + ' ' + y + ' L ' + x + ' ' + hhl + ' L ' + (x + w - bwl) + ' ' + (y + h) + ' L ' + (x + w - bwl) + ' ' + yBl + ' L ' + (x + w) + ' ' + yBl + ' Z'];
      }
      case 'arrow_up': {
        var bwu = Math.max(w * 0.4, 12), cxu = x + w / 2, bhu = h * 0.55;
        var xLu = cxu - bwu / 2, xRu = cxu + bwu / 2;
        return ['M ' + xLu + ' ' + (y + h) + ' L ' + xLu + ' ' + (y + h - bhu) + ' L ' + x + ' ' + (y + h - bhu) + ' L ' + cxu + ' ' + y + ' L ' + (x + w) + ' ' + (y + h - bhu) + ' L ' + xRu + ' ' + (y + h - bhu) + ' L ' + xRu + ' ' + (y + h) + ' Z'];
      }
      case 'arrow_down': {
        var bwd = Math.max(w * 0.4, 12), cxd = x + w / 2, bhd = h * 0.55;
        var xLd = cxd - bwd / 2, xRd = cxd + bwd / 2;
        return ['M ' + xLd + ' ' + y + ' L ' + xLd + ' ' + (y + bhd) + ' L ' + x + ' ' + (y + bhd) + ' L ' + cxd + ' ' + (y + h) + ' L ' + (x + w) + ' ' + (y + bhd) + ' L ' + xRd + ' ' + (y + bhd) + ' L ' + xRd + ' ' + y + ' Z'];
      }
      case 'arrow_double': {
        var bhdbl = Math.max(h * 0.4, 12), hhdbl = h / 2, aw = w * 0.25;
        var yTdbl = y + hhdbl - bhdbl / 2, yBdbl = y + hhdbl + bhdbl / 2;
        return ['M ' + (x + aw) + ' ' + yTdbl + ' L ' + (x + w - aw) + ' ' + yTdbl + ' L ' + (x + w - aw) + ' ' + y + ' L ' + (x + w) + ' ' + hhdbl + ' L ' + (x + w - aw) + ' ' + (y + h) + ' L ' + (x + w - aw) + ' ' + yBdbl + ' L ' + (x + aw) + ' ' + yBdbl + ' L ' + (x + aw) + ' ' + (y + h) + ' L ' + x + ' ' + hhdbl + ' L ' + (x + aw) + ' ' + y + ' Z'];
      }
      case 'document': {
        var k = h * 0.22;
        return ['M ' + x + ' ' + y + ' L ' + (x + w) + ' ' + y + ' L ' + (x + w) + ' ' + (y + h - k) +
          ' C ' + (x + w * 0.72) + ' ' + (y + h + k * 0.9) + ' ' + (x + w * 0.28) + ' ' + (y + h - k * 1.9) + ' ' + x + ' ' + (y + h - k) + ' Z'];
      }
      case 'cylinder': {
        var ry = Math.min(h * 0.16, 18), rx = w / 2;
        return [
          'M ' + x + ' ' + (y + ry) + ' L ' + x + ' ' + (y + h - ry) + ' A ' + rx + ' ' + ry + ' 0 0 0 ' + (x + w) + ' ' + (y + h - ry) +
          ' L ' + (x + w) + ' ' + (y + ry) + ' A ' + rx + ' ' + ry + ' 0 0 1 ' + x + ' ' + (y + ry) + ' Z',
          'M ' + x + ' ' + (y + ry) + ' A ' + rx + ' ' + ry + ' 0 0 0 ' + (x + w) + ' ' + (y + ry)
        ];
      }
      case 'predefined': {
        var off = w * 0.11;
        return [rr(8), 'M ' + (x + off) + ' ' + y + ' L ' + (x + off) + ' ' + (y + h), 'M ' + (x + w - off) + ' ' + y + ' L ' + (x + w - off) + ' ' + (y + h)];
      }
      case 'note': {
        var f = Math.min(w, h) * 0.28;
        return [
          'M ' + x + ' ' + y + ' L ' + (x + w - f) + ' ' + y + ' L ' + (x + w) + ' ' + (y + f) + ' L ' + (x + w) + ' ' + (y + h) + ' L ' + x + ' ' + (y + h) + ' Z',
          'M ' + (x + w - f) + ' ' + y + ' L ' + (x + w - f) + ' ' + (y + f) + ' L ' + (x + w) + ' ' + (y + f)
        ];
      }
      case 'internal_storage':
        return [rr(0), 'M ' + (x + w * 0.2) + ' ' + y + ' L ' + (x + w * 0.2) + ' ' + (y + h), 'M ' + x + ' ' + (y + h * 0.25) + ' L ' + (x + w) + ' ' + (y + h * 0.25)];
      case 'stored_data': {
        var cs = w * 0.15;
        return ['M ' + (x + cs) + ' ' + y + ' L ' + (x + w) + ' ' + y + ' L ' + (x + w) + ' ' + (y + h) + ' L ' + (x + cs) + ' ' + (y + h) +
          ' C ' + (x - cs * 0.3) + ' ' + (y + h * 0.75) + ' ' + (x - cs * 0.3) + ' ' + (y + h * 0.25) + ' ' + (x + cs) + ' ' + y + ' Z'];
      }
      case 'manual_input': {
        var s = h * 0.25;
        return ['M ' + x + ' ' + (y + s) + ' L ' + (x + w) + ' ' + y + ' L ' + (x + w) + ' ' + (y + h) + ' L ' + x + ' ' + (y + h) + ' Z'];
      }
      case 'display': {
        var cd = w * 0.15;
        return ['M ' + (x + cd) + ' ' + y + ' C ' + (x + cd) + ' ' + (y + h * 0.4) + ' ' + x + ' ' + (y + h * 0.6) + ' ' + x + ' ' + (y + h) +
          ' L ' + (x + w) + ' ' + (y + h) + ' C ' + (x + w) + ' ' + (y + h * 0.6) + ' ' + (x + w - cd) + ' ' + (y + h * 0.4) + ' ' + (x + w - cd) + ' ' + y + ' Z'];
      }
      case 'delay': {
        var rd = h / 2;
        return ['M ' + x + ' ' + y + ' L ' + (x + w - rd) + ' ' + y + ' A ' + rd + ' ' + rd + ' 0 0 1 ' + (x + w - rd) + ' ' + (y + h) + ' L ' + x + ' ' + (y + h) + ' Z'];
      }
      case 'loop_limit': {
        var sl = w * 0.15;
        return ['M ' + x + ' ' + y + ' L ' + (x + w) + ' ' + y + ' L ' + (x + w - sl) + ' ' + (y + h) + ' L ' + (x + sl) + ' ' + (y + h) + ' Z'];
      }
      case 'merge':
        return ['M ' + x + ' ' + y + ' L ' + (x + w) + ' ' + y + ' L ' + cx + ' ' + (y + h) + ' Z'];
      case 'or_node': {
        var rxo = w / 2, ryo = h / 2, so = Math.min(w, h) * 0.22;
        return [
          'M ' + x + ' ' + cy + ' A ' + rxo + ' ' + ryo + ' 0 1 1 ' + (x + w) + ' ' + cy + ' A ' + rxo + ' ' + ryo + ' 0 1 1 ' + x + ' ' + cy + ' Z',
          'M ' + (cx - so) + ' ' + cy + ' L ' + (cx + so) + ' ' + cy,
          'M ' + cx + ' ' + (cy - so) + ' L ' + cx + ' ' + (cy + so)
        ];
      }
      case 'summing': {
        var rxs = w / 2, rys = h / 2, ss = Math.min(w, h) * 0.22;
        return [
          'M ' + x + ' ' + cy + ' A ' + rxs + ' ' + rys + ' 0 1 1 ' + (x + w) + ' ' + cy + ' A ' + rxs + ' ' + rys + ' 0 1 1 ' + x + ' ' + cy + ' Z',
          'M ' + (cx - ss) + ' ' + (cy - ss) + ' L ' + (cx + ss) + ' ' + (cy + ss),
          'M ' + (cx + ss) + ' ' + (cy - ss) + ' L ' + (cx - ss) + ' ' + (cy + ss)
        ];
      }
      case 'offpage': {
        var fo = h * 0.35;
        return ['M ' + x + ' ' + y + ' L ' + (x + w) + ' ' + y + ' L ' + (x + w) + ' ' + (y + h - fo) + ' L ' + cx + ' ' + (y + h) + ' L ' + x + ' ' + (y + h - fo) + ' Z'];
      }
      case 'annotation': {
        var ox = w * 0.20;
        return ['M ' + (x + w) + ' ' + y + ' L ' + (x + ox) + ' ' + y + ' L ' + (x + ox) + ' ' + (y + h) + ' L ' + (x + w) + ' ' + (y + h)];
      }
      case 'tag': {
        var capStart = (node && node.capStart) || SHAPES.tag.capStart;
        var capEnd = (node && node.capEnd) || SHAPES.tag.capEnd;
        return [tagPath(x, y, w, h, capStart, capEnd)];
      }
      default:
        return [rr(10)];
    }
  }

  function shapeInnerPad(type, w, h, node) {
    var m = Math.min(w, h);
    switch (type) {
      case 'diamond': return m * 0.28;
      case 'circle': return m * 0.22;
      case 'oval': return Math.min(w * 0.14, h * 0.14);
      case 'triangle': case 'triangle_down': return m * 0.32;
      case 'triangle_left': case 'triangle_right': return m * 0.28;
      case 'pentagon': case 'heptagon': return m * 0.22;
      case 'hexagon': case 'octagon': return m * 0.20;
      case 'star': return m * 0.36;
      case 'parallelogram': case 'parallelogram_inv': return m * 0.19;
      case 'trapezoid': case 'trapezoid_inv': return m * 0.18;
      case 'cross': return m * 0.30;
      case 'chevron': return m * 0.26;
      case 'arrow_right': case 'arrow_left': return w * 0.12;
      case 'arrow_up': case 'arrow_down': return h * 0.12;
      case 'arrow_double': return w * 0.16;
      case 'merge': return m * 0.24;
      case 'or_node': case 'summing': return m * 0.32;
      case 'delay': return h * 0.10;
      case 'display': return m * 0.16;
      case 'manual_input': return h * 0.16;
      case 'predefined': return w * 0.14;
      case 'annotation': return w * 0.24;
      case 'internal_storage': return w * 0.26;
      case 'stored_data': return w * 0.22;
      case 'loop_limit': return w * 0.16;
      case 'note': return m * 0.10;
      case 'document': return m * 0.12;
      case 'offpage': return h * 0.22;
      case 'tag': {
        var capStart = (node && node.capStart) || 'point';
        var capEnd = (node && node.capEnd) || 'round';
        var padFor = function (c) {
          return c === 'point' ? w * 0.24 : (c === 'round' ? Math.min(h * 0.5, w * 0.5) * 0.55 : m * 0.14);
        };
        return Math.max(padFor(capStart), padFor(capEnd), 10);
      }
      default: return 14;
    }
  }

  function paletteIcon(type) {
    var s = SHAPES[type] || SHAPES.rect;
    var scale = Math.min(26 / s.w, 18 / s.h);
    var w = s.w * scale, h = s.h * scale;
    var x = (30 - w) / 2, y = (22 - h) / 2;
    var svg = svgEl('svg', { viewBox: '0 0 30 22' });
    shapePaths(type, x, y, w, h).forEach(function (d, i) {
      svg.appendChild(svgEl('path', {
        d: d,
        fill: i === 0 ? s.fill : 'none',
        stroke: s.stroke,
        'stroke-width': 1.5,
        'stroke-linejoin': 'round'
      }));
    });
    return svg;
  }

  /* ---------- Markers (supports 5 styles including 'bar') ---------- */
  var _markerCache = new Map();
  var _markerCounter = 0;

  function createMarkerCache() {
    return { cache: new Map(), counter: 0 };
  }

  function getMarker(color, style, targetDefs, localCache) {
    var defsEl = targetDefs || Store.$('defs');
    if (!defsEl) return '';
    var st = style || 'solid';
    var key = color + '|' + st;
    var map = localCache ? localCache.cache : _markerCache;
    if (!localCache && map.has(key)) {
      var existing = document.getElementById(map.get(key));
      if (existing && defsEl.contains(existing)) return map.get(key);
    } else if (localCache && map.has(key)) {
      return map.get(key);
    }
    var safe = String(color || '').replace(/[^a-z0-9]/gi, '');
    var idx = localCache ? (localCache.counter++) : (_markerCounter++);
    var id = (localCache ? 'ex-' : 'ar-') + safe + '-' + st + '-' + idx;
    var m = svgEl('marker', {
      id: id,
      viewBox: '0 0 10 10',
      refX: st === 'bar' ? 6 : 9,
      refY: 5,
      markerWidth: 7,
      markerHeight: 7,
      orient: 'auto-start-reverse',
      markerUnits: 'strokeWidth'
    });
    if (st === 'open') {
      m.appendChild(svgEl('path', { d: 'M 0 1 L 9.5 5 L 0 9', fill: 'none', stroke: color, 'stroke-width': 1.6, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }));
    } else if (st === 'diamond') {
      m.appendChild(svgEl('path', { d: 'M 0 5 L 5 1 L 10 5 L 5 9 Z', fill: color }));
    } else if (st === 'circle') {
      m.appendChild(svgEl('circle', { cx: 5, cy: 5, r: 4, fill: color }));
    } else if (st === 'bar') {
      m.appendChild(svgEl('rect', { x: 4, y: 1, width: 2.6, height: 8, rx: 0.8, fill: color }));
    } else {
      m.appendChild(svgEl('path', { d: 'M 0 1 L 9.5 5 L 0 9 z', fill: color }));
    }
    defsEl.appendChild(m);
    map.set(key, id);
    return id;
  }

  function resetMarkerCache() {
    _markerCache.clear();
  }

  /* ---------- Binary-Search Text Measurement & Layout ---------- */
  var _measureCanvas = typeof document !== 'undefined' ? document.createElement('canvas') : null;
  var _mctx = _measureCanvas && _measureCanvas.getContext ? _measureCanvas.getContext('2d') : null;
  var _measureCache = new Map();
  var _curMeasureFont = { size: 14, weight: 500, style: 'normal' };

  function setMeasureFont(fontSize, weight, style) {
    _curMeasureFont = { size: fontSize || 14, weight: weight || 500, style: style || 'normal' };
    if (_mctx) {
      _mctx.font = ((style || '') + ' ' + (weight || 500) + ' ' + fontSize + 'px ' + Store.FONT).trim();
    }
  }

  function measureTextWidth(text) {
    var s = String(text || '');
    if (!s) return 0;
    if (!_mctx) return s.length * _curMeasureFont.size * 0.56;
    var key = _mctx.font + '|' + s;
    var cached = _measureCache.get(key);
    if (cached !== undefined) return cached;
    var w = _mctx.measureText(s).width;
    if (_measureCache.size > 5000) _measureCache.clear();
    _measureCache.set(key, w);
    return w;
  }

  function wrapText(text, maxWidth, fontSize, weight, style) {
    setMeasureFont(fontSize, weight, style);
    var out = [];
    String(text != null ? text : '').split('\n').forEach(function (para) {
      if (!para) { out.push(''); return; }
      var words = para.split(/\s+/);
      var line = '';
      for (var wi = 0; wi < words.length; wi++) {
        var w = words[wi];
        var test = line ? line + ' ' + w : w;
        if (measureTextWidth(test) > maxWidth) {
          if (line) { out.push(line); line = ''; }
          if (measureTextWidth(w) > maxWidth) {
            var chunk = '';
            for (var ci = 0; ci < w.length; ci++) {
              var ch = w[ci];
              var t = chunk + ch;
              if (measureTextWidth(t) > maxWidth && chunk) { out.push(chunk); chunk = ch; }
              else chunk = t;
            }
            line = chunk;
          } else {
            line = w;
          }
        } else {
          line = test;
        }
      }
      if (line) out.push(line);
    });
    return out.length ? out : [''];
  }

  function fitsInBox(text, maxW, maxH, fs, weight, fstyle) {
    var lines = wrapText(text, maxW, fs, weight, fstyle);
    setMeasureFont(fs, weight, fstyle);
    var maxLineW = 0;
    for (var i = 0; i < lines.length; i++) {
      var w = measureTextWidth(lines[i]);
      if (w > maxLineW) maxLineW = w;
    }
    var lineH = fs * 1.28;
    return {
      ok: (lines.length * lineH <= maxH) && (maxLineW <= maxW + 0.5),
      lines: lines
    };
  }

  function computeTextLayout(n) {
    if (!n || !n.text || !n.text.length) return null;
    var weight = n.bold ? 700 : 500;
    var fstyle = n.italic ? 'italic' : '';
    var pad = shapeInnerPad(n.type, n.w, n.h, n);
    var maxW = Math.max(16, n.w - pad * 2);
    var maxH = Math.max(12, n.h - pad * 2);
    var targetFS = clamp(n.fontSize || 14, Store.MIN_FONT, Store.MAX_FONT);
    var fs = targetFS;
    var lines;

    if (n.autoFit !== false) {
      var direct = fitsInBox(n.text, maxW, maxH, targetFS, weight, fstyle);
      if (direct.ok) {
        fs = targetFS;
        lines = direct.lines;
      } else {
        var lo = Math.round(Store.MIN_FONT * 2);
        var hi = Math.round(targetFS * 2);
        var bestSteps = lo;
        while (lo <= hi) {
          var mid = (lo + hi) >> 1;
          var candidateFS = mid / 2;
          if (fitsInBox(n.text, maxW, maxH, candidateFS, weight, fstyle).ok) {
            bestSteps = mid;
            lo = mid + 1;
          } else {
            hi = mid - 1;
          }
        }
        fs = bestSteps / 2;
        lines = wrapText(n.text, maxW, fs, weight, fstyle);
      }
    } else {
      lines = wrapText(n.text, maxW, fs, weight, fstyle);
    }

    var lineH = fs * 1.3;
    var needed = lines.length * lineH;
    if (needed > maxH && lines.length > 1) lineH = Math.max(fs * 0.9, maxH / lines.length);
    return { fs: fs, lines: lines, weight: weight, fstyle: fstyle, lineH: lineH };
  }

  /* ---------- Ports & Parallel Edge Slot Distribution ---------- */
  function portPos(n, side) {
    switch (side) {
      case 'top':    return { x: n.x + n.w / 2, y: n.y };
      case 'right':  return { x: n.x + n.w,     y: n.y + n.h / 2 };
      case 'bottom': return { x: n.x + n.w / 2, y: n.y + n.h };
      case 'left':   return { x: n.x,           y: n.y + n.h / 2 };
      default:       return { x: n.x + n.w / 2, y: n.y + n.h / 2 };
    }
  }

  function autoSides(a, b) {
    var dx = (b.x + b.w / 2) - (a.x + a.w / 2);
    var dy = (b.y + b.h / 2) - (a.y + a.h / 2);
    var hOverlap = Math.min(a.x + a.w, b.x + b.w) - Math.max(a.x, b.x);
    var vOverlap = Math.min(a.y + a.h, b.y + b.h) - Math.max(a.y, b.y);
    var hRatio = hOverlap / Math.max(1, Math.min(a.w, b.w));
    var vRatio = vOverlap / Math.max(1, Math.min(a.h, b.h));
    if (hRatio > 0.55 && Math.abs(dy) > 10) return dy > 0 ? ['bottom', 'top'] : ['top', 'bottom'];
    if (vRatio > 0.55 && Math.abs(dx) > 10) return dx > 0 ? ['right', 'left'] : ['left', 'right'];

    var best = null, bestScore = Infinity;
    var SIDES = ['top', 'right', 'bottom', 'left'];
    for (var i = 0; i < 4; i++) {
      var sA = SIDES[i];
      var pa = portPos(a, sA);
      for (var j = 0; j < 4; j++) {
        var sB = SIDES[j];
        var pb = portPos(b, sB);
        var score = Math.hypot(pa.x - pb.x, pa.y - pb.y);
        var opposite = (sA === 'top' && sB === 'bottom') || (sA === 'bottom' && sB === 'top') ||
          (sA === 'left' && sB === 'right') || (sA === 'right' && sB === 'left');
        if (!opposite) score += 60;
        if (sA === sB) score += 120;
        if (score < bestScore) { bestScore = score; best = [sA, sB]; }
      }
    }
    return best || ['bottom', 'top'];
  }

  function findNearestPort(node, pt) {
    var best = 'top', bestD = Infinity;
    ['top', 'right', 'bottom', 'left'].forEach(function (s) {
      var p = portPos(node, s);
      var d = (p.x - pt.x) * (p.x - pt.x) + (p.y - pt.y) * (p.y - pt.y);
      if (d < bestD) { bestD = d; best = s; }
    });
    return { side: best, pos: portPos(node, best), dist: Math.sqrt(bestD) };
  }

  function getParallelOffset(ed, allEdges) {
    var keyOf = function (a, b) { return a < b ? a + '\u0000' + b : b + '\u0000' + a; };
    var k = keyOf(ed.from, ed.to);
    var group = (allEdges || Store.state.edges).filter(function (e) {
      return keyOf(e.from, e.to) === k;
    }).sort(function (a, b) { return a.id < b.id ? -1 : 1; });
    var base = 0;
    if (group.length > 1) {
      var idx = group.findIndex(function (e) { return e.id === ed.id; });
      var mid = (group.length - 1) / 2;
      base = (idx - mid) * 16;
    }
    return base + (ed.bendOffset || 0);
  }

  function edgeOffsetAxis(s1, s2, routing, p1, p2) {
    if (routing === 'straight') {
      var dx = p2.x - p1.x, dy = p2.y - p1.y;
      var L = Math.hypot(dx, dy) || 1;
      return { x: -dy / L, y: dx / L };
    }
    var h1 = s1 === 'left' || s1 === 'right';
    var h2 = s2 === 'left' || s2 === 'right';
    if (h1 && h2) return { x: 1, y: 0 };
    if (!h1 && !h2) return { x: 0, y: 1 };
    if (h1) return { x: 1, y: 0 };
    return { x: 0, y: 1 };
  }

  function precomputePorts(edgesList, nodeMap) {
    var state = Store.state;
    var es = edgesList || state.edges;
    var byId = nodeMap || new Map(state.nodes.map(function (n) { return [n.id, n]; }));
    var portMap = new Map();
    var resolvedSides = new Map();

    es.forEach(function (ed) {
      var a = byId.get(ed.from), b = byId.get(ed.to);
      if (!a || !b) return;
      var sides = autoSides(a, b);
      var s1 = (ed.fromSide && ed.fromSide !== 'auto') ? ed.fromSide : sides[0];
      var s2 = (ed.toSide && ed.toSide !== 'auto') ? ed.toSide : sides[1];
      resolvedSides.set(ed.id, [s1, s2]);
      var k1 = ed.from + '::' + s1;
      var k2 = ed.to + '::' + s2;
      if (!portMap.has(k1)) portMap.set(k1, []);
      if (!portMap.has(k2)) portMap.set(k2, []);
      portMap.get(k1).push({ ed: ed, end: 'from', other: b });
      portMap.get(k2).push({ ed: ed, end: 'to', other: a });
    });

    var portSlots = new Map();
    portMap.forEach(function (list, key) {
      if (list.length <= 1) return;
      var side = key.split('::')[1];
      var horiz = (side === 'top' || side === 'bottom');
      list.sort(function (u, v) {
        var cu = horiz ? (u.other.x + u.other.w / 2) : (u.other.y + u.other.h / 2);
        var cv = horiz ? (v.other.x + v.other.w / 2) : (v.other.y + v.other.h / 2);
        if (Math.abs(cu - cv) > 1) return cu - cv;
        return u.ed.id < v.ed.id ? -1 : 1;
      });
      list.forEach(function (item, idx) {
        portSlots.set(item.ed.id + '::' + (item.end === 'from' ? 'f' : 't'), { slot: idx, total: list.length });
      });
    });

    return { portSlots: portSlots, resolvedSides: resolvedSides };
  }

  function getEffectivePortSlots(ed, portData) {
    var splitEnabledGlobal = Store.state.splitPorts !== false;
    var mode = ed.portSplitMode || 'auto';
    var useSplit = mode === 'split' ? true : (mode === 'merge' ? false : splitEnabledGlobal);
    var slot1 = 0, total1 = 1, slot2 = 0, total2 = 1;
    if (useSplit && portData && portData.portSlots) {
      var pS1 = portData.portSlots.get(ed.id + '::f');
      var pS2 = portData.portSlots.get(ed.id + '::t');
      if (pS1) { slot1 = pS1.slot; total1 = pS1.total; }
      if (pS2) { slot2 = pS2.slot; total2 = pS2.total; }
    }
    return { slot1: slot1, total1: total1, slot2: slot2, total2: total2 };
  }

  function portPosWithSlot(n, side, slot, total) {
    var base = portPos(n, side);
    if (!total || total <= 1) return base;
    var span = ((side === 'top' || side === 'bottom') ? n.w : n.h) * 0.65;
    var step = Math.min(20, span / Math.max(1, total - 1));
    var offset = (slot - (total - 1) / 2) * step;
    if (side === 'top' || side === 'bottom') return { x: base.x + offset, y: base.y };
    return { x: base.x, y: base.y + offset };
  }

  function shiftPt(p, side, d) {
    if (side === 'top') return { x: p.x, y: p.y - d };
    if (side === 'right') return { x: p.x + d, y: p.y };
    if (side === 'bottom') return { x: p.x, y: p.y + d };
    return { x: p.x - d, y: p.y };
  }

  Fwrt.Shapes = {
    SHAPES: SHAPES, GROUPS: GROUPS, CAP_STYLES: CAP_STYLES,
    COLOR_PAIRS: COLOR_PAIRS, EDGE_COLORS: EDGE_COLORS, LABEL_COLORS: LABEL_COLORS,
    SIZE_PRESETS: SIZE_PRESETS, FONT_PRESETS: FONT_PRESETS,
    LABEL_FONT_PRESETS: LABEL_FONT_PRESETS, ICON_PRESETS: ICON_PRESETS, NUMBER_STYLES: NUMBER_STYLES,
    regularPolygon: regularPolygon, starPath: starPath, tagPath: tagPath,
    shapePaths: shapePaths, shapeInnerPad: shapeInnerPad, paletteIcon: paletteIcon,
    createMarkerCache: createMarkerCache, getMarker: getMarker, resetMarkerCache: resetMarkerCache,
    setMeasureFont: setMeasureFont, measureTextWidth: measureTextWidth,
    wrapText: wrapText, computeTextLayout: computeTextLayout,
    portPos: portPos, autoSides: autoSides, findNearestPort: findNearestPort,
    getParallelOffset: getParallelOffset, edgeOffsetAxis: edgeOffsetAxis,
    precomputePorts: precomputePorts, getEffectivePortSlots: getEffectivePortSlots,
    portPosWithSlot: portPosWithSlot, shiftPt: shiftPt
  };
})(window);
