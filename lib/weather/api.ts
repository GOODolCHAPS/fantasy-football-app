// Weather API integration using OpenWeatherMap
// Falls back to ESPN weather data if no API key configured

import { Stadium } from '../stadiums';

const OWM_BASE = 'https://api.openweathermap.org/data/2.5';

export interface WeatherData {
  temp: number;
  feelsLike: number;
  humidity: number;
  windSpeed: number;
  windDeg: number;
  windGust?: number;
  description: string;
  icon: string;
  clouds: number;
  precipitation?: number; // mm/h
  visibility?: number;
  isDome: boolean;
  fantasyImpact: string;
  impactLevel: 'none' | 'low' | 'moderate' | 'high' | 'severe';
}

const WIND_DIRS = ['N', 'NNE', 'NE', 'ENE', 'E', 'ESE', 'SE', 'SSE', 'S', 'SSW', 'SW', 'WSW', 'W', 'WNW', 'NW', 'NNW'];

export function getWindDirection(deg: number): string {
  const idx = Math.round(deg / 22.5) % 16;
  return WIND_DIRS[idx];
}

export async function getWeatherForStadium(
  stadium: Stadium,
  apiKey: string
): Promise<WeatherData | null> {
  if (stadium.isDome) {
    return {
      temp: 72,
      feelsLike: 72,
      humidity: 50,
      windSpeed: 0,
      windDeg: 0,
      description: 'Indoor/Dome Stadium',
      icon: '🏟️',
      clouds: 0,
      isDome: true,
      fantasyImpact: 'No weather impact — indoor/dome stadium. Weather is irrelevant.',
      impactLevel: 'none',
    };
  }

  if (!apiKey) {
    return null; // No key provided yet
  }

  try {
    const url = `${OWM_BASE}/weather?lat=${stadium.lat}&lon=${stadium.lng}&appid=${apiKey}&units=imperial`;
    const res = await fetch(url, { next: { revalidate: 1800 } });
    if (!res.ok) return null;
    const d = await res.json();

    const temp = Math.round(d.main.temp);
    const windSpeed = Math.round(d.wind.speed);
    const windGust = d.wind.gust ? Math.round(d.wind.gust) : undefined;
    const precipitation = d.rain?.['1h'] ?? d.snow?.['1h'] ?? 0;
    const description = d.weather?.[0]?.description ?? 'Clear';

    const impact = assessFantasyImpact(temp, windSpeed, windGust, precipitation, description);

    return {
      temp,
      feelsLike: Math.round(d.main.feels_like),
      humidity: d.main.humidity,
      windSpeed,
      windDeg: d.wind.deg ?? 0,
      windGust,
      description,
      icon: getWeatherEmoji(d.weather?.[0]?.main ?? 'Clear'),
      clouds: d.clouds?.all ?? 0,
      precipitation,
      visibility: d.visibility ? Math.round(d.visibility / 1609) : undefined,
      isDome: false,
      ...impact,
    };
  } catch {
    return null;
  }
}

// 5-day forecast for a stadium
export async function getWeatherForecastForStadium(
  stadium: Stadium,
  apiKey: string
): Promise<Array<{ time: string; temp: number; wind: number; description: string; icon: string }>> {
  if (stadium.isDome || !apiKey) return [];

  try {
    const url = `${OWM_BASE}/forecast?lat=${stadium.lat}&lon=${stadium.lng}&appid=${apiKey}&units=imperial&cnt=8`;
    const res = await fetch(url, { next: { revalidate: 3600 } });
    if (!res.ok) return [];
    const d = await res.json();
    return (d.list ?? []).map((item: Record<string, unknown>) => {
      const main = item.main as Record<string, number>;
      const weather = (item.weather as Array<Record<string, string>>)?.[0];
      const wind = item.wind as Record<string, number>;
      return {
        time: item.dt_txt as string,
        temp: Math.round(main?.temp ?? 0),
        wind: Math.round(wind?.speed ?? 0),
        description: weather?.description ?? 'Clear',
        icon: getWeatherEmoji(weather?.main ?? 'Clear'),
      };
    });
  } catch {
    return [];
  }
}

export function assessFantasyImpact(
  temp: number,
  windSpeed: number,
  windGust: number | undefined,
  precipitation: number,
  description: string
): { fantasyImpact: string; impactLevel: 'none' | 'low' | 'moderate' | 'high' | 'severe' } {
  const issues: string[] = [];
  let level: 'none' | 'low' | 'moderate' | 'high' | 'severe' = 'none';

  // Wind assessment
  if (windSpeed >= 25 || (windGust && windGust >= 30)) {
    issues.push(`⚠️ High winds (${windSpeed}mph${windGust ? `, gusts ${windGust}mph` : ''}) — avoid kickers & deep WRs, may suppress passing game`);
    level = 'high';
  } else if (windSpeed >= 15) {
    issues.push(`🌬️ Moderate wind (${windSpeed}mph) — slight downgrade for kickers`);
    if (level === 'none') level = 'low';
  }

  // Temperature
  if (temp <= 20) {
    issues.push(`🥶 Extreme cold (${temp}°F) — significant impact on passing accuracy and ball handling`);
    level = level === 'high' ? 'severe' : 'high';
  } else if (temp <= 32) {
    issues.push(`❄️ Freezing temperatures (${temp}°F) — kicker downgrade, minor passing impact`);
    if (level === 'none' || level === 'low') level = 'moderate';
  } else if (temp >= 95) {
    issues.push(`🔥 Extreme heat (${temp}°F) — may limit snap counts for older players`);
    if (level === 'none') level = 'low';
  }

  // Precipitation
  if (precipitation >= 5) {
    issues.push(`🌧️ Heavy rain/snow — major downgrade for passing game, favor RBs and ball-control teams`);
    level = 'high';
  } else if (precipitation >= 1) {
    issues.push(`🌦️ Rain in the forecast — slight passing game downgrade`);
    if (level === 'none') level = 'low';
  }

  // Snow
  if (description.toLowerCase().includes('snow') || description.toLowerCase().includes('blizzard')) {
    issues.push(`❄️ Snow — significant negative impact on all skill positions, avoid kickers`);
    level = level === 'high' ? 'severe' : 'high';
  }

  if (issues.length === 0) {
    return {
      fantasyImpact: `✅ Ideal conditions (${temp}°F, ${windSpeed}mph wind) — no weather concerns.`,
      impactLevel: 'none',
    };
  }

  return {
    fantasyImpact: issues.join(' · '),
    impactLevel: level,
  };
}

export function getWeatherEmoji(condition: string): string {
  const c = condition.toLowerCase();
  if (c.includes('thunderstorm')) return '⛈️';
  if (c.includes('drizzle')) return '🌦️';
  if (c.includes('rain')) return '🌧️';
  if (c.includes('snow') || c.includes('blizzard')) return '❄️';
  if (c.includes('sleet') || c.includes('freezing')) return '🌨️';
  if (c.includes('fog') || c.includes('mist') || c.includes('haze')) return '🌫️';
  if (c.includes('clear')) return '☀️';
  if (c.includes('few clouds') || c.includes('partly')) return '⛅';
  if (c.includes('cloud') || c.includes('overcast')) return '☁️';
  if (c.includes('wind')) return '💨';
  return '🌤️';
}

export function getImpactBadgeColor(level: WeatherData['impactLevel']): string {
  switch (level) {
    case 'none': return 'bg-green-500/20 text-green-400 border-green-500/30';
    case 'low': return 'bg-yellow-500/20 text-yellow-400 border-yellow-500/30';
    case 'moderate': return 'bg-orange-500/20 text-orange-400 border-orange-500/30';
    case 'high': return 'bg-red-500/20 text-red-400 border-red-500/30';
    case 'severe': return 'bg-red-700/20 text-red-300 border-red-700/30';
    default: return 'bg-gray-500/20 text-gray-400 border-gray-500/30';
  }
}
