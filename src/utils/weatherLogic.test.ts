import test from 'node:test';
import assert from 'node:assert/strict';
import { classifyLiveWeather, extractDistrictLabel, getSkyPhase } from './weatherLogic';

test('classifyLiveWeather never shows sun during rain, showers, drizzle, overcast, or storm', () => {
  const rainyByPrecip = classifyLiveWeather(
    { weatherCode: 2, rain: 0.6, showers: 0, precipitation: 0.6, cloudCover: 65, isDay: 1 },
    'day'
  );
  assert.equal(rainyByPrecip.kind, 'rain');
  assert.equal(rainyByPrecip.showSun, false);

  const heavyRain = classifyLiveWeather(
    { weatherCode: 65, rain: 6.2, cloudCover: 100, isDay: 1 },
    'day'
  );
  assert.equal(heavyRain.kind, 'rain');
  assert.equal(heavyRain.label, 'HEAVY RAIN');
  assert.equal(heavyRain.showSun, false);

  const convectiveLightningRain = classifyLiveWeather(
    { weatherCode: 53, rain: 0.23, precipitation: 0.23, cloudCover: 99, windGusts: 20.9, isDay: 1 },
    'day'
  );
  assert.equal(convectiveLightningRain.kind, 'storm');
  assert.equal(convectiveLightningRain.label, 'RAIN & LIGHTNING');
  assert.equal(convectiveLightningRain.showSun, false);

  const storm = classifyLiveWeather(
    { weatherCode: 95, rain: 3.1, cloudCover: 100, isDay: 1 },
    'day'
  );
  assert.equal(storm.kind, 'storm');
  assert.equal(storm.showSun, false);

  const overcast = classifyLiveWeather(
    { weatherCode: 3, rain: 0, cloudCover: 92, isDay: 1 },
    'day'
  );
  assert.equal(overcast.kind, 'cloudy');
  assert.equal(overcast.showSun, false);

  const sunny = classifyLiveWeather(
    { weatherCode: 0, rain: 0, cloudCover: 8, isDay: 1 },
    'day'
  );
  assert.equal(sunny.kind, 'clear');
  assert.equal(sunny.showSun, true);

  const clearNight = classifyLiveWeather(
    { weatherCode: 0, rain: 0, cloudCover: 5, isDay: 0 },
    'night'
  );
  assert.equal(clearNight.kind, 'clear');
  assert.equal(clearNight.showSun, false);
});

test('getSkyPhase respects Open-Meteo is_day flag', () => {
  const noon = new Date('2026-07-10T12:00:00');
  assert.equal(getSkyPhase(noon, 0), 'night');
  assert.equal(getSkyPhase(noon, 1), 'day');
});

test('extractDistrictLabel formats city or district cleanly in uppercase', () => {
  assert.equal(
    extractDistrictLabel({ city: 'Patna', countryCode: 'IN' }),
    'PATNA, IN'
  );
  assert.equal(
    extractDistrictLabel({
      city: '',
      localityInfo: {
        administrative: [{ name: 'Darbhanga District', adminLevel: 5, description: 'district of Bihar' }],
      },
      countryCode: 'IN',
    }),
    'DARBHANGA, IN'
  );
});
