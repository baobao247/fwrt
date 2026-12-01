/* ==================================================================
   FWRT v10.0 — BUILT-IN DIAGRAM TEMPLATES (12 TEMPLATES)
   Dual-mode Zero-Build IIFE namespace: window.Fwrt.Templates
================================================================== */
(function (global) {
  'use strict';

  var Fwrt = (global.Fwrt = global.Fwrt || {});
  var Store = Fwrt.Store;
  var Shapes = Fwrt.Shapes;

  var TEMPLATES = {
    flow:         { icon: '🌊', label: 'Quy trình cơ bản' },
    process:      { icon: '⚙️', label: 'Quy trình nghiệp vụ' },
    org:          { icon: '🏢', label: 'Sơ đồ tổ chức' },
    mindmap:      { icon: '🧠', label: 'Mind map' },
    swim:         { icon: '🏊', label: 'Swimlane' },
    decision:     { icon: '🔀', label: 'Cây quyết định' },
    lifecycle:    { icon: '🔄', label: 'Vòng đời' },
    kanban:       { icon: '📋', label: 'Kanban board' },
    timeline:     { icon: '📅', label: 'Timeline' },
    bpmn:         { icon: '📊', label: 'BPMN rút gọn' },
    auth:         { icon: '🔐', label: 'Xác thực & Đăng nhập (Auth)' },
    microservices:{ icon: '🧩', label: 'Kiến trúc Microservices' }
  };

  function applyTemplate(key) {
    var st = Store.state;
    var Canvas = Fwrt.Canvas;
    var promptPromise = st.nodes.length
      ? Store.showConfirm('Chèn mẫu sẽ thay thế toàn bộ nội dung trang hiện tại.', { title: 'Chèn mẫu', okText: 'Chèn mẫu' })
      : Promise.resolve(true);

    return promptPromise.then(function (ok) {
      if (!ok) return false;
      st.nodes = [];
      st.edges = [];
      st.groups = [];
      st.selected.nodes.clear();
      st.selected.edges.clear();

      var mkNode = function (type, x, y, text) {
        var base = Shapes.SHAPES[type] || Shapes.SHAPES.rect;
        var n = Canvas.addNode(type, x + base.w / 2, y + base.h / 2, text);
        n.x = x;
        n.y = y;
        return n;
      };
      var mkEdge = function (from, to, opts) {
        st.edges.push(Object.assign({
          id: Store.uid(), from: from.id, to: to.id,
          fromSide: 'auto', toSide: 'auto', label: '', color: '#7c869e',
          width: 2, arrowEnd: true, arrowStart: false,
          arrowStyle: 'solid', arrowStyleStart: 'solid',
          routing: 'orthogonal', cornerRadius: 12, lineStyle: 'solid',
          labelFontSize: 11.5, labelColor: '#475569',
          labelBold: false, labelItalic: false, labelBg: true,
          bendOffset: 0, labelT: 0.5, portSplitMode: 'auto'
        }, opts || {}));
      };

      if (key === 'auth') {
        var a = mkNode('oval', 240, 40, 'Người dùng truy cập');
        var b = mkNode('diamond', 250, 150, 'Đã có Token?');
        var c = mkNode('rect', 80, 280, 'Chuyển hướng Login');
        var d = mkNode('rect', 80, 390, 'Nhập Email & Mật khẩu');
        var e = mkNode('diamond', 90, 500, 'Thông tin đúng?');
        var f = mkNode('rect', 240, 620, 'Tạo JWT & Lưu Cookie');
        var g = mkNode('rect', 400, 280, 'Kiểm tra Token hết hạn');
        var h = mkNode('oval', 240, 740, 'Vào Dashboard thành công');
        mkEdge(a, b);
        mkEdge(b, g, { label: 'Có token', color: '#16a34a' });
        mkEdge(b, c, { label: 'Chưa có', color: '#dc2626' });
        mkEdge(c, d); mkEdge(d, e);
        mkEdge(e, f, { label: 'Đúng', color: '#16a34a' });
        mkEdge(e, d, { label: 'Sai (Thử lại)', color: '#dc2626', lineStyle: 'dashed' });
        mkEdge(g, h, { label: 'Còn hạn', color: '#16a34a' });
        mkEdge(g, c, { label: 'Hết hạn', color: '#dc2626' });
        mkEdge(f, h);
      } else if (key === 'microservices') {
        var cl = mkNode('oval', 300, 40, 'Web / Mobile Client');
        var gw = mkNode('hexagon', 310, 150, 'API Gateway\n(Rate Limit + JWT)');
        var authSvc = mkNode('rect_round', 60, 310, 'Auth Service');
        var orderSvc = mkNode('rect_round', 290, 310, 'Order Service');
        var paySvc = mkNode('rect_round', 520, 310, 'Payment Service');
        var dbAuth = mkNode('cylinder', 70, 450, 'Users DB');
        var mq = mkNode('stored_data', 300, 455, 'Event Bus / Queue');
        var dbPay = mkNode('cylinder', 530, 450, 'Ledger DB');
        mkEdge(cl, gw, { label: 'HTTPS' });
        mkEdge(gw, authSvc, { label: 'gRPC' });
        mkEdge(gw, orderSvc, { label: 'REST' });
        mkEdge(gw, paySvc, { label: 'Webhook' });
        mkEdge(authSvc, dbAuth, { routing: 'straight' });
        mkEdge(orderSvc, mq, { label: 'OrderCreated', color: '#0891b2' });
        mkEdge(mq, paySvc, { label: 'Async', lineStyle: 'dashed', color: '#9333ea' });
        mkEdge(paySvc, dbPay, { routing: 'straight' });
      } else if (key === 'flow') {
        var f1 = mkNode('oval', 200, 40, 'Bắt đầu');
        var f2 = mkNode('rect', 200, 140, 'Nhập dữ liệu');
        var f3 = mkNode('diamond', 210, 250, 'Hợp lệ?');
        var f4 = mkNode('rect', 200, 400, 'Xử lý');
        var f5 = mkNode('document', 200, 510, 'Xuất kết quả');
        var f6 = mkNode('oval', 200, 630, 'Kết thúc');
        var err = mkNode('rect', 440, 260, 'Báo lỗi');
        mkEdge(f1, f2); mkEdge(f2, f3);
        mkEdge(f3, f4, { label: 'Có', color: '#16a34a' });
        mkEdge(f3, err, { fromSide: 'right', toSide: 'left', label: 'Không', color: '#dc2626' });
        mkEdge(err, f2, { fromSide: 'left', toSide: 'right', color: '#dc2626', lineStyle: 'dashed' });
        mkEdge(f4, f5); mkEdge(f5, f6);
      } else if (key === 'process') {
        var s = mkNode('oval', 50, 60, 'Bắt đầu');
        var n1 = mkNode('rect', 50, 160, 'Tiếp nhận');
        var n2 = mkNode('diamond', 60, 270, 'Xét duyệt?');
        var n3 = mkNode('rect', 50, 410, 'Xử lý');
        var n4 = mkNode('rect', 50, 510, 'Kiểm tra');
        var n5 = mkNode('document', 50, 610, 'Lưu hồ sơ');
        var end = mkNode('oval', 50, 720, 'Kết thúc');
        var rej = mkNode('rect', 300, 300, 'Từ chối');
        mkEdge(s, n1); mkEdge(n1, n2);
        mkEdge(n2, n3, { label: 'Duyệt', color: '#16a34a' });
        mkEdge(n2, rej, { fromSide: 'right', toSide: 'left', label: 'Không', color: '#dc2626' });
        mkEdge(rej, n1, { fromSide: 'left', toSide: 'right', lineStyle: 'dashed', color: '#dc2626' });
        mkEdge(n3, n4); mkEdge(n4, n5); mkEdge(n5, end);
      } else if (key === 'org') {
        var ceo = mkNode('rect_round', 300, 30, 'Giám đốc');
        var cto = mkNode('rect_round', 100, 180, 'Kỹ thuật');
        var cfo = mkNode('rect_round', 300, 180, 'Tài chính');
        var cmo = mkNode('rect_round', 500, 180, 'Marketing');
        var e1 = mkNode('rect_round', 30, 330, 'Dev');
        var e2 = mkNode('rect_round', 200, 330, 'QA');
        var e3 = mkNode('rect_round', 380, 330, 'Kế toán');
        var e4 = mkNode('rect_round', 550, 330, 'Sales');
        mkEdge(ceo, cto); mkEdge(ceo, cfo); mkEdge(ceo, cmo);
        mkEdge(cto, e1); mkEdge(cto, e2); mkEdge(cfo, e3); mkEdge(cmo, e4);
      } else if (key === 'mindmap') {
        var center = mkNode('oval', 300, 280, 'Ý tưởng\nchính');
        center.fill = '#fce7f3'; center.stroke = '#db2777';
        [{ label: 'Ý 1', x: 60, y: 100 }, { label: 'Ý 2', x: 540, y: 100 }, { label: 'Ý 3', x: 60, y: 460 }, { label: 'Ý 4', x: 540, y: 460 }, { label: 'Ý 5', x: 300, y: 500 }]
          .forEach(function (b) {
            var n = mkNode('oval', b.x, b.y, b.label);
            mkEdge(center, n, { routing: 'curve' });
          });
      } else if (key === 'swim') {
        var lanes = ['Khách hàng', 'Hệ thống', 'Nhân viên'];
        var laneW = 240, laneH = 520;
        lanes.forEach(function (name, i) {
          var rect = mkNode('rect', i * laneW, 40, name);
          rect.w = laneW - 20; rect.h = laneH;
          rect.fill = 'transparent'; rect.stroke = '#94a3b8';
          rect.strokeWidth = 1.5; rect.fontSize = 16;
          rect.hAlign = 'center'; rect.vAlign = 'top';
          rect.locked = true;
        });
        var swA = mkNode('oval', 44, 96, 'Yêu cầu');
        var swB = mkNode('rect', 268, 96, 'Xử lý');
        var swC = mkNode('rect', 504, 96, 'Phê duyệt');
        var swD = mkNode('oval', 504, 420, 'Hoàn tất');
        var swE = mkNode('diamond', 274, 280, 'Duyệt?');
        mkEdge(swA, swB); mkEdge(swB, swC); mkEdge(swC, swD); mkEdge(swB, swE);
        mkEdge(swE, swC, { label: 'OK', color: '#16a34a' });
        mkEdge(swE, swB, { fromSide: 'left', toSide: 'left', label: 'Lỗi', color: '#dc2626', lineStyle: 'dashed' });
      } else if (key === 'decision') {
        var root = mkNode('diamond', 300, 40, 'Bắt đầu?');
        var d1 = mkNode('diamond', 100, 220, 'ĐK A?');
        var d2 = mkNode('diamond', 500, 220, 'ĐK B?');
        var r1 = mkNode('rect', 30, 400, 'Kết quả 1');
        var r2 = mkNode('rect', 200, 400, 'Kết quả 2');
        var r3 = mkNode('rect', 430, 400, 'Kết quả 3');
        var r4 = mkNode('rect', 600, 400, 'Kết quả 4');
        mkEdge(root, d1, { label: 'Có' });
        mkEdge(root, d2, { label: 'Không' });
        mkEdge(d1, r1); mkEdge(d1, r2); mkEdge(d2, r3); mkEdge(d2, r4);
      } else if (key === 'lifecycle') {
        var labels = ['Ý tưởng', 'Thiết kế', 'Xây dựng', 'Kiểm thử', 'Triển khai', 'Vận hành'];
        var colors = ['#dcfce7', '#dbeafe', '#fef3c7', '#fce7f3', '#f3e8ff', '#cffafe'];
        var strokes = ['#16a34a', '#2563eb', '#d97706', '#db2777', '#9333ea', '#0891b2'];
        var cx = 350, cy = 300, r = 200;
        var ring = [];
        for (var i = 0; i < 6; i++) {
          var ang = (i / 6) * Math.PI * 2 - Math.PI / 2;
          var rn = mkNode('oval', cx + Math.cos(ang) * r - 76, cy + Math.sin(ang) * r - 28, labels[i]);
          rn.fill = colors[i]; rn.stroke = strokes[i];
          ring.push(rn);
        }
        for (var j = 0; j < 6; j++) mkEdge(ring[j], ring[(j + 1) % 6], { color: '#94a3b8', routing: 'curve' });
      } else if (key === 'kanban') {
        var cols = ['Cần làm', 'Đang làm', 'Chờ duyệt', 'Hoàn thành'];
        var kColors = ['#fee2e2', '#fef3c7', '#dbeafe', '#dcfce7'];
        var kStrokes = ['#dc2626', '#d97706', '#2563eb', '#16a34a'];
        var colW = 200, colH = 500;
        cols.forEach(function (name, i) {
          var rect = mkNode('rect', 30 + i * (colW + 20), 30, name);
          rect.w = colW; rect.h = colH;
          rect.fill = kColors[i]; rect.stroke = kStrokes[i];
          rect.strokeWidth = 1.5; rect.fontSize = 15;
          rect.hAlign = 'center'; rect.vAlign = 'top';
          rect.locked = true;
        });
        for (var k = 0; k < 3; k++) {
          var card = mkNode('rect_round', 45 + k * (colW + 20), 95, 'Task ' + (k + 1));
          card.w = colW - 30; card.h = 60; card.fill = '#ffffff'; card.stroke = kStrokes[k];
        }
      } else if (key === 'timeline') {
        var events = [
          { label: 'Khởi đầu', color: '#dcfce7', stroke: '#16a34a' },
          { label: 'Sự kiện 1', color: '#dbeafe', stroke: '#2563eb' },
          { label: 'Sự kiện 2', color: '#fef3c7', stroke: '#d97706' },
          { label: 'Sự kiện 3', color: '#fce7f3', stroke: '#db2777' },
          { label: 'Kết thúc', color: '#fee2e2', stroke: '#dc2626' }
        ];
        var spanW = 140, gap = 40, startX = 40, midY = 250;
        var prev = [];
        events.forEach(function (ev, i) {
          var tn = mkNode(i === 0 || i === events.length - 1 ? 'oval' : 'rect', startX + i * (spanW + gap), midY, ev.label);
          tn.fill = ev.color; tn.stroke = ev.stroke;
          if (i > 0) mkEdge(prev[prev.length - 1], tn, { color: '#94a3b8' });
          prev.push(tn);
        });
      } else if (key === 'bpmn') {
        var bs = mkNode('circle', 60, 200, ''); bs.w = 50; bs.h = 50;
        var bt1 = mkNode('rect', 160, 180, 'Nhận yêu cầu');
        var bt2 = mkNode('rect', 380, 180, 'Phê duyệt');
        var bgw = mkNode('diamond', 600, 180, 'OK?');
        var bt3 = mkNode('rect', 800, 100, 'Chấp nhận');
        var bt4 = mkNode('rect', 800, 280, 'Từ chối');
        var be1 = mkNode('circle', 1000, 120, ''); be1.w = 50; be1.h = 50;
        var be2 = mkNode('circle', 1000, 300, ''); be2.w = 50; be2.h = 50;
        mkEdge(bs, bt1); mkEdge(bt1, bt2); mkEdge(bt2, bgw);
        mkEdge(bgw, bt3, { label: 'Có', color: '#16a34a' });
        mkEdge(bgw, bt4, { label: 'Không', color: '#dc2626' });
        mkEdge(bt3, be1); mkEdge(bt4, be2);
      } else {
        Store.toast('Mẫu không tồn tại', 'danger');
        return false;
      }

      Canvas.render();
      setTimeout(Canvas.fitView, 40);
      Store.pushHistory();
      Store.toast('Đã chèn mẫu · ' + (TEMPLATES[key] ? TEMPLATES[key].label : key), 'success');
      return true;
    });
  }

  Fwrt.Templates = {
    TEMPLATES: TEMPLATES,
    applyTemplate: applyTemplate
  };
})(window);
