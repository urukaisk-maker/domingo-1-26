import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  cleanup,
  render,
  screen,
  waitFor,
  within,
} from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import App from "./App";
import { clearWeatherCache } from "./lib/weather";
import { readStored } from "./lib/storage";

const forecast = {
  timezone: "Europe/Madrid",
  utc_offset_seconds: 3600,
  current: {
    time: "2026-12-09T15:00",
    interval: 900,
    temperature_2m: 18,
    apparent_temperature: 17,
    relative_humidity_2m: 65,
    wind_speed_10m: 11,
    weather_code: 2,
    is_day: 1,
  },
  hourly: {
    time: ["2026-12-09T15:00"],
    temperature_2m: [18],
    weather_code: [2],
    precipitation_probability: [10],
  },
  daily: {
    time: ["2026-12-09"],
    temperature_2m_max: [19],
    temperature_2m_min: [8],
    weather_code: [2],
    precipitation_probability_max: [10],
  },
};

beforeEach(() => {
  localStorage.clear();
  clearWeatherCache();
  vi.stubGlobal(
    "fetch",
    vi.fn(async (url: string) => {
      if (url.includes("/v1/search"))
        return new Response(
          JSON.stringify({
            results: [
              {
                id: 123,
                name: "París",
                admin1: "Isla de Francia",
                country: "Francia",
                latitude: 48.85,
                longitude: 2.35,
              },
              {
                id: 124,
                name: "París",
                admin1: "Texas",
                country: "Estados Unidos",
                latitude: 33.66,
                longitude: -95.55,
              },
            ],
          }),
        );
      return new Response(JSON.stringify(forecast));
    }),
  );
  Element.prototype.scrollIntoView = vi.fn();
});
afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

describe("interfaz", () => {
  it("carga Reus sin pedir ubicación y muestra atribución cerca del tiempo", async () => {
    const geolocation = { getCurrentPosition: vi.fn() };
    vi.stubGlobal("navigator", { ...navigator, geolocation });
    render(<App />);
    expect(
      await screen.findByText("Reus, Cataluña, España", {
        selector: ".place-line span",
      }),
    ).toBeInTheDocument();
    expect(screen.getAllByText("18 °C").length).toBeGreaterThan(0);
    expect(geolocation.getCurrentPosition).not.toHaveBeenCalled();
    expect(
      screen.getAllByText(/Datos meteorológicos: Open-Meteo/).length,
    ).toBeGreaterThanOrEqual(3);
  });

  it("permite elegir entre ciudades homónimas, sin seleccionar automáticamente", async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.type(
      screen.getByRole("searchbox", { name: "Buscar una ciudad" }),
      "Paris",
    );
    await user.click(screen.getByRole("button", { name: /Explorar/ }));
    const results = await screen.findByLabelText("Resultados de búsqueda");
    expect(within(results).getAllByText("París")).toHaveLength(2);
    await user.click(within(results).getByText("Texas, Estados Unidos"));
    expect(
      await screen.findByText("París, Texas, Estados Unidos", {
        selector: ".place-line span",
      }),
    ).toBeInTheDocument();
  });

  it("muestra búsqueda vacía y errores de red con opción de reintento", async () => {
    const user = userEvent.setup();
    render(<App />);
    await user.click(screen.getByRole("button", { name: /Explorar/ }));
    expect(screen.getByRole("alert")).toHaveTextContent(
      "al menos dos caracteres",
    );
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(new Response("", { status: 503 })),
    );
    await user.click(
      screen.getByRole("button", { name: "Actualizar datos meteorológicos" }),
    );
    expect(
      await screen.findByText(/No se pudo actualizar: Servicio no disponible/),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("button", { name: /Reintentar/ }),
    ).toBeInTheDocument();
  });

  it("explica una búsqueda sin coincidencias y permite seguir buscando", async () => {
    const user = userEvent.setup();
    vi.stubGlobal(
      "fetch",
      vi.fn(
        async (url: string) =>
          new Response(
            JSON.stringify(url.includes("/v1/search") ? {} : forecast),
          ),
      ),
    );
    render(<App />);
    await user.type(
      screen.getByRole("searchbox", { name: "Buscar una ciudad" }),
      "Noexiste",
    );
    await user.click(screen.getByRole("button", { name: /Explorar/ }));
    expect(
      await screen.findByText(/No encontramos esa ciudad/),
    ).toBeInTheDocument();
  });

  it("informa cuando se deniega la ubicación sin sustituir los datos de Reus", async () => {
    const user = userEvent.setup();
    const getCurrentPosition = vi.fn(
      (_: PositionCallback, onError: PositionErrorCallback) =>
        onError({ code: 1 } as GeolocationPositionError),
    );
    vi.stubGlobal("navigator", {
      ...navigator,
      geolocation: { getCurrentPosition },
    });
    render(<App />);
    expect(getCurrentPosition).not.toHaveBeenCalled();
    await user.click(screen.getByRole("button", { name: /Usar mi ubicación/ }));
    expect(getCurrentPosition).not.toHaveBeenCalled();
    await user.click(
      screen.getByRole("button", { name: /Continuar y pedir permiso/ }),
    );
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Permiso de ubicación denegado",
    );
    expect(
      await screen.findByText("Reus, Cataluña, España", {
        selector: ".place-line span",
      }),
    ).toBeInTheDocument();
  });

  it("marca los datos ausentes sin inventar cifras", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(
          JSON.stringify({
            ...forecast,
            current: { ...forecast.current, relative_humidity_2m: null },
            hourly: { time: [] },
            daily: { time: [] },
          }),
        ),
      ),
    );
    render(<App />);
    expect(
      await screen.findByText(/Algunos datos no están disponibles/),
    ).toBeInTheDocument();
    expect(screen.getAllByText("No disponible").length).toBeGreaterThan(0);
    expect(
      screen.getByText("Previsión horaria no disponible."),
    ).toBeInTheDocument();
  });
});

describe("personalización y acciones", () => {
  it("cambia unidades y persiste la preferencia en el navegador", async () => {
    const user = userEvent.setup();
    render(<App />);
    expect(
      await screen.findByText("18 °C", { selector: ".temperature" }),
    ).toBeInTheDocument();
    await user.selectOptions(
      screen.getByRole("combobox", { name: "Unidad de temperatura" }),
      "fahrenheit",
    );
    expect(readStored().prefs.temperature).toBe("fahrenheit");
    expect(
      await screen.findByText("18 °F", { selector: ".temperature" }),
    ).toBeInTheDocument();
    const calls = vi.mocked(fetch).mock.calls;
    expect(
      calls.some(
        ([url]) =>
          new URL(String(url)).searchParams.get("temperature_unit") ===
          "fahrenheit",
      ),
    ).toBe(true);
  });

  it("guarda favoritas y permite borrarlas sin guardar datos GPS", async () => {
    const user = userEvent.setup();
    render(<App />);
    await screen.findByText("18 °C", { selector: ".temperature" });
    await user.click(
      screen.getByRole("button", { name: "Guardar en favoritas" }),
    );
    expect(readStored().lists.favorites).toHaveLength(1);
    await user.click(screen.getByRole("button", { name: "Borrar favoritas" }));
    await user.click(screen.getByRole("button", { name: "Sí, borrar" }));
    expect(readStored().lists.favorites).toHaveLength(0);
  });

  it("distingue la hora del dato de la hora de consulta y etiqueta la probabilidad diaria", async () => {
    render(<App />);
    await screen.findByText("18 °C", { selector: ".temperature" });
    expect(screen.getByText("HORA DEL DATO")).toBeInTheDocument();
    expect(document.querySelector(".data-status")).toHaveTextContent(
      /Consultado a las/,
    );
    expect(screen.queryByText(/Última consulta:/)).not.toBeInTheDocument();
    const dayRain = document.querySelector(".day-rain");
    expect(dayRain).not.toBeNull();
    expect(dayRain).toHaveTextContent("Prob. máx.");
    expect(dayRain).toHaveTextContent("10 %");
    expect(
      screen.getByLabelText("Probabilidad máxima de precipitación 10 %"),
    ).toBeInTheDocument();
    expect(document.querySelector(".day-today")).toHaveTextContent("Hoy");
    expect(screen.getByText(/código diario de Open-Meteo/)).toBeInTheDocument();
    expect(screen.getByText(/Acumulada en los/)).toBeInTheDocument();
  });

  it("no añade favoritas al historial de consultas y explica la diferencia", async () => {
    const user = userEvent.setup();
    render(<App />);
    await screen.findByText("18 °C", { selector: ".temperature" });
    await user.click(
      screen.getByRole("button", { name: "Guardar en favoritas" }),
    );
    expect(readStored().lists.favorites).toHaveLength(1);
    expect(readStored().lists.recent).toHaveLength(0);
    expect(
      screen.getByText(/guardar una en favoritas no la añade a esta lista/),
    ).toBeInTheDocument();
  });

  it("compara dos ciudades y comparte solo el identificador público", async () => {
    const user = userEvent.setup();
    const clipboard = { writeText: vi.fn().mockResolvedValue(undefined) };
    vi.stubGlobal("navigator", { ...navigator, clipboard });
    render(<App />);
    await screen.findByText("18 °C", { selector: ".temperature" });
    await user.click(screen.getByRole("button", { name: "Compartir ciudad" }));
    expect(clipboard.writeText).not.toHaveBeenCalled();
    await user.click(
      screen.getByRole("button", { name: "Copiar o compartir enlace" }),
    );
    expect(clipboard.writeText).toHaveBeenCalledWith(
      expect.stringContaining("city=3111933"),
    );
    await user.click(
      screen.getByRole("button", { name: /Añadir segunda ciudad/ }),
    );
    await user.type(
      screen.getByRole("searchbox", { name: "Buscar una ciudad" }),
      "Paris",
    );
    await user.click(screen.getByRole("button", { name: /Explorar/ }));
    const results = await screen.findByLabelText("Resultados de búsqueda");
    await user.click(within(results).getByText("Texas, Estados Unidos"));
    expect(
      await screen.findByText("París, Texas, Estados Unidos", {
        selector: ".compare-card .compare-city",
      }),
    ).toBeInTheDocument();
    // La ciudad comparada entra en el historial cuando llega su pronóstico.
    await waitFor(() =>
      expect(readStored().lists.recent.map((city) => city.name)).toContain(
        "París",
      ),
    );
  });

  it("no registra la ciudad comparada si su consulta falla", async () => {
    const user = userEvent.setup();
    render(<App />);
    await screen.findByText("18 °C", { selector: ".temperature" });
    await user.click(
      screen.getByRole("button", { name: /Añadir segunda ciudad/ }),
    );
    await user.type(
      screen.getByRole("searchbox", { name: "Buscar una ciudad" }),
      "Paris",
    );
    await user.click(screen.getByRole("button", { name: /Explorar/ }));
    const results = await screen.findByLabelText("Resultados de búsqueda");
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(new Response("", { status: 503 })),
    );
    await user.click(within(results).getByText("Texas, Estados Unidos"));
    await waitFor(() =>
      expect(readStored().lists.recent.map((city) => city.name)).not.toContain(
        "París",
      ),
    );
  });
});

describe("flujo de versión 0.3", () => {
  it("no registra Reus por defecto y registra ciudades solo tras recibir el pronóstico", async () => {
    const user = userEvent.setup();
    render(<App />);
    await screen.findByText("18 °C", { selector: ".temperature" });
    expect(readStored().lists.recent).toHaveLength(0);
    await user.type(
      screen.getByRole("searchbox", { name: "Buscar una ciudad" }),
      "Paris",
    );
    await user.click(screen.getByRole("button", { name: /Explorar/ }));
    const results = await screen.findByLabelText("Resultados de búsqueda");
    await user.click(within(results).getByText("Texas, Estados Unidos"));
    expect(
      await screen.findByText("París, Texas, Estados Unidos", {
        selector: ".place-line span",
      }),
    ).toBeInTheDocument();
    expect(readStored().lists.recent.map((city) => city.id)).toEqual([124]);
    await user.click(
      screen.getByRole("button", { name: /Quitar de recientes: París/ }),
    );
    expect(readStored().lists.recent).toHaveLength(0);
  });

  it("expone intervalo de precipitación, UV y licencia del código sin mezclarla con datos", async () => {
    render(<App />);
    await screen.findByText("18 °C", { selector: ".temperature" });
    expect(
      screen.getByText("Precipitación actual · 15 min anteriores"),
    ).toBeInTheDocument();
    expect(
      screen.getByText("Presión al nivel del mar · actual"),
    ).toBeInTheDocument();
    expect(
      screen.getByRole("link", { name: "Licencia MIT del código" }),
    ).toHaveAttribute("href", "/LICENSE.txt");
    expect(
      screen.getAllByRole("link", { name: "Libro del Desarrollador Web" })[0],
    ).toHaveAttribute("href", "https://libro.urukais.com/");
  });
});
