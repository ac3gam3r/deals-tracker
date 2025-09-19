self.addEventListener('push', event => {
  const data = event.data?.json() || { title: 'Deal Tracker', body: 'Update' };
  event.waitUntil(self.registration.showNotification(data.title, { body: data.body, data: data }));
});

self.addEventListener('notificationclick', event => {
  event.notification.close();
  const url = event.notification.data?.url || '/';
  event.waitUntil(clients.openWindow(url));
});
