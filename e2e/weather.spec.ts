import { expect, test } from "@playwright/test";

const response = {
  timezone: "Europe/Madrid",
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
    temperature_2m: [20, 21],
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
  await expect(page.getByText("Reus, Cataluña, España")).toBeVisible();
  await expect(page.locator(".temperature").getByText("20°")).toBeVisible();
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
  await expect(page.getByText("Londres, Ontario, Canadá")).toBeVisible();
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
    page.getByText("No hemos podido cargar el tiempo"),
  ).toBeVisible();
  failing = false;
  await page.getByRole("button", { name: /Reintentar/ }).click();
  await expect(page.getByText("Reus, Cataluña, España")).toBeVisible();
});

test("el menú móvil funciona y la página no desborda horizontalmente", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.route("https://api.open-meteo.com/**", (route) =>
    route.fulfill({ json: response }),
  );
  await page.goto("/");
  await expect(page.getByText("Reus, Cataluña, España")).toBeVisible();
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
