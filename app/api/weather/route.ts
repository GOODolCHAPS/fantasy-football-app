import { NextResponse } from 'next/server';
import { getNFLScoreboard, ESPNGame } from '@/lib/espn/api';
import { getWeatherForStadium, getWeatherForecastForStadium } from '@/lib/weather/api';
import { NFL_STADIUMS } from '@/lib/stadiums';

export async function GET(req: Request) {
  const { searchParams } = new URL(req.url);
  const team = searchParams.get('team');
  const apiKey = process.env.OPENWEATHER_API_KEY ?? '';

  try {
    if (team) {
      // Single team weather
      const stadium = NFL_STADIUMS[team.toUpperCase()];
      if (!stadium) {
        return NextResponse.json({ error: 'Unknown team' }, { status: 404 });
      }
      const weather = await getWeatherForStadium(stadium, apiKey);
      const forecast = await getWeatherForecastForStadium(stadium, apiKey);
      return NextResponse.json({ stadium, weather, forecast });
    }

    // All upcoming games weather
    const games = await getNFLScoreboard();
    const weatherPromises = games.map(async (game) => {
      const homeTeam = game.competitions?.[0]?.competitors?.find(
        (c) => c.homeAway === 'home'
      );
      const awayTeam = game.competitions?.[0]?.competitors?.find(
        (c) => c.homeAway === 'away'
      );
      const homeAbbr = homeTeam?.team?.abbreviation ?? '';
      const stadium = NFL_STADIUMS[homeAbbr.toUpperCase()];

      let weather = null;
      if (stadium) {
        weather = await getWeatherForStadium(stadium, apiKey);
      }

      // Merge ESPN weather if OWM not available
      const espnWeather = game.competitions?.[0]?.weather;

      return {
        gameId: game.id,
        gameName: game.shortName,
        gameDate: game.date,
        venue: game.competitions?.[0]?.venue?.fullName,
        homeTeam: homeTeam?.team?.abbreviation,
        awayTeam: awayTeam?.team?.abbreviation,
        homeTeamName: homeTeam?.team?.displayName,
        awayTeamName: awayTeam?.team?.displayName,
        stadium,
        weather,
        espnWeather,
      };
    });

    const results = await Promise.all(weatherPromises);
    return NextResponse.json(results);
  } catch (err) {
    console.error(err);
    return NextResponse.json({ error: 'Failed to fetch weather data' }, { status: 500 });
  }
}
