import {
  useEffect,
  useRef,
  useState,
  type ComponentType,
  type FormEvent,
} from "react";
import {
  ArrowDownRight,
  ArrowRight,
  ArrowUpRight,
  Check,
  ChevronDown,
  Cloud,
  CloudDrizzle,
  CloudFog,
  CloudLightning,
  CloudMoon,
  CloudRain,
  CloudSnow,
  CloudSun,
  Compass,
  Crosshair,
  Droplets,
  ExternalLink,
  Globe2,
  LocateFixed,
  MapPin,
  Menu,
  Moon,
  RefreshCw,
  Search,
  Sun,
  Wind,
  X,
  type LucideProps,
} from "lucide-react";
import {
  dailyForecast,
  formatDay,
  formatValue,
  getWeather,
  initialPlace,
  nextHours,
  searchPlaces,
  weatherLabel,
  type Place,
  type WeatherResponse,
} from "./lib/weather";

type WeatherIconType = ComponentType<LucideProps>;

function iconFor(
  code: number | null | undefined,
  isDay = true,
): WeatherIconType {
  if (code == null) return Cloud;
  if (code === 0) return isDay ? Sun : Moon;
  if ([1, 2].includes(code)) return isDay ? CloudSun : CloudMoon;
  if (code === 3) return Cloud;
  if ([45, 48].includes(code)) return CloudFog;
  if ([51, 53, 55, 56, 57].includes(code)) return CloudDrizzle;
  if ([61, 63, 65, 66, 67, 80, 81, 82].includes(code)) return CloudRain;
  if ([71, 73, 75, 77, 85, 86].includes(code)) return CloudSnow;
  if ([95, 96, 99].includes(code)) return CloudLightning;
  return Cloud;
}

function placeName(place: Place): string {
  return [place.name, place.admin1, place.country].filter(Boolean).join(", ");
}

function DataCredit() {
  return (
    <a
      href="https://open-meteo.com/"
      target="_blank"
      rel="noopener noreferrer"
      className="data-credit"
    >
      Datos meteorológicos: Open-Meteo{" "}
      <ExternalLink size={12} aria-hidden="true" />
    </a>
  );
}

export default function App() {
  const [place, setPlace] = useState(initialPlace);
  const [weather, setWeather] = useState<WeatherResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [weatherError, setWeatherError] = useState("");
  const [refresh, setRefresh] = useState(0);
  const [query, setQuery] = useState("");
  const [matches, setMatches] = useState<Place[] | null>(null);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState("");
  const [locationError, setLocationError] = useState("");
  const [locating, setLocating] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const searchController = useRef<AbortController | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    // Async updates happen after the request resolves, not synchronously in the effect.
    getWeather(place, controller.signal).then(
      (result) => {
        setWeather(result);
        setWeatherError("");
        setLoading(false);
      },
      (error: unknown) => {
        if (controller.signal.aborted) return;
        setWeather(null);
        setWeatherError(
          error instanceof Error
            ? error.message
            : "No se pudo consultar el tiempo",
        );
        setLoading(false);
      },
    );
    return () => controller.abort();
  }, [place, refresh]);

  useEffect(() => () => searchController.current?.abort(), []);

  async function handleSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    searchController.current?.abort();
    setMatches(null);
    setSearchError("");
    if (query.trim().length < 2) {
      setSearchError("Escribe al menos dos caracteres para buscar una ciudad.");
      setSearching(false);
      return;
    }
    const controller = new AbortController();
    searchController.current = controller;
    setSearching(true);
    try {
      const results = await searchPlaces(query, controller.signal);
      if (!controller.signal.aborted) setMatches(results);
    } catch (error) {
      if (!controller.signal.aborted)
        setSearchError(
          error instanceof Error
            ? error.message
            : "No se pudo buscar la ciudad.",
        );
    } finally {
      if (!controller.signal.aborted) setSearching(false);
    }
  }

  function choosePlace(selected: Place) {
    setPlace(selected);
    setWeather(null);
    setWeatherError("");
    setLoading(true);
    setQuery("");
    setMatches(null);
    setSearchError("");
    setLocationError("");
    document.getElementById("tiempo")?.scrollIntoView({
      behavior: window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
        ? "auto"
        : "smooth",
      block: "start",
    });
  }

  function useLocation() {
    setLocationError("");
    if (!navigator.geolocation) {
      setLocationError(
        "Tu navegador no admite la ubicación. Puedes buscar una ciudad.",
      );
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setLocating(false);
        choosePlace({
          id: `${coords.latitude},${coords.longitude}`,
          name: "Tu ubicación",
          latitude: coords.latitude,
          longitude: coords.longitude,
        });
      },
      (error) => {
        setLocating(false);
        setLocationError(
          error.code === 1
            ? "Permiso de ubicación denegado. Puedes buscar una ciudad manualmente."
            : "No se ha podido obtener tu ubicación. Inténtalo de nuevo o busca una ciudad.",
        );
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 },
    );
  }

  function retryWeather() {
    setWeather(null);
    setWeatherError("");
    setLoading(true);
    setRefresh((count) => count + 1);
  }

  const current = weather?.current;
  const CurrentIcon = iconFor(current?.weather_code, current?.is_day !== 0);
  const hours = weather ? nextHours(weather) : [];
  const days = weather ? dailyForecast(weather) : [];
  const incomplete =
    weather &&
    (current?.temperature_2m == null ||
      current?.relative_humidity_2m == null ||
      current?.wind_speed_10m == null ||
      hours.length === 0 ||
      days.length === 0);

  return (
    <div className="site-shell" id="inicio">
      <div className="top-line" aria-hidden="true" />
      <header className="site-header container">
        <a className="brand" href="#inicio" aria-label="NEXA WEATHER, inicio">
          <span className="brand-mark">
            <Sun size={22} strokeWidth={2.3} aria-hidden="true" />
          </span>
          <span className="brand-word">
            NEXA<span>WEATHER</span>
            <small>ATMOSPHERIC INTELLIGENCE</small>
          </span>
        </a>
        <nav
          className={menuOpen ? "nav-links open" : "nav-links"}
          aria-label="Navegación principal"
        >
          <a href="#inicio" onClick={() => setMenuOpen(false)}>
            Inicio
          </a>
          <a href="#tiempo" onClick={() => setMenuOpen(false)}>
            El tiempo
          </a>
          <a href="#prevision" onClick={() => setMenuOpen(false)}>
            Previsión
          </a>
          <a href="#acerca" onClick={() => setMenuOpen(false)}>
            Acerca de
          </a>
        </nav>
        <button
          className="header-location"
          type="button"
          onClick={useLocation}
          disabled={locating}
        >
          <LocateFixed size={16} aria-hidden="true" />{" "}
          {locating ? "Localizando…" : "Mi ubicación"}
        </button>
        <button
          className="menu-toggle"
          type="button"
          aria-label={menuOpen ? "Cerrar menú" : "Abrir menú"}
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen(!menuOpen)}
        >
          {menuOpen ? <X size={24} /> : <Menu size={24} />}
        </button>
      </header>

      <main>
        <section className="hero container" aria-labelledby="hero-title">
          <div className="hero-image" aria-hidden="true" />
          <div className="hero-content">
            <div className="eyebrow">
              <span className="live-pulse" /> INTELIGENCIA CLIMÁTICA EN TIEMPO
              REAL <span className="eyebrow-index">/ 001</span>
            </div>
            <h1 id="hero-title">
              El clima de tu mundo
              <span className="hero-accent">, en tiempo real.</span>
            </h1>
            <p>
              Una nueva perspectiva del tiempo. Explora las condiciones actuales
              y descubre qué viene después, estés donde estés.
            </p>
            <div className="search-area" id="buscar">
              <form
                className="search-form"
                onSubmit={handleSearch}
                role="search"
              >
                <Search size={21} aria-hidden="true" />
                <label className="sr-only" htmlFor="city-search">
                  Buscar una ciudad
                </label>
                <input
                  id="city-search"
                  autoComplete="off"
                  type="search"
                  placeholder="Busca una ciudad del mundo..."
                  value={query}
                  onChange={(event) => {
                    searchController.current?.abort();
                    setSearching(false);
                    setQuery(event.target.value);
                    setMatches(null);
                    setSearchError("");
                  }}
                />
                <button type="submit" disabled={searching}>
                  {searching ? (
                    "Buscando…"
                  ) : (
                    <>
                      <span>Explorar</span>
                      <ArrowRight size={18} aria-hidden="true" />
                    </>
                  )}
                </button>
              </form>
              {searchError && (
                <p className="inline-alert" role="alert">
                  {searchError}{" "}
                  <button type="button" onClick={() => setSearchError("")}>
                    Cerrar
                  </button>
                </p>
              )}
              {matches && (
                <div
                  className="search-results"
                  aria-label="Resultados de búsqueda"
                >
                  <div className="results-heading">
                    {matches.length
                      ? "SELECCIONA UNA UBICACIÓN"
                      : "SIN RESULTADOS"}{" "}
                    <button
                      type="button"
                      onClick={() => setMatches(null)}
                      aria-label="Cerrar resultados"
                    >
                      <X size={16} />
                    </button>
                  </div>
                  {matches.length ? (
                    matches.map((match) => (
                      <button
                        type="button"
                        className="result-item"
                        key={match.id}
                        onClick={() => choosePlace(match)}
                      >
                        <MapPin size={16} aria-hidden="true" />
                        <span>
                          {match.name}
                          <small>
                            {[match.admin1, match.country]
                              .filter(Boolean)
                              .join(", ") || "Región no disponible"}
                          </small>
                        </span>
                        <ArrowUpRight size={16} aria-hidden="true" />
                      </button>
                    ))
                  ) : (
                    <p className="empty-results">
                      No encontramos esa ciudad. Prueba con otro nombre o añade
                      el país.
                    </p>
                  )}
                </div>
              )}
            </div>
            <div className="hero-note">
              <Check size={14} aria-hidden="true" /> Datos abiertos de
              Open-Meteo <span /> Sin registro ni clave API
            </div>
          </div>
          <div className="hero-corner" aria-hidden="true">
            <span>01 / NEXA SYSTEM</span>
            <Compass size={26} strokeWidth={1.2} />
          </div>
        </section>

        {locationError && (
          <div className="container location-alert" role="alert">
            <MapPin size={18} aria-hidden="true" />
            {locationError}
            <button
              type="button"
              onClick={() => setLocationError("")}
              aria-label="Cerrar aviso"
            >
              <X size={17} />
            </button>
          </div>
        )}

        <div
          className="ticker container"
          aria-label="Características del servicio"
        >
          <span>
            <span className="ticker-dot" /> SISTEMA EN LÍNEA
          </span>
          <span>
            COBERTURA GLOBAL <Globe2 size={15} aria-hidden="true" />
          </span>
          <span>
            DATOS ACTUALIZADOS <RefreshCw size={14} aria-hidden="true" />
          </span>
          <span className="ticker-last">
            EXPLORA EL CIELO <ArrowDownRight size={15} aria-hidden="true" />
          </span>
        </div>

        <section
          className="weather-section container"
          id="tiempo"
          aria-labelledby="weather-title"
        >
          <div className="section-heading">
            <div>
              <span className="section-kicker">// ESTADO ACTUAL</span>
              <h2 id="weather-title">
                El tiempo <em>ahora.</em>
              </h2>
              <p>Una mirada precisa a lo que está pasando ahí fuera.</p>
            </div>
            <button
              className="refresh-button"
              type="button"
              onClick={retryWeather}
              disabled={loading}
            >
              <RefreshCw size={16} aria-hidden="true" /> Actualizar datos
            </button>
          </div>
          {loading ? (
            <div className="state-panel" role="status">
              <span className="loading-orbit" aria-hidden="true" />
              <h3>Consultando la atmósfera…</h3>
              <p>Obteniendo los datos para {place.name}.</p>
            </div>
          ) : weatherError ? (
            <div className="state-panel error-panel" role="alert">
              <CloudLightning size={38} aria-hidden="true" />
              <h3>No hemos podido cargar el tiempo</h3>
              <p>
                {weatherError}. Comprueba tu conexión y vuelve a intentarlo.
              </p>
              <button
                className="primary-button"
                type="button"
                onClick={retryWeather}
              >
                Reintentar <ArrowRight size={16} aria-hidden="true" />
              </button>
            </div>
          ) : (
            weather && (
              <>
                <div className="weather-grid">
                  <article className="current-card">
                    <div className="card-top">
                      <span className="tag">
                        <span className="tag-dot" /> EN DIRECTO
                      </span>
                      <span className="card-id">NW / CURRENT_01</span>
                    </div>
                    <div className="place-line">
                      <MapPin size={18} aria-hidden="true" />
                      <span>{placeName(place)}</span>
                    </div>
                    <div className="weather-main">
                      <div>
                        <div className="temperature">
                          {formatValue(current?.temperature_2m, "°")}
                        </div>
                        <div className="weather-condition">
                          <CurrentIcon
                            size={27}
                            strokeWidth={1.6}
                            aria-hidden="true"
                          />{" "}
                          {weatherLabel(current?.weather_code)}
                        </div>
                      </div>
                      <div className="current-visual" aria-hidden="true">
                        <CurrentIcon size={158} strokeWidth={0.8} />
                      </div>
                    </div>
                    <div className="current-bottom">
                      <span>
                        SENSACIÓN TÉRMICA{" "}
                        <strong>
                          {formatValue(current?.apparent_temperature, "°C")}
                        </strong>
                      </span>
                      <span>
                        HORA DEL DATO{" "}
                        <strong>
                          {current?.time?.split("T")[1] ?? "—"} ·{" "}
                          {weather.timezone || "Zona no disponible"}
                        </strong>
                      </span>
                    </div>
                  </article>
                  <div className="metric-grid">
                    <article className="metric-card">
                      <div className="metric-top">
                        <span>01 / HUMEDAD</span>
                        <Droplets size={21} aria-hidden="true" />
                      </div>
                      <strong>
                        {formatValue(current?.relative_humidity_2m, "%")}
                      </strong>
                      <div className="metric-bottom">
                        Humedad relativa{" "}
                        <ArrowUpRight size={16} aria-hidden="true" />
                      </div>
                    </article>
                    <article className="metric-card">
                      <div className="metric-top">
                        <span>02 / VIENTO</span>
                        <Wind size={23} aria-hidden="true" />
                      </div>
                      <strong>
                        {formatValue(current?.wind_speed_10m, " km/h")}
                      </strong>
                      <div className="metric-bottom">
                        Velocidad a 10 m{" "}
                        <ArrowUpRight size={16} aria-hidden="true" />
                      </div>
                    </article>
                    <article className="metric-card metric-wide">
                      <div className="metric-top">
                        <span>03 / PERSPECTIVA</span>
                        <Globe2 size={22} aria-hidden="true" />
                      </div>
                      <div className="metric-wide-body">
                        <div>
                          <strong>
                            Tu ventana
                            <br />
                            <i>al futuro.</i>
                          </strong>
                          <p>Previsiones locales, visión global.</p>
                        </div>
                        <span className="metric-circle">
                          <ArrowUpRight size={22} aria-hidden="true" />
                        </span>
                      </div>
                    </article>
                  </div>
                </div>
                {incomplete && (
                  <p className="data-notice" role="status">
                    Algunos datos no están disponibles en este momento; se
                    indican con «—».
                  </p>
                )}
                <div className="weather-attribution">
                  <DataCredit />
                  <span>
                    Datos orientativos · No usar para alertas de emergencia
                  </span>
                </div>
              </>
            )
          )}
        </section>

        <section
          className="forecast-section container"
          id="prevision"
          aria-labelledby="forecast-title"
        >
          <div className="section-heading">
            <div>
              <span className="section-kicker">// PRÓXIMOS DÍAS</span>
              <h2 id="forecast-title">
                Lo que <em>viene.</em>
              </h2>
              <p>
                Planifica tu siguiente movimiento con una visión clara del
                cielo.
              </p>
            </div>
            <span className="forecast-label">
              PRONÓSTICO / 07 DÍAS <ChevronDown size={16} aria-hidden="true" />
            </span>
          </div>
          {weather && !loading ? (
            <div className="forecast-layout">
              <div className="hours-panel">
                <div className="panel-heading">
                  <div>
                    <span className="mini-kicker">01 / CORTO PLAZO</span>
                    <h3>Hora a hora</h3>
                  </div>
                  <span>
                    PRÓXIMAS HORAS <ArrowRight size={15} aria-hidden="true" />
                  </span>
                </div>
                {hours.length ? (
                  <div
                    className="hours-scroll"
                    tabIndex={0}
                    aria-label="Previsión por horas, desplázate horizontalmente para ver más"
                  >
                    {hours.map((hour, index) => {
                      const HourIcon = iconFor(hour.code);
                      return (
                        <div className="hour-item" key={hour.time}>
                          <span className="hour-time">
                            {index === 0 ? "AHORA" : hour.time.split("T")[1]}
                          </span>
                          <HourIcon
                            size={30}
                            strokeWidth={1.5}
                            aria-label={weatherLabel(hour.code)}
                          />
                          <strong>{formatValue(hour.temperature, "°")}</strong>
                          <span className="rain-chance">
                            <Droplets size={12} aria-hidden="true" />{" "}
                            {formatValue(hour.rain, "%")}
                          </span>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <p className="no-data">Previsión horaria no disponible.</p>
                )}
              </div>
              <div className="days-panel">
                <div className="panel-heading">
                  <div>
                    <span className="mini-kicker">02 / VISIÓN GENERAL</span>
                    <h3>Próximos días</h3>
                  </div>
                  <span>7 DÍAS</span>
                </div>
                {days.length ? (
                  <div className="day-list">
                    {days.map((day, index) => {
                      const DayIcon = iconFor(day.code);
                      return (
                        <div className="day-item" key={day.date}>
                          <span className="day-name">
                            {index === 0 ? "Hoy" : formatDay(day.date, "long")}
                            <small>{day.date.slice(5).replace("-", "/")}</small>
                          </span>
                          <span className="day-condition">
                            <DayIcon
                              size={22}
                              strokeWidth={1.5}
                              aria-hidden="true"
                            />
                            <span>{weatherLabel(day.code)}</span>
                          </span>
                          <span className="day-rain">
                            <Droplets size={13} aria-hidden="true" />
                            {formatValue(day.rain, "%")}
                          </span>
                          <span className="day-temps">
                            {formatValue(day.high, "°")}{" "}
                            <small>{formatValue(day.low, "°")}</small>
                          </span>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <p className="no-data">Previsión diaria no disponible.</p>
                )}
              </div>
              <div className="forecast-credit">
                <DataCredit />
              </div>
            </div>
          ) : (
            <div className="forecast-placeholder">
              {loading
                ? "La previsión aparecerá en cuanto se reciban los datos."
                : "Consulta una ciudad para ver la previsión."}
            </div>
          )}
        </section>

        <section
          className="about-section container"
          id="acerca"
          aria-labelledby="about-title"
        >
          <div className="about-image">
            <img
              src="/images/station.webp"
              alt="Ilustración de una estación meteorológica futurista en una montaña"
              loading="lazy"
            />
            <span className="about-image-label">OBSERVATORIO / NEXA 001</span>
          </div>
          <div className="about-copy">
            <span className="section-kicker">// MÁS ALLÁ DEL PRONÓSTICO</span>
            <h2 id="about-title">
              Diseñado para
              <br />
              <em>mirar más lejos.</em>
            </h2>
            <p>
              NEXA WEATHER transforma datos meteorológicos abiertos en una
              experiencia clara, ágil y accesible. Sin cuentas, sin
              complicaciones: solo el cielo y lo que necesitas saber.
            </p>
            <div className="about-facts">
              <div>
                <Globe2 size={21} aria-hidden="true" />
                <strong>Global</strong>
                <span>Ciudades de todo el mundo</span>
              </div>
              <div>
                <Crosshair size={21} aria-hidden="true" />
                <strong>Preciso</strong>
                <span>Datos de Open-Meteo</span>
              </div>
            </div>
            <a href="#buscar" className="text-link">
              Explorar otra ciudad <ArrowUpRight size={18} aria-hidden="true" />
            </a>
          </div>
        </section>
        <div className="earth-band container" aria-hidden="true">
          <img src="/images/earth.webp" alt="" loading="lazy" />
          <span>EL MUNDO CAMBIA. MANTENTE UN PASO ADELANTE.</span>
        </div>
      </main>

      <footer className="site-footer">
        <div className="container">
          <div className="footer-main">
            <div className="footer-brand">
              <a className="brand" href="#inicio">
                <span className="brand-mark">
                  <Sun size={21} aria-hidden="true" />
                </span>
                <span className="brand-word">
                  NEXA<span>WEATHER</span>
                  <small>ATMOSPHERIC INTELLIGENCE</small>
                </span>
              </a>
              <p>
                El clima de tu mundo, en tiempo real. Una forma más inteligente
                de mirar al cielo.
              </p>
              <span className="version">VERSIÓN 0.1.0</span>
            </div>
            <div className="footer-col">
              <h3>EXPLORAR</h3>
              <a href="#inicio">Inicio</a>
              <a href="#buscar">Buscador</a>
              <a href="#prevision">Previsión</a>
              <a href="#acerca">Acerca del proyecto</a>
            </div>
            <div className="footer-col">
              <h3>RECURSOS</h3>
              <a
                href="https://github.com/urukaisk-maker/domingo-1-26"
                target="_blank"
                rel="noopener noreferrer"
              >
                Código en GitHub <ArrowUpRight size={13} aria-hidden="true" />
              </a>
              <a
                href="https://open-meteo.com/"
                target="_blank"
                rel="noopener noreferrer"
              >
                Open-Meteo <ArrowUpRight size={13} aria-hidden="true" />
              </a>
              <a
                href="https://open-meteo.com/en/licence"
                target="_blank"
                rel="noopener noreferrer"
              >
                Licencia de los datos{" "}
                <ArrowUpRight size={13} aria-hidden="true" />
              </a>
            </div>
            <div className="footer-col footer-info">
              <h3>INFORMACIÓN</h3>
              <p>
                Los datos son orientativos y no sustituyen a los avisos
                meteorológicos oficiales.
              </p>
              <p>
                Tu ubicación solo se solicita con tu permiso y se envía a
                Open-Meteo para consultar el tiempo. No se guarda en esta
                aplicación.
              </p>
            </div>
          </div>
          <div className="footer-bottom">
            <span>
              © {new Date().getFullYear()} NEXA WEATHER · Proyecto meteorológico
            </span>
            <span>
              HECHO PARA EXPLORAR EL CIELO{" "}
              <ArrowUpRight size={14} aria-hidden="true" />
            </span>
          </div>
        </div>
      </footer>
    </div>
  );
}
