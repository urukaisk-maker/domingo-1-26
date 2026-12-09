import { afterEach, describe, expect, it, vi } from "vitest";
import {
  dailyForecast,
  formatDay,
  formatValue,
  getWeather,
  initialPlace,
  nextHours,
  searchPlaces,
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
      { time: "2026-12-09T15:00", temperature: 12, code: 2, rain: 20 },
      { time: "2026-12-09T16:00", temperature: null, code: null, rain: null },
    ]);
    expect(nextHours({ timezone: "UTC", utc_offset_seconds: 0 })).toEqual([]);
  });

  it("no inventa valores faltantes y agrupa códigos meteorológicos", () => {
    expect(formatValue(null, "°")).toBe("—");
    expect(formatValue(0, "%")).toBe("0%");
    expect(weatherLabel(95)).toBe("Tormenta");
    expect(weatherLabel(undefined)).toBe("Sin datos");
    expect(dailyForecast(sample)[0].high).toBe(16);
    expect(formatDay("2026-12-09", "long")).toBe("miércoles");
  });
});
