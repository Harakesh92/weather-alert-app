import React from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import './styles.css'
import { subscribeToPush as subscribePush } from './push'

const container = document.getElementById('root')
createRoot(container).render(<App />)

if ('serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    navigator.serviceWorker.register('/sw.js')
      .then(registration => {
        console.log('ServiceWorker registered:', registration.scope)
      })
      .catch(err => {
        console.warn('ServiceWorker registration failed:', err)
      })
  })
}

window.subscribeToPush = async function subscribeToPush(subscribeId) {
  try {
    const vapidPublicKey = import.meta.env.VITE_VAPID_PUBLIC

    if (!vapidPublicKey) {
      throw new Error(
        'VAPID public key not configured (VITE_VAPID_PUBLIC)'
      )
    }

    const subscription = await subscribePush(
      vapidPublicKey,
      subscribeId
    )

    console.log('Push subscription successful', subscription)
    return subscription
  } catch (err) {
    console.error('Push subscription failed', err)
    throw err
  }
}