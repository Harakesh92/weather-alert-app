// OpenWeatherMap helper
// Uses Current Weather API + Geocoding API

const CACHE_TTL = 10 * 60 * 1000
const cache = new Map()

function cacheKey(prefix, args) {
  return `${prefix}:${JSON.stringify(args)}`
}

function getApiKey(passedKey) {
  if (passedKey) return passedKey

  const envKey = import.meta.env.VITE_OWM_KEY

  if (envKey) return envKey

  throw new Error(
    'OpenWeatherMap API key not provided. Set VITE_OWM_KEY in frontend/.env'
  )
}

// Search city and get coordinates
export async function getCoords(query, apiKey) {
  const key = getApiKey(apiKey)

  if (!query || !query.trim()) {
    throw new Error('City name is required')
  }

  const cacheId = cacheKey('coords', { q: query.toLowerCase().trim() })
  const cached = cache.get(cacheId)

  if (cached && Date.now() - cached.ts < CACHE_TTL) {
    return cached.data
  }

  const url =
    `https://api.openweathermap.org/geo/1.0/direct` +
    `?q=${encodeURIComponent(query.trim())}` +
    `&limit=1` +
    `&appid=${key}`

  const res = await fetch(url)

  if (!res.ok) {
    const text = await res.text().catch(() => '')
    throw new Error(
      `Geocoding failed: ${res.status} ${res.statusText} ${text}`
    )
  }

  const data = await res.json()

  if (!Array.isArray(data) || data.length === 0) {
    return null
  }

  const first = data[0]

  cache.set(cacheId, {
    ts: Date.now(),
    data: first
  })

  return first
}

// Get current weather
export async function getWeather(lat, lon, apiKey, opts = {}) {
  if (lat == null || lon == null) {
    throw new Error('Latitude and longitude are required')
  }

  const key = getApiKey(apiKey)
  const units = opts.units || 'metric'

  const cacheId = cacheKey('weather', {
    lat,
    lon,
    units
  })

  const cached = cache.get(cacheId)

  if (cached && Date.now() - cached.ts < CACHE_TTL) {
    return cached.data
  }

  const url =
    `https://api.openweathermap.org/data/2.5/weather` +
    `?lat=${lat}` +
    `&lon=${lon}` +
    `&units=${units}` +
    `&appid=${key}`

  const res = await fetch(url)

  if (!res.ok) {
    const text = await res.text().catch(() => '')

    throw new Error(
      `Weather fetch failed: ${res.status} ${res.statusText} ${text}`
    )
  }

  const data = await res.json()

  cache.set(cacheId, {
    ts: Date.now(),
    data
  })

  return data
}

// Weather icon URL
export function getIconUrl(iconCode, size = 2) {
  if (!iconCode) return ''

  return `https://openweathermap.org/img/wn/${iconCode}${
    size === 2 ? '@2x' : ''
  }.png`
}