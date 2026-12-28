/* ให้หน้าเว็บบน Android ขึ้นแจ้งเตือนในแถบมือถือได้ ไม่แคชอะไร */
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(self.clients.claim()));
self.addEventListener('notificationclick', e => {
  e.notification.close();
  e.waitUntil(self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(L => L.length ? L[0].focus() : self.clients.openWindow('./')));
});
