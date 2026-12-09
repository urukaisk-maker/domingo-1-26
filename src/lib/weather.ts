export interface Place {
  id: number | string;
  name: string;
  admin1?: string;
  country?: string;
  latitude: number;
  longitude: number;
}

export interface WeatherResponse {
  timezone: string;
  utc_offset_seconds: number;
  current?: {
    time?: string;
    temperature_2m?: number | null;
    apparent_temperature?: number | null;
    relative_humidity_2m?: number | null;
    wind_speed_10m?: number | null;
    weather_code?: number | null;
    is_day?: number | null;
  };
  hourly?: {
    time?: string[];
    temperature_2m?: (number | null)[];
    weather_code?: (number | null)[];
    precipitation_probability?: (number | null)[];
  };
  daily?: {
    time?: string[];
    temperature_2m_max?: (number | null)[];
    temperature_2m_min?: (number | null)[];
    weather_code?: (number | null)[];
    precipitation_probability_max?: (number | null)[];
  };
}

export const initialPlace: Place = {
  id: 3111933,
  name: "Reus",
  admin1: "Cataluña",
  country: "España",
  latitude: 41.1561,
  longitude: 1.1069,
};

async function getJson(url: URL, signal?: AbortSignal): Promise<unknown> {
  const timeout = AbortSignal.timeout(15000);
  try {
    const response = await fetch(url.toString(), {
      signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
    });
    if (!response.ok)
      throw new Error(`Servicio no disponible (${response.status})`);
    return (await response.json()) as unknown;
  } catch (error) {
    if (timeout.aborted && !signal?.aborted)
      throw new Error("Tiempo de espera agotado");
    throw error;
  }
}

export async function searchPlaces(
  name: string,
  signal?: AbortSignal,
): Promise<Place[]> {
  const url = new URL("https://geocoding-api.open-meteo.com/v1/search");
  url.searchParams.set("name", name.trim());
  url.searchParams.set("count", "8");
  url.searchParams.set("language", "es");
  url.searchParams.set("format", "json");
  const data = (await getJson(url, signal)) as { results?: unknown };
  if (!data || typeof data !== "object")
    throw new Error("Respuesta de búsqueda inválida");
  if (data.results === undefined) return [];
  if (!Array.isArray(data.results))
    throw new Error("Respuesta de búsqueda inválida");
  return data.results.filter(
    (place): place is Place =>
      typeof place === "object" &&
      place !== null &&
      typeof place.id === "number" &&
      typeof place.name === "string" &&
      typeof place.latitude === "number" &&
      typeof place.longitude === "number",
  );
}

export async function getWeather(
  place: Place,
  signal?: AbortSignal,
): Promise<WeatherResponse> {
  const url = new URL("https://api.open-meteo.com/v1/forecast");
  url.searchParams.set("latitude", String(place.latitude));
  url.searchParams.set("longitude", String(place.longitude));
  url.searchParams.set(
    "current",
    "temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m,is_day",
  );
  url.searchParams.set(
    "hourly",
    "temperature_2m,weather_code,precipitation_probability",
  );
  url.searchParams.set(
    "daily",
    "weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max",
  );
  url.searchParams.set("timezone", "auto");
  url.searchParams.set("forecast_days", "7");
  const data = (await getJson(url, signal)) as WeatherResponse;
  if (
    !data ||
    typeof data !== "object" ||
    !data.current ||
    !data.current.time
  ) {
    throw new Error("El servicio no ha enviado datos meteorológicos válidos");
  }
  return data;
}

export function weatherLabel(code: number | null | undefined): string {
  if (code == null) return "Sin datos";
  if (code === 0) return "Despejado";
  if ([1, 2].includes(code)) return "Poco nuboso";
  if (code === 3) return "Cubierto";
  if ([45, 48].includes(code)) return "Niebla";
  if ([51, 53, 55, 56, 57].includes(code)) return "Llovizna";
  if ([61, 63, 65, 66, 67, 80, 81, 82].includes(code)) return "Lluvia";
  if ([71, 73, 75, 77, 85, 86].includes(code)) return "Nieve";
  if ([95, 96, 99].includes(code)) return "Tormenta";
  return "Estado desconocido";
}

export function formatValue(
  value: number | null | undefined,
  unit: string,
): string {
  return value == null || !Number.isFinite(value)
    ? "—"
    : `${Math.round(value)}${unit}`;
}

export function formatDay(
  date: string,
  style: "short" | "long" = "short",
): string {
  const parsed = new Date(`${date}T12:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return "—";
  return new Intl.DateTimeFormat("es-ES", {
    weekday: style,
    timeZone: "UTC",
  }).format(parsed);
}

export function nextHours(data: WeatherResponse, count = 8) {
  const hourly = data.hourly;
  const currentHour = data.current?.time?.slice(0, 13);
  if (!hourly?.time || !currentHour) return [];
  return hourly.time
    .map((time, index) => ({
      time,
      temperature: hourly.temperature_2m?.[index],
      code: hourly.weather_code?.[index],
      rain: hourly.precipitation_probability?.[index],
    }))
    .filter((hour) => hour.time.slice(0, 13) >= currentHour)
    .slice(0, count);
}

export function dailyForecast(data: WeatherResponse) {
  const daily = data.daily;
  return (daily?.time ?? []).map((date, index) => ({
    date,
    high: daily?.temperature_2m_max?.[index],
    low: daily?.temperature_2m_min?.[index],
    code: daily?.weather_code?.[index],
    rain: daily?.precipitation_probability_max?.[index],
  }));
}
