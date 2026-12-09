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
  await page.getByRole("button", { name: "Guardar en favoritas" }).click();
  await expect(
    page.getByRole("button", { name: "En favoritas" }),
  ).toBeVisible();
  await page.reload();
  await expect(
    page.getByRole("combobox", { name: "Unidad de temperatura" }),
  ).toHaveValue("fahrenheit");
  await expect(
    page.getByRole("button", { name: "En favoritas" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Compartir ciudad" }).click();
  await page.getByRole("button", { name: "Copiar o compartir enlace" }).click();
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
  await page
    .locator("#comparar")
    .getByRole("button", { name: /Añadir segunda ciudad/ })
    .click();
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
    page.getByRole("button", { name: "Guardar en favoritas" }),
  ).toBeDisabled();
  await page.getByRole("button", { name: "Compartir ciudad" }).click();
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
  await page.getByRole("button", { name: "Guardar en favoritas" }).click();
  await page.getByRole("button", { name: "Borrar favoritas" }).click();
  await expect(
    page.getByRole("button", {
      name: "Quitar de favoritas: Reus, Cataluña, España",
    }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Cancelar" }).click();
  await expect(
    page.getByRole("button", {
      name: "Quitar de favoritas: Reus, Cataluña, España",
    }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Borrar favoritas" }).click();
  await page.getByRole("button", { name: "Sí, borrar" }).click();
  await expect(
    page.getByRole("button", {
      name: "Quitar de favoritas: Reus, Cataluña, España",
    }),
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
  // La barra debe tener geometría real: si la política de seguridad bloquease
  // los estilos, quedaría a cero y el aviso se perdería.
  const barWidth = await page
    .locator(".day-range > span")
    .first()
    .evaluate((el) => el.getBoundingClientRect().width);
  expect(barWidth).toBeGreaterThan(0);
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

test("ciudades largas y temperaturas negativas conservan información en móvil y paisaje", async ({
  page,
}) => {
  const veryLongName =
    "Villa de los Observatorios Meteorológicos y de la Sierra del Norte";
  await page.route("https://geocoding-api.open-meteo.com/v1/get**", (route) =>
    route.fulfill({
      json: {
        id: 12345678,
        name: veryLongName,
        admin1: "Región del Valle de las Montañas",
        country: "España",
        latitude: 42,
        longitude: 1,
      },
    }),
  );
  await page.route("https://api.open-meteo.com/**", (route) =>
    route.fulfill({
      json: {
        ...response,
        daily: {
          ...response.daily,
          time: ["2026-12-09", "2026-12-10"],
          temperature_2m_min: [-12, null],
          temperature_2m_max: [-2, 5],
          weather_code: [3, 2],
          precipitation_probability_max: [20, 30],
        },
      },
    }),
  );
  await page.setViewportSize({ width: 320, height: 700 });
  await page.goto("/?city=12345678");
  await expect(page.locator(".place-line")).toContainText(veryLongName);
  await expect(page.locator(".hero-observation")).toContainText(veryLongName);
  await expect(page.locator(".day-range")).toHaveCount(1);
  await expect(page.locator(".day-list")).toContainText("Mín. -12 °C");
  await expect(page.locator(".day-list")).toContainText("No disponible");
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(320);
  await page.setViewportSize({ width: 844, height: 390 });
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(844);
});

test("comparar y borrar favoritas se puede hacer solo con teclado", async ({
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
  await page.getByRole("button", { name: "Guardar en favoritas" }).focus();
  await page.keyboard.press("Enter");
  await page.getByRole("button", { name: "Borrar favoritas" }).focus();
  await page.keyboard.press("Enter");
  await expect(
    page.getByRole("button", {
      name: "Quitar de favoritas: Reus, Cataluña, España",
    }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Sí, borrar" }).focus();
  await page.keyboard.press("Enter");
  await expect(
    page.getByRole("button", {
      name: "Quitar de favoritas: Reus, Cataluña, España",
    }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Borrar favoritas" }),
  ).toBeDisabled();
  await expect(page.getByText("Favoritas borradas.")).toBeVisible();
  await expect(
    page
      .locator("#comparar")
      .getByRole("button", { name: /Añadir segunda ciudad/ }),
  ).toBeVisible();
  await page
    .locator("#comparar")
    .getByRole("button", { name: /Añadir segunda ciudad/ })
    .focus();
  await page.keyboard.press("Enter");
  await expect(
    page.getByRole("searchbox", { name: "Buscar una ciudad" }),
  ).toBeFocused();
  await page.keyboard.type("Londres");
  await page.keyboard.press("Enter");
  const choice = page
    .getByLabel("Resultados de búsqueda")
    .getByRole("button", { name: /Londres/ });
  await expect(choice).toBeVisible();
  await choice.focus();
  await page.keyboard.press("Enter");
  await expect(page.locator(".comparison-grid")).toContainText(
    "Londres, Reino Unido",
  );
});

test("la sección de metodología explica autoría, datos, privacidad y licencias", async ({
  page,
}) => {
  await page.route("https://api.open-meteo.com/**", (route) =>
    route.fulfill({ json: response }),
  );
  await page.goto("/");
  const about = page.locator("#metodologia");
  await expect(about).toContainText("Manuel Casimiro Carrasco");
  await expect(about).toContainText("Open-Meteo");
  await expect(about).toContainText("no reemplazan las alertas oficiales");
  await expect(about).toContainText("no la guarda en listas");
  await expect(about).toContainText("licencia MIT");
  await expect(
    about.getByRole("link", { name: /Libro del Desarrollador Web/ }),
  ).toHaveAttribute("href", "https://libro.urukais.com/");
  await expect(about.getByRole("link", { name: /CC BY 4.0/ })).toHaveAttribute(
    "href",
    "https://open-meteo.com/en/licence",
  );
  await page.getByRole("link", { name: "Metodología" }).click();
  await expect(about).toBeInViewport();
  await expect(page.locator(".section-kicker")).toContainText([
    "01 / OBSERVACIÓN",
    "03 / COMPARACIÓN",
    "04 / TUS ESTACIONES",
  ]);
});

test("el comparador usa una sola acción para añadir y cambia a cambiar/quitar", async ({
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
  const compare = page.locator("#comparar");
  await expect(
    compare.getByRole("button", { name: /Añadir segunda ciudad/ }),
  ).toHaveCount(1);
  await expect(
    compare.getByRole("button", { name: "Añadir ciudad" }),
  ).toHaveCount(0);
  await expect(compare.locator(".compare-slot")).toContainText(
    "Añade otra ciudad",
  );
  await compare.getByRole("button", { name: /Añadir segunda ciudad/ }).click();
  await page
    .getByRole("searchbox", { name: "Buscar una ciudad" })
    .fill("Londres");
  await page.waitForTimeout(700);
  await page
    .getByLabel("Resultados de búsqueda")
    .getByRole("button", { name: /Londres/ })
    .click();
  await expect(compare.locator(".compare-card")).toHaveCount(2);
  await expect(
    compare.locator(".compare-card-primary .station-label"),
  ).toHaveText(/ESTACIÓN PRINCIPAL/);
  await expect(
    compare.locator(".compare-card-secondary .station-label"),
  ).toHaveText(/ESTACIÓN COMPARADA/);
  await expect(compare.locator(".compare-card-secondary")).toContainText(
    "Hora del dato",
  );
  await expect(compare.locator(".compare-card-secondary")).toContainText(
    "Fecha válida",
  );
  await expect(compare.locator(".compare-card-secondary")).toContainText(
    "no un reloj en directo",
  );
  await compare.getByRole("button", { name: "Cambiar ciudad" }).click();
  await expect(
    page.getByRole("searchbox", { name: "Buscar una ciudad" }),
  ).toBeFocused();
  await compare.getByRole("button", { name: "Quitar ciudad" }).click();
  await expect(compare.locator(".compare-card")).toHaveCount(1);
  await expect(
    compare.getByRole("button", { name: /Añadir segunda ciudad/ }),
  ).toBeVisible();
});

test("Reus no entra sola en favoritas ni en el historial", async ({ page }) => {
  await page.route("https://api.open-meteo.com/**", (route) =>
    route.fulfill({ json: response }),
  );
  await page.goto("/");
  await expect(page.locator(".place-line")).toContainText("Reus");
  await expect(page.locator(".saved-section .station-card")).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Borrar favoritas" }),
  ).toBeDisabled();
  await expect(
    page.getByRole("button", { name: "Borrar historial" }),
  ).toBeDisabled();
  await expect(
    page.getByRole("button", { name: /Borrar todas las ciudades/ }),
  ).toBeDisabled();
  await expect(page.locator(".saved-section")).toContainText(
    "ciudad inicial de ejemplo no se guarda sola",
  );
  await page.getByRole("button", { name: "Guardar en favoritas" }).click();
  await expect(page.locator(".saved-section .station-card")).toHaveCount(1);
  await expect(page.locator(".saved-section .station-card")).toContainText(
    "ESTACIÓN GUARDADA",
  );
  await expect(
    page.getByRole("button", { name: /Quitar de favoritas: Reus/ }),
  ).toBeVisible();
});

test("comparador equilibrado, contadores accesibles y acciones de borrado discretas", async ({
  page,
}) => {
  await page.route("https://api.open-meteo.com/**", (route) =>
    route.fulfill({ json: response }),
  );
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.goto("/");
  await expect(page.locator(".compare-slot")).toBeVisible();

  // Misma altura en escritorio entre la tarjeta con datos y la tarjeta vacía.
  const heights = await page.evaluate(() => {
    const card = document.querySelector(".compare-card");
    const slot = document.querySelector(".compare-slot");
    return {
      card: card ? Math.round(card.getBoundingClientRect().height) : 0,
      slot: slot ? Math.round(slot.getBoundingClientRect().height) : 0,
    };
  });
  expect(Math.abs(heights.card - heights.slot)).toBeLessThanOrEqual(2);

  // Contador con etiqueta legible por lector de pantalla.
  const favorites = page.locator(".saved-panel").first();
  await expect(favorites.locator(".saved-count")).toHaveText(/0 \/ 5/);
  await expect(favorites.getByText("0 de 5 favoritas guardadas")).toHaveCount(
    1,
  );
  await expect(favorites.locator(".saved-empty-icon svg")).toHaveCount(1);

  // Listas vacías: nada que borrar, y las acciones quedan desactivadas.
  await expect(
    page.getByRole("button", { name: "Borrar favoritas" }),
  ).toBeDisabled();
  await expect(
    page.getByRole("button", { name: "Borrar historial" }),
  ).toBeDisabled();
  await expect(
    page.getByRole("button", { name: /Borrar todas las ciudades/ }),
  ).toBeDisabled();

  // En móvil se apilan sin reducir el texto de las cifras.
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.locator(".comparison-grid")).toHaveCSS(
    "grid-template-columns",
    /.+/,
  );
  const tempSize = await page
    .locator(".compare-current strong")
    .first()
    .evaluate((el) => parseFloat(getComputedStyle(el).fontSize));
  expect(tempSize).toBeGreaterThanOrEqual(32);
  expect(
    await page.evaluate(() => document.documentElement.scrollWidth),
  ).toBeLessThanOrEqual(390);
});

test("las tres horas y la probabilidad diaria quedan explicadas y sin ambigüedad", async ({
  page,
}) => {
  await page.route("https://api.open-meteo.com/**", (route) =>
    route.fulfill({ json: response }),
  );
  await page.goto("/");
  await expect(page.locator(".current-bottom")).toContainText("HORA DEL DATO");
  await expect(page.locator(".data-status")).toContainText("Consultado a las");
  await expect(page.locator(".data-status")).not.toContainText(
    "Última consulta",
  );

  // La probabilidad diaria lleva etiqueta visible, no solo un icono.
  const dayRain = page.locator(".day-rain").first();
  await expect(dayRain).toContainText("Prob. máx.");
  await expect(dayRain.locator(".day-rain-value")).toContainText("%");
  // El primer día lleva la marca «Hoy» para que 0 % no se lea fuera de contexto.
  await expect(page.locator(".day-item").first()).toContainText("Hoy");

  // El periodo de precipitación sale de la API y no está fijado en el texto.
  await expect(page.locator(".metric-card").last()).toContainText(
    "Acumulada en los",
  );

  // La acción de compartir se anuncia como lo que es: confirmar antes de copiar.
  await page.getByRole("button", { name: "Compartir ciudad" }).click();
  await expect(
    page.getByRole("button", { name: "Copiar o compartir enlace" }),
  ).toBeVisible();

  // Guardar en favoritas no añade la ciudad al historial, y el texto lo dice.
  await page.getByRole("button", { name: "Guardar en favoritas" }).click();
  await expect(
    page.getByText(/guardar una en favoritas no la añade a esta lista/),
  ).toBeVisible();
  await expect(
    page.getByText("0 de 5 consultas recientes guardadas"),
  ).toBeAttached();

  // La guía de las tres horas está en «Sobre estos datos» y se abre sin animación.
  await page.getByText("Sobre estos datos").click();
  await expect(page.locator(".hours-key")).toContainText("Hora del dato");
  await expect(page.locator(".hours-key")).toContainText("Consultado a las");
});

test("la ciudad comparada solo entra al historial si su consulta se completa", async ({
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
            id: 124,
            name: "París",
            admin1: "Texas",
            country: "Estados Unidos",
            latitude: 33.66,
            longitude: -95.55,
          },
        ],
      },
    }),
  );
  await page.goto("/");
  await expect(page.locator(".current-card")).toBeVisible();
  await page.getByRole("button", { name: /Añadir segunda ciudad/ }).click();
  await page
    .getByRole("searchbox", { name: "Buscar una ciudad" })
    .fill("Paris");
  const results = page.getByLabel("Resultados de búsqueda");
  await results.getByText("Texas, Estados Unidos").click();
  await expect(page.locator(".compare-card-secondary")).toBeVisible();
  // La lista se persiste en un efecto: se espera a que llegue al almacenamiento.
  await expect
    .poll(async () =>
      page.evaluate(() => {
        const raw = localStorage.getItem("urukais-el-clima:v1");
        return raw
          ? JSON.parse(raw).recent?.map((c: { name: string }) => c.name)
          : [];
      }),
    )
    .toContain("París");
  const stored = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("urukais-el-clima:v1") ?? "{}"),
  );
  // Ninguna entrada guarda coordenadas de GPS: solo ciudades con ID público.
  expect(
    (stored.recent ?? []).every(
      (city: { id: unknown }) => typeof city.id === "number",
    ),
  ).toBe(true);
});

test("el formato de 12 y 24 horas se aplica al instante sin recargar", async ({
  page,
}) => {
  await page.route("https://api.open-meteo.com/**", (route) =>
    route.fulfill({ json: response }),
  );
  await page.goto("/");
  const firstHour = page.locator(".hour-time").first();
  await expect(firstHour).toHaveText(/^\d{2}:\d{2}$/);
  await expect(page.locator(".current-bottom")).toContainText("15:00");

  // Cambiar a 12 h reformatea las horas ya cargadas, sin volver a pedirlas.
  await page.getByLabel("Formato horario").selectOption("12");
  await expect(firstHour).toHaveText(/a\. m\.|p\. m\./);
  await expect(page.locator(".current-bottom")).toContainText(/p\. m\./);

  // Y volver a 24 h restaura el formato sin recargar.
  await page.getByLabel("Formato horario").selectOption("24");
  await expect(firstHour).toHaveText(/^\d{2}:\d{2}$/);
});
