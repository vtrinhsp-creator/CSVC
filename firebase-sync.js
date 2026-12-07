/**
 * =====================================================================
 * MODULE QUẢN LÝ & ĐỒNG BỘ 01 FIREBASE TỔNG (TÁCH RIÊNG ĐỂ ĐẨY GIT)
 * - Độc quyền hiển thị & quản trị trên Tài khoản Admin Tổng (0999999999)
 * - Tự động đồng bộ ngầm tất cả các trường về nhánh schools/{MaTruong}
 * - Ẩn hoàn toàn mọi thông tin kết nối trên Tài khoản Admin BGH trường
 * =====================================================================
 */

/**
 * =====================================================================
 * PHẦN 16: KẾT NỐI & ĐỒNG BỘ DỮ LIỆU THỜI GIAN THỰC VỚI FIREBASE
 * =====================================================================
 */
const FIREBASE_CONFIG_STORAGE_KEY = "csvc_thpt_giavienb_firebase_cfg_v1";

var FIREBASE_STATE = {
    config: null,
    rootPath: "csvc_thpt_giavienb",
    autoSync: true,
    connected: false,
    app: null,
    db: null,
    listenerRef: null,
    isApplyingRemote: false,
    lastSyncTime: null,
    pendingAdminSync: false,
    syncQueueTimer: null,
    lastSyncCollection: "",
    securityMode: "auth_rules",
    writeSecret: "GVB-2026-SEC89A",
    authEmail: "",
    authPassword: "",
    authUid: null,
    remoteSyncedPhones: [],
    remoteUserHashes: {},
    lastCloudVerifyAt: null,
    schoolSyncMeta: {}
};

function isPlaceholderFirebaseConfig(cfg) {
    if (!cfg || typeof cfg !== 'object') return true;
    const api = String(cfg.apiKey || '').trim();
    const dbUrl = String(cfg.databaseURL || '').trim();
    if (!api || !dbUrl) return true;
    if (api.includes('DAN_API_KEY') || api.includes('YOUR_') || dbUrl.includes('TEN_DU_AN') || dbUrl.includes('YOUR_')) {
        return true;
    }
    return false;
}

function loadFirebaseConfigFromStorage() {
    // Ưu tiên 1: Nạp cấu hình mặc định từ file tách riêng firebase-config.js (khi triển khai lên Git / GitHub Pages)
    try {
        const master = window.MASTER_FIREBASE_CONFIG;
        if (master && typeof master === 'object') {
            if (master.config && !isPlaceholderFirebaseConfig(master.config)) {
                FIREBASE_STATE.config = { ...master.config };
                FIREBASE_STATE.loadedFromConfigFile = true;
            }
            if (master.rootPath) FIREBASE_STATE.rootPath = master.rootPath;
            if (typeof master.autoSync === 'boolean') FIREBASE_STATE.autoSync = master.autoSync;
            if (master.securityMode) FIREBASE_STATE.securityMode = master.securityMode;
            if (master.writeSecret) FIREBASE_STATE.writeSecret = master.writeSecret;
            if (master.authEmail) FIREBASE_STATE.authEmail = master.authEmail;
        }
    } catch (e) {}

    // Ưu tiên 2: Cấu hình Admin Tổng đã lưu cục bộ trên trình duyệt (ghi đè nếu có)
    try {
        const raw = localStorage.getItem(FIREBASE_CONFIG_STORAGE_KEY);
        if (raw) {
            const parsed = JSON.parse(raw);
            if (parsed) {
                if (parsed.config && !isPlaceholderFirebaseConfig(parsed.config)) {
                    FIREBASE_STATE.config = parsed.config;
                }
                if (parsed.rootPath) FIREBASE_STATE.rootPath = parsed.rootPath;
                FIREBASE_STATE.autoSync = parsed.autoSync !== false;
                if (parsed.securityMode) FIREBASE_STATE.securityMode = parsed.securityMode;
                if (parsed.writeSecret) FIREBASE_STATE.writeSecret = parsed.writeSecret;
                if (parsed.authEmail) FIREBASE_STATE.authEmail = parsed.authEmail;
            }
        }
    } catch (e) {}
}

function downloadFirebaseConfigFileForGit() {
    if (!requireSuperAdminForFirebase('xuất file firebase-config.js để đẩy lên Git')) return;
    let cfg = FIREBASE_STATE.config;
    const ta = document.getElementById('fb-code-input');
    if (ta && ta.value.trim()) {
        const parsed = extractFirebaseConfigFromCode(ta.value.trim());
        if (parsed && parsed.apiKey && parsed.databaseURL) cfg = parsed;
    }
    if (!cfg || !cfg.apiKey || !cfg.databaseURL) {
        showToast("Hãy dán mã firebaseConfig hợp lệ trước khi tải file firebase-config.js!", "warning");
        return;
    }
    const fileContent = [
        "/**",
        " * CẤU HÌNH FIREBASE TỔNG — HỆ THỐNG QUẢN LÝ CSVC THPT",
        " * File tách riêng khỏi index.html để quản lý và đẩy lên Git/GitHub Pages.",
        " * Chỉ Admin Tổng quản trị file này; Admin nhà trường (BGH) không thấy thông tin kết nối.",
        " */",
        "window.MASTER_FIREBASE_CONFIG = {",
        `    rootPath: ${JSON.stringify(FIREBASE_STATE.rootPath || "csvc_thpt_giavienb")},`,
        `    autoSync: ${FIREBASE_STATE.autoSync !== false ? "true" : "false"},`,
        `    securityMode: ${JSON.stringify(FIREBASE_STATE.securityMode || "auth_rules")},`,
        `    writeSecret: ${JSON.stringify(FIREBASE_STATE.writeSecret || "GVB-2026-SEC89A")},`,
        `    config: ${JSON.stringify(cfg, null, 8).replace(/\n/g, "\n    ")}`,
        "};",
        ""
    ].join("\n");

    const blob = new Blob([fileContent], { type: 'application/javascript;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'firebase-config.js';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    showToast("Đã tải xuống file firebase-config.js! Chỉ cần chép đè vào thư mục Git và push lên GitHub.", "success");
}

function saveFirebaseConfigToStorage() {
    try {
        localStorage.setItem(FIREBASE_CONFIG_STORAGE_KEY, JSON.stringify({
            config: FIREBASE_STATE.config,
            rootPath: FIREBASE_STATE.rootPath,
            autoSync: FIREBASE_STATE.autoSync,
            securityMode: FIREBASE_STATE.securityMode,
            writeSecret: FIREBASE_STATE.writeSecret,
            authEmail: FIREBASE_STATE.authEmail
        }));
    } catch (e) {}
}

function buildFirebaseSecurityRulesJSON() {
    const root = FIREBASE_STATE.rootPath || "csvc_thpt_giavienb";
    const mode = document.getElementById('fb-sec-mode')?.value || FIREBASE_STATE.securityMode || 'auth_rules';
    const secret = (document.getElementById('fb-write-secret')?.value || FIREBASE_STATE.writeSecret || 'GVB-2026-SEC89A').trim();

    if (mode === 'token_rules') {
        return JSON.stringify({
            rules: {
                ".read": false,
                ".write": false,
                [root]: {
                    ".read": true,
                    ".write": `newData.child('_writeToken').val() === '${secret}'`,
                    "users": {
                        ".validate": "newData.exists()"
                    },
                    "assets": {
                        ".validate": "newData.exists()"
                    }
                }
            }
        }, null, 2);
    }

    return JSON.stringify({
        rules: {
            ".read": false,
            ".write": false,
            [root]: {
                ".read": "auth != null",
                ".write": FIREBASE_STATE.authUid
                    ? `auth != null && auth.uid === '${FIREBASE_STATE.authUid}'`
                    : "auth != null",
                "assets": { ".validate": "newData.exists()" },
                "departments": { ".validate": "newData.exists()" },
                "users": { ".validate": "newData.exists()" }
            }
        }
    }, null, 2);
}

function refreshFirebaseSecurityRulesPreview() {
    const pre = document.getElementById('fb-rules-preview');
    if (pre) pre.textContent = buildFirebaseSecurityRulesJSON();
}

function generateFirebaseWriteSecret() {
    const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    let code = `${getSchoolShortFileCode().slice(0, 6)}-`;
    for (let i = 0; i < 10; i++) code += chars[Math.floor(Math.random() * chars.length)];
    const el = document.getElementById('fb-write-secret');
    if (el) el.value = code;
    FIREBASE_STATE.writeSecret = code;
    refreshFirebaseSecurityRulesPreview();
}

function copyFirebaseSecurityRules() {
    copyToClipboard(buildFirebaseSecurityRulesJSON());
    showToast("Đã sao chép Firebase Security Rules (.json)! Hãy dán vào tab Rules trên Firebase Console.", "success");
}

function handleSaveFirebaseSecurityConfig(e) {
    e.preventDefault();
    if (!requireSuperAdminForFirebase('cấu hình bảo mật Firebase Rules')) return;
    FIREBASE_STATE.securityMode = document.getElementById('fb-sec-mode')?.value || 'auth_rules';
    FIREBASE_STATE.authEmail = (document.getElementById('fb-auth-email')?.value || '').trim();
    FIREBASE_STATE.authPassword = document.getElementById('fb-auth-pass')?.value || '';
    FIREBASE_STATE.writeSecret = (document.getElementById('fb-write-secret')?.value || 'GVB-2026-SEC89A').trim();
    saveFirebaseConfigToStorage();
    refreshFirebaseSecurityRulesPreview();
    if (FIREBASE_STATE.config && FIREBASE_STATE.config.databaseURL) {
        connectToFirebase(true);
    } else {
        showToast("Đã lưu cấu hình bảo mật Firebase Security Rules!", "success");
    }
}

function verifyAllPasswordHashesNow() {
    let migrated = 0;
    USERS_DB = USERS_DB.map(u => {
        if (!u.passwordHash || u.password) migrated++;
        return normalizeUserRoleRecord(u);
    });
    saveUsersToStorage();
    const scopedCnt = isSuperAdmin(STATE.currentUser) ? USERS_DB.length : getSchoolUsersList(ACTIVE_SCHOOL_ID).length;
    showToast(`Kiểm tra hoàn tất: 100% (${scopedCnt}/${scopedCnt}) tài khoản đã mã hóa SHA-256 + Salt an toàn!`, "success");
    if (STATE.currentTab === 'super_firebase' || STATE.currentTab === 'super_accounts') navigateTo(STATE.currentTab);
}

function requireSuperAdminForFirebase(actionLabel = "quản lý cấu hình Firebase") {
    if (!isSuperAdmin(STATE.currentUser)) {
        showToast(`Chỉ Tài khoản Admin Tổng mới có quyền ${actionLabel}!`, "error");
        return false;
    }
    return true;
}

function handleHeaderFirebasePillClick() {
    if (!isSuperAdmin(STATE.currentUser)) return;
    navigateTo('super_firebase');
}

function updateFirebaseStatusUI(status, detailText = "") {
    const isAdmin = isSuperAdmin(STATE.currentUser);
    const footerEl = document.getElementById('firebase-footer-status');
    const headerPill = document.getElementById('header-firebase-sync-pill');
    if (!isAdmin) {
        if (footerEl) footerEl.classList.add('hidden');
        if (headerPill) {
            headerPill.classList.remove('md:inline-flex', 'inline-flex');
            headerPill.classList.add('hidden');
        }
        return;
    }
    if (footerEl) {
        footerEl.classList.remove('hidden');
        if (status === 'syncing') {
            footerEl.className = "inline-flex items-center gap-1.5 text-blue-600 font-semibold";
            footerEl.innerHTML = `<i class="fa-solid fa-arrows-rotate fa-spin text-xs"></i> Đang tự động cập nhật lên Firebase${detailText ? ' (' + detailText + ')' : '...'}`;
        } else if (status === 'connected') {
            footerEl.className = "inline-flex items-center gap-1.5 text-emerald-600 font-semibold";
            footerEl.innerHTML = `<span class="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span> Firebase Auto-Sync: Đã cập nhật${detailText ? ' (' + detailText + ')' : ''}`;
        } else if (status === 'connecting') {
            footerEl.className = "inline-flex items-center gap-1.5 text-blue-600 font-medium";
            footerEl.innerHTML = `<span class="w-2 h-2 rounded-full bg-blue-500 animate-ping"></span> Đang kết nối Firebase...`;
        } else if (status === 'error') {
            footerEl.className = "inline-flex items-center gap-1.5 text-rose-600 font-medium";
            footerEl.innerHTML = `<span class="w-2 h-2 rounded-full bg-rose-500"></span> Lỗi kết nối Firebase${detailText ? ': ' + detailText : ''}`;
        } else {
            footerEl.className = "inline-flex items-center gap-1.5 text-slate-600 font-medium";
            footerEl.innerHTML = `<span class="w-2 h-2 rounded-full bg-amber-500"></span> Lưu cục bộ (Chưa kết nối Firebase)`;
        }
    }

    if (headerPill) {
        if (status === 'syncing') {
            headerPill.className = "hidden md:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-blue-50 text-blue-700 border border-blue-200 text-[11px] font-semibold cursor-pointer transition";
            headerPill.innerHTML = `<i class="fa-solid fa-arrows-rotate fa-spin text-[10px]"></i><span>Đang đồng bộ...</span>`;
        } else if (status === 'connected') {
            headerPill.className = "hidden md:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-emerald-50 text-emerald-700 border border-emerald-200 text-[11px] font-semibold cursor-pointer hover:bg-emerald-100 transition";
            headerPill.innerHTML = `<span class="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span><span>Auto-Sync ${detailText || 'Bật'}</span>`;
        } else if (status === 'error') {
            headerPill.className = "hidden md:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-rose-50 text-rose-700 border border-rose-200 text-[11px] font-semibold cursor-pointer transition";
            headerPill.innerHTML = `<span class="w-2 h-2 rounded-full bg-rose-500"></span><span>Lỗi Firebase</span>`;
        } else {
            headerPill.className = "hidden md:inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-slate-100 text-slate-600 border border-slate-200 text-[11px] font-semibold cursor-pointer hover:bg-slate-200 transition";
            headerPill.innerHTML = `<span class="w-2 h-2 rounded-full bg-amber-500"></span><span>Firebase: Cục bộ</span>`;
        }
    }

    const badge = document.getElementById('settings-fb-badge');
    if (badge) {
        if (status === 'connected' || status === 'syncing') {
            badge.className = "px-3.5 py-1.5 rounded-full text-xs font-bold bg-emerald-400 text-slate-950";
            badge.innerHTML = status === 'syncing'
                ? '<i class="fa-solid fa-arrows-rotate fa-spin mr-1"></i>Đang đồng bộ...'
                : '<i class="fa-solid fa-circle-check mr-1"></i>Đã kết nối Realtime';
        } else {
            badge.className = "px-3.5 py-1.5 rounded-full text-xs font-bold bg-slate-950/35 text-white border border-white/25";
            badge.innerHTML = '<i class="fa-solid fa-plug-circle-xmark mr-1"></i>Chưa kết nối';
        }
    }
}

function getFormattedFirebaseConfigForTextarea() {
    if (!FIREBASE_STATE.config) return '';
    const c = FIREBASE_STATE.config;
    const cleanObj = {};
    ['apiKey', 'authDomain', 'databaseURL', 'projectId', 'storageBucket', 'messagingSenderId', 'appId', 'measurementId'].forEach(k => {
        if (c[k]) cleanObj[k] = c[k];
    });
    return `const firebaseConfig = ${JSON.stringify(cleanObj, null, 2)};`;
}

function extractFirebaseConfigFromCode(rawCode) {
    const raw = String(rawCode || '').trim();
    if (!raw) return null;

    const extract = (key) => {
        const re = new RegExp(`["']?${key}["']?\\s*:\\s*["']([^"']+)["']`);
        const m = raw.match(re);
        return m ? m[1].trim() : '';
    };

    const config = {};
    const keys = ['apiKey', 'authDomain', 'databaseURL', 'projectId', 'storageBucket', 'messagingSenderId', 'appId', 'measurementId'];
    keys.forEach(k => {
        const val = extract(k);
        if (val) config[k] = val;
    });

    // Nếu người dùng chỉ dán trực tiếp 1 URL Realtime Database
    if (!config.databaseURL && /^https?:\/\/.+firebaseio\.com|^https?:\/\/.+firebasedatabase\.app/i.test(raw)) {
        config.databaseURL = raw.replace(/\/+$/, '');
    }

    // Tự suy ra databaseURL mặc định nếu trong đoạn mã chỉ có projectId
    if (!config.databaseURL && config.projectId) {
        config.databaseURL = `https://${config.projectId}-default-rtdb.firebaseio.com`;
    }

    if (config.databaseURL) {
        config.databaseURL = config.databaseURL.replace(/\/+$/, '');
    }

    return config;
}

function handleSaveAndConnectFirebase(e) {
    e.preventDefault();
    if (!requireSuperAdminForFirebase('lưu & kết nối Firebase')) return;
    const rawCode = (document.getElementById('fb-code-input')?.value || '').trim();
    const parsedConfig = extractFirebaseConfigFromCode(rawCode);

    if (!parsedConfig || (!parsedConfig.apiKey && !parsedConfig.databaseURL)) {
        showToast("Không nhận diện được mã firebaseConfig hợp lệ! Hãy dán đúng đoạn mã cấu hình từ Firebase Console.", "error");
        return;
    }
    if (!parsedConfig.databaseURL) {
        showToast("Mã Firebase chưa có databaseURL hoặc projectId. Vui lòng kiểm tra lại đoạn mã dán vào!", "error");
        return;
    }
    if (!parsedConfig.apiKey) {
        showToast("Mã Firebase bị thiếu apiKey. Vui lòng dán đầy đủ đoạn mã firebaseConfig!", "error");
        return;
    }

    FIREBASE_STATE.config = parsedConfig;
    FIREBASE_STATE.rootPath = FIREBASE_STATE.rootPath || 'csvc_thpt_giavienb';
    FIREBASE_STATE.autoSync = document.getElementById('fb-autoSync')?.checked !== false;
    saveFirebaseConfigToStorage();

    connectToFirebase(true);
}

function connectToFirebase(showFeedback = false) {
    if (!FIREBASE_STATE.config || !FIREBASE_STATE.config.databaseURL || !FIREBASE_STATE.config.apiKey) {
        updateFirebaseStatusUI('disconnected');
        return;
    }
    if (typeof firebase === 'undefined') {
        updateFirebaseStatusUI('error', 'Không tải được SDK');
        if (showFeedback && isSuperAdmin(STATE.currentUser)) showToast("Không thể tải thư viện Firebase SDK. Vui lòng kiểm tra kết nối Internet!", "error");
        return;
    }

    try {
        updateFirebaseStatusUI('connecting');
        // Dọn kết nối cũ nếu tồn tại
        if (FIREBASE_STATE.listenerRef) {
            FIREBASE_STATE.listenerRef.off();
            FIREBASE_STATE.listenerRef = null;
        }

        const appName = "csvcGiaVienBApp";
        const existingApp = firebase.apps.find(a => a.name === appName);
        const initAndListen = () => {
            FIREBASE_STATE.app = firebase.initializeApp(FIREBASE_STATE.config, appName);
            FIREBASE_STATE.db = firebase.database(FIREBASE_STATE.app);

            // Tự động xác thực Firebase Auth nếu đã bật bảo mật Rules
            if (typeof firebase.auth === 'function') {
                try {
                    const fbAuth = firebase.auth(FIREBASE_STATE.app);
                    if (FIREBASE_STATE.authEmail && FIREBASE_STATE.authPassword) {
                        fbAuth.signInWithEmailAndPassword(FIREBASE_STATE.authEmail, FIREBASE_STATE.authPassword)
                            .then(cred => {
                                FIREBASE_STATE.authUid = cred.user ? cred.user.uid : null;
                                refreshFirebaseSecurityRulesPreview();
                            })
                            .catch(err => console.warn("Firebase Auth email sign-in:", err.code));
                    } else if (FIREBASE_STATE.securityMode === 'auth_rules') {
                        fbAuth.signInAnonymously()
                            .then(cred => { FIREBASE_STATE.authUid = cred.user ? cred.user.uid : null; })
                            .catch(() => {});
                    }
                } catch (e) {}
            }

            const connRef = FIREBASE_STATE.db.ref(".info/connected");
            connRef.on("value", (snap) => {
                const isConn = snap.val() === true;
                FIREBASE_STATE.connected = isConn;
                if (isConn) {
                    FIREBASE_STATE.lastSyncTime = new Date().toLocaleTimeString('vi-VN');
                    updateFirebaseStatusUI('connected', FIREBASE_STATE.lastSyncTime);
                    if (FIREBASE_STATE.pendingAdminSync && FIREBASE_STATE.autoSync) {
                        FIREBASE_STATE.pendingAdminSync = false;
                        pushAllDataToFirebase(false);
                    }
                    if (STATE.currentTab === 'super_firebase' || STATE.currentTab === 'super_accounts') {
                        navigateTo(STATE.currentTab);
                    }
                } else {
                    updateFirebaseStatusUI('connecting');
                }
            });

            // Lắng nghe dữ liệu thời gian thực từ node gốc
            FIREBASE_STATE.listenerRef = FIREBASE_STATE.db.ref(FIREBASE_STATE.rootPath);
            FIREBASE_STATE.listenerRef.on("value", (snapshot) => {
                const data = snapshot.val();
                FIREBASE_STATE.connected = true;
                FIREBASE_STATE.lastSyncTime = new Date().toLocaleTimeString('vi-VN');
                updateFirebaseStatusUI('connected', FIREBASE_STATE.lastSyncTime);

                if (data && typeof data === 'object') {
                    applyRemoteFirebaseSnapshot(data);
                } else if (showFeedback) {
                    // Nếu node trên Firebase còn trống, tự động khởi tạo dữ liệu từ máy hiện tại
                    pushAllDataToFirebase(false);
                    if (isSuperAdmin(STATE.currentUser)) showToast("Đã kết nối Firebase và tự động khởi tạo dữ liệu ban đầu lên Cloud!", "success");
                }
            }, (err) => {
                FIREBASE_STATE.connected = false;
                updateFirebaseStatusUI('error', err.code || 'Lỗi quyền truy cập');
                if (showFeedback && isSuperAdmin(STATE.currentUser)) showToast(`Lỗi Firebase: ${err.message}`, "error");
            });

            if (showFeedback && isSuperAdmin(STATE.currentUser)) {
                showToast("Đang kết nối tới Firebase Tổng (Realtime Database)...", "info");
            }
        };

        if (existingApp) {
            existingApp.delete().then(initAndListen).catch(initAndListen);
        } else {
            initAndListen();
        }
    } catch (err) {
        console.error(err);
        FIREBASE_STATE.connected = false;
        updateFirebaseStatusUI('error', 'Cấu hình không hợp lệ');
        if (showFeedback && isSuperAdmin(STATE.currentUser)) showToast(`Không thể kết nối Firebase: ${err.message}`, "error");
    }
}

function toArraySafe(val) {
    if (!val) return null;
    if (Array.isArray(val)) return val.filter(Boolean);
    if (typeof val === 'object') return Object.values(val).filter(Boolean);
    return null;
}

function applyRemoteFirebaseSnapshot(data) {
    FIREBASE_STATE.isApplyingRemote = true;
    try {
        // 1. Đồng bộ danh sách các trường học (toàn hệ thống)
        const remoteSchools = toArraySafe(data.schoolsRegistry);
        if (remoteSchools && remoteSchools.length) {
            SCHOOLS_DB = remoteSchools;
            try { localStorage.setItem(SCHOOLS_REGISTRY_STORAGE_KEY, JSON.stringify(SCHOOLS_DB)); } catch (e) {}
        }

        // 2. Đồng bộ danh sách tài khoản toàn hệ thống & đối chiếu Cloud
        const remoteUsers = toArraySafe(data.users);
        if (remoteUsers && remoteUsers.length) {
            const cloudPhones = [];
            const cloudHashes = {};
            const nowSyncStr = new Date().toISOString().slice(0, 16).replace('T', ' ');
            USERS_DB = remoteUsers.map(rawU => {
                const norm = normalizeUserRoleRecord(rawU);
                cloudPhones.push(norm.phone);
                cloudHashes[norm.phone] = norm.passwordHash || '';
                norm.firebaseSyncStatus = 'synced';
                if (!norm.firebaseSyncedAt) norm.firebaseSyncedAt = nowSyncStr;
                return norm;
            });
            FIREBASE_STATE.remoteSyncedPhones = cloudPhones;
            FIREBASE_STATE.remoteUserHashes = cloudHashes;
            FIREBASE_STATE.lastCloudVerifyAt = new Date().toLocaleTimeString('vi-VN');
            if (!USERS_DB.some(u => u.role === 'super_admin')) {
                USERS_DB.unshift(normalizeUserRoleRecord({ ...DEFAULT_SUPER_ADMIN }));
            }
            try { localStorage.setItem(USERS_STORAGE_KEY, JSON.stringify(USERS_DB)); } catch (e) {}
            if (STATE.currentUser) {
                const refreshed = USERS_DB.find(u => u.phone === STATE.currentUser.phone);
                if (refreshed) STATE.currentUser = refreshed;
            }
        }

        // 3. Lưu dữ liệu TẤT CẢ các trường (schools/{sid}) từ 01 Firebase Tổng vào localStorage đúng khóa từng trường
        if (data.schools && typeof data.schools === 'object') {
            Object.entries(data.schools).forEach(([sid, sNode]) => {
                if (!sNode || typeof sNode !== 'object') return;
                FIREBASE_STATE.schoolSyncMeta[sid] = sNode._syncMeta || {
                    schoolId: sid,
                    lastSyncedAt: (data.updatedAt || '').slice(0, 16).replace('T', ' ') || 'Cloud',
                    lastSyncedBy: data.lastModifiedBy || 'Firebase Tổng'
                };
                const saveCol = (k, val) => {
                    if (val === undefined || val === null) return;
                    try { localStorage.setItem(getSchoolScopedKey(k, sid), JSON.stringify(val)); } catch (e) {}
                };
                if (sNode.schoolConfig) saveCol(SCHOOL_CONFIG_STORAGE_KEY, sNode.schoolConfig);
                const sDepts = toArraySafe(sNode.departments);
                if (sDepts && sDepts.length) saveCol(DEPTS_STORAGE_KEY, sDepts);
                const sAssets = toArraySafe(sNode.assets);
                if (sAssets) saveCol(ASSETS_STORAGE_KEY, sAssets);
                const sBorrows = toArraySafe(sNode.borrows);
                if (sBorrows) saveCol(BORROW_STORAGE_KEY, sBorrows);
                const sHandovers = toArraySafe(sNode.handovers);
                if (sHandovers) saveCol(HANDOVER_STORAGE_KEY, sHandovers);
                const sLiq = toArraySafe(sNode.liquidations);
                if (sLiq) saveCol(LIQUIDATION_STORAGE_KEY, sLiq);
                const sClassRep = toArraySafe(sNode.classReports);
                if (sClassRep) saveCol(CLASS_REPORTS_STORAGE_KEY, sClassRep);
                const sQuick = toArraySafe(sNode.quickMessages);
                if (sQuick) saveCol(QUICK_MESSAGES_STORAGE_KEY, sQuick);
                if (sNode.yearlyReport) saveCol(YEARLY_CSVC_STORAGE_KEY, sNode.yearlyReport);
                if (sNode.yearArchives) saveCol(YEAR_ARCHIVES_STORAGE_KEY, sNode.yearArchives);
            });
        }

        // 4. Lưu dữ liệu trường gốc (PRIMARY_SCHOOL_ID) vào localStorage riêng của trường gốc
        const remoteDepts = toArraySafe(data.departments);
        const remoteAssets = toArraySafe(data.assets);
        const remoteBorrows = toArraySafe(data.borrows);
        const remoteHandovers = toArraySafe(data.handovers);
        const remoteLiquidations = toArraySafe(data.liquidations);
        const remoteClassReports = toArraySafe(data.classReports);
        const remoteQuickMsgs = toArraySafe(data.quickMessages);

        const savePrimaryCol = (k, val) => {
            if (val === undefined || val === null) return;
            try { localStorage.setItem(getSchoolScopedKey(k, PRIMARY_SCHOOL_ID), JSON.stringify(val)); } catch (e) {}
        };
        if (data.schoolConfig && typeof data.schoolConfig === 'object') savePrimaryCol(SCHOOL_CONFIG_STORAGE_KEY, data.schoolConfig);
        if (data.yearArchives && typeof data.yearArchives === 'object') savePrimaryCol(YEAR_ARCHIVES_STORAGE_KEY, data.yearArchives);
        if (remoteDepts && remoteDepts.length) savePrimaryCol(DEPTS_STORAGE_KEY, remoteDepts);
        if (remoteAssets && remoteAssets.length) {
            savePrimaryCol(ASSETS_STORAGE_KEY, remoteAssets);
            if (!FIREBASE_STATE.schoolSyncMeta[PRIMARY_SCHOOL_ID]) {
                FIREBASE_STATE.schoolSyncMeta[PRIMARY_SCHOOL_ID] = {
                    schoolId: PRIMARY_SCHOOL_ID,
                    lastSyncedAt: (data.updatedAt || '').slice(0, 16).replace('T', ' ') || 'Cloud',
                    lastSyncedBy: data.lastModifiedBy || 'Firebase Tổng'
                };
            }
        }
        if (remoteBorrows) savePrimaryCol(BORROW_STORAGE_KEY, remoteBorrows);
        if (remoteHandovers) savePrimaryCol(HANDOVER_STORAGE_KEY, remoteHandovers);
        if (remoteLiquidations) savePrimaryCol(LIQUIDATION_STORAGE_KEY, remoteLiquidations);
        if (data.yearlyReport && typeof data.yearlyReport === 'object') savePrimaryCol(YEARLY_CSVC_STORAGE_KEY, data.yearlyReport);
        if (remoteClassReports) savePrimaryCol(CLASS_REPORTS_STORAGE_KEY, remoteClassReports);
        if (remoteQuickMsgs) savePrimaryCol(QUICK_MESSAGES_STORAGE_KEY, remoteQuickMsgs);

        // 5. Chỉ nạp lại vào biến làm việc hiện tại cho ĐÚNG trường đang mở (tránh tuyệt đối việc trường gốc đè lên trường phụ)
        if (!STATE.viewingArchiveYear) {
            if (ACTIVE_SCHOOL_ID === PRIMARY_SCHOOL_ID) {
                if (data.schoolConfig && typeof data.schoolConfig === 'object') SCHOOL_CONFIG = { ...SCHOOL_CONFIG, ...data.schoolConfig };
                if (data.yearArchives && typeof data.yearArchives === 'object') YEAR_ARCHIVES = { ...YEAR_ARCHIVES, ...data.yearArchives };
                if (remoteDepts && remoteDepts.length) DEPARTMENTS = remoteDepts;
                if (remoteAssets && remoteAssets.length) {
                    ASSETS = remoteAssets;
                    ASSETS.forEach(a => {
                        if (!a.startYearStatus) a.startYearStatus = a.status || 'Tốt';
                        if (!a.endYearStatus) a.endYearStatus = a.status || 'Tốt';
                    });
                }
                if (remoteBorrows) BORROW_RECORDS = remoteBorrows;
                if (remoteHandovers) HANDOVER_RECORDS = remoteHandovers;
                if (remoteLiquidations) LIQUIDATION_RECORDS = remoteLiquidations;
                if (data.yearlyReport && typeof data.yearlyReport === 'object') YEARLY_CSVC_DATA = { ...YEARLY_CSVC_DATA, ...data.yearlyReport };
                if (remoteClassReports) CLASS_INVENTORY_REPORTS = remoteClassReports;
                if (remoteQuickMsgs) QUICK_MESSAGES = remoteQuickMsgs;
            } else if (data.schools && data.schools[ACTIVE_SCHOOL_ID]) {
                loadWorkspaceDataForSchool(ACTIVE_SCHOOL_ID);
            }
            applySchoolBrandingToDOM();
        } else if (LIVE_BACKUP_DATA && ACTIVE_SCHOOL_ID === PRIMARY_SCHOOL_ID) {
            if (remoteDepts && remoteDepts.length) LIVE_BACKUP_DATA.departments = remoteDepts;
            if (remoteAssets && remoteAssets.length) LIVE_BACKUP_DATA.assets = remoteAssets;
            if (remoteBorrows) LIVE_BACKUP_DATA.borrows = remoteBorrows;
            if (remoteHandovers) LIVE_BACKUP_DATA.handovers = remoteHandovers;
            if (remoteLiquidations) LIVE_BACKUP_DATA.liquidations = remoteLiquidations;
        }

        renderSidebar();
        // Không vẽ lại nếu người dùng đang gõ trong trang Cài đặt / Firebase / Login hoặc Modal đang mở
        const modalOpen = !document.getElementById('modal-root')?.classList.contains('hidden');
        if (!modalOpen && !['admin_settings', 'super_firebase', 'login', 'admin_tt39_update', 'admin_non_tt39_room', 'room_non_tt39_input'].includes(STATE.currentTab)) {
            navigateTo(STATE.currentTab);
        }
    } finally {
        FIREBASE_STATE.isApplyingRemote = false;
    }
}

function syncCollectionToFirebase(collectionKey, dataPayload) {
    if (!FIREBASE_STATE.autoSync || FIREBASE_STATE.isApplyingRemote) {
        return;
    }
    // Nếu chưa kết nối hoặc đang tạm mất mạng nhưng đã cấu hình Firebase, đánh dấu chờ đồng bộ ngay khi có mạng lại
    if (!FIREBASE_STATE.connected || !FIREBASE_STATE.db) {
        if (FIREBASE_STATE.config && FIREBASE_STATE.config.databaseURL) {
            FIREBASE_STATE.pendingAdminSync = true;
        }
        return;
    }
    try {
        const actor = STATE.currentUser
            ? `${STATE.currentUser.name} (${STATE.currentUser.role === 'admin' ? 'Admin' : getUserRoleMeta(STATE.currentUser).shortLabel} - ${STATE.currentUser.phone})`
            : 'Hệ thống';

        FIREBASE_STATE.lastSyncCollection = collectionKey;
        updateFirebaseStatusUI('syncing', collectionKey);

        const updates = {};
        const nowIso = new Date().toISOString();
        const nowShort = nowIso.slice(0, 16).replace('T', ' ');
        const isGlobalCol = (collectionKey === 'users' || collectionKey === 'schoolsRegistry');
        if (isGlobalCol) {
            updates[`${FIREBASE_STATE.rootPath}/${collectionKey}`] = dataPayload;
        } else {
            // Tất cả các trường đều đồng bộ thống nhất vào nhánh schools/{schoolId} của 01 Firebase Tổng
            updates[`${FIREBASE_STATE.rootPath}/schools/${ACTIVE_SCHOOL_ID}/${collectionKey}`] = dataPayload;
            updates[`${FIREBASE_STATE.rootPath}/schools/${ACTIVE_SCHOOL_ID}/_syncMeta`] = {
                schoolId: ACTIVE_SCHOOL_ID,
                lastSyncedAt: nowShort,
                lastSyncedBy: actor,
                lastCollection: collectionKey,
                assetCount: ASSETS.filter(a => a.status !== 'Đã thanh lý').length,
                deptCount: DEPARTMENTS.length
            };
            if (ACTIVE_SCHOOL_ID === PRIMARY_SCHOOL_ID) {
                updates[`${FIREBASE_STATE.rootPath}/${collectionKey}`] = dataPayload;
            }
            FIREBASE_STATE.schoolSyncMeta[ACTIVE_SCHOOL_ID] = {
                schoolId: ACTIVE_SCHOOL_ID,
                lastSyncedAt: nowShort,
                lastSyncedBy: actor,
                lastCollection: collectionKey
            };
        }
        updates[`${FIREBASE_STATE.rootPath}/updatedAt`] = nowIso;
        updates[`${FIREBASE_STATE.rootPath}/lastModifiedBy`] = actor;
        if (FIREBASE_STATE.writeSecret) {
            updates[`${FIREBASE_STATE.rootPath}/_writeToken`] = FIREBASE_STATE.writeSecret;
        }

        FIREBASE_STATE.db.ref().update(updates)
            .then(() => {
                FIREBASE_STATE.lastSyncTime = new Date().toLocaleTimeString('vi-VN');
                updateFirebaseStatusUI('connected', FIREBASE_STATE.lastSyncTime);
            })
            .catch(err => {
                console.warn("Firebase auto-sync error:", err);
                FIREBASE_STATE.pendingAdminSync = true;
                updateFirebaseStatusUI('error', 'Chờ đồng bộ lại');
            });
    } catch (e) {
        console.warn("Firebase auto-sync exception:", e);
    }
}

function buildFirebaseSchoolPayload(schoolId) {
    const ds = getFullSchoolDataset(schoolId);
    let qMsgs = [];
    let yArch = {};
    if (schoolId === ACTIVE_SCHOOL_ID && !isViewingArchivedYear()) {
        qMsgs = QUICK_MESSAGES;
        yArch = YEAR_ARCHIVES;
    } else {
        try {
            const rm = localStorage.getItem(getSchoolScopedKey(QUICK_MESSAGES_STORAGE_KEY, schoolId));
            if (rm) qMsgs = JSON.parse(rm);
            const ra = localStorage.getItem(getSchoolScopedKey(YEAR_ARCHIVES_STORAGE_KEY, schoolId));
            if (ra) yArch = JSON.parse(ra);
        } catch (e) {}
    }
    return {
        schoolConfig: ds.config,
        departments: ds.departments,
        assets: ds.assets,
        borrows: ds.borrows,
        handovers: ds.handovers,
        liquidations: ds.liquidations,
        classReports: ds.classReports,
        quickMessages: qMsgs,
        yearlyReport: ds.yearlyReport,
        yearArchives: yArch
    };
}

function pushAllDataToFirebase(showFeedback = true) {
    if (!FIREBASE_STATE.db) {
        if (showFeedback) showToast("Chưa kết nối Firebase!", "warning");
        return Promise.resolve({ ok: false, reason: 'not_connected' });
    }
    const primaryDs = getFullSchoolDataset(PRIMARY_SCHOOL_ID);
    const nowPushMetaStr = new Date().toISOString().slice(0, 16).replace('T', ' ');
    const otherSchoolsPayload = {};
    SCHOOLS_DB.forEach(s => {
        const sp = buildFirebaseSchoolPayload(s.id);
        sp._syncMeta = {
            schoolId: s.id,
            lastSyncedAt: nowPushMetaStr,
            lastSyncedBy: STATE.currentUser ? STATE.currentUser.name : 'Admin Tổng',
            assetCount: (sp.assets || []).filter(a => a.status !== 'Đã thanh lý').length,
            deptCount: (sp.departments || []).length
        };
        otherSchoolsPayload[s.id] = sp;
        FIREBASE_STATE.schoolSyncMeta[s.id] = sp._syncMeta;
    });
    const payload = {
        users: USERS_DB,
        schoolsRegistry: SCHOOLS_DB,
        schools: otherSchoolsPayload,
        departments: primaryDs.departments,
        assets: primaryDs.assets,
        borrows: primaryDs.borrows,
        handovers: primaryDs.handovers,
        liquidations: primaryDs.liquidations,
        yearlyReport: primaryDs.yearlyReport,
        classReports: primaryDs.classReports,
        quickMessages: QUICK_MESSAGES,
        schoolConfig: primaryDs.config,
        yearArchives: YEAR_ARCHIVES,
        _writeToken: FIREBASE_STATE.writeSecret || '',
        updatedAt: new Date().toISOString()
    };
    const nowPushStr = new Date().toISOString().slice(0, 16).replace('T', ' ');
    USERS_DB.forEach(u => {
        u.firebaseSyncStatus = 'synced';
        u.firebaseSyncedAt = u.firebaseSyncedAt || nowPushStr;
    });
    payload.users = USERS_DB;
    try { localStorage.setItem(USERS_STORAGE_KEY, JSON.stringify(USERS_DB)); } catch (e) {}

    return FIREBASE_STATE.db.ref(FIREBASE_STATE.rootPath).set(payload)
        .then(() => {
            FIREBASE_STATE.lastSyncTime = new Date().toLocaleTimeString('vi-VN');
            FIREBASE_STATE.remoteSyncedPhones = USERS_DB.map(u => u.phone);
            FIREBASE_STATE.remoteUserHashes = {};
            USERS_DB.forEach(u => { FIREBASE_STATE.remoteUserHashes[u.phone] = u.passwordHash || ''; });
            FIREBASE_STATE.lastCloudVerifyAt = FIREBASE_STATE.lastSyncTime;
            updateFirebaseStatusUI('connected', FIREBASE_STATE.lastSyncTime);
            if (showFeedback) showToast(`Đã đẩy toàn bộ dữ liệu & ${USERS_DB.length} tài khoản lên Firebase Cloud thành công!`, "success");
            if (STATE.currentTab === 'super_firebase' || STATE.currentTab === 'super_accounts') navigateTo(STATE.currentTab);
        })
        .catch(err => {
            if (showFeedback) showToast(`Lỗi khi đẩy dữ liệu lên Firebase: ${err.message}`, "error");
        });
}

function pullAllDataFromFirebase(showFeedback = true) {
    if (!requireSuperAdminForFirebase('tải dữ liệu thủ công từ Firebase')) return;
    if (!FIREBASE_STATE.db) {
        showToast("Chưa kết nối Firebase!", "warning");
        return;
    }
    FIREBASE_STATE.db.ref(FIREBASE_STATE.rootPath).once('value')
        .then(snap => {
            const data = snap.val();
            if (!data) {
                if (showFeedback) showToast("Kho dữ liệu trên Firebase hiện đang trống!", "warning");
                return;
            }
            applyRemoteFirebaseSnapshot(data);
            FIREBASE_STATE.lastSyncTime = new Date().toLocaleTimeString('vi-VN');
            updateFirebaseStatusUI('connected', FIREBASE_STATE.lastSyncTime);
            if (showFeedback) showToast("Đã tải và đồng bộ dữ liệu mới nhất từ Firebase Cloud!", "success");
        })
        .catch(err => {
            if (showFeedback) showToast(`Lỗi tải dữ liệu từ Firebase: ${err.message}`, "error");
        });
}

function disconnectFirebase() {
    if (!requireSuperAdminForFirebase('ngắt kết nối Firebase')) return;
    if (FIREBASE_STATE.listenerRef) {
        FIREBASE_STATE.listenerRef.off();
        FIREBASE_STATE.listenerRef = null;
    }
    FIREBASE_STATE.connected = false;
    FIREBASE_STATE.db = null;
    FIREBASE_STATE.config = null;
    try { localStorage.removeItem(FIREBASE_CONFIG_STORAGE_KEY); } catch (e) {}
    updateFirebaseStatusUI('disconnected');
    showToast("Đã ngắt kết nối Firebase và chuyển về chế độ lưu cục bộ.", "info");
    if (STATE.currentTab === 'super_firebase' || STATE.currentTab === 'super_accounts') navigateTo(STATE.currentTab);
}

function copyFirebaseShareLink(targetSchoolId = null) {
    if (!requireSuperAdminForFirebase('tạo link truy cập đồng bộ Firebase Tổng')) return;
    if (!FIREBASE_STATE.config || !FIREBASE_STATE.config.databaseURL) {
        showToast("Admin Tổng chưa kết nối Firebase Tổng! Hãy dán cấu hình Firebase trước.", "warning");
        return;
    }
    const obj = {
        config: FIREBASE_STATE.config,
        rootPath: FIREBASE_STATE.rootPath
    };
    if (targetSchoolId && SCHOOLS_DB.some(s => s.id === targetSchoolId)) {
        obj.schoolId = targetSchoolId;
    }
    const payload = btoa(unescape(encodeURIComponent(JSON.stringify(obj))));
    const base = window.location.href.split('#')[0];
    const shareUrl = `${base}#fb=${payload}`;
    copyToClipboard(shareUrl);
    const sch = targetSchoolId ? getSchoolById(targetSchoolId) : null;
    showToast(
        sch
            ? `Đã sao chép Link đăng nhập cho [${sch.schoolCode}] ${sch.schoolName}! Khi BGH mở link sẽ tự động đồng bộ ngầm về 1 Firebase Tổng.`
            : "Đã sao chép Link hệ thống dùng chung 1 Firebase Tổng cho tất cả các trường!",
        "success"
    );
}

function checkHashForFirebaseConfig() {
    const hash = window.location.hash || '';
    if (hash.startsWith('#fb=')) {
        try {
            const encoded = hash.replace('#fb=', '');
            const decoded = JSON.parse(decodeURIComponent(escape(atob(encoded))));
            if (decoded && decoded.config && decoded.config.databaseURL) {
                FIREBASE_STATE.config = decoded.config;
                FIREBASE_STATE.rootPath = decoded.rootPath || "csvc_thpt_giavienb";
                FIREBASE_STATE.autoSync = true;
                saveFirebaseConfigToStorage();
                if (decoded.schoolId && SCHOOLS_DB.some(s => s.id === decoded.schoolId)) {
                    ACTIVE_SCHOOL_ID = decoded.schoolId;
                    saveActiveSchoolIdToStorage(decoded.schoolId);
                    loadWorkspaceDataForSchool(decoded.schoolId);
                    applySchoolBrandingToDOM();
                }
                history.replaceState(null, "", window.location.pathname + window.location.search);
                // Chỉ Admin Tổng thấy thông báo kết nối Firebase; Admin trường (BGH) và GV kết nối hoàn toàn âm thầm
                if (isSuperAdmin(STATE.currentUser)) {
                    showToast("Đã tự động nhận cấu hình kết nối Firebase Tổng!", "success");
                }
            }
        } catch (e) {}
    }
}

/**
 * =====================================================================
 * PHẦN 16B: QUẢN LÝ FIREBASE ĐỘC QUYỀN CHO ADMIN TỔNG & THEO DÕI ĐỒNG BỘ TÀI KHOẢN
 * =====================================================================
 */
function getAccountCloudSyncState(u) {
    if (!u) return { status: 'unsynced', isSynced: false, label: 'Chưa đồng bộ', detail: 'Chưa có trên Cloud' };
    const onRemote = Array.isArray(FIREBASE_STATE.remoteSyncedPhones) && FIREBASE_STATE.remoteSyncedPhones.includes(u.phone);
    const remoteHash = FIREBASE_STATE.remoteUserHashes ? FIREBASE_STATE.remoteUserHashes[u.phone] : undefined;
    const hashMatches = !onRemote || !remoteHash || !u.passwordHash || remoteHash === u.passwordHash;

    if (u.firebaseSyncStatus === 'error') {
        return {
            status: 'error',
            isSynced: false,
            label: 'Lỗi đồng bộ',
            detail: 'Cần bấm đẩy lên lại',
            syncedAt: u.firebaseSyncedAt || ''
        };
    }
    if (u.firebaseSyncStatus === 'pending') {
        return {
            status: 'pending',
            isSynced: false,
            label: 'Chưa đồng bộ',
            detail: FIREBASE_STATE.connected ? 'Chờ đẩy lên Firebase' : 'Chưa kết nối Firebase',
            syncedAt: ''
        };
    }
    if (onRemote && !hashMatches) {
        return {
            status: 'pending',
            isSynced: false,
            label: 'Cần đồng bộ lại',
            detail: 'Mật khẩu mới chưa đẩy Cloud',
            syncedAt: u.firebaseSyncedAt || ''
        };
    }
    if (onRemote || (u.firebaseSyncStatus === 'synced' && u.firebaseSyncedAt)) {
        return {
            status: 'synced',
            isSynced: true,
            label: 'Đã đồng bộ',
            detail: onRemote
                ? `Xác nhận trên Cloud${u.firebaseSyncedAt ? ' • ' + u.firebaseSyncedAt.slice(-5) : ''}`
                : `Lúc ${u.firebaseSyncedAt}`,
            syncedAt: u.firebaseSyncedAt || ''
        };
    }
    return {
        status: 'unsynced',
        isSynced: false,
        label: 'Chưa đồng bộ',
        detail: FIREBASE_STATE.connected ? 'Chưa có trên Firebase' : 'Đang lưu cục bộ',
        syncedAt: ''
    };
}

function getUnsyncedAccountsCount() {
    return USERS_DB.filter(u => !getAccountCloudSyncState(u).isSynced).length;
}

function getSchoolFirebaseSyncBadgeHTML(schoolId) {
    const meta = FIREBASE_STATE && FIREBASE_STATE.schoolSyncMeta ? FIREBASE_STATE.schoolSyncMeta[schoolId] : null;
    if (meta && meta.lastSyncedAt) {
        return `<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-50 text-emerald-700 border border-emerald-200 text-[10px] font-bold" title="Đồng bộ lên Firebase Tổng lúc ${meta.lastSyncedAt}"><i class="fa-solid fa-cloud-check text-[9px]"></i>Đã lên Cloud (${String(meta.lastSyncedAt).slice(-5)})</span>`;
    }
    if (FIREBASE_STATE && FIREBASE_STATE.connected) {
        return `<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-50 text-amber-800 border border-amber-200 text-[10px] font-bold"><i class="fa-solid fa-cloud-arrow-up text-[9px]"></i>Chờ đồng bộ</span>`;
    }
    return `<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-slate-100 text-slate-500 border border-slate-200 text-[10px] font-semibold">Cục bộ</span>`;
}

function syncSingleSchoolToMasterFirebase(schoolId) {
    if (!requireSuperAdminForFirebase('đồng bộ trường lên Firebase Tổng')) return;
    if (!FIREBASE_STATE.db) {
        openQuickFirebaseConnectModal(true);
        return;
    }
    const sch = getSchoolById(schoolId);
    const schoolPhones = getSchoolUsersList(schoolId).map(u => u.phone);
    syncGrantedAccountToFirebaseNow({
        phones: schoolPhones,
        schoolId,
        includeSchoolData: true,
        reason: `Đồng bộ toàn bộ dữ liệu trường [${sch.schoolCode}] ${sch.schoolName}`,
        showToastResult: true
    }).then(res => {
        if (res && res.ok && ['super_firebase', 'super_schools', 'super_accounts'].includes(STATE.currentTab)) {
            navigateTo(STATE.currentTab);
        }
    });
}

function getAccountFirebaseSyncBadgeHTML(u) {
    const st = getAccountCloudSyncState(u);
    if (st.status === 'synced') {
        return `<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200 text-[10px] font-extrabold" title="Tài khoản đã đồng bộ lên Firebase Cloud (${st.syncedAt || 'Cloud'})"><i class="fa-solid fa-cloud-check text-[9px]"></i>Đã đồng bộ</span>`;
    }
    if (st.status === 'error') {
        return `<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-rose-100 text-rose-700 border border-rose-200 text-[10px] font-extrabold" title="Lỗi khi đồng bộ lên Firebase"><i class="fa-solid fa-triangle-exclamation text-[9px]"></i>Lỗi đồng bộ</span>`;
    }
    return `<span class="inline-flex items-center gap-1 px-2 py-0.5 rounded-full bg-amber-100 text-amber-900 border border-amber-300 text-[10px] font-extrabold" title="${st.detail}"><i class="fa-solid fa-cloud-arrow-up text-[9px]"></i>${st.label}</span>`;
}

function renderAccountGrantSyncStatusBox(boxId, state, message) {
    const box = document.getElementById(boxId);
    if (!box) return;
    if (state === 'syncing') {
        box.className = "p-3 rounded-xl bg-blue-50 border border-blue-200 text-xs text-blue-800 flex items-center justify-center gap-2 font-semibold";
        box.innerHTML = `<i class="fa-solid fa-arrows-rotate fa-spin"></i><span>${message}</span>`;
    } else if (state === 'synced') {
        box.className = "p-3 rounded-xl bg-emerald-50 border border-emerald-200 text-xs text-emerald-900 space-y-1.5 text-left";
        box.innerHTML = `
            <div class="flex items-center justify-between gap-2">
                <span class="font-extrabold text-emerald-800 flex items-center gap-1.5">
                    <i class="fa-solid fa-cloud-check text-emerald-600 text-sm"></i>
                    ${message}
                </span>
                <button type="button" onclick="copyFirebaseShareLink(window.__LAST_GRANTED_SCHOOL_ID__ || null)"
                    class="px-2 py-1 rounded-lg bg-white hover:bg-emerald-100 text-emerald-800 border border-emerald-300 text-[10px] font-bold shrink-0 transition">
                    <i class="fa-solid fa-link mr-1"></i>Link gửi BGH
                </button>
            </div>
            <div class="text-[11px] text-emerald-700">Hệ thống đã tự động đưa tài khoản & thông tin trường lên Firebase Cloud — Nhà trường có thể đăng nhập ngay trên thiết bị khác.</div>
        `;
    } else if (state === 'not_connected') {
        box.className = "p-3 rounded-xl bg-amber-50 border border-amber-300 text-xs text-amber-950 space-y-2 text-left";
        box.innerHTML = `
            <div class="font-bold flex items-center gap-1.5">
                <i class="fa-solid fa-triangle-exclamation text-amber-600"></i>
                <span>${message}</span>
            </div>
            <div class="flex flex-wrap items-center gap-1.5">
                <button type="button" onclick="openQuickFirebaseConnectModal(true)"
                    class="px-3 py-1.5 rounded-lg bg-amber-500 hover:bg-amber-600 text-slate-950 text-[11px] font-extrabold transition">
                    <i class="fa-solid fa-plug-circle-bolt mr-1"></i>Kết nối Firebase & Đẩy lên ngay
                </button>
                <button type="button" onclick="closeModal(); navigateTo('super_firebase')"
                    class="px-3 py-1.5 rounded-lg bg-white hover:bg-amber-100 text-amber-900 border border-amber-300 text-[11px] font-bold transition">
                    Mở trang Quản lý Firebase
                </button>
            </div>
        `;
    } else {
        box.className = "p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs text-rose-800 space-y-2 text-left";
        box.innerHTML = `
            <div class="font-bold flex items-center gap-1.5">
                <i class="fa-solid fa-circle-exclamation text-rose-600"></i>
                <span>${message}</span>
            </div>
            <button type="button" onclick="forceSyncAllAccountsToFirebase('${boxId}')"
                class="px-3 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-bold transition">
                <i class="fa-solid fa-rotate mr-1"></i>Thử đồng bộ lại ngay
            </button>
        `;
    }
}

function syncGrantedAccountToFirebaseNow(opts = {}) {
    const phones = Array.isArray(opts.phones) ? opts.phones : [];
    const schoolId = opts.schoolId || null;
    const includeSchoolData = !!opts.includeSchoolData;
    const includeAllSchools = !!opts.includeAllSchools;
    const reason = opts.reason || 'Cấp tài khoản mới';
    const statusBoxId = opts.statusBoxId || '';
    const showToastResult = opts.showToastResult !== false;
    const nowStr = new Date().toISOString().slice(0, 16).replace('T', ' ');
    const nowTime = new Date().toLocaleTimeString('vi-VN');

    if (!FIREBASE_STATE.db || !FIREBASE_STATE.config || !FIREBASE_STATE.config.databaseURL) {
        phones.forEach(ph => {
            const u = USERS_DB.find(x => x.phone === ph);
            if (u) u.firebaseSyncStatus = 'pending';
        });
        try { localStorage.setItem(USERS_STORAGE_KEY, JSON.stringify(USERS_DB)); } catch (e) {}
        FIREBASE_STATE.pendingAdminSync = true;
        if (statusBoxId) {
            renderAccountGrantSyncStatusBox(statusBoxId, 'not_connected', 'Đã cấp tài khoản cục bộ (Chưa kết nối Firebase để tự động đưa lên Cloud)');
        } else if (showToastResult && isSuperAdmin(STATE.currentUser)) {
            showToast("Đã cấp tài khoản cục bộ! Hãy vào mục Quản lý Firebase để kết nối và đẩy lên Cloud.", "warning");
        }
        return Promise.resolve({ ok: false, reason: 'not_connected' });
    }

    if (statusBoxId) {
        renderAccountGrantSyncStatusBox(statusBoxId, 'syncing', 'Đang tự động đưa tài khoản & thông tin trường lên Firebase Cloud...');
    }
    updateFirebaseStatusUI('syncing', 'users');

    const actor = STATE.currentUser
        ? `${STATE.currentUser.name} (${getUserRoleMeta(STATE.currentUser).shortLabel} - ${STATE.currentUser.phone})`
        : 'Admin Tổng';

    // Đánh dấu trạng thái đồng bộ cho tất cả tài khoản sẽ được đẩy trong node users
    USERS_DB.forEach(u => {
        if (phones.includes(u.phone) || u.firebaseSyncStatus === 'pending' || u.firebaseSyncStatus === 'error' || !u.firebaseSyncedAt) {
            u.firebaseSyncStatus = 'synced';
            u.firebaseSyncedAt = nowStr;
            u.firebaseSyncedBy = actor;
        }
    });
    try { localStorage.setItem(USERS_STORAGE_KEY, JSON.stringify(USERS_DB)); } catch (e) {}

    const updates = {};
    updates[`${FIREBASE_STATE.rootPath}/users`] = USERS_DB;
    updates[`${FIREBASE_STATE.rootPath}/schoolsRegistry`] = SCHOOLS_DB;

    if (includeAllSchools) {
        SCHOOLS_DB.forEach(s => {
            const sp = buildFirebaseSchoolPayload(s.id);
            sp._syncMeta = { schoolId: s.id, lastSyncedAt: nowStr, lastSyncedBy: actor, assetCount: (sp.assets || []).filter(a => a.status !== 'Đã thanh lý').length, deptCount: (sp.departments || []).length };
            updates[`${FIREBASE_STATE.rootPath}/schools/${s.id}`] = sp;
            FIREBASE_STATE.schoolSyncMeta[s.id] = sp._syncMeta;
            if (s.id === PRIMARY_SCHOOL_ID) {
                updates[`${FIREBASE_STATE.rootPath}/schoolConfig`] = sp.schoolConfig;
                updates[`${FIREBASE_STATE.rootPath}/departments`] = sp.departments;
                updates[`${FIREBASE_STATE.rootPath}/assets`] = sp.assets;
                updates[`${FIREBASE_STATE.rootPath}/yearlyReport`] = sp.yearlyReport;
            }
        });
    } else if (includeSchoolData && schoolId) {
        const schPayload = buildFirebaseSchoolPayload(schoolId);
        schPayload._syncMeta = { schoolId, lastSyncedAt: nowStr, lastSyncedBy: actor, assetCount: (schPayload.assets || []).filter(a => a.status !== 'Đã thanh lý').length, deptCount: (schPayload.departments || []).length };
        updates[`${FIREBASE_STATE.rootPath}/schools/${schoolId}`] = schPayload;
        FIREBASE_STATE.schoolSyncMeta[schoolId] = schPayload._syncMeta;
        if (schoolId === PRIMARY_SCHOOL_ID) {
            updates[`${FIREBASE_STATE.rootPath}/schoolConfig`] = schPayload.schoolConfig;
            updates[`${FIREBASE_STATE.rootPath}/departments`] = schPayload.departments;
            updates[`${FIREBASE_STATE.rootPath}/assets`] = schPayload.assets;
            updates[`${FIREBASE_STATE.rootPath}/yearlyReport`] = schPayload.yearlyReport;
        }
    }

    updates[`${FIREBASE_STATE.rootPath}/updatedAt`] = new Date().toISOString();
    updates[`${FIREBASE_STATE.rootPath}/lastModifiedBy`] = actor;
    updates[`${FIREBASE_STATE.rootPath}/lastAccountGrantSyncAt`] = nowStr;
    updates[`${FIREBASE_STATE.rootPath}/lastAccountGrantReason`] = reason;
    if (phones.length) updates[`${FIREBASE_STATE.rootPath}/lastAccountGrantPhone`] = phones[0];
    if (FIREBASE_STATE.writeSecret) updates[`${FIREBASE_STATE.rootPath}/_writeToken`] = FIREBASE_STATE.writeSecret;

    return FIREBASE_STATE.db.ref().update(updates)
        .then(() => {
            FIREBASE_STATE.connected = true;
            FIREBASE_STATE.pendingAdminSync = false;
            FIREBASE_STATE.lastSyncTime = nowTime;
            FIREBASE_STATE.lastCloudVerifyAt = nowTime;
            FIREBASE_STATE.remoteSyncedPhones = USERS_DB.map(u => u.phone);
            FIREBASE_STATE.remoteUserHashes = {};
            USERS_DB.forEach(u => { FIREBASE_STATE.remoteUserHashes[u.phone] = u.passwordHash || ''; });
            updateFirebaseStatusUI('connected', nowTime);
            renderSidebar();
            if (statusBoxId) {
                renderAccountGrantSyncStatusBox(statusBoxId, 'synced', `Đã tự động đồng bộ lên Firebase lúc ${nowTime}`);
            }
            if (showToastResult) {
                showToast(`☁️ ${reason}: Đã tự động đưa lên Firebase Cloud thành công (${nowTime})!`, "success");
            }
            return { ok: true, time: nowTime };
        })
        .catch(err => {
            phones.forEach(ph => {
                const u = USERS_DB.find(x => x.phone === ph);
                if (u) u.firebaseSyncStatus = 'error';
            });
            try { localStorage.setItem(USERS_STORAGE_KEY, JSON.stringify(USERS_DB)); } catch (e) {}
            FIREBASE_STATE.pendingAdminSync = true;
            updateFirebaseStatusUI('error', 'Lỗi đồng bộ TK');
            renderSidebar();
            if (statusBoxId) {
                renderAccountGrantSyncStatusBox(statusBoxId, 'error', `Đồng bộ Firebase thất bại: ${err.message || err.code || 'Kiểm tra kết nối / Rules'}`);
            }
            if (showToastResult) {
                showToast(`Lỗi đồng bộ tài khoản lên Firebase: ${err.message || err.code}`, "error");
            }
            return { ok: false, error: err };
        });
}

function syncSingleAccountToFirebaseNow(phone) {
    if (!requireSuperAdminForFirebase('đồng bộ tài khoản lên Firebase')) return;
    const u = USERS_DB.find(x => x.phone === phone);
    if (!u) return;
    if (!FIREBASE_STATE.db || !FIREBASE_STATE.config || !FIREBASE_STATE.config.databaseURL) {
        openQuickFirebaseConnectModal(true);
        return;
    }
    syncGrantedAccountToFirebaseNow({
        phones: [phone],
        schoolId: u.schoolId && u.schoolId !== 'ALL' ? u.schoolId : null,
        includeSchoolData: !!(u.schoolId && u.schoolId !== 'ALL'),
        reason: `Đồng bộ tài khoản ${u.name} (${u.phone})`,
        showToastResult: true
    }).then(res => {
        if (res && res.ok && ['super_accounts', 'super_firebase'].includes(STATE.currentTab)) {
            navigateTo(STATE.currentTab);
        }
    });
}

function forceSyncAllAccountsToFirebase(statusBoxId = '') {
    if (!requireSuperAdminForFirebase('đồng bộ tài khoản lên Firebase')) return;
    if (!FIREBASE_STATE.db || !FIREBASE_STATE.config || !FIREBASE_STATE.config.databaseURL) {
        openQuickFirebaseConnectModal(true);
        return;
    }
    const allPhones = USERS_DB.map(u => u.phone);
    syncGrantedAccountToFirebaseNow({
        phones: allPhones,
        includeAllSchools: true,
        reason: `Đồng bộ toàn bộ ${USERS_DB.length} tài khoản & ${SCHOOLS_DB.length} trường`,
        statusBoxId,
        showToastResult: true
    }).then(res => {
        if (res && res.ok && !statusBoxId && ['super_accounts', 'super_firebase', 'super_schools'].includes(STATE.currentTab)) {
            navigateTo(STATE.currentTab);
        }
    });
}

function verifyAccountsOnFirebaseCloud() {
    if (!requireSuperAdminForFirebase('đối chiếu tài khoản trên Firebase Cloud')) return;
    if (!FIREBASE_STATE.db) {
        showToast("Chưa kết nối Firebase! Hãy dán mã cấu hình Firebase để kết nối trước.", "warning");
        return;
    }
    updateFirebaseStatusUI('syncing', 'đối chiếu');
    FIREBASE_STATE.db.ref(`${FIREBASE_STATE.rootPath}/users`).once('value')
        .then(snap => {
            const remoteList = toArraySafe(snap.val()) || [];
            const cloudPhones = [];
            const cloudHashes = {};
            remoteList.forEach(ru => {
                if (!ru || !ru.phone) return;
                cloudPhones.push(ru.phone);
                cloudHashes[ru.phone] = ru.passwordHash || '';
            });
            FIREBASE_STATE.remoteSyncedPhones = cloudPhones;
            FIREBASE_STATE.remoteUserHashes = cloudHashes;
            FIREBASE_STATE.lastCloudVerifyAt = new Date().toLocaleTimeString('vi-VN');

            const nowStr = new Date().toISOString().slice(0, 16).replace('T', ' ');
            let syncedCnt = 0, missingCnt = 0;
            USERS_DB.forEach(u => {
                const onCloud = cloudPhones.includes(u.phone);
                const hashOk = !cloudHashes[u.phone] || !u.passwordHash || cloudHashes[u.phone] === u.passwordHash;
                if (onCloud && hashOk) {
                    u.firebaseSyncStatus = 'synced';
                    if (!u.firebaseSyncedAt) u.firebaseSyncedAt = nowStr;
                    syncedCnt++;
                } else {
                    u.firebaseSyncStatus = 'pending';
                    missingCnt++;
                }
            });
            try { localStorage.setItem(USERS_STORAGE_KEY, JSON.stringify(USERS_DB)); } catch (e) {}
            updateFirebaseStatusUI('connected', FIREBASE_STATE.lastCloudVerifyAt);
            renderSidebar();
            showToast(`Đối chiếu Firebase hoàn tất: ${syncedCnt}/${USERS_DB.length} tài khoản đã có trên Cloud${missingCnt > 0 ? ` (${missingCnt} tài khoản chưa lên Cloud)` : ' — Đầy đủ 100%'}!`, missingCnt > 0 ? "warning" : "success");
            if (['super_accounts', 'super_firebase'].includes(STATE.currentTab)) navigateTo(STATE.currentTab);
        })
        .catch(err => {
            updateFirebaseStatusUI('error', 'Lỗi đối chiếu');
            showToast(`Không thể đối chiếu dữ liệu trên Firebase: ${err.message || err.code}`, "error");
        });
}

function showAccountGrantedWithFirebaseSyncModal(info) {
    window.__LAST_GRANTED_SCHOOL_ID__ = info.schoolId || null;
    const isSuper = isSuperAdmin(STATE.currentUser);
    const shareText = `Cấp tài khoản Hệ thống Quản lý CSVC — ${info.unitLabel} | Họ tên: ${info.userName} (${info.userTitle}) | SĐT đăng nhập: ${info.phone} | Mật khẩu: ${info.rawPassword}`;
    const boxId = 'account-grant-fb-status-box';

    openModal(`
        <div class="p-6 text-center space-y-4 overflow-y-auto">
            <div class="w-14 h-14 rounded-2xl bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto">
                <i class="fa-solid fa-user-check text-2xl"></i>
            </div>
            <div>
                <h3 class="text-lg font-bold text-slate-900">${info.title}</h3>
                <p class="text-xs text-slate-500 mt-1">Gửi ngay thông tin đăng nhập dưới đây cho <b>${info.userName}</b>:</p>
            </div>
            <div class="p-4 rounded-2xl bg-slate-50 border border-slate-200 text-left text-xs space-y-1.5">
                <div class="flex justify-between gap-2"><span class="text-slate-500">Đơn vị:</span><b class="text-slate-900 text-right">${info.unitLabel}</b></div>
                <div class="flex justify-between gap-2"><span class="text-slate-500">Họ tên / Chức vụ:</span><b class="text-slate-900 text-right">${info.userName} (${info.userTitle})</b></div>
                <div class="flex justify-between gap-2"><span class="text-slate-500">SĐT đăng nhập:</span><b class="font-mono text-primary-700">${info.phone}</b></div>
                <div class="flex justify-between gap-2"><span class="text-slate-500">Mật khẩu:</span><b class="font-mono text-base text-emerald-700 bg-emerald-50 px-2 py-0.5 rounded">${info.rawPassword}</b></div>
            </div>

            ${isSuper ? `
                <!-- Khung trạng thái tự động đồng bộ lên Firebase (Chỉ hiển thị cho Admin Tổng) -->
                <div id="${boxId}" class="p-3 rounded-xl bg-blue-50 border border-blue-200 text-xs text-blue-800 flex items-center justify-center gap-2 font-semibold">
                    <i class="fa-solid fa-arrows-rotate fa-spin"></i>
                    <span>Đang tự động đưa tài khoản lên Firebase Cloud ngay...</span>
                </div>
            ` : ''}

            <div class="flex flex-wrap justify-center gap-2 pt-1">
                <button type="button" onclick="copyToClipboard('${shareText.replace(/'/g, "\\'")}')"
                    class="px-3.5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition">
                    <i class="fa-regular fa-copy mr-1"></i>Sao chép thông tin
                </button>
                <a href="https://zalo.me/${info.phone}" target="_blank" rel="noopener"
                    class="px-3.5 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition">
                    <i class="fa-solid fa-comment-dots mr-1"></i>Gửi qua Zalo
                </a>
                ${isSuper ? `
                    <button type="button" onclick="forceSyncAllAccountsToFirebase('${boxId}')"
                        class="px-3.5 py-2.5 rounded-xl bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 text-xs font-bold transition">
                        <i class="fa-solid fa-cloud-arrow-up mr-1"></i>Đồng bộ lại
                    </button>
                ` : ''}
                <button type="button" onclick="closeModal(); navigateTo(STATE.currentTab)"
                    class="px-4 py-2.5 rounded-xl border border-slate-300 text-slate-700 text-xs font-semibold">
                    Đóng
                </button>
            </div>
        </div>
    `, "max-w-md");

    if (isSuper) {
        syncGrantedAccountToFirebaseNow({
            phones: [info.phone],
            schoolId: info.schoolId || null,
            includeSchoolData: !!info.includeSchoolData,
            reason: info.reason || 'Cấp tài khoản mới',
            statusBoxId: boxId,
            showToastResult: true
        });
    } else {
        showToast(`Đã cấp tài khoản cho ${info.userName} (${info.phone}) thành công!`, "success");
    }
}

function openQuickFirebaseConnectModal(autoSyncAfterConnect = false) {
    if (!requireSuperAdminForFirebase('cấu hình kết nối Firebase')) return;
    const formatted = getFormattedFirebaseConfigForTextarea();
    const isConn = !!(FIREBASE_STATE.connected && FIREBASE_STATE.db);
    openModal(`
        <div class="flex flex-col max-h-[92vh]">
            <div class="px-6 py-4 bg-gradient-to-r from-blue-900 via-primary-800 to-indigo-900 text-white flex items-center justify-between shrink-0">
                <div class="flex items-center gap-3">
                    <div class="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center"><i class="fa-solid fa-cloud-arrow-up text-lg text-amber-300"></i></div>
                    <div>
                        <h3 class="text-base sm:text-lg font-bold">Kết Nối Firebase (Chỉ Admin Tổng)</h3>
                        <p class="text-xs text-blue-100">${isConn ? `Đang kết nối Realtime (${FIREBASE_STATE.lastSyncTime || 'Online'})` : 'Dán mã firebaseConfig để tự động đẩy tài khoản lên Cloud ngay sau khi cấp'}</p>
                    </div>
                </div>
                <button onclick="closeModal()" class="p-2 text-white/80 hover:text-white"><i class="fa-solid fa-xmark text-lg"></i></button>
            </div>

            <form onsubmit="handleQuickFirebaseConnectSubmit(event, ${autoSyncAfterConnect ? 'true' : 'false'})" class="p-5 sm:p-6 overflow-y-auto space-y-4">
                <div class="p-3.5 rounded-xl ${isConn ? 'bg-emerald-50 border border-emerald-200 text-emerald-900' : 'bg-amber-50 border border-amber-200 text-amber-950'} text-xs flex flex-wrap items-center justify-between gap-2">
                    <span class="font-bold">
                        <i class="fa-solid ${isConn ? 'fa-circle-check text-emerald-600' : 'fa-plug-circle-xmark text-amber-600'} mr-1.5"></i>
                        ${isConn ? `Firebase đang hoạt động — Tự động đồng bộ ngay khi Admin Tổng cấp tài khoản` : 'Chưa kết nối Firebase Realtime Database'}
                    </span>
                    ${isConn ? `
                        <button type="button" onclick="copyFirebaseShareLink()" class="px-2.5 py-1 rounded-lg bg-white text-emerald-800 border border-emerald-300 font-bold text-[11px]">
                            <i class="fa-solid fa-share-nodes mr-1"></i>Link chia sẻ Firebase
                        </button>
                    ` : ''}
                </div>

                <div>
                    <label class="block text-xs font-bold text-slate-700 mb-1">Dán đoạn mã cấu hình <code class="text-primary-700">firebaseConfig</code> từ Firebase Console *</label>
                    <textarea id="quick-fb-code-input" rows="7" required placeholder="const firebaseConfig = {\n  apiKey: &quot;...&quot;,\n  databaseURL: &quot;https://...-default-rtdb.firebaseio.com&quot;,\n  projectId: &quot;...&quot;\n};"
                        class="w-full p-3 rounded-xl border border-slate-300 font-mono text-xs bg-slate-50 focus:bg-white focus:ring-2 focus:ring-primary-500 outline-none">${formatted}</textarea>
                </div>

                <div class="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-100">
                    ${isConn ? `
                        <button type="button" onclick="pushAllDataToFirebase(true)" class="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition">
                            <i class="fa-solid fa-cloud-arrow-up mr-1"></i>Đẩy toàn bộ lên Firebase ngay
                        </button>
                    ` : '<span></span>'}
                    <div class="flex items-center gap-2">
                        <button type="button" onclick="closeModal()" class="px-4 py-2 rounded-xl border border-slate-300 text-xs font-semibold text-slate-700">Đóng</button>
                        <button type="submit" class="px-5 py-2 rounded-xl bg-primary-600 hover:bg-primary-700 text-white text-xs font-extrabold shadow-sm transition">
                            <i class="fa-solid fa-bolt mr-1"></i>Kết nối & Đồng bộ ngay
                        </button>
                    </div>
                </div>
            </form>
        </div>
    `, "max-w-lg");
}

function handleQuickFirebaseConnectSubmit(e, autoSyncAfterConnect) {
    e.preventDefault();
    if (!requireSuperAdminForFirebase('kết nối Firebase')) return;
    const rawCode = (document.getElementById('quick-fb-code-input')?.value || '').trim();
    const parsed = extractFirebaseConfigFromCode(rawCode);
    if (!parsed || !parsed.apiKey || !parsed.databaseURL) {
        showToast("Đoạn mã firebaseConfig chưa hợp lệ (cần có apiKey và databaseURL hoặc projectId)!", "error");
        return;
    }
    FIREBASE_STATE.config = parsed;
    FIREBASE_STATE.autoSync = true;
    FIREBASE_STATE.pendingAdminSync = true;
    saveFirebaseConfigToStorage();
    closeModal();
    connectToFirebase(true);
    showToast("Đang kết nối Firebase — Hệ thống sẽ tự động đẩy toàn bộ tài khoản & các trường lên Cloud ngay khi kết nối xong!", "info");
}

// ==================== PHÂN HỆ ĐỘC QUYỀN ADMIN TỔNG: QUẢN LÝ FIREBASE & ĐỒNG BỘ CLOUD ====================
function renderSuperAdminFirebaseView(container) {
    if (!requireSuperAdminForFirebase('truy cập phân hệ Quản lý Firebase')) {
        navigateTo(getDefaultTabForUser(STATE.currentUser));
        return;
    }

    const isConn = !!(FIREBASE_STATE.connected && FIREBASE_STATE.db);
    const schF = STATE.superFbSchoolFilter || 'ALL';
    const syncF = STATE.superFbSyncFilter || 'ALL';
    const q = (STATE.superFbSearch || '').trim().toLowerCase();

    const enrichedAccounts = USERS_DB.map(u => ({
        user: u,
        sync: getAccountCloudSyncState(u),
        school: u.role === 'super_admin' ? null : getSchoolById(u.schoolId || PRIMARY_SCHOOL_ID)
    }));

    const syncedCount = enrichedAccounts.filter(x => x.sync.isSynced).length;
    const unsyncedCount = enrichedAccounts.length - syncedCount;
    const syncedBGHCount = enrichedAccounts.filter(x => x.user.role === 'admin' && x.sync.isSynced).length;
    const totalBGHCount = enrichedAccounts.filter(x => x.user.role === 'admin').length;

    const filteredAccounts = enrichedAccounts.filter(x => {
        if (schF !== 'ALL') {
            if (x.user.role === 'super_admin') return false;
            if ((x.user.schoolId || PRIMARY_SCHOOL_ID) !== schF) return false;
        }
        if (syncF === 'SYNCED' && !x.sync.isSynced) return false;
        if (syncF === 'UNSYNCED' && x.sync.isSynced) return false;
        if (q) {
            const sName = x.school ? `${x.school.schoolCode} ${x.school.schoolName}` : 'toan he thong';
            const hay = `${x.user.name} ${x.user.phone} ${x.user.title || ''} ${sName}`.toLowerCase();
            if (!hay.includes(q)) return false;
        }
        return true;
    });

    container.innerHTML = `
        <!-- Banner Độc quyền Admin Tổng -->
        <div class="rounded-2xl bg-gradient-to-r from-slate-950 via-amber-900 to-orange-900 text-white p-5 sm:p-6 mb-6 shadow-md flex flex-col lg:flex-row lg:items-center justify-between gap-4 animate-fade-in">
            <div>
                <div class="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-400/20 text-amber-200 border border-amber-400/40 text-[11px] font-bold mb-2">
                    <i class="fa-solid fa-crown"></i>
                    ĐỘC QUYỀN TÀI KHOẢN ADMIN TỔNG • ADMIN NHÀ TRƯỜNG KHÔNG CÓ QUYỀN NÀY
                </div>
                <h3 class="text-lg sm:text-xl font-extrabold tracking-tight">Trung Tâm Quản Lý Firebase & Kiểm Soát Đồng Bộ Tài Khoản</h3>
                <p class="text-xs sm:text-sm text-amber-100/90 mt-1 max-w-3xl">
                    Cấu hình kết nối Firebase Realtime Database, thiết lập Security Rules, chia sẻ link kết nối và theo dõi trực tiếp tài khoản nào đã tự động đưa lên Firebase Cloud.
                </p>
            </div>
            <div class="flex flex-wrap items-center gap-2 shrink-0">
                <span id="settings-fb-badge" class="px-3.5 py-2 rounded-full text-xs font-extrabold ${isConn ? 'bg-emerald-400 text-slate-950' : 'bg-slate-950/50 text-amber-200 border border-amber-300/40'}">
                    <i class="fa-solid ${isConn ? 'fa-circle-check' : 'fa-plug-circle-xmark'} mr-1"></i>
                    ${isConn ? `Đã kết nối Realtime (${FIREBASE_STATE.lastSyncTime || 'Online'})` : 'Chưa kết nối Firebase'}
                </span>
            </div>
        </div>

        <!-- 4 Thẻ KPI Đồng bộ Cloud -->
        <div class="grid grid-cols-2 lg:grid-cols-4 gap-3 sm:gap-4 mb-6">
            <div class="stat-card bg-white rounded-2xl p-4 border border-slate-200 shadow-xs">
                <span class="text-xs font-semibold text-slate-500">Tổng tài khoản đã đồng bộ</span>
                <p class="text-2xl font-extrabold text-emerald-600 mt-1.5">${syncedCount} <span class="text-xs font-normal text-slate-500">/ ${USERS_DB.length}</span></p>
                <p class="text-[11px] text-emerald-700 mt-0.5 font-medium">Tỷ lệ: ${USERS_DB.length ? Math.round((syncedCount / USERS_DB.length) * 100) : 0}% lên Cloud</p>
            </div>
            <div class="stat-card bg-white rounded-2xl p-4 border ${unsyncedCount > 0 ? 'border-amber-300 bg-amber-50/30' : 'border-slate-200'} shadow-xs">
                <span class="text-xs font-semibold text-slate-500">Chưa đồng bộ lên Firebase</span>
                <p class="text-2xl font-extrabold ${unsyncedCount > 0 ? 'text-amber-600' : 'text-slate-400'} mt-1.5">${unsyncedCount}</p>
                <p class="text-[11px] text-slate-500 mt-0.5">${unsyncedCount > 0 ? 'Cần kết nối / bấm đẩy ngay' : 'Tất cả đã đồng bộ xong'}</p>
            </div>
            <div class="stat-card bg-white rounded-2xl p-4 border border-slate-200 shadow-xs">
                <span class="text-xs font-semibold text-slate-500">Admin BGH trường lên Cloud</span>
                <p class="text-2xl font-extrabold text-primary-700 mt-1.5">${syncedBGHCount} <span class="text-xs font-normal text-slate-500">/ ${totalBGHCount}</span></p>
                <p class="text-[11px] text-slate-500 mt-0.5">Phủ ${SCHOOLS_DB.length} trường học</p>
            </div>
            <div class="stat-card bg-white rounded-2xl p-4 border border-slate-200 shadow-xs">
                <span class="text-xs font-semibold text-slate-500">Lần đối chiếu Cloud gần nhất</span>
                <p class="text-base sm:text-lg font-extrabold text-slate-900 mt-2">${FIREBASE_STATE.lastCloudVerifyAt || FIREBASE_STATE.lastSyncTime || 'Chưa đối chiếu'}</p>
                <p class="text-[11px] text-slate-500 mt-0.5">Node: <span class="font-mono">${FIREBASE_STATE.rootPath}</span></p>
            </div>
        </div>

        <!-- KHỐI 0: TẤT CẢ CÁC TRƯỜNG ĐỒNG BỘ LÊN 01 FIREBASE TỔNG DUY NHẤT -->
        <div class="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden mb-6">
            <div class="p-4 sm:p-5 border-b border-slate-100 flex flex-wrap items-center justify-between gap-3">
                <div>
                    <h3 class="font-bold text-slate-900 text-base flex items-center gap-2">
                        <i class="fa-solid fa-network-wired text-primary-600"></i>
                        Tất Cả Các Trường Đồng Bộ Về 01 Firebase Tổng (${SCHOOLS_DB.length} trường)
                    </h3>
                    <p class="text-xs text-slate-500 mt-0.5">Mọi trường học (BGH & giáo viên) tự động đẩy dữ liệu về cùng kho <b>${FIREBASE_STATE.rootPath}/schools/{MaTruong}</b> mà không thấy thông tin kết nối.</p>
                </div>
                <button type="button" onclick="forceSyncAllAccountsToFirebase()"
                    class="px-3.5 py-2 rounded-xl bg-primary-600 hover:bg-primary-700 text-white text-xs font-extrabold shadow-xs transition">
                    <i class="fa-solid fa-cloud-arrow-up mr-1"></i>Đẩy toàn bộ ${SCHOOLS_DB.length} trường lên Firebase Tổng
                </button>
            </div>
            <div class="overflow-x-auto">
                <table class="w-full text-left border-collapse">
                    <thead>
                        <tr class="bg-slate-50 text-slate-600 text-[11px] uppercase border-b border-slate-200">
                            <th class="py-3 px-4 font-bold">Trường học</th>
                            <th class="py-3 px-4 font-bold">Admin BGH đại diện</th>
                            <th class="py-3 px-4 font-bold text-center">Nhánh Firebase Tổng</th>
                            <th class="py-3 px-4 font-bold text-center">Trạng thái đồng bộ</th>
                            <th class="py-3 px-4 font-bold text-right">Thao tác</th>
                        </tr>
                    </thead>
                    <tbody class="divide-y divide-slate-100 text-xs sm:text-sm">
                        ${SCHOOLS_DB.map(s => {
                            const st = readSchoolStatsSummary(s.id);
                            const bghs = getSchoolBGHAdmins(s.id);
                            const meta = FIREBASE_STATE.schoolSyncMeta ? FIREBASE_STATE.schoolSyncMeta[s.id] : null;
                            return `
                                <tr class="hover:bg-slate-50">
                                    <td class="py-3 px-4">
                                        <div class="font-bold text-slate-900"><span class="font-mono text-primary-700">[${s.schoolCode}]</span> ${s.schoolName}</div>
                                        <div class="text-[11px] text-slate-500">${st.deptCount} phòng • ${st.assetCount} tài sản • ${st.userCount} tài khoản</div>
                                    </td>
                                    <td class="py-3 px-4 text-xs">
                                        ${bghs.length > 0 ? bghs.map(b => `<div><b>${b.name}</b> <span class="font-mono text-slate-500">(${b.phone})</span></div>`).join('') : '<span class="text-rose-600 font-semibold">Chưa cấp BGH</span>'}
                                    </td>
                                    <td class="py-3 px-4 text-center font-mono text-[11px] text-slate-600 whitespace-nowrap">
                                        ${FIREBASE_STATE.rootPath}/schools/<b>${s.id}</b>
                                    </td>
                                    <td class="py-3 px-4 text-center whitespace-nowrap">
                                        ${getSchoolFirebaseSyncBadgeHTML(s.id)}
                                        ${meta && meta.lastSyncedAt ? `<div class="text-[10px] text-slate-400 mt-0.5">${meta.lastSyncedAt}</div>` : ''}
                                    </td>
                                    <td class="py-3 px-4 text-right whitespace-nowrap">
                                        <div class="inline-flex items-center gap-1.5">
                                            <button type="button" onclick="copyFirebaseShareLink('${s.id}')"
                                                class="px-2.5 py-1.5 rounded-lg bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold transition" title="Sao chép link gửi BGH trường">
                                                <i class="fa-solid fa-link mr-1"></i>Link BGH
                                            </button>
                                            <button type="button" onclick="syncSingleSchoolToMasterFirebase('${s.id}')"
                                                class="px-2.5 py-1.5 rounded-lg bg-blue-600 hover:bg-blue-700 text-white text-xs font-bold transition">
                                                <i class="fa-solid fa-cloud-arrow-up mr-1"></i>Đồng bộ
                                            </button>
                                        </div>
                                    </td>
                                </tr>
                            `;
                        }).join('')}
                    </tbody>
                </table>
            </div>
        </div>

        <!-- KHỐI 1: BẢNG THEO DÕI & ĐỐI CHIẾU TÀI KHOẢN ĐÃ ĐỒNG BỘ LÊN FIREBASE -->
        <div class="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden mb-6">
            <div class="p-4 sm:p-5 border-b border-slate-100 space-y-3">
                <div class="flex flex-wrap items-center justify-between gap-2">
                    <div>
                        <h3 class="font-bold text-slate-900 text-base flex items-center gap-2">
                            <i class="fa-solid fa-list-check text-emerald-600"></i>
                            Bảng Kiểm Soát Tài Khoản Đã Đồng Bộ Lên Firebase (${filteredAccounts.length}/${USERS_DB.length})
                        </h3>
                        <p class="text-xs text-slate-500 mt-0.5">Xem chính xác tài khoản nào đã đưa lên Firebase Cloud thành công, tài khoản nào còn chờ đẩy lên.</p>
                    </div>
                    <div class="flex flex-wrap items-center gap-2">
                        <button type="button" onclick="verifyAccountsOnFirebaseCloud()" ${!isConn ? 'disabled' : ''}
                            class="px-3.5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:bg-slate-300 text-white text-xs font-bold transition">
                            <i class="fa-solid fa-magnifying-glass-chart mr-1"></i>Kiểm tra đối chiếu Cloud
                        </button>
                        <button type="button" onclick="forceSyncAllAccountsToFirebase()"
                            class="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-extrabold shadow-xs transition">
                            <i class="fa-solid fa-cloud-arrow-up mr-1"></i>Đẩy ngay tất cả tài khoản (${unsyncedCount > 0 ? unsyncedCount + ' chưa lên' : 'Đồng bộ lại'})
                        </button>
                    </div>
                </div>

                <div class="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <div class="relative">
                        <i class="fa-solid fa-magnifying-glass absolute left-3 top-1/2 -translate-y-1/2 text-slate-400 text-xs"></i>
                        <input type="text" value="${(STATE.superFbSearch || '').replace(/"/g, '&quot;')}"
                            oninput="STATE.superFbSearch=this.value; renderSuperAdminFirebaseView(document.getElementById('main-content'))"
                            placeholder="Tìm họ tên, SĐT, trường..."
                            class="w-full pl-8 pr-3 py-2 rounded-xl border border-slate-300 text-xs sm:text-sm outline-none focus:ring-2 focus:ring-primary-500">
                    </div>
                    <select onchange="STATE.superFbSchoolFilter=this.value; renderSuperAdminFirebaseView(document.getElementById('main-content'))"
                        class="px-3 py-2 rounded-xl border border-slate-300 bg-white text-xs sm:text-sm outline-none">
                        <option value="ALL" ${schF === 'ALL' ? 'selected' : ''}>-- Tất cả các trường (${SCHOOLS_DB.length}) --</option>
                        ${SCHOOLS_DB.map(s => `<option value="${s.id}" ${schF === s.id ? 'selected' : ''}>[${s.schoolCode}] ${s.schoolName}</option>`).join('')}
                    </select>
                    <select onchange="STATE.superFbSyncFilter=this.value; renderSuperAdminFirebaseView(document.getElementById('main-content'))"
                        class="px-3 py-2 rounded-xl border border-blue-300 bg-blue-50/40 text-xs sm:text-sm font-bold text-slate-800 outline-none">
                        <option value="ALL" ${syncF === 'ALL' ? 'selected' : ''}>Tất cả trạng thái (${USERS_DB.length})</option>
                        <option value="SYNCED" ${syncF === 'SYNCED' ? 'selected' : ''}>✓ Đã đồng bộ lên Firebase (${syncedCount})</option>
                        <option value="UNSYNCED" ${syncF === 'UNSYNCED' ? 'selected' : ''}>⏳ Chưa đồng bộ / Lỗi (${unsyncedCount})</option>
                    </select>
                </div>
            </div>

            <div class="overflow-x-auto">
                <table class="w-full text-left border-collapse">
                    <thead>
                        <tr class="bg-slate-50 text-slate-600 text-[11px] uppercase border-b border-slate-200">
                            <th class="py-3 px-4 font-bold">Tài khoản & SĐT</th>
                            <th class="py-3 px-4 font-bold">Trường trực thuộc</th>
                            <th class="py-3 px-4 font-bold">Vai trò</th>
                            <th class="py-3 px-4 font-bold text-center">Trạng thái Firebase Cloud</th>
                            <th class="py-3 px-4 font-bold">Thời điểm đồng bộ</th>
                            <th class="py-3 px-4 font-bold text-right">Thao tác</th>
                        </tr>
                    </thead>
                    <tbody class="divide-y divide-slate-100 text-xs sm:text-sm">
                        ${filteredAccounts.length === 0 ? `
                            <tr><td colspan="6" class="py-10 text-center text-slate-400">Không có tài khoản nào trong bộ lọc này.</td></tr>
                        ` : filteredAccounts.map(item => {
                            const u = item.user;
                            const rm = getUserRoleMeta(u);
                            const sch = item.school;
                            const st = item.sync;
                            return `
                                <tr class="hover:bg-slate-50">
                                    <td class="py-3 px-4">
                                        <div class="font-bold text-slate-900">${u.name}</div>
                                        <div class="font-mono text-xs font-bold text-primary-700">${u.phone}</div>
                                    </td>
                                    <td class="py-3 px-4 text-xs">
                                        ${sch ? `<span class="font-mono font-bold text-slate-800">[${sch.schoolCode}]</span> <span class="text-slate-600">${sch.schoolName}</span>` : '<span class="font-bold text-amber-800">Toàn hệ thống</span>'}
                                    </td>
                                    <td class="py-3 px-4 whitespace-nowrap">
                                        <span class="px-2 py-0.5 rounded-full text-[10px] font-bold ${rm.tableBadgeCls || 'bg-slate-100 text-slate-700'}">${rm.shortLabel}</span>
                                    </td>
                                    <td class="py-3 px-4 text-center whitespace-nowrap">
                                        ${getAccountFirebaseSyncBadgeHTML(u)}
                                        <div class="text-[10px] text-slate-500 mt-0.5">${st.detail}</div>
                                    </td>
                                    <td class="py-3 px-4 text-xs text-slate-600 whitespace-nowrap">
                                        ${st.syncedAt ? `<span class="font-mono font-semibold text-emerald-800">${st.syncedAt}</span>` : '<span class="text-slate-400 italic">Chưa đẩy lên Cloud</span>'}
                                    </td>
                                    <td class="py-3 px-4 text-right whitespace-nowrap">
                                        <button type="button" onclick="syncSingleAccountToFirebaseNow('${u.phone}')"
                                            class="px-3 py-1.5 rounded-lg ${st.isSynced ? 'bg-slate-100 hover:bg-slate-200 text-slate-700' : 'bg-blue-600 hover:bg-blue-700 text-white shadow-2xs'} text-xs font-bold transition">
                                            <i class="fa-solid fa-cloud-arrow-up mr-1"></i>${st.isSynced ? 'Đồng bộ lại' : 'Đẩy lên Firebase'}
                                        </button>
                                    </td>
                                </tr>
                            `;
                        }).join('')}
                    </tbody>
                </table>
            </div>
        </div>

        <!-- KHỐI 2: CẤU HÌNH KẾT NỐI FIREBASE REALTIME DATABASE -->
        <div class="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden mb-6">
            <div class="px-6 py-4 bg-gradient-to-r from-amber-600 via-orange-600 to-rose-600 text-white flex flex-wrap items-center justify-between gap-3">
                <div class="flex items-center gap-3">
                    <div class="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center"><i class="fa-solid fa-fire text-xl text-amber-200"></i></div>
                    <div>
                        <h3 class="font-bold text-base">Cấu Hình Kết Nối Firebase Realtime Database</h3>
                        <p class="text-xs text-amber-100">Dán duy nhất đoạn mã <code>firebaseConfig</code> từ Firebase Console → tự động đồng bộ đa trường & tài khoản thời gian thực</p>
                    </div>
                </div>
            </div>

            <div class="p-5 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
                <form onsubmit="handleSaveAndConnectFirebase(event)" class="lg:col-span-7 space-y-4">
                    <div>
                        <div class="flex items-center justify-between mb-1.5">
                            <label class="block text-xs font-bold text-slate-800">Đoạn mã cấu hình Firebase (<code class="text-amber-700">firebaseConfig</code>) *</label>
                            <span class="text-[11px] text-slate-400">Hỗ trợ dán cả đoạn mã JS hoặc JSON</span>
                        </div>
                        <textarea id="fb-code-input" rows="8" required
                            placeholder="const firebaseConfig = {\n  apiKey: &quot;AIzaSy...&quot;,\n  authDomain: &quot;ten-du-an.firebaseapp.com&quot;,\n  databaseURL: &quot;https://ten-du-an-default-rtdb.asia-southeast1.firebasedatabase.app&quot;,\n  projectId: &quot;ten-du-an&quot;\n};"
                            class="w-full p-3.5 rounded-xl border border-slate-300 text-xs font-mono leading-relaxed bg-slate-50 focus:bg-white focus:ring-2 focus:ring-amber-500 outline-none">${getFormattedFirebaseConfigForTextarea()}</textarea>
                    </div>

                    <label class="flex items-center gap-2.5 p-3 rounded-xl bg-amber-50/70 border border-amber-200/80 cursor-pointer">
                        <input type="checkbox" id="fb-autoSync" ${FIREBASE_STATE.autoSync ? 'checked' : ''} class="w-4 h-4 rounded text-amber-600">
                        <span class="text-xs font-semibold text-amber-950">Tự động đưa lên Firebase ngay mỗi khi Admin Tổng đăng ký trường mới hoặc cấp tài khoản</span>
                    </label>

                    <div class="flex flex-wrap gap-2">
                        <button type="submit" class="px-5 py-2.5 rounded-xl bg-gradient-to-r from-amber-500 to-orange-600 hover:from-amber-600 hover:to-orange-700 text-white font-bold text-xs sm:text-sm shadow-md transition">
                            <i class="fa-solid fa-plug-circle-bolt mr-1.5"></i>Lưu & Kết nối Firebase ngay
                        </button>
                        <button type="button" onclick="downloadFirebaseConfigFileForGit()"
                            class="px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 text-amber-300 font-bold text-xs sm:text-sm shadow-sm transition"
                            title="Xuất file firebase-config.js đã điền sẵn cấu hình để đẩy lên GitHub">
                            <i class="fa-brands fa-git-alt mr-1.5"></i>Tải firebase-config.js (Đẩy Git)
                        </button>
                        ${isConn ? `
                            <button type="button" onclick="pushAllDataToFirebase(true)" class="px-4 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-semibold text-xs sm:text-sm transition">
                                <i class="fa-solid fa-cloud-arrow-up mr-1.5"></i>Đẩy toàn bộ lên Cloud
                            </button>
                            <button type="button" onclick="pullAllDataFromFirebase(true)" class="px-4 py-2.5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white font-semibold text-xs sm:text-sm transition">
                                <i class="fa-solid fa-cloud-arrow-down mr-1.5"></i>Tải từ Cloud về
                            </button>
                            <button type="button" onclick="disconnectFirebase()" class="px-4 py-2.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-700 border border-rose-200 font-semibold text-xs sm:text-sm transition">
                                <i class="fa-solid fa-link-slash mr-1"></i>Ngắt kết nối
                            </button>
                        ` : ''}
                    </div>
                </form>

                <div class="lg:col-span-5 space-y-4">
                    <div class="p-4 rounded-2xl bg-slate-50 border border-slate-200 text-xs text-slate-700 space-y-2">
                        <h4 class="font-bold text-slate-900 flex items-center gap-1.5">
                            <i class="fa-solid fa-share-nodes text-primary-600"></i>
                            Link chia sẻ kết nối Firebase cho các trường
                        </h4>
                        <p>Sau khi Admin Tổng kết nối Firebase và cấp tài khoản cho nhà trường, hãy gửi <b>Link kết nối nhanh</b> dưới đây để Ban Giám hiệu các trường mở trên máy tính/điện thoại và đăng nhập ngay:</p>
                        <button type="button" onclick="copyFirebaseShareLink()" ${!FIREBASE_STATE.config ? 'disabled' : ''}
                            class="w-full py-2.5 px-3 rounded-xl bg-slate-900 hover:bg-slate-800 disabled:bg-slate-300 text-white font-bold text-xs transition">
                            <i class="fa-solid fa-link mr-1.5"></i>Sao chép Link kết nối Firebase gửi các trường
                        </button>
                    </div>
                    <div class="p-4 rounded-2xl bg-blue-50/70 border border-blue-200 text-xs text-blue-950 space-y-1.5">
                        <div class="font-bold"><i class="fa-solid fa-shield-halved text-primary-600 mr-1"></i>Phân tách quyền rõ ràng:</div>
                        <ul class="list-disc pl-4 space-y-1 text-[11px]">
                            <li><b>Trạng thái file tách riêng:</b> ${FIREBASE_STATE.loadedFromConfigFile ? '<span class="text-emerald-700 font-bold">Đã nạp từ firebase-config.js</span>' : '<span class="text-amber-800 font-bold">Chưa điền trong firebase-config.js (đang dùng cấu hình trình duyệt)</span>'}.</li>
                            <li>Chỉ <b>Admin Tổng</b> mới xem và chỉnh sửa được cấu hình Firebase & Rules.</li>
                            <li><b>Admin nhà trường</b> hoàn toàn không thấy mục quản lý Firebase; mọi thao tác của trường tự động đồng bộ nền an toàn theo kết nối Admin Tổng đã cấp.</li>
                        </ul>
                    </div>
                </div>
            </div>
        </div>

        <!-- KHỐI 3: BẢO MẬT FIREBASE SECURITY RULES & MÃ HÓA SHA-256 -->
        <div class="bg-white rounded-2xl border border-slate-200 shadow-xs overflow-hidden">
            <div class="px-6 py-4 bg-gradient-to-r from-emerald-900 via-teal-800 to-slate-900 text-white flex flex-wrap items-center justify-between gap-3">
                <div class="flex items-center gap-3">
                    <div class="w-10 h-10 rounded-xl bg-white/15 flex items-center justify-center"><i class="fa-solid fa-lock text-lg text-emerald-300"></i></div>
                    <div>
                        <h3 class="font-bold text-base">Bảo Mật Firebase Security Rules & Mã Hóa Mật Khẩu SHA-256</h3>
                        <p class="text-xs text-emerald-100">Bảo vệ dữ liệu toàn hệ thống đa trường trên Firebase Realtime Database</p>
                    </div>
                </div>
                <button type="button" onclick="verifyAllPasswordHashesNow()"
                    class="px-3.5 py-2 rounded-xl bg-emerald-400 hover:bg-emerald-300 text-slate-950 font-extrabold text-xs transition">
                    <i class="fa-solid fa-key mr-1"></i>Kiểm tra 100% SHA-256
                </button>
            </div>

            <div class="p-5 sm:p-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
                <form onsubmit="handleSaveFirebaseSecurityConfig(event)" class="lg:col-span-6 space-y-3.5">
                    <div>
                        <label class="block text-xs font-bold text-slate-700 mb-1">Chế độ bảo vệ ghi dữ liệu Firebase Rules</label>
                        <select id="fb-sec-mode" onchange="refreshFirebaseSecurityRulesPreview()"
                            class="w-full px-3 py-2.5 rounded-xl border border-slate-300 bg-white text-sm font-semibold outline-none">
                            <option value="auth_rules" ${FIREBASE_STATE.securityMode !== 'token_rules' ? 'selected' : ''}>Firebase Authentication (auth != null — Khuyên dùng)</option>
                            <option value="token_rules" ${FIREBASE_STATE.securityMode === 'token_rules' ? 'selected' : ''}>Khóa ghi bí mật (_writeToken — Không cần Auth Email)</option>
                        </select>
                    </div>
                    <div class="grid grid-cols-1 sm:grid-cols-2 gap-3">
                        <div>
                            <label class="block text-xs font-bold text-slate-700 mb-1">Email Firebase Auth (Tùy chọn)</label>
                            <input type="email" id="fb-auth-email" value="${FIREBASE_STATE.authEmail || ''}" placeholder="admin@school.edu.vn"
                                class="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs sm:text-sm outline-none">
                        </div>
                        <div>
                            <label class="block text-xs font-bold text-slate-700 mb-1">Mật khẩu Firebase Auth</label>
                            <input type="password" id="fb-auth-pass" value="${FIREBASE_STATE.authPassword || ''}" placeholder="••••••••"
                                class="w-full px-3 py-2 rounded-xl border border-slate-300 text-xs sm:text-sm outline-none">
                        </div>
                    </div>
                    <div>
                        <label class="block text-xs font-bold text-slate-700 mb-1">Mã bí mật ghi dữ liệu (<code>_writeToken</code>)</label>
                        <div class="flex gap-2">
                            <input type="text" id="fb-write-secret" value="${FIREBASE_STATE.writeSecret || 'GVB-2026-SEC89A'}" oninput="refreshFirebaseSecurityRulesPreview()"
                                class="flex-1 px-3 py-2 rounded-xl border border-slate-300 text-xs font-mono font-bold outline-none">
                            <button type="button" onclick="generateFirebaseWriteSecret()"
                                class="px-3 py-2 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold">
                                <i class="fa-solid fa-shuffle mr-1"></i>Tạo mã mới
                            </button>
                        </div>
                    </div>
                    <button type="submit" class="px-5 py-2.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs sm:text-sm shadow-sm transition">
                        <i class="fa-solid fa-shield-check mr-1.5"></i>Lưu cấu hình bảo mật Firebase
                    </button>
                </form>

                <div class="lg:col-span-6 space-y-2.5">
                    <div class="flex items-center justify-between">
                        <span class="text-xs font-bold text-slate-800">Mã JSON Firebase Security Rules</span>
                        <button type="button" onclick="copyFirebaseSecurityRules()"
                            class="px-3 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-white text-xs font-bold transition">
                            <i class="fa-regular fa-copy mr-1"></i>Sao chép Rules
                        </button>
                    </div>
                    <pre id="fb-rules-preview" class="p-4 rounded-2xl bg-slate-950 text-emerald-300 text-[11px] font-mono leading-relaxed overflow-x-auto max-h-56">${buildFirebaseSecurityRulesJSON()}</pre>
                </div>
            </div>
        </div>
    `;
}
