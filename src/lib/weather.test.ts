import { afterEach, describe, expect, it, vi } from "vitest";
import {
  dailyForecast,
  formatAmount,
  formatDay,
  formatValue,
  getWeather,
  initialPlace,
  nextHours,
  precipitationInterval,
  uvCategory,
  searchPlaces,
  temperatureRange,
  weatherLabel,
  type WeatherResponse,
} from "./weather";

const sample: WeatherResponse = {
  timezone: "Europe/Madrid",
  utc_offset_seconds: 3600,
  current: { time: "2026-12-09T15:00", temperature_2m: 12, weather_code: 2 },
  hourly: {
    time: ["2026-12-09T14:00", "2026-12-09T15:00", "2026-12-09T16:00"],
    temperature_2m: [11, 12, null],
    weather_code: [1, 2, null],
    precipitation_probability: [10, 20, null],
  },
  daily: {
    time: ["2026-12-09"],
    temperature_2m_max: [16],
    temperature_2m_min: [4],
  },
};

afterEach(() => vi.unstubAllGlobals());

describe("Open-Meteo", () => {
  it("busca ciudades con consulta codificada y conserva resultados distinguibles", async () => {
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          results: [
            {
              id: 1,
              name: "Paris",
              country: "Francia",
              latitude: 48.85,
              longitude: 2.35,
            },
            {
              id: 2,
              name: "Paris",
              country: "Estados Unidos",
              latitude: 33.66,
              longitude: -95.55,
            },
          ],
        }),
        { status: 200 },
      ),
    );
    vi.stubGlobal("fetch", fetchMock);
    const results = await searchPlaces(" Paris, Francia ");
    expect(results).toHaveLength(2);
    expect(results[1].country).toBe("Estados Unidos");
    const url = new URL(fetchMock.mock.calls[0][0]);
    expect(url.searchParams.get("name")).toBe("Paris, Francia");
    expect(url.searchParams.get("language")).toBe("es");
  });

  it("trata ausencia de resultados como lista vacía y HTTP fallido como error", async () => {
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValueOnce(new Response("{}"))
        .mockResolvedValueOnce(new Response("", { status: 503 })),
    );
    await expect(searchPlaces("xyz")).resolves.toEqual([]);
    await expect(searchPlaces("xyz")).rejects.toThrow("503");
  });

  it("consulta variables y zona horaria y rechaza una respuesta sin tiempo actual", async () => {
    const fetchMock = vi
      .fn()
      .mockResolvedValueOnce(new Response(JSON.stringify(sample)))
      .mockResolvedValueOnce(new Response("{}"));
    vi.stubGlobal("fetch", fetchMock);
    expect((await getWeather(initialPlace)).timezone).toBe("Europe/Madrid");
    const url = new URL(fetchMock.mock.calls[0][0]);
    expect(url.searchParams.get("latitude")).toBe(
      String(initialPlace.latitude),
    );
    expect(url.searchParams.get("timezone")).toBe("auto");
    expect(url.searchParams.get("hourly")).toContain(
      "precipitation_probability",
    );
    await expect(getWeather(initialPlace)).rejects.toThrow("válidos");
  });
});

describe("presentación de datos", () => {
  it("solo muestra horas desde la hora local actual y respeta los índices de valores", () => {
    expect(nextHours(sample)).toEqual([
      {
        time: "2026-12-09T15:00",
        temperature: 12,
        code: 2,
        rain: 20,
        amount: undefined,
        uv: undefined,
        visibility: undefined,
      },
      {
        time: "2026-12-09T16:00",
        temperature: null,
        code: null,
        rain: null,
        amount: undefined,
        uv: undefined,
        visibility: undefined,
      },
    ]);
    expect(nextHours({ timezone: "UTC", utc_offset_seconds: 0 })).toEqual([]);
    expect(
      nextHours({ ...sample, hourly: { time: "bad" as unknown as string[] } }),
    ).toEqual([]);
    expect(
      dailyForecast({
        ...sample,
        daily: { time: "bad" as unknown as string[] },
      }),
    ).toEqual([]);
  });

  it("no inventa valores faltantes y agrupa códigos meteorológicos", () => {
    expect(formatValue(null, "°")).toBe("No disponible");
    expect(formatAmount(0.2, " mm")).toBe("0,2 mm");
    expect(formatValue(0, "%")).toBe("0%");
    expect(weatherLabel(95)).toBe("Tormenta");
    expect(weatherLabel(undefined)).toBe("No disponible");
    expect(dailyForecast(sample)[0].high).toBe(16);
    expect(formatDay("2026-12-09", "long")).toBe("miércoles");
  });
});

describe("fechas, unidades y caché", () => {
  it("da fechas inequívocas y respeta la zona horaria de la ciudad, no la del dispositivo", async () => {
    const { formatDate, formatHour, formatQueryTime, isStale } =
      await import("./weather");
    expect(formatDate("2026-12-09")).toBe("9 dic");
    expect(formatDate("2026-12-10")).toBe("10 dic");
    expect(formatDay("2026-12-10", "long")).toBe("jueves");
    expect(formatHour("2026-12-10T00:05", "12")).toBe("12:05 a. m.");
    expect(formatHour("2026-12-10T15:05", "24")).toBe("15:05");
    expect(
      formatQueryTime(Date.UTC(2026, 11, 9, 23), "America/Bogota", "24"),
    ).toBe("18:00");
    expect(isStale(sample, Date.UTC(2026, 11, 9, 15))).toBe(false);
    expect(isStale(sample, Date.UTC(2026, 11, 9, 18))).toBe(true);
  });

  it("consulta unidades elegidas y no reutiliza otra unidad en la caché", async () => {
    const { clearWeatherCache, defaultPreferences, getWeatherCached } =
      await import("./weather");
    clearWeatherCache();
    const mock = vi
      .fn()
      .mockImplementation(async () => new Response(JSON.stringify(sample)));
    vi.stubGlobal("fetch", mock);
    expect(
      (await getWeatherCached(initialPlace, defaultPreferences)).fromCache,
    ).toBe(false);
    expect(
      (await getWeatherCached(initialPlace, defaultPreferences)).fromCache,
    ).toBe(true);
    const fahrenheit = {
      ...defaultPreferences,
      temperature: "fahrenheit" as const,
      wind: "mph" as const,
    };
    await getWeatherCached(initialPlace, fahrenheit);
    expect(mock).toHaveBeenCalledTimes(2);
    const url = new URL(mock.mock.calls[1][0]);
    expect(url.searchParams.get("temperature_unit")).toBe("fahrenheit");
    expect(url.searchParams.get("wind_speed_unit")).toBe("mph");
    await getWeatherCached(initialPlace, fahrenheit, undefined, true);
    expect(mock).toHaveBeenCalledTimes(3);
  });

  it("resuelve identificadores compartibles, pero rechaza IDs no válidos", async () => {
    const { getPlaceById } = await import("./weather");
    const mock = vi
      .fn()
      .mockResolvedValue(new Response(JSON.stringify(initialPlace)));
    vi.stubGlobal("fetch", mock);
    expect((await getPlaceById(3111933)).name).toBe("Reus");
    expect(new URL(mock.mock.calls[0][0]).searchParams.get("id")).toBe(
      "3111933",
    );
    await expect(getPlaceById(-1)).rejects.toThrow("no válido");
    expect(mock).toHaveBeenCalledTimes(1);
  });
});

describe("periodos y valores", () => {
  it("muestra el intervalo real de acumulación y clasifica UV sin inventar ausentes", () => {
    expect(precipitationInterval(900)).toBe("15 min anteriores");
    expect(precipitationInterval(3600)).toBe("1 hora anterior");
    expect(precipitationInterval(7200)).toBe("2 horas anteriores");
    expect(precipitationInterval(undefined)).toBe("intervalo no indicado");
    expect(uvCategory(null)).toBe("No disponible");
    expect(uvCategory(7)).toBe("Alto");
    expect(uvCategory(12)).toBe("Extremo");
  });
});

describe("barras de temperatura diaria", () => {
  it("sitúa valores negativos en una escala real sin perder las etiquetas numéricas", () => {
    expect(temperatureRange(-8, 4, -10, 20)).toEqual({
      left: 100 / 15,
      width: 40,
    });
    expect(temperatureRange(-10, -10, -10, 20)).toEqual({ left: 0, width: 3 });
  });
  it("omite rangos ausentes o contradictorios y no desborda los extremos", () => {
    expect(temperatureRange(null, 4, -10, 20)).toBeNull();
    expect(temperatureRange(8, 2, -10, 20)).toBeNull();
    expect(temperatureRange(5, 5, 5, 5)).toEqual({ left: 48, width: 4 });
    expect(temperatureRange(20, 20, -10, 20)).toEqual({ left: 97, width: 3 });
  });
});
