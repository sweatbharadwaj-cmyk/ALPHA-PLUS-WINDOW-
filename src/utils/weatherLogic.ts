export type WeatherKind = 'clear' | 'partly-cloudy' | 'cloudy' | 'rain' | 'storm';
export type SkyPhase = 'day' | 'dusk' | 'night';

export interface OpenMeteoCurrentInput {
  weatherCode: number;
  rain?: number;
  showers?: number;
  precipitation?: number;
  cloudCover?: number;
  windGusts?: number;
  cape?: number;
  isDay?: number;
}

export interface ClassifiedWeather {
  kind: WeatherKind;
  label: string;
  showSun: boolean;
}

export function getSkyPhase(date: Date, isDay?: number): SkyPhase {
  if (isDay === 0) return 'night';
  const h = date.getHours();
  if (isDay === 1) {
    if (h === 6 || h === 18) return 'dusk';
    return 'day';
  }
  if (h >= 19 || h < 6) return 'night';
  if (h === 6 || h === 18) return 'dusk';
  return 'day';
}

/**
 * Accurately classifies live Open-Meteo conditions using BOTH WMO weather_code
 * AND real-time precipitation/rain/showers/cloud_cover/wind_gusts/CAPE readings
 * so active rain, lightning storms, or overcast skies NEVER falsely render as sunny.
 */
export function classifyLiveWeather(
  input: OpenMeteoCurrentInput,
  phase: SkyPhase
): ClassifiedWeather {
  const code = Number.isFinite(input.weatherCode) ? input.weatherCode : 0;
  const rain = Math.max(0, Number(input.rain ?? 0) || 0);
  const showers = Math.max(0, Number(input.showers ?? 0) || 0);
  const precip = Math.max(0, Number(input.precipitation ?? 0) || 0);
  const cloudCover = Math.max(0, Math.min(100, Number(input.cloudCover ?? 0) || 0));
  const windGusts = Math.max(0, Number(input.windGusts ?? 0) || 0);
  const cape = Math.max(0, Number(input.cape ?? 0) || 0);

  if (code >= 95) {
    return { kind: 'storm', label: 'THUNDERSTORM', showSun: false };
  }

  const isWmoRain =
    (code >= 51 && code <= 67) || (code >= 80 && code <= 82) || (code >= 71 && code <= 77);
  const totalLiquid = Math.max(rain + showers, precip);

  if (isWmoRain || rain > 0 || showers > 0 || precip >= 0.1) {
    // Detect active convective rain + lightning conditions (strong gusts or convective CAPE)
    if (cape >= 300 || windGusts >= 18) {
      return { kind: 'storm', label: 'RAIN & LIGHTNING', showSun: false };
    }
    if (totalLiquid >= 4 || code === 65 || code === 82) {
      return { kind: 'rain', label: 'HEAVY RAIN', showSun: false };
    }
    if (showers > 0 || (code >= 80 && code <= 82)) {
      return { kind: 'rain', label: 'RAIN SHOWERS', showSun: false };
    }
    if (code >= 51 && code <= 57) {
      return { kind: 'rain', label: 'DRIZZLE RAIN', showSun: false };
    }
    if (code >= 63 || totalLiquid >= 1.5) {
      return { kind: 'rain', label: 'MODERATE RAIN', showSun: false };
    }
    return { kind: 'rain', label: 'LIGHT RAIN', showSun: false };
  }

  if (code === 45 || code === 48) {
    return { kind: 'cloudy', label: 'FOGGY SKY', showSun: false };
  }

  if (code === 3 || cloudCover >= 80) {
    return { kind: 'cloudy', label: 'OVERCAST CLOUDS', showSun: false };
  }

  if (code === 1 || code === 2 || cloudCover >= 30) {
    return {
      kind: 'partly-cloudy',
      label: phase === 'night' ? 'PARTLY CLOUDY' : 'PARTLY CLOUDY',
      showSun: phase !== 'night',
    };
  }

  return {
    kind: 'clear',
    label: phase === 'night' ? 'STARRY CLEAR' : phase === 'dusk' ? 'GOLDEN DUSK' : 'CLEAR SKY',
    showSun: phase !== 'night',
  };
}

/**
 * Extracts a crisp district/city label from reverse geocoding responses
 * (supporting both OpenStreetMap Nominatim and BigDataCloud payloads,
 * prioritizing real city / district / town over broad country names).
 */
export function extractDistrictLabel(geo: {
  city?: string;
  locality?: string;
  principalSubdivision?: string;
  countryCode?: string;
  countryName?: string;
  address?: {
    city?: string;
    town?: string;
    village?: string;
    state_district?: string;
    county?: string;
    district?: string;
    state?: string;
    country_code?: string;
    country?: string;
  };
  localityInfo?: {
    administrative?: Array<{ name?: string; adminLevel?: number; description?: string }>;
  };
}): string {
  if (geo?.address) {
    const a = geo.address;
    const raw =
      a.city?.trim() ||
      a.town?.trim() ||
      a.state_district?.trim() ||
      a.district?.trim() ||
      a.county?.trim() ||
      a.village?.trim() ||
      a.state?.trim() ||
      a.country?.trim() ||
      'LIVE LOCATION';
    const clean = raw.replace(/\s+district$/i, '').trim();
    const cc = a.country_code?.trim();
    return cc ? `${clean}, ${cc}`.toUpperCase() : clean.toUpperCase();
  }

  const adminList = Array.isArray(geo?.localityInfo?.administrative)
    ? geo.localityInfo.administrative
    : [];
  const districtEntry = adminList.find(
    (a) =>
      a?.name &&
      (a.adminLevel === 5 ||
        a.adminLevel === 6 ||
        String(a.description || '').toLowerCase().includes('district'))
  );

  const primary =
    geo?.city?.trim() ||
    districtEntry?.name?.trim() ||
    geo?.locality?.trim() ||
    geo?.principalSubdivision?.trim() ||
    geo?.countryName?.trim() ||
    'LIVE LOCATION';

  const cleanPrimary = primary.replace(/\s+district$/i, '').trim();
  const cc = geo?.countryCode?.trim();
  return cc ? `${cleanPrimary}, ${cc}`.toUpperCase() : cleanPrimary.toUpperCase();
}
