# Hệ Thống Quản Lý Cơ Sở Vật Chất THPT — Bản Phát Hành V4 (Tinh Gọn • PWA Shortcut ĐT • Bảo Mật Sâu)

## 1. Điểm nâng cấp bản V4
- **Xóa trùng lặp:** Loại bỏ hạng mục trùng `TS018` (`TT39-AMMT-001`), tinh gọn Sidebar Admin BGH & Header, chuẩn hóa nhãn 17 môn Thông tư 39/2021/TT-BGDĐT.
- **Tối ưu cho người phụ trách:** Bổ sung thanh *Tác vụ nhanh 1 chạm* ngay đầu Dashboard BGH và giữ đủ thông tin thiết yếu trên màn hình.
- **Xuất Shortcut ra màn hình điện thoại (PWA):** Đầy đủ `manifest.json`, `sw.js`, `icon-192.png`, `icon-512.png`, nút *Shortcut ĐT* hỗ trợ cài trực tiếp 1 chạm (Android) và hướng dẫn trực quan + QR mở nhanh (iOS Safari).
- **Bảo mật sâu dữ liệu:**
  - Xóa 100% mật khẩu văn bản thuần khỏi mã nguồn & gỡ bảng đăng nhập nhanh lộ mật khẩu.
  - Băm mật khẩu **PBKDF2-SHA256 (3.000 vòng + Salt riêng)** + so sánh hằng thời gian.
  - Mã hóa dữ liệu nhạy cảm trong `localStorage` kèm MAC chống giả mạo (`SECv1`).
  - Khóa tạm 5 phút sau 5 lần nhập sai mật khẩu (chống brute-force); tự khóa phiên sau 45 phút không thao tác.
  - Bắt buộc đăng nhập mới xem được dữ liệu trường; cô lập dữ liệu từng trường khi đồng bộ Firebase.
  - Nhật ký kiểm toán bảo mật + Đổi SĐT/Mật khẩu cho Admin Tổng.

## 2. Triển khai GitHub Pages
```bash
git init
git add .
git commit -m "Release v4: Tinh gon, PWA Shortcut DT va Bao mat sau"
git branch -M main
git remote add origin https://github.com/<tai-khoan>/<ten-repo>.git
git push -u origin main
```
