import translations from '../domain/translations.json'
import { timeout } from './timeout'
import { Capacitor, CapacitorHttp } from '@capacitor/core'
import { server } from './api'
import { forecastQuery, readForecast, hourlySchema, type Hourly } from '../domain/weather'
import type { Place } from '../domain/model'
type Row = [string, string, string, string, number, number, string]
let cities: Promise<Row[]> | undefined
const normalize = (s: string) =>
  s
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
export async function findPlaces(query: string) {
  const word = normalize(query)
  const q = translations.phrases.Baku.some((city) => normalize(city) === word) ? 'baku' : word
  if (q.length < 2) return []
  const list = await (cities ??= fetch('/cities.json')
    .then((res) => res.json() as Promise<Row[]>)
    .catch((e) => {
      cities = undefined
      throw e
    }))
  const result: (Place & { country: string; match: number })[] = []
  const regions = new Intl.DisplayNames('en-US', { type: 'region' })
  for (const row of list) {
    const [city, ascii, alt, region, latitude, longitude, timezone] = row
    const matches = [...alt.split('|'), city, ascii].filter((n) => normalize(n).startsWith(q))
    if (!matches.length) continue
    const exact = matches.find((n) => normalize(n) === q)
    result.push({
      city: exact ?? matches[0],
      country: regions.of(region) || region,
      latitude,
      longitude,
      timezone,
      match: exact ? 1 : 0,
    })
    if (result.length >= 80) break
  }
  return result.sort((a, b) => b.match - a.match).slice(0, 8)
}
const memo = new Map<string, { at: number; h: Hourly }>()
const pending = new Map<string, Promise<Hourly>>()
async function requestWeather(url: string) {
  if (Capacitor.isNativePlatform()) {
    const response = await CapacitorHttp.get({
      url,
      responseType: 'json',
      readTimeout: 8000,
      connectTimeout: 8000,
      disableRedirects: true,
    })
    if (response.status !== 200) throw Error('The forecast is unavailable.')
    return hourlySchema.parse(response.data.hourly)
  }
  const response = await fetch(url, { signal: timeout(8000), credentials: 'omit' })
  if (!response.ok) throw Error('The forecast is unavailable.')
  return hourlySchema.parse((await response.json()).hourly)
}
export async function weatherFor(place: Place, hour: number) {
  const q = forecastQuery(place.latitude, place.longitude)
  const key = q.toString()
  const entry = memo.get(key)
  let h = entry && Date.now() - entry.at < 30 * 60000 ? entry.h : undefined
  if (!h) {
    const endpoint = server()
    const direct =
      (Capacitor.isNativePlatform() && !endpoint) || import.meta.env.VITE_STATIC_PREVIEW === '1'
    const url = direct
      ? 'https://api.open-meteo.com/v1/forecast?' + q
      : endpoint + '/api/weather?latitude=' + q.get('latitude') + '&longitude=' + q.get('longitude')
    const request =
      pending.get(key) ??
      requestWeather(url)
        .catch(async (error) => {
          if (direct) throw error
          return requestWeather('https://api.open-meteo.com/v1/forecast?' + q)
        })
        .then((result) => {
          memo.set(key, { at: Date.now(), h: result })
          return result
        })
        .finally(() => pending.delete(key))
    pending.set(key, request)
    h = await request
  }
  try {
    return readForecast(h, place, hour)
  } catch (e) {
    memo.delete(key)
    if (!entry || h !== entry.h) throw e
    return weatherFor(place, hour)
  }
}
