// Shows "your video is ready" where a page may not do it itself (Chrome on Android). It reads and keeps nothing: no fetch handler.
self.addEventListener("notificationclick", (e) => {
  e.notification.close();
  const url = e.notification.data;
  e.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((l) => { const c = l.find((q) => q.url === url); return c ? c.focus() : self.clients.openWindow(url); }));
});
