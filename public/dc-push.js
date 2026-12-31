self.addEventListener('push', (event) => {
  event.waitUntil(
    self.registration.showNotification('DressCode', {
      body: 'You have a new message.',
      tag: 'dc-inbox',
      data: { url: '/' },
    }),
  )
})
self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  event.waitUntil(
    self.clients
      .matchAll({ type: 'window' })
      .then((list) => list[0]?.focus() ?? self.clients.openWindow('/')),
  )
})
