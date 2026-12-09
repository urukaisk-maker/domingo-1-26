import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, render, screen, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import App from "./App";

const forecast = {
  timezone: "Europe/Madrid",
  current: {
    time: "2026-12-09T15:00",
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
      await screen.findByText("Reus, Cataluña, España"),
    ).toBeInTheDocument();
    expect(screen.getAllByText("18°").length).toBeGreaterThan(0);
    expect(geolocation.getCurrentPosition).not.toHaveBeenCalled();
    expect(
      screen.getAllByText(/Datos meteorológicos: Open-Meteo/),
    ).toHaveLength(2);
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
      await screen.findByText("París, Texas, Estados Unidos"),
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
    await user.click(screen.getByRole("button", { name: "Actualizar datos" }));
    expect(
      await screen.findByText("No hemos podido cargar el tiempo"),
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
    await user.click(screen.getByRole("button", { name: /Mi ubicación/ }));
    expect(screen.getByRole("alert")).toHaveTextContent(
      "Permiso de ubicación denegado",
    );
    expect(
      await screen.findByText("Reus, Cataluña, España"),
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
    expect(screen.getAllByText("—").length).toBeGreaterThan(0);
    expect(
      screen.getByText("Previsión horaria no disponible."),
    ).toBeInTheDocument();
  });
});
