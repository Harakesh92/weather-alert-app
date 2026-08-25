self.addEventListener('push', function(event) {
  let data = {}
  try { 
    data = event.data.json() 
  } catch (e) { 
    data = { 
      title: 'Weather Alert', 
      body: event.data ? event.data.text() : '' 
    } 
  }

  const title = data.title || 'Weather Alert'

  const options = {
    body: data.body || '',
    icon: data.icon || '/icons/weather-icon.png',
    data: data.url || '/',
    tag: data.tag || 'weather-alert'
  }

  event.waitUntil(
    self.registration.showNotification(title, options)
  )
})

self.addEventListener('notificationclick', function(event) {
  event.notification.close()

  const url = event.notification.data || '/'

  event.waitUntil(
    clients.matchAll({
      type: 'window',
      includeUncontrolled: true
    }).then(windowClients => {
      for (let client of windowClients) {
        if (client.url === url && 'focus' in client) {
          return client.focus()
        }
      }

      if (clients.openWindow) {
        return clients.openWindow(url)
      }
    })
  )
})