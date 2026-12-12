# Hệ Thống Quản Lý Cơ Sở Vật Chất THPT — Bản V5 (Tách Biệt 2 Cổng Đăng Nhập • Chuẩn Hóa Nội Dung • Bảo Mật Sâu)

## 1. Kiến trúc 02 Cổng Đăng nhập tách biệt hoàn toàn
| Cổng truy cập | Đường dẫn trên Web/Git | Đối tượng sử dụng | Chức năng & Cơ chế bảo vệ |
| :--- | :--- | :--- | :--- |
| **Cổng Nhà trường** | `index.html` | Ban Giám hiệu (Admin nhà trường) & Giáo viên các trường | Chọn trường học, đăng nhập BGH/GV, tự đăng ký GV, xem Hướng dẫn GV. **Chặn tài khoản Admin Tổng** đăng nhập tại đây. |
| **Cổng Admin Tổng** | `admin.html` *(hoặc `#admin` ở bản 1 file)* | Duy nhất **Admin Tổng (Quản trị Hệ thống)** | Giao diện Đen – Hổ phách độc lập, không có đăng ký GV. **Chặn tài khoản BGH/GV** và ghi Nhật ký kiểm toán nếu truy cập sai cổng. |

## 2. Chuẩn hóa nội dung toàn hệ thống
- Chuẩn chính tả hành chính theo Nghị định 30/2020/NĐ-CP (`Quản lý`, `Đăng ký`, `Thanh lý`) và chuẩn Chương trình GDPT 2018 / Thông tư 39/2021/TT-BGDĐT (17 môn học/nhóm thiết bị, 62 hạng mục chuẩn).
- Chuẩn hóa phân cấp thuật ngữ: **Admin Tổng (Quản trị Hệ thống)** vs **Admin Nhà trường (Ban Giám hiệu)**; **Thiết bị dạy học tối thiểu thuộc tài sản công (TT39)** vs **Tài sản công ngoài Thông tư 39**.
- Chuẩn hóa toàn bộ tên tệp xuất Excel / Word / HTML và số quyết định tự động theo mã trường hiện hành (không còn gán cứng tên một trường khi nhân rộng đa trường).
- Chuẩn hóa toàn bộ nhãn mã hóa về đúng chuẩn **PBKDF2-SHA256 (3.000 vòng + Salt)**.

## 3. Triển khai GitHub Pages & Shortcut điện thoại (PWA)
1. Đẩy toàn bộ các tệp trong gói lên GitHub và bật **Settings → Pages → Branch: `main` / `/root`**.
2. Gửi đường dẫn `https://<user>.github.io/<repo>/` (`index.html`) cho các nhà trường; Admin Tổng truy cập riêng tại `https://<user>.github.io/<repo>/admin.html`.
3. Cả 2 cổng đều có sẵn manifest PWA riêng (`manifest.json` và `manifest-admin.json`) để ghim biểu tượng Shortcut 1 chạm ra màn hình chính điện thoại Android / iPhone.
