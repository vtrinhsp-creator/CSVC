# Hệ Thống Quản Lý Cơ Sở Vật Chất THPT (Đa Trường • 01 Firebase Tổng)

Cấu trúc dự án đã được tách gọn file Firebase khỏi `index.html` để thuận tiện quản lý mã nguồn và triển khai lên **Git / GitHub Pages**.

## 1. Cấu trúc thư mục

| Tệp tin | Vai trò |
| :--- | :--- |
| `index.html` | Giao diện & toàn bộ nghiệp vụ quản lý CSVC (TT39, Tài sản công, QR, Bàn giao, Thanh lý, Báo cáo) — **đã tách sạch mã Firebase** |
| `firebase-config.js` | Chứa duy nhất thông số cấu hình **01 Firebase Tổng** (`window.MASTER_FIREBASE_CONFIG`) |
| `firebase-config.example.js` | File mẫu cấu hình rỗng dùng để đối chiếu / sao lưu trên Git |
| `firebase-sync.js` | Toàn bộ động cơ đồng bộ 2 chiều đa trường & màn hình Quản lý Firebase (**chỉ Admin Tổng được truy cập**) |
| `database.rules.json` | Mẫu Firebase Realtime Database Security Rules chuẩn |
| `.gitignore` | Quy tắc loại trừ tệp khi đẩy lên Git |

## 2. Cách cấu hình Firebase Tổng trước khi đẩy lên Git

1. **Cách nhanh (không cần gõ tay):**
   - Mở file `index.html` trên trình duyệt, đăng nhập bằng tài khoản **Admin Tổng** (`0999999999` / `admin2026`).
   - Vào mục **Quản lý Firebase & Đồng bộ** → dán đoạn mã `firebaseConfig` lấy từ Firebase Console → bấm **Lưu & Kết nối Firebase ngay** để kiểm tra kết nối thành công.
   - Bấm nút **Tải firebase-config.js (Đẩy Git)** rồi chép đè vào thư mục dự án này.
2. **Cách thủ công:**
   - Mở `firebase-config.js` bằng Notepad / VS Code và thay các dòng `DAN_API_KEY_CUA_BAN_VAO_DAY`, `TEN_DU_AN` bằng thông số thật từ Firebase Console.
3. **Bật bảo mật Firebase:**
   - Vào Firebase Console → **Realtime Database → Rules** → dán nội dung trong `database.rules.json` (và bật *Anonymous Sign-in* trong mục **Authentication → Sign-in method**).

## 3. Các lệnh đẩy lên GitHub

```bash
git init
git add .
git commit -m "Deploy He thong Quan ly CSVC THPT (tach module Firebase)"
git branch -M main
git remote add origin https://github.com/<ten-tai-khoan>/<ten-repo>.git
git push -u origin main
```

Sau khi đẩy lên GitHub: vào **Settings → Pages → Source: Deploy from a branch (`main` / `/root`) → Save**.

## 4. Lưu ý về bảo mật khi đẩy `firebase-config.js` lên Git

- Trong ứng dụng web chạy trực tiếp trên trình duyệt (GitHub Pages), `firebaseConfig` là mã định danh dự án phía client (không phải mật khẩu bí mật) — an toàn dữ liệu được bảo vệ bằng **Firebase Security Rules** (`database.rules.json`) và mã hóa mật khẩu người dùng **SHA-256 + Salt**.
- Nếu bạn muốn giữ repo Git công khai hoàn toàn không chứa `firebase-config.js`, hãy mở file `.gitignore` và bỏ dấu `#` trước dòng `firebase-config.js`. Khi đó trang web vẫn chạy bình thường, Admin Tổng chỉ cần dán cấu hình 1 lần trong mục **Quản lý Firebase & Đồng bộ** và gửi **Link BGH** cho các trường.
