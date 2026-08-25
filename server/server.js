const express = require('express')
const bodyParser = require('body-parser')
const webpush = require('web-push')
require('dotenv').config()

const app = express()
app.use(bodyParser.json())

const VAPID_PUBLIC = process.env.VAPID_PUBLIC
const VAPID_PRIVATE = process.env.VAPID_PRIVATE
const CONTACT = process.env.VAPID_CONTACT || 'mailto:you@example.com'

if (!VAPID_PUBLIC || !VAPID_PRIVATE) {
  console.error('Set VAPID_PUBLIC and VAPID_PRIVATE in .env')
  process.exit(1)
}

webpush.setVapidDetails(
  CONTACT,
  VAPID_PUBLIC,
  VAPID_PRIVATE
)

// In-memory subscriptions
const subscriptions = new Map()

app.post('/subscribe', (req, res) => {
  const { subscription, id } = req.body

  if (!subscription || !id) {
    return res
      .status(400)
      .json({ error: 'missing subscription or id' })
  }

  subscriptions.set(id, subscription)

  res.status(201).json({ ok: true })
})

app.post('/unsubscribe', (req, res) => {
  const { id } = req.body

  subscriptions.delete(id)

  res.json({ ok: true })
})

app.post('/send', async (req, res) => {
  const { id, title, body, url } = req.body

  const sub = subscriptions.get(id)

  if (!sub) {
    return res
      .status(404)
      .json({ error: 'subscription not found' })
  }

  const payload = JSON.stringify({
    title,
    body,
    url
  })

  try {
    await webpush.sendNotification(sub, payload)

    res.json({ ok: true })
  } catch (err) {
    console.error('send error', err)

    res
      .status(500)
      .json({ error: err.message })
  }
})

const PORT = process.env.PORT || 4000

app.listen(PORT, () => {
  console.log(`Push server listening on ${PORT}`)
})