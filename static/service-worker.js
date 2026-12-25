const CACHE_NAME = 'mondplay-v22';

// 서비스 워커 설치: 오프라인 캐시는 PWA 뱃지 조건 충족을 위해 기본적으로 구현
self.addEventListener('install', (event) => {
    event.waitUntil(
        caches.open(CACHE_NAME).then((cache) => {
            return cache.addAll([
                '/',
                '/static/css/style.css',
                '/static/css/player.css',
                '/static/css/dialog.css',
                '/static/css/context-menu.css',
                '/static/js/i18n.js',
                '/static/i18n/ko.json',
                '/static/i18n/en.json',
                '/static/i18n/ja.json',
                '/static/i18n/zh-CN.json',
                '/static/js/app.js',
                '/static/js/player.js',
                '/static/js/library.js',
                '/static/js/mini-player.js',
                '/static/js/playlist.js',
                '/static/js/song-info.js',
                '/static/js/stats.js',
                '/static/js/visualizer.js',
                '/static/js/color-theme.js',
                '/static/js/context-menu.js',
                '/static/js/equalizer.js',
                '/static/js/wrapped.js',
                '/static/img/icon-192.png',
                '/static/img/icon-512.png'
            ]).catch(err => {
                // 오프라인 캐시 실패해도 진행
                console.warn("일부 파일이 캐시되지 않았습니다.", err);
            });
        })
    );
    self.skipWaiting();
});

// 서비스 워커 활성화: 이전 캐시 정리
self.addEventListener('activate', (event) => {
    event.waitUntil(
        caches.keys().then((cacheNames) => {
            return Promise.all(
                cacheNames.map((cacheName) => {
                    if (cacheName !== CACHE_NAME) {
                        return caches.delete(cacheName);
                    }
                })
            );
        })
    );
    self.clients.claim();
});

// 패치: Network First 전략 (최신 파일 우선, 실패 시 오프라인 캐시 제공)
self.addEventListener('fetch', (event) => {
    if (event.request.method !== 'GET') {
        return;
    }

    const reqUrl = new URL(event.request.url);
    // 동일 출처만 캐싱하고 API 호출 및 오디오 미디어 파일은 제외
    if (reqUrl.origin !== self.location.origin) {
        return;
    }
    if (reqUrl.pathname.startsWith('/api/') || /\.(mp3|flac|wav|m4a|aac|ogg)$/i.test(reqUrl.pathname)) {
        return;
    }

    event.respondWith(
        fetch(event.request, { cache: 'no-store' }).then((networkResponse) => {
            if (networkResponse && networkResponse.ok && networkResponse.type === 'basic') {
                const respClone = networkResponse.clone();
                caches.open(CACHE_NAME).then((cache) => cache.put(event.request, respClone));
            }
            return networkResponse;
        }).catch(() => {
            // 네트워크 실패(서버 꺼짐 등 오프라인 상태) 시 기존 캐시 반환
            return caches.match(event.request, { ignoreSearch: true });
        })
    );
});
