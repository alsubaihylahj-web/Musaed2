// ===========================================
// نظام إدارة المراسلات - JavaScript الرئيسي
// ===========================================

// استيراد Firebase (إذا كان متاحاً)
import { initializeApp } from 'https://www.gstatic.com/firebasejs/10.7.0/firebase-app.js';
import { getFirestore, collection, addDoc, getDocs, updateDoc, deleteDoc, doc, query, where, orderBy, onSnapshot } from 'https://www.gstatic.com/firebasejs/10.7.0/firebase-firestore.js';

// ===========================================
// قاعدة البيانات المحلية (IndexedDB)
// ===========================================
class Database {
    constructor() {
        this.dbName = 'MemosDB';
        this.version = 1;
        this.db = null;
    }

    async init() {
        return new Promise((resolve, reject) => {
            const request = indexedDB.open(this.dbName, this.version);

            request.onerror = () => reject(request.error);
            request.onsuccess = () => {
                this.db = request.result;
                resolve(this.db);
            };

            request.onupgradeneeded = (event) => {
                const db = event.target.result;

                // جدول المذكرات الصادرة
                if (!db.objectStoreNames.contains('outgoingMemos')) {
                    const outgoingStore = db.createObjectStore('outgoingMemos', { keyPath: 'id' });
                    outgoingStore.createIndex('referenceNumber', 'referenceNumber', { unique: true });
                    outgoingStore.createIndex('exportDate', 'exportDate', { unique: false });
                    outgoingStore.createIndex('status', 'status', { unique: false });
                    outgoingStore.createIndex('department', 'department', { unique: false });
                }

                // جدول المذكرات الواردة
                if (!db.objectStoreNames.contains('incomingMemos')) {
                    const incomingStore = db.createObjectStore('incomingMemos', { keyPath: 'id' });
                    incomingStore.createIndex('referenceNumber', 'referenceNumber', { unique: true });
                    incomingStore.createIndex('receivedDate', 'receivedDate', { unique: false });
                    incomingStore.createIndex('status', 'status', { unique: false });
                    incomingStore.createIndex('sourceDepartment', 'sourceDepartment', { unique: false });
                }

                // جدول الجهات
                if (!db.objectStoreNames.contains('departments')) {
                    const deptStore = db.createObjectStore('departments', { keyPath: 'id' });
                    deptStore.createIndex('name', 'name', { unique: true });
                    deptStore.createIndex('type', 'type', { unique: false });
                }

                // جدول المستخدمين
                if (!db.objectStoreNames.contains('users')) {
                    const userStore = db.createObjectStore('users', { keyPath: 'id' });
                    userStore.createIndex('name', 'name', { unique: false });
                }

                // جدول الإعدادات
                if (!db.objectStoreNames.contains('settings')) {
                    db.createObjectStore('settings', { keyPath: 'key' });
                }

                // جدول المرفقات
                if (!db.objectStoreNames.contains('attachments')) {
                    const attachStore = db.createObjectStore('attachments', { keyPath: 'id' });
                    attachStore.createIndex('memoId', 'memoId', { unique: false });
                    attachStore.createIndex('memoType', 'memoType', { unique: false });
                }

                // إضافة بيانات أولية
                this.addInitialData(db);
            };
        });
    }

    addInitialData(db) {
        // الجهات الافتراضية
        const departments = [
            { id: 'd1', name: 'وزارة الداخلية', type: 'target' },
            { id: 'd2', name: 'وزارة الخارجية', type: 'target' },
            { id: 'd3', name: 'ديوان محافظة', type: 'target' },
            { id: 'd4', name: 'مديرية الأمن', type: 'target' },
            { id: 'd5', name: 'جهة عامة', type: 'target' },
            { id: 'd6', name: 'جهة خاصة', type: 'target' },
            { id: 's1', name: 'وزارة الداخلية', type: 'source' },
            { id: 's2', name: 'وزارة الخارجية', type: 'source' },
            { id: 's3', name: 'ديوان محافظة', type: 'source' },
            { id: 's4', name: 'مديرية الأمن', type: 'source' },
            { id: 's5', name: 'جهة عامة', type: 'source' },
            { id: 's6', name: 'جهة خاصة', type: 'source' }
        ];

        // المستخدمون الافتراضيون
        const users = [
            { id: 'u1', name: 'أحمد محمد', role: 'admin' },
            { id: 'u2', name: 'محمد علي', role: 'user' },
            { id: 'u3', name: 'فاطمة أحمد', role: 'user' }
        ];

        // الإعدادات الافتراضية
        const settings = [
            { key: 'appLocked', value: 'false' },
            { key: 'pin', value: '' },
            { key: 'theme', value: 'light' },
            { key: 'language', value: 'ar' }
        ];

        const transaction = db.transaction(['departments', 'users', 'settings'], 'readwrite');

        departments.forEach(d => transaction.objectStore('departments').add(d));
        users.forEach(u => transaction.objectStore('users').add(u));
        settings.forEach(s => transaction.objectStore('settings').add(s));
    }

    // العمليات العامة
    async getAll(storeName) {
        return new Promise((resolve, reject) => {
            const transaction = this.db.transaction(storeName, 'readonly');
            const store = transaction.objectStore(storeName);
            const request = store.getAll();
            request.onsuccess = () => resolve(request.result);
            request.onerror = () => reject(request.error);
        });
    }

    async get(storeName, id) {
        return new Promise((resolve, reject) => {
            const transaction = this.db.transaction(storeName, 'readonly');
            const store = transaction.objectStore(storeName);
            const request = store.get(id);
            request.onsuccess = () => resolve(request.result);
            request.onerror = () => reject(request.error);
        });
    }

    async add(storeName, data) {
        return new Promise((resolve, reject) => {
            const transaction = this.db.transaction(storeName, 'readwrite');
            const store = transaction.objectStore(storeName);
            const request = store.add(data);
            request.onsuccess = () => resolve(request.result);
            request.onerror = () => reject(request.error);
        });
    }

    async update(storeName, data) {
        return new Promise((resolve, reject) => {
            const transaction = this.db.transaction(storeName, 'readwrite');
            const store = transaction.objectStore(storeName);
            const request = store.put(data);
            request.onsuccess = () => resolve(request.result);
            request.onerror = () => reject(request.error);
        });
    }

    async delete(storeName, id) {
        return new Promise((resolve, reject) => {
            const transaction = this.db.transaction(storeName, 'readwrite');
            const store = transaction.objectStore(storeName);
            const request = store.delete(id);
            request.onsuccess = () => resolve(request.result);
            request.onerror = () => reject(request.error);
        });
    }

    async clear(storeName) {
        return new Promise((resolve, reject) => {
            const transaction = this.db.transaction(storeName, 'readwrite');
            const store = transaction.objectStore(storeName);
            const request = store.clear();
            request.onsuccess = () => resolve(request.result);
            request.onerror = () => reject(request.error);
        });
    }

    async search(storeName, indexName, value) {
        return new Promise((resolve, reject) => {
            const transaction = this.db.transaction(storeName, 'readonly');
            const store = transaction.objectStore(storeName);
            const index = store.index(indexName);
            const request = index.getAll(value);
            request.onsuccess = () => resolve(request.result);
            request.onerror = () => reject(request.error);
        });
    }

    async getByDateRange(storeName, startDate, endDate) {
        return new Promise((resolve, reject) => {
            const transaction = this.db.transaction(storeName, 'readonly');
            const store = transaction.objectStore(storeName);
            const request = store.getAll();
            request.onsuccess = () => {
                const results = request.result.filter(item => {
                    const itemDate = item.exportDate || item.receivedDate;
                    return itemDate >= startDate && itemDate <= endDate;
                });
                resolve(results);
            };
            request.onerror = () => reject(request.error);
        });
    }
}

// ===========================================
// مدير الحالة
// ===========================================
class AppState {
    constructor() {
        this.currentPage = 'dashboard';
        this.outgoingMemos = [];
        this.incomingMemos = [];
        this.departments = [];
        this.users = [];
        this.settings = {};
        this.notifications = [];
        this.selectedMemo = null;
        this.searchFilters = {};
    }

    async loadData() {
        try {
            const db = window.db;
            this.outgoingMemos = await db.getAll('outgoingMemos');
            this.incomingMemos = await db.getAll('incomingMemos');
            this.departments = await db.getAll('departments');
            this.users = await db.getAll('users');

            // تحميل الإعدادات
            const settingsData = await db.getAll('settings');
            this.settings = {};
            settingsData.forEach(s => this.settings[s.key] = s.value);

            return true;
        } catch (error) {
            console.error('خطأ في تحميل البيانات:', error);
            return false;
        }
    }

    async saveSetting(key, value) {
        const db = window.db;
        await db.update('settings', { key, value });
        this.settings[key] = value;
    }

    getStats() {
        const pendingFollow = this.outgoingMemos.filter(m => m.status === 'follow').length;
        const completed = this.outgoingMemos.filter(m => m.status === 'completed').length;
        const pendingProcess = this.incomingMemos.filter(m => m.status === 'processing').length;
        const exported = this.incomingMemos.filter(m => m.status === 'exported').length;

        return {
            totalOutgoing: this.outgoingMemos.length,
            totalIncoming: this.incomingMemos.length,
            pendingFollow,
            pendingProcess,
            completed,
            exported
        };
    }

    getRecentMemos(limit = 5) {
        const allMemos = [
            ...this.outgoingMemos.map(m => ({ ...m, type: 'outgoing' })),
            ...this.incomingMemos.map(m => ({ ...m, type: 'incoming' }))
        ];

        return allMemos
            .sort((a, b) => {
                const dateA = a.exportDate || a.receivedDate;
                const dateB = b.exportDate || b.receivedDate;
                return new Date(dateB) - new Date(dateA);
            })
            .slice(0, limit);
    }

    getMonthlyStats() {
        const now = new Date();
        const currentYear = now.getFullYear();
        const stats = Array(12).fill(0).map(() => ({ outgoing: 0, incoming: 0 }));

        this.outgoingMemos.forEach(m => {
            const date = new Date(m.exportDate);
            if (date.getFullYear() === currentYear) {
                stats[date.getMonth()].outgoing++;
            }
        });

        this.incomingMemos.forEach(m => {
            const date = new Date(m.receivedDate);
            if (date.getFullYear() === currentYear) {
                stats[date.getMonth()].incoming++;
            }
        });

        return stats;
    }
}

// ===========================================
// مدير التطبيقات
// ===========================================
class App {
    constructor() {
        this.state = new AppState();
        this.db = new Database();
    }

    async init() {
        try {
            // إخفاء شاشة التحميل مؤقتاً للتحقق
            const loadingScreen = document.getElementById('loading-screen');

            // تهيئة قاعدة البيانات
            await this.db.init();
            window.db = this.db;

            // تحميل البيانات
            await this.state.loadData();

            // تطبيق الثيم المحفوظ
            if (this.state.settings.theme === 'dark') {
                document.body.classList.add('dark-theme');
            }

            // إعداد الأحداث
            this.setupEventListeners();

            // تحميل الصفحة الأولى
            this.navigateTo('dashboard');

            // تحديث الإحصائيات
            this.updateStats();

            // إخفاء شاشة التحميل
            loadingScreen.classList.add('hidden');

            console.log('تم تهيئة التطبيق بنجاح');
        } catch (error) {
            console.error('خطأ في تهيئة التطبيق:', error);
            this.showToast('حدث خطأ في تحميل التطبيق', 'error');
        }
    }

    setupEventListeners() {
        // القائمة الجانبية
        document.getElementById('menu-toggle').addEventListener('click', () => this.toggleSideNav());

        // تبديل الثيم
        document.getElementById('theme-toggle').addEventListener('click', () => this.toggleTheme());

        // زر الإشعارات
        document.getElementById('notification-btn').addEventListener('click', () => this.showNotifications());

        // التنقل السفلي
        document.querySelectorAll('.bottom-nav-item').forEach(btn => {
            btn.addEventListener('click', (e) => {
                const page = e.currentTarget.dataset.page;
                if (page) this.navigateTo(page);
            });
        });

        // عناصر القائمة الجانبية
        document.querySelectorAll('.nav-item').forEach(item => {
            item.addEventListener('click', (e) => {
                const page = e.currentTarget.dataset.page;
                if (page) this.navigateTo(page);
            });
        });

        // زر إضافة جديد
        document.getElementById('add-new-btn').addEventListener('click', () => this.showAddMemoModal('outgoing'));

        // إغلاق النوافذ المنبثقة
        document.getElementById('close-modal').addEventListener('click', () => this.hideAddMemoModal());
        document.getElementById('cancel-btn').addEventListener('click', () => this.hideAddMemoModal());
        document.getElementById('close-report-modal').addEventListener('click', () => this.hideReportModal());

        // إرسال النموذج
        document.getElementById('memo-form').addEventListener('submit', (e) => this.handleFormSubmit(e));

        // توليد رقم تلقائي
        document.getElementById('generate-ref').addEventListener('click', () => this.generateReferenceNumber());

        // إضافة قسم/مستخدم جديد
        document.getElementById('add-department').addEventListener('click', () => this.addNewDepartment());
        document.getElementById('add-assignee').addEventListener('click', () => this.addNewAssignee());

        // المرفقات
        document.getElementById('camera-btn').addEventListener('click', () => this.captureImage('camera'));
        document.getElementById('gallery-btn').addEventListener('click', () => this.captureImage('gallery'));
        document.getElementById('pdf-btn').addEventListener('click', () => this.captureImage('pdf'));
        document.getElementById('file-input').addEventListener('change', (e) => this.handleFileSelect(e));

        // التقارير
        document.querySelectorAll('.filter-tab').forEach(tab => {
            tab.addEventListener('click', (e) => this.changeReportFilter(e));
        });
        document.querySelectorAll('.report-tab').forEach(tab => {
            tab.addEventListener('click', (e) => this.changeReportView(e));
        });
        document.getElementById('generate-report').addEventListener('click', () => this.generateReport());
        document.getElementById('print-report').addEventListener('click', () => this.printReport());
        document.getElementById('export-excel').addEventListener('click', () => this.exportToExcel());
        document.getElementById('export-pdf').addEventListener('click', () => this.exportToPDF());

        // PIN
        document.querySelectorAll('.pin-btn').forEach(btn => {
            btn.addEventListener('click', (e) => this.handlePinInput(e));
        });

        // النقر خارج النوافذ المنبثقة
        document.querySelectorAll('.modal-overlay').forEach(overlay => {
            overlay.addEventListener('click', (e) => {
                e.target.closest('.modal').classList.add('hidden');
                document.body.classList.remove('modal-open');
            });
        });
    }

    // التنقل
    navigateTo(page) {
        this.state.currentPage = page;

        // تحديث عناصر التنقل
        document.querySelectorAll('.nav-item').forEach(item => {
            item.classList.toggle('active', item.dataset.page === page);
        });
        document.querySelectorAll('.bottom-nav-item').forEach(item => {
            item.classList.toggle('active', item.dataset.page === page);
        });

        // تحديث العنوان
        const titles = {
            dashboard: 'لوحة التحكم',
            outgoing: 'الصادر',
            incoming: 'الوارد',
            archive: 'الأرشيف',
            reports: 'التقارير',
            settings: 'الإعدادات'
        };
        document.getElementById('page-title').textContent = titles[page] || 'لوحة التحكم';

        // إغلاق القائمة الجانبية
        document.getElementById('side-nav').classList.remove('open');

        // تحميل الصفحة
        this.loadPage(page);
    }

    loadPage(page) {
        const content = document.getElementById('main-content');

        switch (page) {
            case 'dashboard':
                content.innerHTML = this.renderDashboard();
                break;
            case 'outgoing':
                content.innerHTML = this.renderMemosPage('outgoing');
                this.setupMemosSearch('outgoing');
                break;
            case 'incoming':
                content.innerHTML = this.renderMemosPage('incoming');
                this.setupMemosSearch('incoming');
                break;
            case 'archive':
                content.innerHTML = this.renderArchivePage();
                break;
            case 'reports':
                content.innerHTML = this.renderReportsPage();
                this.setupReportFilters();
                break;
            case 'settings':
                content.innerHTML = this.renderSettingsPage();
                this.setupSettingsListeners();
                break;
        }
    }

    // لوحة التحكم
    renderDashboard() {
        const stats = this.state.getStats();
        const recentMemos = this.state.getRecentMemos();
        const monthlyStats = this.state.getMonthlyStats();

        const monthNames = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
        const maxValue = Math.max(...monthlyStats.map(m => Math.max(m.outgoing, m.incoming)), 1);

        return `
            <div class="page dashboard active">
                <div class="stats-grid">
                    <div class="stat-card outgoing" data-page="outgoing">
                        <div class="stat-icon">
                            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                <line x1="22" y1="2" x2="11" y2="13"/>
                                <polygon points="22,2 15,22 11,13 2,9"/>
                            </svg>
                        </div>
                        <div class="stat-value">${stats.totalOutgoing}</div>
                        <div class="stat-label">إجمالي الصادر</div>
                    </div>
                    <div class="stat-card incoming" data-page="incoming">
                        <div class="stat-icon">
                            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                <polyline points="9,10 4,15 9,20"/>
                                <path d="M20 4v7a4 4 0 0 1-4 4H4"/>
                            </svg>
                        </div>
                        <div class="stat-value">${stats.totalIncoming}</div>
                        <div class="stat-label">إجمالي الوارد</div>
                    </div>
                    <div class="stat-card follow">
                        <div class="stat-icon">
                            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                <circle cx="12" cy="12" r="10"/>
                                <polyline points="12,6 12,12 16,14"/>
                            </svg>
                        </div>
                        <div class="stat-value">${stats.pendingFollow + stats.pendingProcess}</div>
                        <div class="stat-label">قيد المتابعة</div>
                    </div>
                    <div class="stat-card processing">
                        <div class="stat-icon">
                            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                <path d="M14.7 6.3a1 1 0 0 0 0 1.4l1.6 1.6a1 1 0 0 0 1.4 0l3.77-3.77a6 6 0 0 1-7.94 7.94l-6.91 6.91a2.12 2.12 0 0 1-3-3l6.91-6.91a6 6 0 0 1 7.94-7.94l-3.76 3.76z"/>
                            </svg>
                        </div>
                        <div class="stat-value">${stats.pendingProcess}</div>
                        <div class="stat-label">قيد المعالجة</div>
                    </div>
                    <div class="stat-card completed">
                        <div class="stat-icon">
                            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/>
                                <polyline points="22,4 12,14.01 9,11.01"/>
                            </svg>
                        </div>
                        <div class="stat-value">${stats.completed}</div>
                        <div class="stat-label">تم الإنجاز</div>
                    </div>
                </div>

                <div class="chart-container">
                    <div class="chart-header">
                        <h3>الإحصائيات الشهرية</h3>
                        <span class="text-secondary">${new Date().getFullYear()}</span>
                    </div>
                    <div class="chart-body">
                        <div class="bar-chart">
                            ${monthlyStats.map((m, i) => `
                                <div class="bar-container">
                                    <div class="bar" style="height: ${(m.outgoing / maxValue) * 180}px;" title="صادر: ${m.outgoing}"></div>
                                    <div class="bar incoming" style="height: ${(m.incoming / maxValue) * 180}px;" title="وارد: ${m.incoming}"></div>
                                    <span class="bar-label">${monthNames[i].substring(0, 3)}</span>
                                </div>
                            `).join('')}
                        </div>
                    </div>
                </div>

                <div class="recent-memos">
                    <div class="section-header">
                        <h3>آخر المذكرات</h3>
                        <a href="#" class="view-all-btn" data-page="${recentMemos[0]?.type || 'outgoing'}">
                            عرض الكل
                            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                <polyline points="9,18 15,12 9,6"/>
                            </svg>
                        </a>
                    </div>
                    <div class="memos-list">
                        ${recentMemos.length === 0 ? `
                            <div class="empty-state">
                                <svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1">
                                    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
                                    <polyline points="14,2 14,8 20,8"/>
                                </svg>
                                <h3>لا توجد مذكرات</h3>
                                <p>ابدأ بإضافة مذكرة جديدة</p>
                            </div>
                        ` : recentMemos.map(memo => `
                            <div class="memo-item" data-id="${memo.id}" data-type="${memo.type}">
                                <div class="memo-status ${memo.type}"></div>
                                <div class="memo-info">
                                    <div class="memo-ref">${memo.referenceNumber}</div>
                                    <div class="memo-subject">${memo.subject}</div>
                                </div>
                                <div class="memo-date">${this.formatDate(memo.exportDate || memo.receivedDate)}</div>
                            </div>
                        `).join('')}
                    </div>
                </div>
            </div>
        `;
    }

    // صفحة المذكرات
    renderMemosPage(type) {
        const memos = type === 'outgoing' ? this.state.outgoingMemos : this.state.incomingMemos;
        const statuses = type === 'outgoing'
            ? [{ value: 'follow', label: 'قيد المتابعة', color: 'follow' }, { value: 'completed', label: 'تم الإنجاز', color: 'completed' }]
            : [
                { value: 'processing', label: 'قيد المعالجة', color: 'processing' },
                { value: 'exported', label: 'تم التصدير', color: 'exported' },
                { value: 'completed', label: 'تم الإنجاز', color: 'completed' },
                { value: 'impossible', label: 'غير ممكن', color: 'impossible' }
            ];

        return `
            <div class="page memos-page">
                <div class="search-bar">
                    <div class="search-input">
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <circle cx="11" cy="11" r="8"/>
                            <line x1="21" y1="21" x2="16.65" y2="16.65"/>
                        </svg>
                        <input type="text" id="search-input-${type}" placeholder="بحث...">
                    </div>
                    <button class="search-btn" data-type="${type}">
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <circle cx="11" cy="11" r="8"/>
                            <line x1="21" y1="21" x2="16.65" y2="16.65"/>
                        </svg>
                    </button>
                    <button class="filter-btn" id="toggle-filters-${type}">
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <polygon points="22,3 2,3 10,12.46 10,19 14,21 14,12.46"/>
                        </svg>
                    </button>
                </div>

                <div class="advanced-filters" id="filters-${type}">
                    <div class="filter-row">
                        <div class="filter-group">
                            <label>الجهة</label>
                            <select id="filter-department-${type}">
                                <option value="">الكل</option>
                            </select>
                        </div>
                        <div class="filter-group">
                            <label>الحالة</label>
                            <select id="filter-status-${type}">
                                <option value="">الكل</option>
                                ${statuses.map(s => `<option value="${s.value}">${s.label}</option>`).join('')}
                            </select>
                        </div>
                    </div>
                    <div class="filter-row">
                        <div class="filter-group">
                            <label>من تاريخ</label>
                            <input type="date" id="filter-date-from-${type}">
                        </div>
                        <div class="filter-group">
                            <label>إلى تاريخ</label>
                            <input type="date" id="filter-date-to-${type}">
                        </div>
                    </div>
                    <div class="filter-actions">
                        <button class="btn btn-secondary" onclick="app.clearFilters('${type}')">مسح</button>
                        <button class="btn btn-primary" onclick="app.applyFilters('${type}')">تطبيق</button>
                    </div>
                </div>

                <div class="memos-list-container" id="memos-list-${type}">
                    ${memos.length === 0 ? `
                        <div class="empty-state">
                            <svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1">
                                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
                                <polyline points="14,2 14,8 20,8"/>
                            </svg>
                            <h3>لا توجد مذكرات ${type === 'outgoing' ? 'صادرة' : 'واردة'}</h3>
                            <p>اضغط على + لإضافة مذكرة جديدة</p>
                        </div>
                    ` : memos.map(memo => `
                        <div class="memo-card ${type}" data-id="${memo.id}">
                            <div class="memo-card-header">
                                <span class="memo-card-ref">${memo.referenceNumber}</span>
                                <div class="memo-card-actions">
                                    <button class="memo-action-btn edit" onclick="app.editMemo('${type}', '${memo.id}')">
                                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                            <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/>
                                            <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>
                                        </svg>
                                    </button>
                                    <button class="memo-action-btn delete" onclick="app.deleteMemo('${type}', '${memo.id}')">
                                        <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                            <polyline points="3,6 5,6 21,6"/>
                                            <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>
                                        </svg>
                                    </button>
                                </div>
                            </div>
                            <div class="memo-card-body">
                                <div class="memo-card-subject">${memo.subject}</div>
                                <div class="memo-card-department">
                                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                        <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/>
                                        <circle cx="12" cy="7" r="4"/>
                                    </svg>
                                    ${memo.department || memo.sourceDepartment}
                                </div>
                            </div>
                            <div class="memo-card-footer">
                                <span class="memo-card-date">${this.formatDate(memo.exportDate || memo.receivedDate)}</span>
                                <span class="memo-card-status ${this.getStatusColor(memo.status)}">${this.getStatusLabel(memo.status, type)}</span>
                            </div>
                        </div>
                    `).join('')}
                </div>
            </div>
        `;
    }

    setupMemosSearch(type) {
        const searchInput = document.getElementById(`search-input-${type}`);
        const filterBtn = document.getElementById(`toggle-filters-${type}`);
        const filters = document.getElementById(`filters-${type}`);

        if (searchInput) {
            searchInput.addEventListener('input', (e) => this.searchMemos(type, e.target.value));
        }

        if (filterBtn && filters) {
            filterBtn.addEventListener('click', () => filters.classList.toggle('open'));
        }

        // ملء قوائم الجهات
        const departmentSelect = document.getElementById(`filter-department-${type}`);
        if (departmentSelect) {
            const deptType = type === 'outgoing' ? 'target' : 'source';
            const filteredDepts = this.state.departments.filter(d => d.type === deptType);
            filteredDepts.forEach(d => {
                const option = document.createElement('option');
                option.value = d.name;
                option.textContent = d.name;
                departmentSelect.appendChild(option);
            });
        }
    }

    searchMemos(type, query) {
        query = query.toLowerCase();
        const memos = type === 'outgoing' ? this.state.outgoingMemos : this.state.incomingMemos;
        const filtered = memos.filter(m =>
            m.referenceNumber.toLowerCase().includes(query) ||
            m.subject.toLowerCase().includes(query) ||
            (m.department || m.sourceDepartment || '').toLowerCase().includes(query)
        );
        this.renderFilteredMemos(type, filtered);
    }

    applyFilters(type) {
        const deptFilter = document.getElementById(`filter-department-${type}`).value;
        const statusFilter = document.getElementById(`filter-status-${type}`).value;
        const dateFrom = document.getElementById(`filter-date-from-${type}`).value;
        const dateTo = document.getElementById(`filter-date-to-${type}`).value;

        const memos = type === 'outgoing' ? this.state.outgoingMemos : this.state.incomingMemos;
        const filtered = memos.filter(m => {
            const dept = m.department || m.sourceDepartment;
            const date = m.exportDate || m.receivedDate;

            if (deptFilter && dept !== deptFilter) return false;
            if (statusFilter && m.status !== statusFilter) return false;
            if (dateFrom && date < dateFrom) return false;
            if (dateTo && date > dateTo) return false;

            return true;
        });

        this.renderFilteredMemos(type, filtered);
    }

    clearFilters(type) {
        document.getElementById(`filter-department-${type}`).value = '';
        document.getElementById(`filter-status-${type}`).value = '';
        document.getElementById(`filter-date-from-${type}`).value = '';
        document.getElementById(`filter-date-to-${type}`).value = '';
        this.applyFilters(type);
    }

    renderFilteredMemos(type, memos) {
        const container = document.getElementById(`memos-list-${type}`);
        if (!container) return;

        const statuses = type === 'outgoing'
            ? [{ value: 'follow', label: 'قيد المتابعة' }, { value: 'completed', label: 'تم الإنجاز' }]
            : [
                { value: 'processing', label: 'قيد المعالجة' },
                { value: 'exported', label: 'تم التصدير' },
                { value: 'completed', label: 'تم الإنجاز' },
                { value: 'impossible', label: 'غير ممكن' }
            ];

        container.innerHTML = memos.length === 0 ? `
            <div class="empty-state">
                <h3>لا توجد نتائج</h3>
                <p>جرب تغيير معايير البحث</p>
            </div>
        ` : memos.map(memo => `
            <div class="memo-card ${type}" data-id="${memo.id}">
                <div class="memo-card-header">
                    <span class="memo-card-ref">${memo.referenceNumber}</span>
                    <div class="memo-card-actions">
                        <button class="memo-action-btn edit" onclick="app.editMemo('${type}', '${memo.id}')">
                            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/>
                                <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>
                            </svg>
                        </button>
                        <button class="memo-action-btn delete" onclick="app.deleteMemo('${type}', '${memo.id}')">
                            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                <polyline points="3,6 5,6 21,6"/>
                                <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>
                            </svg>
                        </button>
                    </div>
                </div>
                <div class="memo-card-body">
                    <div class="memo-card-subject">${memo.subject}</div>
                    <div class="memo-card-department">
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                            <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2"/>
                            <circle cx="12" cy="7" r="4"/>
                        </svg>
                        ${memo.department || memo.sourceDepartment}
                    </div>
                </div>
                <div class="memo-card-footer">
                    <span class="memo-card-date">${this.formatDate(memo.exportDate || memo.receivedDate)}</span>
                    <span class="memo-card-status ${this.getStatusColor(memo.status)}">${this.getStatusLabel(memo.status, type)}</span>
                </div>
            </div>
        `).join('');
    }

    // صفحة الأرشيف
    renderArchivePage() {
        const allAttachments = [
            ...this.state.outgoingMemos.map(m => ({ ...m, type: 'outgoing' })),
            ...this.state.incomingMemos.map(m => ({ ...m, type: 'incoming' }))
        ].filter(m => m.attachments && m.attachments.length > 0);

        const years = [...new Set(allAttachments.map(m => new Date(m.exportDate || m.receivedDate).getFullYear()))].sort().reverse();

        return `
            <div class="page archive-page">
                <div class="archive-filters">
                    <div class="archive-filter-row">
                        <span style="font-weight: 500; margin-left: auto;">التصنيف:</span>
                        <button class="filter-chip active" data-filter="all">الكل</button>
                        <button class="filter-chip" data-filter="outgoing">الصادر</button>
                        <button class="filter-chip" data-filter="incoming">الوارد</button>
                    </div>
                    <div class="archive-filter-row">
                        <select id="archive-year" style="padding: 8px 12px; border-radius: 8px; border: 1px solid var(--bg-tertiary);">
                            <option value="">جميع السنوات</option>
                            ${years.map(y => `<option value="${y}">${y}</option>`).join('')}
                        </select>
                        <div class="search-input" style="flex: 1; background: var(--bg-primary); border-radius: 8px; padding: 8px 12px;">
                            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                <circle cx="11" cy="11" r="8"/>
                                <line x1="21" y1="21" x2="16.65" y2="16.65"/>
                            </svg>
                            <input type="text" id="archive-search" placeholder="بحث في الملفات..." style="border: none; background: transparent;">
                        </div>
                    </div>
                </div>

                <div class="archive-files" id="archive-files">
                    ${allAttachments.length === 0 ? `
                        <div class="empty-state">
                            <svg width="64" height="64" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1">
                                <polyline points="21,8 21,21 3,21 3,8"/>
                                <rect x="1" y="3" width="22" height="5"/>
                            </svg>
                            <h3>لا توجد ملفات مؤرشفة</h3>
                            <p>قم بإضافة مرفقات للمذكرات لحفظها في الأرشيف</p>
                        </div>
                    ` : allAttachments.map(memo => `
                        <div class="archive-file" data-id="${memo.id}" data-type="${memo.type}">
                            <div class="file-icon ${memo.attachments[0]?.type || 'pdf'}">
                                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
                                    <polyline points="14,2 14,8 20,8"/>
                                </svg>
                            </div>
                            <div class="file-info">
                                <div class="file-name">${memo.referenceNumber} - ${memo.subject.substring(0, 30)}...</div>
                                <div class="file-meta">${memo.type === 'outgoing' ? 'صادر' : 'وارد'} | ${this.formatDate(memo.exportDate || memo.receivedDate)}</div>
                            </div>
                            <div class="file-actions">
                                <button class="memo-action-btn" onclick="app.viewFile('${memo.id}', '${memo.type}')">
                                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                        <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/>
                                        <circle cx="12" cy="12" r="3"/>
                                    </svg>
                                </button>
                                <button class="memo-action-btn" onclick="app.downloadFile('${memo.id}', '${memo.type}')">
                                    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                        <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
                                        <polyline points="7,10 12,15 17,10"/>
                                        <line x1="12" y1="15" x2="12" y2="3"/>
                                    </svg>
                                </button>
                            </div>
                        </div>
                    `).join('')}
                </div>
            </div>
        `;
    }

    // صفحة التقارير
    renderReportsPage() {
        const currentYear = new Date().getFullYear();
        const years = Array.from({ length: 5 }, (_, i) => currentYear - i);

        return `
            <div class="page">
                <div id="report-modal" class="modal open">
                    <div class="modal-overlay"></div>
                    <div class="modal-content modal-large" style="position: relative; max-height: 90vh;">
                        <div class="modal-header">
                            <h3>التقارير والإحصائيات</h3>
                            <button class="close-modal" onclick="document.getElementById('report-modal').classList.remove('open'); document.body.classList.remove('modal-open');">
                                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                    <line x1="18" y1="6" x2="6" y2="18"/>
                                    <line x1="6" y1="6" x2="18" y2="18"/>
                                </svg>
                            </button>
                        </div>
                        <div class="modal-body">
                            <div class="report-filters">
                                <div class="filter-group">
                                    <label>الفترة</label>
                                    <div class="filter-tabs">
                                        <button class="filter-tab active" data-type="daily">يومي</button>
                                        <button class="filter-tab" data-type="monthly">شهري</button>
                                        <button class="filter-tab" data-type="yearly">سنوي</button>
                                    </div>
                                </div>
                                <div class="filter-group" id="date-filter">
                                    <label>التاريخ</label>
                                    <input type="date" id="report-date" value="${new Date().toISOString().split('T')[0]}">
                                </div>
                                <div class="filter-group hidden" id="month-filter">
                                    <label>الشهر</label>
                                    <input type="month" id="report-month" value="${new Date().toISOString().slice(0, 7)}">
                                </div>
                                <div class="filter-group hidden" id="year-filter">
                                    <label>السنة</label>
                                    <select id="report-year">
                                        ${years.map(y => `<option value="${y}">${y}</option>`).join('')}
                                    </select>
                                </div>
                                <div class="filter-group">
                                    <label>النوع</label>
                                    <select id="report-memo-type">
                                        <option value="all">الكل</option>
                                        <option value="outgoing">الصادر</option>
                                        <option value="incoming">الوارد</option>
                                    </select>
                                </div>
                                <button class="btn btn-primary" id="generate-report" style="align-self: flex-end;">
                                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                        <circle cx="11" cy="11" r="8"/>
                                        <line x1="21" y1="21" x2="16.65" y2="16.65"/>
                                    </svg>
                                    عرض
                                </button>
                            </div>
                            <div class="report-tabs">
                                <button class="report-tab active" data-view="detailed">تفصيلي</button>
                                <button class="report-tab" data-view="statistical">إحصائي</button>
                                <button class="report-tab" data-view="percentage">نسبوي</button>
                            </div>
                            <div class="report-content" id="report-content">
                                <div class="empty-state">
                                    <h3>اختر الفترة واضغط عرض</h3>
                                    <p>سيتم عرض التقرير هنا</p>
                                </div>
                            </div>
                        </div>
                        <div class="modal-footer" style="flex-wrap: wrap; gap: 8px;">
                            <button class="btn btn-outline" id="print-report">
                                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                    <polyline points="6,9 6,2 18,2 18,9"/>
                                    <path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/>
                                    <rect x="6" y="14" width="12" height="8"/>
                                </svg>
                                طباعة
                            </button>
                            <button class="btn btn-outline" id="export-excel">
                                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
                                    <polyline points="14,2 14,8 20,8"/>
                                    <line x1="8" y1="13" x2="16" y2="13"/>
                                    <line x1="8" y1="17" x2="16" y2="17"/>
                                </svg>
                                Excel
                            </button>
                            <button class="btn btn-primary" id="export-pdf">
                                <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                    <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
                                    <polyline points="14,2 14,8 20,8"/>
                                </svg>
                                PDF
                            </button>
                        </div>
                    </div>
                </div>
            </div>
        `;
    }

    setupReportFilters() {
        // تبديل فلاتر التاريخ
        document.querySelectorAll('.filter-tab').forEach(tab => {
            tab.addEventListener('click', (e) => {
                document.querySelectorAll('.filter-tab').forEach(t => t.classList.remove('active'));
                e.target.classList.add('active');

                const type = e.target.dataset.type;
                document.getElementById('date-filter').classList.toggle('hidden', type !== 'daily');
                document.getElementById('month-filter').classList.toggle('hidden', type !== 'monthly');
                document.getElementById('year-filter').classList.toggle('hidden', type !== 'yearly');
            });
        });

        // تبديل عرض التقرير
        document.querySelectorAll('.report-tab').forEach(tab => {
            tab.addEventListener('click', (e) => {
                document.querySelectorAll('.report-tab').forEach(t => t.classList.remove('active'));
                e.target.classList.add('active');
            });
        });

        // توليد التقرير
        document.getElementById('generate-report').addEventListener('click', () => this.generateReport());

        // الطباعة والتصدير
        document.getElementById('print-report').addEventListener('click', () => this.printReport());
        document.getElementById('export-excel').addEventListener('click', () => this.exportToExcel());
        document.getElementById('export-pdf').addEventListener('click', () => this.exportToPDF());
    }

    generateReport() {
        const periodType = document.querySelector('.filter-tab.active').dataset.type;
        const viewType = document.querySelector('.report-tab.active').dataset.view;
        const memoType = document.getElementById('report-memo-type').value;

        let startDate, endDate;
        const now = new Date();

        switch (periodType) {
            case 'daily':
                startDate = document.getElementById('report-date').value;
                endDate = startDate;
                break;
            case 'monthly':
                const [year, month] = document.getElementById('report-month').value.split('-');
                startDate = `${year}-${month}-01`;
                endDate = new Date(year, month, 0).toISOString().split('T')[0];
                break;
            case 'yearly':
                const yearVal = document.getElementById('report-year').value;
                startDate = `${yearVal}-01-01`;
                endDate = `${yearVal}-12-31`;
                break;
        }

        // تجميع البيانات
        let data = [];

        if (memoType === 'all' || memoType === 'outgoing') {
            const outgoing = this.state.outgoingMemos.filter(m => {
                const date = m.exportDate;
                return date >= startDate && date <= endDate;
            });
            data = [...data, ...outgoing.map(m => ({ ...m, type: 'outgoing' }))];
        }

        if (memoType === 'all' || memoType === 'incoming') {
            const incoming = this.state.incomingMemos.filter(m => {
                const date = m.receivedDate;
                return date >= startDate && date <= endDate;
            });
            data = [...data, ...incoming.map(m => ({ ...m, type: 'incoming' }))];
        }

        this.renderReport(data, viewType);
    }

    renderReport(data, viewType) {
        const container = document.getElementById('report-content');
        if (!container) return;

        if (data.length === 0) {
            container.innerHTML = `
                <div class="empty-state">
                    <h3>لا توجد بيانات</h3>
                    <p>لا توجد مذكرات في الفترة المحددة</p>
                </div>
            `;
            return;
        }

        switch (viewType) {
            case 'detailed':
                container.innerHTML = `
                    <table class="report-table">
                        <thead>
                            <tr>
                                <th>الرقم</th>
                                <th>النوع</th>
                                <th>الموضوع</th>
                                <th>الجهة</th>
                                <th>التاريخ</th>
                                <th>الحالة</th>
                            </tr>
                        </thead>
                        <tbody>
                            ${data.map(m => `
                                <tr>
                                    <td>${m.referenceNumber}</td>
                                    <td>${m.type === 'outgoing' ? 'صادر' : 'وارد'}</td>
                                    <td>${m.subject.substring(0, 50)}...</td>
                                    <td>${m.department || m.sourceDepartment}</td>
                                    <td>${this.formatDate(m.exportDate || m.receivedDate)}</td>
                                    <td><span class="memo-card-status ${this.getStatusColor(m.status)}">${this.getStatusLabel(m.status, m.type)}</span></td>
                                </tr>
                            `).join('')}
                        </tbody>
                    </table>
                `;
                break;

            case 'statistical':
                const stats = {
                    total: data.length,
                    outgoing: data.filter(m => m.type === 'outgoing').length,
                    incoming: data.filter(m => m.type === 'incoming').length,
                    follow: data.filter(m => m.status === 'follow').length,
                    processing: data.filter(m => m.status === 'processing').length,
                    completed: data.filter(m => m.status === 'completed').length,
                    exported: data.filter(m => m.status === 'exported').length,
                    impossible: data.filter(m => m.status === 'impossible').length
                };

                container.innerHTML = `
                    <div class="report-summary">
                        <div class="summary-card">
                            <div class="summary-value">${stats.total}</div>
                            <div class="summary-label">الإجمالي</div>
                        </div>
                        <div class="summary-card">
                            <div class="summary-value" style="color: var(--primary);">${stats.outgoing}</div>
                            <div class="summary-label">الصادر</div>
                        </div>
                        <div class="summary-card">
                            <div class="summary-value" style="color: var(--secondary);">${stats.incoming}</div>
                            <div class="summary-label">الوارد</div>
                        </div>
                        <div class="summary-card">
                            <div class="summary-value" style="color: var(--status-follow);">${stats.follow + stats.processing}</div>
                            <div class="summary-label">قيد المتابعة</div>
                        </div>
                        <div class="summary-card">
                            <div class="summary-value" style="color: var(--status-completed);">${stats.completed}</div>
                            <div class="summary-label">تم الإنجاز</div>
                        </div>
                    </div>
                `;
                break;

            case 'percentage':
                const total = data.length;
                const percentages = {
                    follow: { count: data.filter(m => m.status === 'follow' || m.status === 'processing').length, color: 'follow' },
                    completed: { count: data.filter(m => m.status === 'completed').length, color: 'completed' },
                    exported: { count: data.filter(m => m.status === 'exported').length, color: 'exported' },
                    impossible: { count: data.filter(m => m.status === 'impossible').length, color: 'impossible' }
                };

                container.innerHTML = `
                    <div class="percentage-chart">
                        ${Object.entries(percentages).map(([key, val]) => `
                            <div class="percentage-item">
                                <span class="percentage-label">${this.getStatusLabel(key, 'outgoing')}</span>
                                <div class="percentage-bar">
                                    <div class="percentage-fill ${val.color}" style="width: ${(val.count / total * 100)}%;"></div>
                                </div>
                                <span class="percentage-value">${Math.round(val.count / total * 100)}%</span>
                            </div>
                        `).join('')}
                    </div>
                `;
                break;
        }

        this.currentReportData = data;
    }

    // صفحة الإعدادات
    renderSettingsPage() {
        const isDark = this.state.settings.theme === 'dark';
        const isLocked = this.state.settings.appLocked === 'true';

        return `
            <div class="page settings-page">
                <div class="settings-section">
                    <div class="settings-header">المظهر</div>
                    <div class="settings-item" id="toggle-theme">
                        <div class="settings-item-icon">
                            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                ${isDark ? '<circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/>' : '<path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/>'}
                            </svg>
                        </div>
                        <div class="settings-item-content">
                            <span class="settings-item-title">الوضع الليلي</span>
                            <span class="settings-item-subtitle">${isDark ? 'مفعّل' : 'معطّل'}</span>
                        </div>
                        <div class="toggle ${isDark ? 'active' : ''}">
                            <div class="toggle-knob"></div>
                        </div>
                    </div>
                </div>

                <div class="settings-section">
                    <div class="settings-header">الأمان</div>
                    <div class="settings-item" id="toggle-lock">
                        <div class="settings-item-icon">
                            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                <rect x="3" y="11" width="18" height="11" rx="2" ry="2"/>
                                <path d="M7 11V7a5 5 0 0 1 10 0v4"/>
                            </svg>
                        </div>
                        <div class="settings-item-content">
                            <span class="settings-item-title">قفل التطبيق</span>
                            <span class="settings-item-subtitle">${isLocked ? 'مفعّل' : 'معطّل'}</span>
                        </div>
                        <div class="toggle ${isLocked ? 'active' : ''}">
                            <div class="toggle-knob"></div>
                        </div>
                    </div>
                    <div class="settings-item" id="change-pin">
                        <div class="settings-item-icon">
                            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                <rect x="3" y="11" width="18" height="11" rx="2" ry="2"/>
                                <path d="M7 11V7a5 5 0 0 1 10 0v4"/>
                            </svg>
                        </div>
                        <div class="settings-item-content">
                            <span class="settings-item-title">تغيير رمز PIN</span>
                            <span class="settings-item-subtitle">تغيير رمز القفل</span>
                        </div>
                        <div class="settings-item-action">
                            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                <polyline points="9,18 15,12 9,6"/>
                            </svg>
                        </div>
                    </div>
                </div>

                <div class="settings-section">
                    <div class="settings-header">النسخ الاحتياطي</div>
                    <div class="settings-item" id="backup-data">
                        <div class="settings-item-icon">
                            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
                                <polyline points="17,8 12,3 7,8"/>
                                <line x1="12" y1="3" x2="12" y2="15"/>
                            </svg>
                        </div>
                        <div class="settings-item-content">
                            <span class="settings-item-title">نسخ احتياطي</span>
                            <span class="settings-item-subtitle">تصدير البيانات</span>
                        </div>
                        <div class="settings-item-action">
                            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                <polyline points="9,18 15,12 9,6"/>
                            </svg>
                        </div>
                    </div>
                    <div class="settings-item" id="restore-data">
                        <div class="settings-item-icon">
                            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"/>
                                <polyline points="7,10 12,15 17,10"/>
                                <line x1="12" y1="15" x2="12" y2="3"/>
                            </svg>
                        </div>
                        <div class="settings-item-content">
                            <span class="settings-item-title">استعادة</span>
                            <span class="settings-item-subtitle">استيراد البيانات</span>
                        </div>
                        <div class="settings-item-action">
                            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                <polyline points="9,18 15,12 9,6"/>
                            </svg>
                        </div>
                    </div>
                </div>

                <div class="settings-section">
                    <div class="settings-header">حول</div>
                    <div class="settings-item">
                        <div class="settings-item-icon">
                            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                                <circle cx="12" cy="12" r="10"/>
                                <line x1="12" y1="16" x2="12" y2="12"/>
                                <line x1="12" y1="8" x2="12.01" y2="8"/>
                            </svg>
                        </div>
                        <div class="settings-item-content">
                            <span class="settings-item-title">نظام إدارة المراسلات</span>
                            <span class="settings-item-subtitle">الإصدار 1.0.0</span>
                        </div>
                    </div>
                </div>
            </div>
        `;
    }

    setupSettingsListeners() {
        // تبديل الثيم
        document.getElementById('toggle-theme')?.addEventListener('click', () => this.toggleTheme());

        // تبديل القفل
        document.getElementById('toggle-lock')?.addEventListener('click', () => this.toggleLock());

        // تغيير PIN
        document.getElementById('change-pin')?.addEventListener('click', () => this.showChangePinDialog());

        // النسخ الاحتياطي
        document.getElementById('backup-data')?.addEventListener('click', () => this.backupData());

        // الاستعادة
        document.getElementById('restore-data')?.addEventListener('click', () => this.restoreData());
    }

    // تحديث الإحصائيات
    updateStats() {
        const stats = this.state.getStats();

        document.getElementById('outgoing-count').textContent = stats.totalOutgoing;
        document.getElementById('incoming-count').textContent = stats.totalIncoming;
        document.getElementById('notification-count').textContent = stats.pendingFollow + stats.pendingProcess;
    }

    // وظائف المساعدة
    toggleSideNav() {
        document.getElementById('side-nav').classList.toggle('open');
    }

    toggleTheme() {
        document.body.classList.toggle('dark-theme');
        const isDark = document.body.classList.contains('dark-theme');
        this.state.saveSetting('theme', isDark ? 'dark' : 'light');
        this.showToast(isDark ? 'تم تفعيل الوضع الليلي' : 'تم تفعيل الوضع النهاري', 'success');

        // إعادة تحميل الإعدادات
        this.loadPage(this.state.currentPage);
    }

    toggleLock() {
        const isLocked = this.state.settings.appLocked === 'true';
        this.state.saveSetting('appLocked', (!isLocked).toString());
        this.showToast(!isLocked ? 'تم تفعيل قفل التطبيق' : 'تم إلغاء قفل التطبيق', 'success');
        this.loadPage('settings');
    }

    showChangePinDialog() {
        // نافذة بسيطة لتغيير PIN (يمكن تحسينها)
        const pin = prompt('أدخل رمز PIN الجديد (4 أرقام):');
        if (pin && pin.length >= 4) {
            this.state.saveSetting('pin', pin);
            this.showToast('تم تغيير رمز PIN بنجاح', 'success');
        }
    }

    async backupData() {
        try {
            const data = {
                outgoingMemos: this.state.outgoingMemos,
                incomingMemos: this.state.incomingMemos,
                departments: this.state.departments,
                users: this.state.users,
                settings: this.state.settings,
                backupDate: new Date().toISOString()
            };

            const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
            const url = URL.createObjectURL(blob);
            const a = document.createElement('a');
            a.href = url;
            a.download = `memos-backup-${new Date().toISOString().split('T')[0]}.json`;
            a.click();
            URL.revokeObjectURL(url);

            this.showToast('تم تصدير البيانات بنجاح', 'success');
        } catch (error) {
            this.showToast('حدث خطأ أثناء تصدير البيانات', 'error');
        }
    }

    async restoreData() {
        const input = document.createElement('input');
        input.type = 'file';
        input.accept = '.json';
        input.onchange = async (e) => {
            const file = e.target.files[0];
            if (file) {
                try {
                    const text = await file.text();
                    const data = JSON.parse(text);

                    if (data.outgoingMemos) {
                        await this.db.clear('outgoingMemos');
                        for (const m of data.outgoingMemos) {
                            await this.db.add('outgoingMemos', m);
                        }
                    }
                    if (data.incomingMemos) {
                        await this.db.clear('incomingMemos');
                        for (const m of data.incomingMemos) {
                            await this.db.add('incomingMemos', m);
                        }
                    }

                    await this.state.loadData();
                    this.updateStats();
                    this.showToast('تم استعادة البيانات بنجاح', 'success');
                } catch (error) {
                    this.showToast('حدث خطأ أثناء استعادة البيانات', 'error');
                }
            }
        };
        input.click();
    }

    showAddMemoModal(type) {
        const modal = document.getElementById('add-memo-modal');
        const form = document.getElementById('memo-form');
        const title = document.getElementById('modal-title');
        const memoTypeInput = document.getElementById('memo-type');
        const statusSelect = document.getElementById('status');
        const exportDateGroup = document.getElementById('export-date-group');

        // إعادة تعيين النموذج
        form.reset();
        document.getElementById('memo-id').value = '';
        document.getElementById('attachments-list').innerHTML = '';

        // تعيين النوع
        memoTypeInput.value = type;
        title.textContent = type === 'outgoing' ? 'إضافة مذكرة صادرة' : 'إضافة مذكرة واردة';

        // تعيين التاريخ الافتراضي
        document.getElementById('memo-date').value = new Date().toISOString().split('T')[0];

        // ملء القوائم المنسدلة
        this.populateDropdowns(type);

        // تعيين الحالات
        statusSelect.innerHTML = type === 'outgoing'
            ? '<option value="follow">قيد المتابعة</option><option value="completed">تم الإنجاز</option>'
            : '<option value="processing">قيد المعالجة</option><option value="exported">تم التصدير</option><option value="completed">تم الإنجاز</option><option value="impossible">غير ممكن</option>';

        // إظهار حقل تاريخ التصدير للوارد
        exportDateGroup.style.display = type === 'incoming' ? 'block' : 'none';

        modal.classList.remove('hidden');
        modal.classList.add('open');
        document.body.classList.add('modal-open');
    }

    hideAddMemoModal() {
        const modal = document.getElementById('add-memo-modal');
        modal.classList.add('hidden');
        modal.classList.remove('open');
        document.body.classList.remove('modal-open');
    }

    hideReportModal() {
        document.getElementById('report-modal').classList.remove('open');
        document.body.classList.remove('modal-open');
    }

    populateDropdowns(type) {
        const deptSelect = document.getElementById('department');
        const assignSelect = document.getElementById('assigned-to');

        const deptType = type === 'outgoing' ? 'target' : 'source';
        const filteredDepts = this.state.departments.filter(d => d.type === deptType);

        deptSelect.innerHTML = '<option value="">اختر الجهة...</option>';
        filteredDepts.forEach(d => {
            deptSelect.innerHTML += `<option value="${d.name}">${d.name}</option>`;
        });

        assignSelect.innerHTML = '<option value="">اختر المعني...</option>';
        this.state.users.forEach(u => {
            assignSelect.innerHTML += `<option value="${u.name}">${u.name}</option>`;
        });
    }

    generateReferenceNumber() {
        const type = document.getElementById('memo-type').value;
        const now = new Date();
        const prefix = type === 'outgoing' ? 'ص' : 'و';
        const year = now.getFullYear();
        const random = Math.floor(Math.random() * 10000).toString().padStart(4, '0');
        document.getElementById('reference-number').value = `${prefix}-${year}-${random}`;
    }

    async addNewDepartment() {
        const name = prompt('أدخل اسم الجهة الجديدة:');
        if (name) {
            const type = document.getElementById('memo-type').value === 'outgoing' ? 'target' : 'source';
            const dept = { id: 'd' + Date.now(), name, type };
            await this.db.add('departments', dept);
            this.state.departments.push(dept);
            this.populateDropdowns(document.getElementById('memo-type').value);
            this.showToast('تم إضافة الجهة بنجاح', 'success');
        }
    }

    async addNewAssignee() {
        const name = prompt('أدخل اسم المعني الجديد:');
        if (name) {
            const user = { id: 'u' + Date.now(), name, role: 'user' };
            await this.db.add('users', user);
            this.state.users.push(user);
            this.populateDropdowns(document.getElementById('memo-type').value);
            this.showToast('تم إضافة المعني بنجاح', 'success');
        }
    }

    captureImage(source) {
        const input = document.getElementById('file-input');
        if (source === 'pdf') {
            input.accept = '.pdf';
        } else {
            input.accept = source === 'camera' ? 'image/*' : 'image/*';
        }
        input.click();
    }

    handleFileSelect(e) {
        const files = e.target.files;
        const list = document.getElementById('attachments-list');

        for (const file of files) {
            const item = document.createElement('div');
            item.className = 'attachment-item';
            item.innerHTML = `
                <span>${file.name}</span>
                <button type="button" onclick="this.parentElement.remove()">
                    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                        <line x1="18" y1="6" x2="6" y2="18"/>
                        <line x1="6" y1="6" x2="18" y2="18"/>
                    </svg>
                </button>
            `;
            list.appendChild(item);
        }
    }

    async handleFormSubmit(e) {
        e.preventDefault();

        const id = document.getElementById('memo-id').value || 'm' + Date.now();
        const type = document.getElementById('memo-type').value;
        const memo = {
            id,
            referenceNumber: document.getElementById('reference-number').value,
            subject: document.getElementById('subject').value,
            department: type === 'outgoing' ? document.getElementById('department').value : null,
            sourceDepartment: type === 'incoming' ? document.getElementById('department').value : null,
            status: document.getElementById('status').value,
            assignedTo: document.getElementById('assigned-to').value,
            notes: document.getElementById('notes').value,
            exportDate: type === 'outgoing' ? document.getElementById('memo-date').value : null,
            receivedDate: type === 'incoming' ? document.getElementById('memo-date').value : null,
            exportDateForIncoming: type === 'incoming' ? document.getElementById('export-date').value : null,
            updatedAt: new Date().toISOString()
        };

        if (!document.getElementById('memo-id').value) {
            memo.createdAt = new Date().toISOString();
        }

        const storeName = type === 'outgoing' ? 'outgoingMemos' : 'incomingMemos';

        try {
            const existing = await this.db.get(storeName, id);
            if (existing) {
                await this.db.update(storeName, memo);
            } else {
                await this.db.add(storeName, memo);
            }

            await this.state.loadData();
            this.updateStats();
            this.hideAddMemoModal();
            this.showToast('تم حفظ المذكرة بنجاح', 'success');
            this.navigateTo(type);
        } catch (error) {
            this.showToast('حدث خطأ أثناء الحفظ', 'error');
        }
    }

    async editMemo(type, id) {
        const storeName = type === 'outgoing' ? 'outgoingMemos' : 'incomingMemos';
        const memo = await this.db.get(storeName, id);

        if (memo) {
            this.showAddMemoModal(type);

            document.getElementById('memo-id').value = memo.id;
            document.getElementById('reference-number').value = memo.referenceNumber;
            document.getElementById('memo-date').value = memo.exportDate || memo.receivedDate;
            document.getElementById('subject').value = memo.subject;
            document.getElementById('department').value = memo.department || memo.sourceDepartment;
            document.getElementById('assigned-to').value = memo.assignedTo;
            document.getElementById('status').value = memo.status;
            document.getElementById('notes').value = memo.notes || '';

            if (type === 'incoming' && memo.exportDateForIncoming) {
                document.getElementById('export-date').value = memo.exportDateForIncoming;
            }
        }
    }

    async deleteMemo(type, id) {
        if (confirm('هل أنت متأكد من حذف هذه المذكرة؟')) {
            const storeName = type === 'outgoing' ? 'outgoingMemos' : 'incomingMemos';
            await this.db.delete(storeName, id);
            await this.state.loadData();
            this.updateStats();
            this.showToast('تم حذف المذكرة بنجاح', 'success');
            this.navigateTo(type);
        }
    }

    viewFile(id, type) {
        // فتح الملف (placeholder)
        this.showToast('جاري فتح الملف...', 'info');
    }

    downloadFile(id, type) {
        // تحميل الملف (placeholder)
        this.showToast('جاري تحميل الملف...', 'info');
    }

    printReport() {
        window.print();
    }

    exportToExcel() {
        if (!this.currentReportData) return;

        // إنشاء محتوى CSV
        const headers = ['الرقم', 'النوع', 'الموضوع', 'الجهة', 'التاريخ', 'الحالة'];
        const rows = this.currentReportData.map(m => [
            m.referenceNumber,
            m.type === 'outgoing' ? 'صادر' : 'وارد',
            m.subject,
            m.department || m.sourceDepartment,
            this.formatDate(m.exportDate || m.receivedDate),
            this.getStatusLabel(m.status, m.type)
        ]);

        const csvContent = [headers, ...rows].map(row => row.join(',')).join('\n');
        const blob = new Blob(['\ufeff' + csvContent], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `report-${new Date().toISOString().split('T')[0]}.csv`;
        a.click();
        URL.revokeObjectURL(url);

        this.showToast('تم تصدير التقرير بنجاح', 'success');
    }

    exportToPDF() {
        if (!this.currentReportData) return;

        // استخدام طباعة المتصفح كـ PDF
        this.showToast('جاري إنشاء ملف PDF...', 'info');
        setTimeout(() => window.print(), 500);
    }

    showNotifications() {
        const pending = this.state.outgoingMemos.filter(m => m.status === 'follow').length +
                       this.state.incomingMemos.filter(m => m.status === 'processing').length;

        if (pending > 0) {
            this.showToast(`لديك ${pending} مذكرة قيد المتابعة`, 'warning');
        } else {
            this.showToast('لا توجد إشعارات جديدة', 'info');
        }
    }

    // PIN
    handlePinInput(e) {
        const btn = e.target.closest('.pin-btn');
        if (!btn) return;

        const action = btn.dataset.action;
        const value = btn.dataset.value;
        const dots = document.querySelectorAll('.pin-dot');
        const currentLength = document.querySelectorAll('.pin-dot.filled').length;

        if (action === 'clear') {
            dots.forEach(d => d.classList.remove('filled'));
        } else if (action === 'delete') {
            if (currentLength > 0) {
                dots[currentLength - 1].classList.remove('filled');
            }
        } else if (value !== undefined && currentLength < 4) {
            dots[currentLength].classList.add('filled');

            if (currentLength === 3) {
                setTimeout(() => this.verifyPin(), 200);
            }
        }
    }

    verifyPin() {
        const dots = document.querySelectorAll('.pin-dot.filled');
        const pin = Array.from(dots).map(() => 'filled').join('');

        if (this.state.settings.pin === pin || this.state.settings.pin === '') {
            document.getElementById('lock-screen').classList.add('hidden');
        } else {
            dots.forEach(d => d.classList.remove('filled'));
            this.showToast('رمز PIN غير صحيح', 'error');
        }
    }

    // وظائف مساعدة
    formatDate(dateStr) {
        if (!dateStr) return '';
        const date = new Date(dateStr);
        return date.toLocaleDateString('ar-SA', { year: 'numeric', month: 'short', day: 'numeric' });
    }

    getStatusColor(status) {
        const colors = {
            follow: 'follow',
            completed: 'completed',
            processing: 'processing',
            exported: 'exported',
            impossible: 'impossible'
        };
        return colors[status] || 'follow';
    }

    getStatusLabel(status, type) {
        const labels = {
            follow: 'قيد المتابعة',
            completed: 'تم الإنجاز',
            processing: 'قيد المعالجة',
            exported: 'تم التصدير',
            impossible: 'غير ممكن'
        };
        return labels[status] || status;
    }

    showToast(message, type = 'info') {
        const container = document.getElementById('toast-container');
        const toast = document.createElement('div');
        toast.className = `toast ${type}`;

        const icons = {
            success: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"/><polyline points="22,4 12,14.01 9,11.01"/></svg>',
            error: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="15" y1="9" x2="9" y2="15"/><line x1="9" y1="9" x2="15" y2="15"/></svg>',
            warning: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>',
            info: '<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="10"/><line x1="12" y1="16" x2="12" y2="12"/><line x1="12" y1="8" x2="12.01" y2="8"/></svg>'
        };

        toast.innerHTML = `
            <span class="toast-icon">${icons[type]}</span>
            <span class="toast-message">${message}</span>
        `;

        container.appendChild(toast);

        setTimeout(() => {
            toast.style.opacity = '0';
            setTimeout(() => toast.remove(), 300);
        }, 3000);
    }
}

// ===========================================
// تهيئة التطبيق
// ===========================================
const app = new App();

// انتظار تحميل DOM
document.addEventListener('DOMContentLoaded', () => {
    app.init();
});

// تصدير للاستخدام العام
window.app = app;