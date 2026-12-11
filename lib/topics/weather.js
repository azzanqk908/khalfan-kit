// Weather from Open-Meteo (free, no key). Set WEATHER_LAT, WEATHER_LON and
// optionally WEATHER_PLACE in .env. Hidden until the location is set.
const CODES = {
  0: ['Clear', 'clear-day'], 1: ['Mostly clear', 'partly-cloudy-day'], 2: ['Partly cloudy', 'partly-cloudy-day'],
  3: ['Overcast', 'overcast'], 45: ['Fog', 'fog'], 48: ['Fog', 'fog'], 51: ['Drizzle', 'drizzle'], 53: ['Drizzle', 'drizzle'],
  55: ['Drizzle', 'drizzle'], 61: ['Rain', 'rain'], 63: ['Rain', 'rain'], 65: ['Heavy rain', 'rain'], 71: ['Snow', 'snow'],
  73: ['Snow', 'snow'], 75: ['Snow', 'snow'], 80: ['Showers', 'rain'], 81: ['Showers', 'rain'], 82: ['Showers', 'rain'],
  95: ['Thunderstorm', 'thunderstorms'], 96: ['Thunderstorm', 'thunderstorms'], 99: ['Thunderstorm', 'thunderstorms'],
};
const code = c => CODES[c] || ['Unknown', 'overcast'];

export default {
  id: 'weather',
  title: 'Weather',
  icon: 'sun',
  order: 20,
  ttl: 900,
  enabled: env => Boolean(env.WEATHER_LAT && env.WEATHER_LON),
  async load({ env }) {
    const url = new URL('https://api.open-meteo.com/v1/forecast');
    url.search = new URLSearchParams({
      latitude: env.WEATHER_LAT, longitude: env.WEATHER_LON, timezone: 'auto', forecast_days: '7',
      current: 'temperature_2m,apparent_temperature,relative_humidity_2m,wind_speed_10m,weather_code',
      hourly: 'temperature_2m', daily: 'weather_code,temperature_2m_max,temperature_2m_min',
    });
    const r = await fetch(url, { signal: AbortSignal.timeout(10000) });
    if (!r.ok) throw new Error(`Open-Meteo answered ${r.status}`);
    const w = await r.json();
    const c = w.current;
    const [label, icon] = code(c.weather_code);
    const hours = w.hourly.time.slice(0, 24).map((t, i) => ({ label: t.slice(11, 16), value: w.hourly.temperature_2m[i] }));
    return {
      summary: `${Math.round(c.temperature_2m)}° ${label}`,
      cards: [
        { type: 'hero', icon: `/icons/weather/static/${icon}.svg`, value: `${Math.round(c.temperature_2m)}°`,
          title: label, meta: `${env.WEATHER_PLACE || ''} Feels ${Math.round(c.apparent_temperature)}°`.trim() },
        { type: 'stats', items: [
          { label: 'Humidity', value: `${c.relative_humidity_2m}%` },
          { label: 'Wind', value: `${Math.round(c.wind_speed_10m)} km/h` },
        ] },
        { type: 'line', title: 'Next 24 hours (°C)', series: hours },
        { type: 'list', title: 'This week', items: w.daily.time.map((d, i) => ({
          title: new Date(d).toLocaleDateString('en-GB', { weekday: 'long' }),
          meta: `${code(w.daily.weather_code[i])[0]}, ${Math.round(w.daily.temperature_2m_min[i])}° to ${Math.round(w.daily.temperature_2m_max[i])}°`,
        })) },
      ],
    };
  },
};
