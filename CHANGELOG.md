# Changelog — Fwrt Diagram Studio

## [v10.0.0] — 2026 Modern Vector Studio Rebuild
### Sửa lỗi nghiêm trọng (Critical Fixes)
- **Bảo toàn dữ liệu 100%:** Lưu và khôi phục đầy đủ `groups`, `layers`, `watermark` qua tất cả luồng (`autoSave`, `autoSaveSync` trên `pagehide`/`beforeunload`, `duplicatePage`, `closeOtherPages`, `openJSON`, Backup).
- **Model-based Export (SVG/PNG/Print):** Xây dựng SVG xuất trực tiếp từ model thay vì clone DOM, khắc phục hoàn toàn việc mất node ngoài viewport culling, thiếu group frame, thiếu watermark hoặc dính pill Dark Mode lên nền trắng.
- **Sửa lỗi tương tác:** Bảng Layers không còn tự đóng khi click, `btnReplaceNext` thay chính xác 1 kết quả mỗi lần và hỗ trợ Undo chuẩn, sửa màu chữ nhãn `#ffffff`, kéo `labelT` trên đường cong, sửa mục `"undefined"` trên Context Menu, sửa `Ctrl+Shift+Tab`.
- **Bảo mật XSS:** Thay toàn bộ render Inspector, Search, Metrics và Backup sang DOM API (`createElement`/`textContent`), kiểm tra định dạng màu hợp lệ và giới hạn file nhập 10MB.

### Tính năng & Tối ưu mới
- **Tách kiến trúc 9 module gọn nhẹ** dưới namespace `window.Fwrt` chạy kép (`file:///` & GitHub Pages) với PWA `manifest.webmanifest` + `sw.js`.
- **120fps Transform-Only Pan/Zoom** và **Tìm kiếm nhị phân cỡ chữ** (`computeTextLayout`).
- **Inline On-Canvas Editing:** Double-click hoặc `F2` để sửa trực tiếp chữ trên hình/cạnh; `Ctrl+Click` lên cạnh để chèn bước mới.
- **Mermaid 2 chiều + Text-to-Flowchart:** Nhập ngược `.mmd` và chuyển dàn ý văn bản thành sơ đồ tự động.
- **Responsive Mobile/Tablet Drawers:** Giao diện Drawer mượt mà cho màn hình nhỏ dưới 1024px.
