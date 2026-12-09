import { expect, test } from "@playwright/test";

const response = {
  timezone: "Europe/Madrid",
  utc_offset_seconds: 3600,
  current: {
    time: "2026-12-09T15:00",
    temperature_2m: 20,
    apparent_temperature: 19,
    relative_humidity_2m: 60,
    wind_speed_10m: 12,
    weather_code: 1,
    is_day: 1,
  },
  hourly: {
    time: ["2026-12-09T15:00", "2026-12-09T16:00"],
    temperature_2m: [11, 21],
    weather_code: [1, 2],
    precipitation_probability: [5, 10],
  },
  daily: {
    time: ["2026-12-09"],
    temperature_2m_max: [22],
    temperature_2m_min: [11],
    weather_code: [1],
    precipitation_probability_max: [10],
  },
};

test("arranca en Reus, busca y permite seleccionar ciudad", async ({
  page,
}) => {
  await page.route("https://api.open-meteo.com/**", (route) =>
    route.fulfill({ json: response }),
  );
  await page.route("https://geocoding-api.open-meteo.com/**", (route) =>
    route.fulfill({
      json: {
        results: [
          {
            id: 1,
            name: "Londres",
            admin1: "Inglaterra",
            country: "Reino Unido",
            latitude: 51.5,
            longitude: -0.12,
          },
          {
            id: 2,
            name: "Londres",
            admin1: "Ontario",
            country: "Canadá",
            latitude: 42.98,
            longitude: -81.25,
          },
        ],
      },
    }),
  );
  await page.goto("/");
  await expect(
    page.locator(".place-line").getByText("Reus, Cataluña, España"),
  ).toBeVisible();
  await expect(page.locator(".temperature").getByText("20 °C")).toBeVisible();
  await page
    .getByRole("searchbox", { name: "Buscar una ciudad" })
    .fill("Londres");
  await page.getByRole("button", { name: "Explorar" }).click();
  await expect(
    page.getByLabel("Resultados de búsqueda").getByText("Ontario, Canadá"),
  ).toBeVisible();
  await page
    .getByLabel("Resultados de búsqueda")
    .getByText("Ontario, Canadá")
    .click();
  await expect(
    page.locator(".place-line").getByText("Londres, Ontario, Canadá"),
  ).toBeVisible();
  await expect(
    page.getByText("Datos meteorológicos: Open-Meteo").first(),
  ).toBeVisible();
});

test("reintenta después de un fallo de la API", async ({ page }) => {
  let failing = true;
  await page.route("https://api.open-meteo.com/**", (route) =>
    failing
      ? route.fulfill({ status: 503, body: "" })
      : route.fulfill({ json: response }),
  );
  await page.goto("/");
  await expect(
    page.getByText("No podemos conectar con los datos meteorológicos"),
  ).toBeVisible();
  failing = false;
  await page.getByRole("button", { name: /Reintentar/ }).click();
  await expect(
    page.locator(".place-line").getByText("Reus, Cataluña, España"),
  ).toBeVisible();
});

test("el menú móvil funciona y la página no desborda horizontalmente", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.route("https://api.open-meteo.com/**", (route) =>
    route.fulfill({ json: response }),
  );
  await page.goto("/");
  await expect(
    page.locator(".place-line").getByText("Reus, Cataluña, España"),
  ).toBeVisible();
  await page.getByRole("button", { name: "Abrir menú" }).click();
  await expect(
    page.getByRole("navigation", { name: "Navegación principal" }),
  ).toBeVisible();
  await page
    .getByRole("navigation", { name: "Navegación principal" })
    .getByText("Previsión")
    .click();
  await expect(page.getByRole("button", { name: "Abrir menú" })).toBeVisible();
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(390);
});

test("personaliza unidades, guarda la ciudad y comparte solo su ID", async ({
  page,
}) => {
  await page.route("https://api.open-meteo.com/**", (route) =>
    route.fulfill({ json: response }),
  );
  await page.goto("/");
  await expect(page.locator(".temperature")).toHaveText("20 °C");
  await page
    .getByRole("combobox", { name: "Unidad de temperatura" })
    .selectOption("fahrenheit");
  await expect(page.locator(".temperature")).toHaveText("20 °F");
  await page
    .getByRole("button", { name: "Guardar ciudad en favoritas" })
    .click();
  await expect(
    page.getByRole("button", { name: "Quitar ciudad de favoritas" }),
  ).toBeVisible();
  await page.reload();
  await expect(
    page.getByRole("combobox", { name: "Unidad de temperatura" }),
  ).toHaveValue("fahrenheit");
  await expect(
    page.getByRole("button", { name: "Quitar ciudad de favoritas" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Preparar enlace" }).click();
  await page.getByRole("button", { name: "Compartir o copiar enlace" }).click();
  await expect(
    page.getByRole("textbox", { name: "Enlace a la ciudad" }),
  ).toHaveValue(/city=3111933/);
});

test("compara ciudades y mantiene separados el dato actual y la previsión", async ({
  page,
}) => {
  await page.route("https://api.open-meteo.com/**", (route) =>
    route.fulfill({ json: response }),
  );
  await page.route("https://geocoding-api.open-meteo.com/**", (route) =>
    route.fulfill({
      json: {
        results: [
          {
            id: 2643743,
            name: "Londres",
            admin1: "Inglaterra",
            country: "Reino Unido",
            latitude: 51.5,
            longitude: -0.12,
          },
        ],
      },
    }),
  );
  await page.goto("/");
  await expect(page.locator(".temperature")).toHaveText("20 °C");
  await expect(page.locator(".hour-item").first()).toContainText("11 °C");
  await page.getByRole("button", { name: /Añadir segunda ciudad/ }).click();
  await page
    .getByRole("searchbox", { name: "Buscar una ciudad" })
    .fill("Londres");
  await page.getByRole("button", { name: "Explorar" }).click();
  await page
    .getByLabel("Resultados de búsqueda")
    .getByText("Inglaterra, Reino Unido")
    .click();
  await expect(page.locator(".comparison-grid .compare-card")).toHaveCount(2);
  await expect(page.locator(".comparison-grid")).toContainText(
    "Londres, Inglaterra, Reino Unido",
  );
  await expect(page.locator(".place-line")).toContainText("Reus");
});

test("pide ubicación únicamente tras explicarla y no comparte GPS", async ({
  page,
  context,
}) => {
  await context.grantPermissions(["geolocation"]);
  await context.setGeolocation({ latitude: 41.2, longitude: 1.1 });
  await page.route("https://api.open-meteo.com/**", (route) =>
    route.fulfill({ json: response }),
  );
  await page.goto("/");
  await page.getByRole("button", { name: "Usar mi ubicación" }).click();
  await expect(page.getByText(/Usaremos tu ubicación/)).toBeVisible();
  await page.getByRole("button", { name: "Continuar y pedir permiso" }).click();
  await expect(page.locator(".place-line")).toContainText(
    "Zona cercana a tu ubicación",
  );
  await expect(
    page.getByRole("button", { name: "Guardar ciudad en favoritas" }),
  ).toBeDisabled();
  await page.getByRole("button", { name: "Preparar enlace" }).click();
  await expect(
    page.getByText(/Esta vista es una ubicación GPS temporal/),
  ).toBeVisible();
  const saved = await page.evaluate(() =>
    localStorage.getItem("urukais-el-clima:v1"),
  );
  expect(saved).not.toContain("41.2");
  expect(saved).not.toContain("gps");
  expect(page.url()).not.toContain("41.2");
});

test("un enlace de ciudad carga datos nuevos sin compartir pronósticos antiguos", async ({
  page,
}) => {
  await page.route("https://api.open-meteo.com/**", (route) =>
    route.fulfill({ json: response }),
  );
  await page.route("https://geocoding-api.open-meteo.com/v1/get**", (route) =>
    route.fulfill({
      json: {
        id: 2643743,
        name: "Londres",
        admin1: "Inglaterra",
        country: "Reino Unido",
        latitude: 51.5,
        longitude: -0.12,
      },
    }),
  );
  await page.goto("/?city=2643743");
  await expect(page.locator(".place-line")).toContainText(
    "Londres, Inglaterra, Reino Unido",
  );
  await expect(page.locator(".temperature")).toHaveText("20 °C");
});

test("el buscador sugiere resultados tras una pausa y permite elegir con teclado", async ({
  page,
}) => {
  await page.route("https://api.open-meteo.com/**", (route) =>
    route.fulfill({ json: response }),
  );
  await page.route(
    "https://geocoding-api.open-meteo.com/v1/search**",
    (route) =>
      route.fulfill({
        json: {
          results: [
            {
              id: 2643743,
              name: "Londres",
              admin1: "Inglaterra",
              country: "Reino Unido",
              latitude: 51.5,
              longitude: -0.12,
            },
          ],
        },
      }),
  );
  await page.goto("/");
  await page
    .getByRole("searchbox", { name: "Buscar una ciudad" })
    .fill("Londres");
  const result = page
    .getByLabel("Resultados de búsqueda")
    .getByRole("button", { name: /Londres/ });
  await expect(result).toBeVisible();
  await result.focus();
  await page.keyboard.press("Enter");
  await expect(page.locator(".place-line")).toContainText(
    "Londres, Inglaterra, Reino Unido",
  );
});

test("confirma borrado, ofrece restablecer unidades y muestra hora en curso en móvil", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.route("https://api.open-meteo.com/**", (route) =>
    route.fulfill({ json: response }),
  );
  await page.goto("/");
  await expect(page.locator(".hour-current")).toContainText("Hora en curso");
  await expect(
    page.getByRole("button", { name: "Ver horas siguientes" }),
  ).toBeVisible();
  await page
    .getByRole("combobox", { name: "Formato horario" })
    .selectOption("12");
  await page
    .getByRole("button", { name: "Restablecer unidades y horario" })
    .click();
  await expect(
    page.getByRole("combobox", { name: "Formato horario" }),
  ).toHaveValue("24");
  await page
    .getByRole("button", { name: "Guardar ciudad en favoritas" })
    .click();
  await page.getByRole("button", { name: "Borrar favoritas" }).click();
  await expect(
    page.getByRole("button", { name: "Quitar Reus de favoritas" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Cancelar" }).click();
  await expect(
    page.getByRole("button", { name: "Quitar Reus de favoritas" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Borrar favoritas" }).click();
  await page.getByRole("button", { name: "Sí, borrar" }).click();
  await expect(
    page.getByRole("button", { name: "Quitar Reus de favoritas" }),
  ).toHaveCount(0);
});

test("enlace inválido ofrece buscador y no consulta geolocalización", async ({
  page,
}) => {
  await page.route("https://api.open-meteo.com/**", (route) =>
    route.fulfill({ json: response }),
  );
  await page.goto("/?city=coordenadas");
  await expect(page.getByRole("alert")).toContainText(
    "El enlace de ciudad no es válido",
  );
  await page.getByRole("button", { name: "Ir al buscador" }).click();
  await expect(
    page.getByRole("searchbox", { name: "Buscar una ciudad" }),
  ).toBeFocused();
});

test("un fallo al consultar una ciudad no añade esa ciudad al historial", async ({
  page,
}) => {
  await page.route("https://api.open-meteo.com/**", (route) =>
    new URL(route.request().url()).searchParams.get("latitude") === "51.5"
      ? route.fulfill({ status: 503, body: "" })
      : route.fulfill({ json: response }),
  );
  await page.route("https://geocoding-api.open-meteo.com/**", (route) =>
    route.fulfill({
      json: {
        results: [
          {
            id: 2643743,
            name: "Londres",
            country: "Reino Unido",
            latitude: 51.5,
            longitude: -0.12,
          },
        ],
      },
    }),
  );
  await page.goto("/");
  await expect(page.locator(".temperature")).toHaveText("20 °C");
  await page
    .getByRole("searchbox", { name: "Buscar una ciudad" })
    .fill("Londres");
  await page.getByRole("button", { name: "Explorar" }).click();
  await page
    .getByLabel("Resultados de búsqueda")
    .getByRole("button", { name: /Londres/ })
    .click();
  await expect(
    page.getByText("No podemos conectar con los datos meteorológicos"),
  ).toBeVisible();
  expect(
    await page.evaluate(
      () => JSON.parse(localStorage.getItem("urukais-el-clima:v1")!).recent,
    ),
  ).toEqual([]);
});

test("observatorio prioriza datos reales, iconos y rango diario en móvil pequeño", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 700 });
  await page.route("https://api.open-meteo.com/**", (route) =>
    route.fulfill({
      json: {
        ...response,
        current: {
          ...response.current,
          precipitation: 0,
          interval: 900,
          weather_code: 0,
          is_day: 0,
        },
        daily: {
          ...response.daily,
          time: ["2026-12-09", "2026-12-10"],
          temperature_2m_max: [22, 18],
          temperature_2m_min: [11, 5],
          weather_code: [0, 3],
          precipitation_probability_max: [10, 30],
        },
      },
    }),
  );
  await page.goto("/");
  await expect(page.locator(".temperature")).toHaveText("20 °C");
  await expect(page.locator(".hero-observation")).toContainText(
    "Reus, Cataluña, España",
  );
  await expect(page.locator(".hero-observation")).toContainText("20 °C");
  await expect(page.locator(".weather-grid")).toHaveClass(/theme-night/);
  await expect(page.locator(".metric-wide")).toContainText("0 mm");
  await expect(page.locator(".day-range")).toHaveCount(2);
  await expect(page.locator(".hour-description").first()).toHaveText(
    "Poco nuboso",
  );
  const search = await page
    .getByRole("searchbox", { name: "Buscar una ciudad" })
    .boundingBox();
  const image = await page.locator(".hero-image").boundingBox();
  expect(search!.y).toBeLessThan(image!.y);
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(320);
});

test("movimiento reducido mantiene visible la consola sin animación", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.route("https://api.open-meteo.com/**", (route) =>
    route.fulfill({ json: response }),
  );
  await page.goto("/");
  await expect(page.locator(".temperature")).toHaveText("20 °C");
  const animation = await page
    .locator(".current-card")
    .evaluate((node) => getComputedStyle(node).animationName);
  expect(animation).toBe("none");
});

test("el menú móvil se cierra con Escape y devuelve el foco", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.route("https://api.open-meteo.com/**", (route) =>
    route.fulfill({ json: response }),
  );
  await page.goto("/");
  await page.getByRole("button", { name: "Abrir menú" }).click();
  await page
    .getByRole("navigation", { name: "Navegación principal" })
    .getByRole("link", { name: "Previsión" })
    .focus();
  await page.keyboard.press("Escape");
  await expect(page.getByRole("button", { name: "Abrir menú" })).toBeFocused();
  await expect(
    page.getByRole("navigation", { name: "Navegación principal" }),
  ).toBeHidden();
});
