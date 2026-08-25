const DEFAULT_SW_PATH = '/sw.js'

const DEFAULT_SERVER_ENV =
  import.meta.env.VITE_PUSH_SERVER_URL || ''

export async function registerServiceWorker(swPath = DEFAULT_SW_PATH) {
  if (!('serviceWorker' in navigator)) {
    throw new Error('Service workers are not supported in this browser')
  }

  return await navigator.serviceWorker.register(swPath)
}

export async function subscribeToPush(
  vapidPublicKey,
  id,
  serverUrl
) {
  if (!vapidPublicKey) {
    throw new Error('VAPID public key is required')
  }

  if (!id) {
    throw new Error('Subscribe ID is required')
  }

  if (!('Notification' in window)) {
    throw new Error('Notifications are not supported')
  }

  const registration = await registerServiceWorker()

  const permission = await Notification.requestPermission()

  if (permission !== 'granted') {
    throw new Error('Notification permission not granted')
  }

  const subscription =
    await registration.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey:
        urlBase64ToUint8Array(vapidPublicKey)
    })

  await sendSubscriptionToServer(
    subscription,
    id,
    serverUrl
  )

  return subscription
}

export async function unsubscribeFromPush(
  subscription,
  id,
  serverUrl
) {
  if (!id) {
    throw new Error('ID is required')
  }

  let sub = subscription

  if (!sub && 'serviceWorker' in navigator) {
    const registration =
      await navigator.serviceWorker.getRegistration()

    if (registration) {
      sub =
        await registration.pushManager.getSubscription()
    }
  }

  if (sub) {
    try {
      await sub.unsubscribe()
    } catch (err) {
      console.warn(
        'Failed to unsubscribe locally',
        err
      )
    }
  }

  const url = buildServerUrl(
    serverUrl,
    '/unsubscribe'
  )

  await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ id })
  })
}

async function sendSubscriptionToServer(
  subscription,
  id,
  serverUrl
) {
  const url = buildServerUrl(
    serverUrl,
    '/subscribe'
  )

  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({
      subscription,
      id
    })
  })

  if (!response.ok) {
    throw new Error(
      `Failed to register subscription: ${response.status}`
    )
  }

  return response.json().catch(() => ({
    ok: true
  }))
}

function buildServerUrl(serverUrl, path) {
  const base =
    serverUrl ||
    DEFAULT_SERVER_ENV ||
    ''

  if (!base) {
    return path
  }

  return (
    base.replace(/\/+$/, '') +
    (path.startsWith('/') ? path : '/' + path)
  )
}

function urlBase64ToUint8Array(base64String) {
  const padding =
    '='.repeat(
      (4 - (base64String.length % 4)) % 4
    )

  const base64 =
    (base64String + padding)
      .replace(/-/g, '+')
      .replace(/_/g, '/')

  const rawData = window.atob(base64)

  const outputArray =
    new Uint8Array(rawData.length)

  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] =
      rawData.charCodeAt(i)
  }

  return outputArray
}