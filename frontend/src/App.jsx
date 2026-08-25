
import React, { useEffect, useRef, useState } from 'react'
import { getCoords, getWeather } from './api/weather'

const OWM_KEY = import.meta.env.VITE_OWM_KEY
const NOTIFY_COOLDOWN_MINUTES = 60

export default function App() {
  const [query, setQuery] = useState('')
  const [location, setLocation] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('location'))
    } catch {
      return null
    }
  })

  const [weather, setWeather] = useState(null)

  const [favorites, setFavorites] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('favorites') || '[]')
    } catch {
      return []
    }
  })

  const [alerts, setAlerts] = useState(() => {
    try {
      return JSON.parse(localStorage.getItem('alerts') || '[]')
    } catch {
      return []
    }
  })

  const [pushStatus, setPushStatus] = useState('not-subscribed')
  const lastNotifiedRef = useRef({})

  useEffect(() => {
    localStorage.setItem('favorites', JSON.stringify(favorites))
  }, [favorites])

  useEffect(() => {
    localStorage.setItem('alerts', JSON.stringify(alerts))
  }, [alerts])

  useEffect(() => {
    localStorage.setItem('location', JSON.stringify(location))
  }, [location])

  useEffect(() => {
    if (location) {
      fetchWeather(location.lat, location.lon)
    }
  }, [location])

  useEffect(() => {
    if (!location) return

    const id = setInterval(() => {
      fetchWeather(location.lat, location.lon)
    }, 10 * 60 * 1000)

    return () => clearInterval(id)
  }, [location])

  async function onSearch(e) {
    e?.preventDefault()

    if (!query.trim()) return

    try {
      const coords = await getCoords(query, OWM_KEY)

      if (!coords) {
        alert('Location not found')
        return
      }

      const loc = {
        name: `${coords.name}${coords.state ? ', ' + coords.state : ''}, ${coords.country}`,
        lat: coords.lat,
        lon: coords.lon
      }

      setLocation(loc)
      setQuery('')
    } catch (err) {
      console.error('Search error:', err)
      alert('Search failed. Please try again.')
    }
  }

  async function fetchWeather(lat, lon) {
    try {
      const w = await getWeather(lat, lon, OWM_KEY)

      setWeather(w)

      evaluateAlerts(w)
    } catch (err) {
      console.error('Weather fetch error:', err)
    }
  }

  function addFavorite() {
    if (!location) {
      alert('Search a city first')
      return
    }

    if (!favorites.some(f => f.name === location.name)) {
      setFavorites(prev => [...prev, location])
    }
  }

  function removeFavorite(name) {
    setFavorites(prev => prev.filter(f => f.name !== name))
  }

  function createAlertUI() {
    if (!location) {
      alert('Select a location first')
      return
    }

    const threshold = prompt(
      'Enter temperature threshold in °C:'
    )

    const value = Number(threshold)

    if (Number.isNaN(value)) {
      alert('Invalid number')
      return
    }

    const newAlert = {
      id: Date.now(),
      locationName: location.name,
      locationLat: location.lat,
      locationLon: location.lon,
      type: 'temp_gte',
      value,
      enabled: true
    }

    setAlerts(prev => [...prev, newAlert])

    alert(`Alert created for ${location.name}`)
  }

  function toggleAlert(id) {
    setAlerts(prev =>
      prev.map(a =>
        a.id === id
          ? { ...a, enabled: !a.enabled }
          : a
      )
    )
  }

  function deleteAlert(id) {
    setAlerts(prev => prev.filter(a => a.id !== id))
  }

  function canNotify(alertId) {
    const last = lastNotifiedRef.current[alertId]

    if (!last) return true

    const elapsedMin =
      (Date.now() - last) / 60000

    return elapsedMin >= NOTIFY_COOLDOWN_MINUTES
  }

  function recordNotified(alertId) {
    lastNotifiedRef.current[alertId] = Date.now()
  }

  function triggerNotification(title, body) {
    if (typeof Notification === 'undefined') return

    if (Notification.permission === 'granted') {
      new Notification(title, { body })
    } else if (Notification.permission !== 'denied') {
      Notification.requestPermission().then(permission => {
        if (permission === 'granted') {
          new Notification(title, { body })
        }
      })
    }
  }

  function evaluateAlerts(w) {
    if (!w || !location) return

    alerts.forEach(a => {
      if (!a.enabled) return

      const sameLocation =
        Math.abs(a.locationLat - w.coord.lat) < 0.001 &&
        Math.abs(a.locationLon - w.coord.lon) < 0.001

      if (!sameLocation) return

      if (a.type === 'temp_gte') {
        const currentTemp = w.main?.temp

        if (
          typeof currentTemp === 'number' &&
          currentTemp >= a.value &&
          canNotify(a.id)
        ) {
          recordNotified(a.id)

          triggerNotification(
            `${a.locationName} - Temperature Alert`,
            `Current temperature is ${Math.round(currentTemp)}°C. Threshold: ${a.value}°C`
          )
        }
      }
    })
  }

  async function subscribePushForCurrentLocation() {
    if (!location) {
      alert('Select a location first')
      return
    }

    if (typeof window.subscribeToPush !== 'function') {
      alert(
        'Push helper not available. Ensure main.jsx exposes window.subscribeToPush'
      )
      return
    }

    try {
      setPushStatus('subscribing')

      const id =
        `loc:${location.lat.toFixed(3)}:${location.lon.toFixed(3)}`

      await window.subscribeToPush(id)

      setPushStatus('subscribed')

      alert('Push notifications enabled for this location.')
    } catch (err) {
      console.error(err)

      setPushStatus('error')

      alert(
        'Push subscription failed: ' +
        (err.message || 'unknown error')
      )
    }
  }

  return (
    <div className="container">

      <header>
        <h1>Weather Dashboard</h1>

        <form
          onSubmit={onSearch}
          style={{
            display: 'flex',
            gap: 8
          }}
        >
          <input
            value={query}
            onChange={e => setQuery(e.target.value)}
            placeholder="Search city (e.g. London)"
          />

          <button type="submit">
            Search
          </button>

          <button
            type="button"
            onClick={addFavorite}
          >
            ★ Save
          </button>
        </form>
      </header>

      <aside className="sidebar">

        <h3>Favorites</h3>

        <ul>
          {favorites.map(f => (
            <li key={f.name}>

              <button
                onClick={() => setLocation(f)}
              >
                {f.name}
              </button>

              <button
                onClick={() => removeFavorite(f.name)}
                style={{ marginLeft: 8 }}
              >
                x
              </button>

            </li>
          ))}
        </ul>

        <h3>Alerts</h3>

        <button onClick={createAlertUI}>
          Create temperature alert
        </button>

        <ul>
          {alerts.map(a => (
            <li
              key={a.id}
              style={{ marginBottom: 6 }}
            >

              <div>
                <strong>{a.locationName}</strong>
              </div>

              <div>
                Temperature ≥ {a.value}°C —{' '}
                {a.enabled ? 'on' : 'off'}
              </div>

              <div style={{ marginTop: 4 }}>

                <button
                  onClick={() => toggleAlert(a.id)}
                >
                  {a.enabled ? 'Disable' : 'Enable'}
                </button>

                <button
                  onClick={() => deleteAlert(a.id)}
                  style={{ marginLeft: 6 }}
                >
                  Delete
                </button>

              </div>

            </li>
          ))}
        </ul>

        <h3>Push</h3>

        <div>
          <div>
            Status: {pushStatus}
          </div>

          <button
            onClick={subscribePushForCurrentLocation}
          >
            Enable push for this location
          </button>
        </div>

      </aside>

      <main>

        {location && (
          <h2>{location.name}</h2>
        )}

        {!weather && (
          <p>
            No weather loaded. Search a city to start.
          </p>
        )}

        {weather && (
          <>

            <section className="current">

              <div className="card">

                <div className="temp">
                  {Math.round(weather.main.temp)}°C
                </div>

                <div className="conds">
                  {weather.weather?.[0]?.description}
                </div>

                <div>
                  Feels like:{' '}
                  {Math.round(weather.main.feels_like)}°C
                </div>

                <div>
                  Humidity: {weather.main.humidity}%
                </div>

                <div>
                  Wind:{' '}
                  {Math.round(weather.wind.speed * 3.6)} km/h
                </div>

                <div>
                  Pressure: {weather.main.pressure} hPa
                </div>

                <div>
                  Updated:{' '}
                  {new Date(
                    weather.dt * 1000
                  ).toLocaleTimeString()}
                </div>

              </div>

            </section>

            <section className="forecast">

              <h3>Current Weather</h3>

              <div className="grid">

                <div className="card small">

                  <div>
                    Condition
                  </div>

                  <div>
                    {weather.weather?.[0]?.main}
                  </div>

                </div>

                <div className="card small">

                  <div>
                    Visibility
                  </div>

                  <div>
                    {weather.visibility
                      ? `${(weather.visibility / 1000).toFixed(1)} km`
                      : 'N/A'}
                  </div>

                </div>

                <div className="card small">

                  <div>
                    Cloudiness
                  </div>

                  <div>
                    {weather.clouds?.all ?? 'N/A'}%
                  </div>

                </div>

              </div>

            </section>

          </>
        )}

      </main>

    </div>
  )
}

