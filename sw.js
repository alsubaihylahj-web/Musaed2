// ===========================================
// Service Worker لنظام إدارة المراسلات
// ===========================================

const CACHE_NAME = 'memos-app-v1';
const STATIC_ASSETS = [
    '/',
    '/index.html',
    '/css/styles.css',
    '/css/animations.css',
    '/js/app.js',
    '/manifest.json',
    '/assets/icons/icon.svg'
];

// تثبيت Service Worker
self.addEventListener('install', (event) => {
    console.log('[SW] Installing Service Worker...');
    event.waitUntil(
        caches.open(CACHE_NAME)
            .then((cache) => {
                console.log('[SW] Caching static assets');
                return cache.addAll(STATIC_ASSETS);
            })
            .then(() => self.skipWaiting())
    );
});

// تنشيط Service Worker
self.addEventListener('activate', (event) => {
    console.log('[SW] Activating Service Worker...');
    event.waitUntil(
        caches.keys()
            .then((cacheNames) => {
                return Promise.all(
                    cacheNames.map((cacheName) => {
                        if (cacheName !== CACHE_NAME) {
                            console.log('[SW] Deleting old cache:', cacheName);
                            return caches.delete(cacheName);
                        }
                    })
                );
            })
            .then(() => self.clients.claim())
    );
});

// اعتراض الطلبات
self.addEventListener('fetch', (event) => {
    // استراتيجيات مختلفة حسب نوع المحتوى
    event.respondWith(
        caches.match(event.request)
            .then((cachedResponse) => {
                // إذا كان هناك نسخة مخبأة
                if (cachedResponse) {
                    // تحديث مخبأة في الخلفية
                    fetchAndCache(event.request);
                    return cachedResponse;
                }

                // 否则 جلب من الشبكة
                return fetch(event.request)
                    .then((networkResponse) => {
                        // تخزين الموارد الثابتة فقط
                        if (isStaticAsset(event.request.url)) {
                            const responseToCache = networkResponse.clone();
                            caches.open(CACHE_NAME)
                                .then((cache) => {
                                    cache.put(event.request, responseToCache);
                                });
                        }
                        return networkResponse;
                    })
                    .catch(() => {
                        // إذا لم يكن هناك إنترنت ولا مخبأة، إرجاع صفحة offline
                        if (event.request.mode === 'navigate') {
                            return caches.match('/index.html');
                        }
                        return new Response('Offline', { status: 503 });
                    });
            })
    );
});

// تحديث المخبأة في الخلفية
function fetchAndCache(request) {
    return fetch(request)
        .then((response) => {
            if (response.ok) {
                const responseToCache = response.clone();
                caches.open(CACHE_NAME)
                    .then((cache) => {
                        cache.put(request, responseToCache);
                    });
            }
            return response;
        })
        .catch(() => {
            // تجاهل الأخطاء عند التحديث في الخلفية
        });
}

// فحص إذا كان الملف من الموارد الثابتة
function isStaticAsset(url) {
    return STATIC_ASSETS.some(asset => url.includes(asset)) ||
           url.endsWith('.css') ||
           url.endsWith('.js') ||
           url.endsWith('.html') ||
           url.endsWith('.svg') ||
           url.endsWith('.png') ||
           url.endsWith('.json');
}

// ===========================================
// إشعارات Push
// ===========================================
self.addEventListener('push', (event) => {
    const options = {
        body: event.data ? event.data.text() : 'لديك إشعار جديد',
        icon: '/assets/icons/icon-192.png',
        badge: '/assets/icons/icon-72.png',
        vibrate: [100, 50, 100],
        data: {
            dateOfArrival: Date.now(),
            primaryKey: 1
        },
        actions: [
            {
                action: 'view',
                title: 'عرض'
            },
            {
                action: 'dismiss',
                title: 'تجاهل'
            }
        ]
    };

    event.waitUntil(
        self.registration.showNotification('نظام إدارة المراسلات', options)
    );
});

// التعامل مع النقر على الإشعارات
self.addEventListener('notificationclick', (event) => {
    event.notification.close();

    if (event.action === 'view') {
        event.waitUntil(
            clients.openWindow('/')
        );
    }
});

// ===========================================
// مزامنة البيانات (Background Sync)
// ===========================================
self.addEventListener('sync', (event) => {
    if (event.tag === 'sync-memos') {
        event.waitUntil(syncMemos());
    }
});

async function syncMemos() {
    // هذا سيتم تنفيذه عندما يكون هناك اتصال بالإنترنت
    // ويمكن ربطه بـ Firebase Sync لاحقاً
    console.log('[SW] Syncing memos...');
}

// ===========================================
// Periodic Background Sync (إذا كان مدعوماً)
// ===========================================
self.addEventListener('periodicsync', (event) => {
    if (event.tag === 'check-new-memos') {
        event.waitUntil(checkNewMemos());
    }
});

async function checkNewMemos() {
    // فحص是否有新的备忘录
    console.log('[SW] Checking for new memos...');
}

// ===========================================
// Message Handling
// ===========================================
self.addEventListener('message', (event) => {
    if (event.data && event.data.type === 'SKIP_WAITING') {
        self.skipWaiting();
    }
});