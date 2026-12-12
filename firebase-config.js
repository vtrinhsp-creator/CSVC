/**
 * CẤU HÌNH 01 FIREBASE TỔNG — HỆ THỐNG QUẢN LÝ CSVC THPT (V4)
 * Đăng nhập Admin Tổng -> Quản lý Firebase & Đồng bộ -> bấm "Tải firebase-config.js (Đẩy Git)" rồi chép đè file này.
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
