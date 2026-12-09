import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

const response = {
  timezone: "Europe/Madrid",
  utc_offset_seconds: 3600,
  current: {
    time: "2026-12-09T15:00",
    temperature_2m: 15,
    apparent_temperature: 14,
    relative_humidity_2m: 50,
    wind_speed_10m: 8,
    weather_code: 2,
    is_day: 1,
  },
  hourly: {
    time: ["2026-12-09T15:00"],
    temperature_2m: [14],
    weather_code: [2],
    precipitation_probability: [20],
  },
  daily: {
    time: ["2026-12-09"],
    temperature_2m_max: [18],
    temperature_2m_min: [6],
    weather_code: [2],
    precipitation_probability_max: [25],
  },
};

test("sin infracciones automáticas WCAG 2.2 AA en la página principal", async ({
  page,
}) => {
  await page.route("https://api.open-meteo.com/**", (route) =>
    route.fulfill({ json: response }),
  );
  await page.goto("/");
  await expect(page.locator(".temperature")).toHaveText("15 °C");
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze();
  expect(results.violations).toEqual([]);
});

test("sin infracciones automáticas con detalles abiertos en móvil", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.route("https://api.open-meteo.com/**", (route) =>
    route.fulfill({ json: response }),
  );
  await page.goto("/");
  await expect(page.locator(".temperature")).toHaveText("15 °C");
  await page.getByText("Ver más detalles meteorológicos").click();
  await page.getByText("Sobre estos datos", { exact: true }).click();
  const results = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
    .analyze();
  expect(results.violations).toEqual([]);
});

for (const [code, isDay, expected] of [
  [0, 0, "theme-night"],
  [61, 1, "theme-rain"],
  [45, 1, "theme-fog"],
  [71, 1, "theme-snow"],
] as const) {
  test(`contraste automático con estado meteorológico ${expected}`, async ({
    page,
  }) => {
    await page.route("https://api.open-meteo.com/**", (route) =>
      route.fulfill({
        json: {
          ...response,
          current: { ...response.current, weather_code: code, is_day: isDay },
        },
      }),
    );
    await page.goto("/");
    await expect(page.locator(".weather-grid")).toHaveClass(
      new RegExp(expected),
    );
    const results = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
      .analyze();
    expect(results.violations).toEqual([]);
  });
}
