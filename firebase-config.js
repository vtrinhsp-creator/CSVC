/**
 * =====================================================================
 * CẤU HÌNH 01 FIREBASE TỔNG CHO TOÀN HỆ THỐNG QUẢN LÝ CSVC THPT
 * =====================================================================
 * HƯỚNG DẪN:
 * 1. Mở Firebase Console -> Project Settings -> Web App -> Sao chép các giá trị
 *    apiKey, authDomain, databaseURL, projectId, storageBucket, messagingSenderId, appId
 *    rồi điền vào mục `config` bên dưới.
 * 2. Hoặc mở web bằng Tài khoản Admin Tổng (0999999999 / admin2026) ->
 *    vào mục "Quản lý Firebase & Đồng bộ" -> dán mã -> bấm nút
 *    "Tải firebase-config.js (Đẩy Git)" rồi chép đè file này!
 * 3. Khi file này đã có thông số hợp lệ, TẤT CẢ các trường mở web trên GitHub Pages
 *    sẽ tự động đồng bộ ngầm về cùng 01 Firebase Tổng (BGH trường không thấy cấu hình).
 */
window.MASTER_FIREBASE_CONFIG = {
    rootPath: "csvc_thpt_giavienb",
    autoSync: true,
    securityMode: "auth_rules",
    writeSecret: "GVB-2026-SEC89A",
    config: {
        apiKey: "DAN_API_KEY_CUA_BAN_VAO_DAY",
        authDomain: "TEN_DU_AN.firebaseapp.com",
        databaseURL: "https://TEN_DU_AN-default-rtdb.asia-southeast1.firebasedatabase.app",
        projectId: "TEN_DU_AN",
        storageBucket: "TEN_DU_AN.appspot.com",
        messagingSenderId: "000000000000",
        appId: "1:000000000000:web:0000000000000000000000"
    }
};
