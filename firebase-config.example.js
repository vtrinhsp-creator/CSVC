/**
 * FILE MẪU CẤU HÌNH FIREBASE TỔNG (AN TOÀN ĐỂ LƯU TRÊN GIT PUBLIC)
 * Sao chép file này thành `firebase-config.js` và điền thông số Firebase của bạn.
 */
window.MASTER_FIREBASE_CONFIG = {
    rootPath: "csvc_thpt_giavienb",
    autoSync: true,
    securityMode: "auth_rules",
    writeSecret: "GVB-2026-SEC89A",
    config: {
        apiKey: "YOUR_FIREBASE_API_KEY",
        authDomain: "YOUR_PROJECT_ID.firebaseapp.com",
        databaseURL: "https://YOUR_PROJECT_ID-default-rtdb.asia-southeast1.firebasedatabase.app",
        projectId: "YOUR_PROJECT_ID",
        storageBucket: "YOUR_PROJECT_ID.appspot.com",
        messagingSenderId: "YOUR_MESSAGING_SENDER_ID",
        appId: "YOUR_APP_ID"
    }
};
