const CACHE_NAME = 'ymn-pwa-v3';
const SHARE_CACHE_NAME = 'ymn-share-target-v1';

const PRECACHE_URLS = [
  '/',
  '/manifest.webmanifest',
  '/icons/icon-192.png',
  '/icons/icon-512.png',
  '/icons/apple-touch-icon.png',
  '/icons/badge-96.png',
  '/icons/badge.svg',
  '/icons/icon.svg',
  '/images/backgrounds/main.jpg',
  '/images/backgrounds/sunset.jpg',
  '/images/backgrounds/evening-sea.jpg',
  '/images/backgrounds/pine-forest.jpg',
  '/images/backgrounds/warm-room.jpg',
  '/images/memories/dalat-tea-hill.jpg',
  '/images/memories/rainy-cafe.jpg',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(PRECACHE_URLS))
      .catch(() => {})
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key !== CACHE_NAME && key !== SHARE_CACHE_NAME)
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);

  // Intercept PWA Web Share Target POST submissions
  if (
    request.method === 'POST' &&
    url.origin === self.location.origin &&
    url.pathname === '/share-target'
  ) {
    event.respondWith(
      (async () => {
        try {
          const formData = await request.formData();
          const title = String(formData.get('title') ?? '');
          const text = String(formData.get('text') ?? '');
          const sharedUrl = String(formData.get('url') ?? '');
          const rawFiles = formData.getAll('media');
          const shareCache = await caches.open(SHARE_CACHE_NAME);
          const fileKeys = [];

          for (let i = 0; i < rawFiles.length && fileKeys.length < 5; i += 1) {
            const entry = rawFiles[i];
            if (entry && typeof entry === 'object' && 'arrayBuffer' in entry) {
              const key = `/__shared_file_${Date.now()}_${i}__`;
              const safeName = encodeURIComponent(entry.name || `shared-${i}.jpg`);
              await shareCache.put(
                key,
                new Response(entry, {
                  headers: {
                    'Content-Type': entry.type || 'application/octet-stream',
                    'X-File-Name': safeName,
                  },
                }),
              );
              fileKeys.push(key);
            }
          }

          await shareCache.put(
            '/__shared_meta__',
            new Response(
              JSON.stringify({
                title,
                text,
                url: sharedUrl,
                fileKeys,
              }),
              { headers: { 'Content-Type': 'application/json' } },
            ),
          );
          return Response.redirect('/?share-target=1', 303);
        } catch {
          return Response.redirect('/', 303);
        }
      })(),
    );
    return;
  }

  if (request.method !== 'GET') return;

  // Only cache same-origin app assets; never cache Supabase or YouTube traffic
  if (url.origin !== self.location.origin) return;

  if (url.pathname.startsWith('/images/') || url.pathname.startsWith('/icons/')) {
    event.respondWith(
      caches.match(request).then((cached) => {
        const networkFetch = fetch(request)
          .then((response) => {
            if (response && response.ok) {
              const copy = response.clone();
              caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
            }
            return response;
          })
          .catch(() => cached);
        return cached || networkFetch;
      }),
    );
    return;
  }

  event.respondWith(
    fetch(request)
      .then((response) => {
        if (response && response.ok) {
          const copy = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
        }
        return response;
      })
      .catch(async () => {
        const cached = await caches.match(request);
        if (cached) return cached;
        if (request.mode === 'navigate') {
          return caches.match('/');
        }
        return Response.error();
      }),
  );
});

self.addEventListener('push', (event) => {
  let payload = {
    title: 'Yêu Mỗi Ngày',
    body: 'Có một điều ngọt ngào mới từ người thương.',
    url: '/',
    tag: 'yeu-moi-ngay-update',
    icon: '/icons/icon-192.png',
    badge: '/icons/badge-96.png',
  };

  if (event.data) {
    try {
      const parsed = event.data.json();
      payload = {
        title: parsed.title || payload.title,
        body: parsed.body || payload.body,
        url: parsed.url || payload.url,
        tag: parsed.tag || payload.tag,
        icon: parsed.icon || payload.icon,
        badge: parsed.badge || payload.badge,
      };
    } catch {
      const text = event.data.text();
      if (text) payload.body = text;
    }
  }

  const iconUrl = new URL(payload.icon, self.location.origin).href;
  const badgeUrl = new URL(payload.badge, self.location.origin).href;

  const updateBadgePromise =
    self.navigator && typeof self.navigator.setAppBadge === 'function'
      ? self.navigator.setAppBadge().catch(() => {})
      : Promise.resolve();

  event.waitUntil(
    Promise.all([
      updateBadgePromise,
      self.registration.showNotification(payload.title, {
        body: payload.body,
        icon: iconUrl,
        badge: badgeUrl,
        tag: payload.tag,
        renotify: true,
        vibrate: [120, 60, 120],
        lang: 'vi',
        data: { url: payload.url },
      }),
    ]),
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl = (event.notification.data && event.notification.data.url) || '/';

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if ('focus' in client) {
          if ('navigate' in client && targetUrl !== '/') {
            client.navigate(targetUrl).catch(() => {});
          }
          return client.focus();
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
      return undefined;
    }),
  );
});
