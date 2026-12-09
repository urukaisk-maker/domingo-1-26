export interface Place {
  id: number | string;
  name: string;
  admin1?: string;
  country?: string;
  latitude: number;
  longitude: number;
}

export interface Preferences {
  temperature: "celsius" | "fahrenheit";
  wind: "kmh" | "mph";
  clock: "24" | "12";
}

export const defaultPreferences: Preferences = {
  temperature: "celsius",
  wind: "kmh",
  clock: "24",
};

export interface WeatherResponse {
  timezone: string;
  utc_offset_seconds: number;
  current?: {
    time?: string;
    interval?: number | null;
    temperature_2m?: number | null;
    apparent_temperature?: number | null;
    relative_humidity_2m?: number | null;
    wind_speed_10m?: number | null;
    wind_gusts_10m?: number | null;
    precipitation?: number | null;
    pressure_msl?: number | null;
    cloud_cover?: number | null;
    weather_code?: number | null;
    is_day?: number | null;
  };
  hourly?: {
    time?: string[];
    temperature_2m?: (number | null)[];
    weather_code?: (number | null)[];
    precipitation_probability?: (number | null)[];
    precipitation?: (number | null)[];
    uv_index?: (number | null)[];
    visibility?: (number | null)[];
  };
  daily?: {
    time?: string[];
    temperature_2m_max?: (number | null)[];
    temperature_2m_min?: (number | null)[];
    weather_code?: (number | null)[];
    precipitation_probability_max?: (number | null)[];
    precipitation_sum?: (number | null)[];
    sunrise?: string[];
    sunset?: string[];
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

function isPlace(value: unknown): value is Place {
  if (typeof value !== "object" || value === null) return false;
  const place = value as Partial<Place>;
  return (
    typeof place.id === "number" &&
    Number.isSafeInteger(place.id) &&
    typeof place.name === "string" &&
    place.name.length > 0 &&
    typeof place.latitude === "number" &&
    Number.isFinite(place.latitude) &&
    Math.abs(place.latitude) <= 90 &&
    typeof place.longitude === "number" &&
    Number.isFinite(place.longitude) &&
    Math.abs(place.longitude) <= 180
  );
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
  return data.results.filter(isPlace);
}

export async function getPlaceById(
  id: number,
  signal?: AbortSignal,
): Promise<Place> {
  if (!Number.isSafeInteger(id) || id <= 0)
    throw new Error("Enlace de ciudad no válido");
  const url = new URL("https://geocoding-api.open-meteo.com/v1/get");
  url.searchParams.set("id", String(id));
  url.searchParams.set("language", "es");
  const data = await getJson(url, signal);
  if (!isPlace(data)) throw new Error("No encontramos la ciudad del enlace");
  return data;
}

export async function getWeather(
  place: Place,
  signal?: AbortSignal,
  prefs: Preferences = defaultPreferences,
): Promise<WeatherResponse> {
  const url = new URL("https://api.open-meteo.com/v1/forecast");
  url.searchParams.set("latitude", String(place.latitude));
  url.searchParams.set("longitude", String(place.longitude));
  url.searchParams.set(
    "current",
    "temperature_2m,relative_humidity_2m,apparent_temperature,weather_code,wind_speed_10m,wind_gusts_10m,precipitation,pressure_msl,cloud_cover,is_day",
  );
  url.searchParams.set(
    "hourly",
    "temperature_2m,weather_code,precipitation_probability,precipitation,uv_index,visibility",
  );
  url.searchParams.set(
    "daily",
    "weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,precipitation_sum,sunrise,sunset",
  );
  url.searchParams.set("temperature_unit", prefs.temperature);
  url.searchParams.set("wind_speed_unit", prefs.wind);
  url.searchParams.set("timezone", "auto");
  url.searchParams.set("forecast_days", "7");
  const data = (await getJson(url, signal)) as WeatherResponse;
  if (
    !data ||
    typeof data !== "object" ||
    typeof data.current?.time !== "string" ||
    typeof data.timezone !== "string" ||
    !Number.isFinite(data.utc_offset_seconds)
  ) {
    throw new Error("El servicio no ha enviado datos meteorológicos válidos");
  }
  return data;
}

// In-memory only; never cache an exact geolocation. Entries expire after five minutes.
const weatherCache = new Map<
  string,
  { data: WeatherResponse; fetchedAt: number }
>();
const CACHE_MS = 5 * 60 * 1000;
export function clearWeatherCache() {
  weatherCache.clear();
}
export async function getWeatherCached(
  place: Place,
  prefs: Preferences,
  signal?: AbortSignal,
  force = false,
) {
  const key = `${place.latitude},${place.longitude}:${prefs.temperature}:${prefs.wind}:${prefs.clock}`;
  const cached = weatherCache.get(key);
  if (!force && cached && Date.now() - cached.fetchedAt < CACHE_MS)
    return { ...cached, fromCache: true };
  const data = await getWeather(place, signal, prefs);
  const fetchedAt = Date.now();
  if (typeof place.id === "number") {
    if (weatherCache.size >= 20)
      weatherCache.delete(weatherCache.keys().next().value!);
    weatherCache.set(key, { data, fetchedAt });
  }
  return { data, fetchedAt, fromCache: false };
}

export function weatherLabel(code: number | null | undefined): string {
  if (code == null) return "No disponible";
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
    ? "No disponible"
    : `${Math.round(value)}${unit}`;
}

// Open-Meteo returns local wall-clock dates/times without an offset; UTC here prevents
// the device timezone from changing the date when formatting a city's calendar day.
export function formatAmount(
  value: number | null | undefined,
  unit: string,
): string {
  return value == null || !Number.isFinite(value)
    ? "No disponible"
    : `${new Intl.NumberFormat("es-ES", { maximumFractionDigits: 1 }).format(value)}${unit}`;
}

export function uvCategory(value: number | null | undefined): string {
  if (value == null || !Number.isFinite(value)) return "No disponible";
  if (value < 3) return "Bajo";
  if (value < 6) return "Moderado";
  if (value < 8) return "Alto";
  if (value < 11) return "Muy alto";
  return "Extremo";
}

export function precipitationInterval(
  seconds: number | null | undefined,
): string {
  if (seconds == null || !Number.isFinite(seconds) || seconds <= 0)
    return "intervalo no indicado";
  if (seconds < 3600) return `${Math.round(seconds / 60)} min anteriores`;
  const hours = seconds / 3600;
  return `${new Intl.NumberFormat("es-ES", { maximumFractionDigits: 1 }).format(hours)} ${hours === 1 ? "hora anterior" : "horas anteriores"}`;
}

export function formatDay(
  date: string,
  style: "short" | "long" = "short",
): string {
  const parsed = new Date(`${date}T12:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return "No disponible";
  return new Intl.DateTimeFormat("es-ES", {
    weekday: style,
    timeZone: "UTC",
  }).format(parsed);
}
export function formatDate(date: string): string {
  const parsed = new Date(`${date}T12:00:00Z`);
  if (Number.isNaN(parsed.getTime())) return "No disponible";
  return new Intl.DateTimeFormat("es-ES", {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  })
    .format(parsed)
    .replace(".", "");
}
export function formatHour(
  iso: string | undefined,
  clock: Preferences["clock"] = "24",
): string {
  if (!iso || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(iso))
    return "No disponible";
  const [hour, minute] = iso.split("T")[1].split(":").map(Number);
  if (clock === "24")
    return `${String(hour).padStart(2, "0")}:${String(minute).padStart(2, "0")}`;
  return `${hour % 12 || 12}:${String(minute).padStart(2, "0")} ${hour < 12 ? "a. m." : "p. m."}`;
}
export function formatQueryTime(
  timestamp: number,
  timezone: string,
  clock: Preferences["clock"],
): string {
  try {
    return new Intl.DateTimeFormat("es-ES", {
      hour: "numeric",
      minute: "2-digit",
      hour12: clock === "12",
      timeZone: timezone,
    }).format(timestamp);
  } catch {
    return "No disponible";
  }
}
export function isStale(data: WeatherResponse, now = Date.now()): boolean {
  const time = data.current?.time;
  if (!time || !Number.isFinite(data.utc_offset_seconds)) return true;
  const utc = Date.parse(`${time}Z`) - data.utc_offset_seconds * 1000;
  return !Number.isFinite(utc) || now - utc > 3 * 60 * 60 * 1000;
}
export function nextHours(data: WeatherResponse, count = 8) {
  const hourly = data.hourly;
  const currentHour = data.current?.time?.slice(0, 13);
  if (!Array.isArray(hourly?.time) || !currentHour) return [];
  return hourly.time
    .map((time, index) =>
      typeof time === "string"
        ? {
            time,
            temperature: hourly.temperature_2m?.[index],
            code: hourly.weather_code?.[index],
            rain: hourly.precipitation_probability?.[index],
            amount: hourly.precipitation?.[index],
            uv: hourly.uv_index?.[index],
            visibility: hourly.visibility?.[index],
          }
        : null,
    )
    .filter(
      (hour): hour is NonNullable<typeof hour> =>
        hour !== null && hour.time.slice(0, 13) >= currentHour,
    )
    .slice(0, count);
}
/** Decorative daily scale; never render a bar for missing or contradictory data. */
export function temperatureRange(
  low: number | null | undefined,
  high: number | null | undefined,
  minimum: number,
  maximum: number,
): { left: number; width: number } | null {
  if (
    low == null ||
    high == null ||
    ![low, high, minimum, maximum].every(Number.isFinite) ||
    high < low ||
    maximum < minimum
  )
    return null;
  if (maximum === minimum) return { left: 48, width: 4 };
  const left = Math.max(
    0,
    Math.min(100, ((low - minimum) / (maximum - minimum)) * 100),
  );
  const end = Math.max(
    left,
    Math.min(100, ((high - minimum) / (maximum - minimum)) * 100),
  );
  if (end === left)
    return { left: Math.min(97, Math.max(0, left - 1.5)), width: 3 };
  return { left, width: Math.min(100 - left, Math.max(3, end - left)) };
}

export function dailyForecast(data: WeatherResponse) {
  const daily = data.daily;
  const today = data.current?.time?.slice(0, 10);
  return (Array.isArray(daily?.time) ? daily.time : []).map((date, index) => ({
    date,
    isToday: date === today,
    high: daily?.temperature_2m_max?.[index],
    low: daily?.temperature_2m_min?.[index],
    code: daily?.weather_code?.[index],
    rain: daily?.precipitation_probability_max?.[index],
    amount: daily?.precipitation_sum?.[index],
    sunrise: daily?.sunrise?.[index],
    sunset: daily?.sunset?.[index],
  }));
}
