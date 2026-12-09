import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ComponentType,
  type CSSProperties,
  type FormEvent,
  type ReactNode,
} from "react";
import {
  Antenna,
  ArrowDownRight,
  ArrowLeft,
  ArrowRight,
  ArrowUpRight,
  Check,
  ChevronDown,
  Compass,
  Crosshair,
  Droplets,
  ExternalLink,
  Globe2,
  Heart,
  LocateFixed,
  MapPin,
  Menu,
  RefreshCw,
  Search,
  Share2,
  Sun,
  Trash2,
  X,
  type LucideProps,
} from "lucide-react";
import {
  dailyForecast,
  formatAmount,
  formatDate,
  formatDay,
  formatHour,
  formatQueryTime,
  formatValue,
  getPlaceById,
  getWeatherCached,
  initialPlace,
  defaultPreferences,
  isStale,
  nextHours,
  precipitationInterval,
  uvCategory,
  searchPlaces,
  temperatureRange,
  weatherLabel,
  type Place,
  type Preferences,
  type WeatherResponse,
} from "./lib/weather";
import { version } from "../package.json";
import stationDesktop from "./images/observatory-station.webp";
import stationMobile from "./images/observatory-station-mobile.webp";
import earthImage from "./images/observatory-earth.webp";
import { WeatherGlyph } from "./components/WeatherGlyph";
import {
  readStored,
  rememberPlace,
  writeStored,
  type StoredLists,
} from "./lib/storage";

type WeatherIconType = ComponentType<LucideProps>;
type WeatherResult = {
  data: WeatherResponse;
  fetchedAt: number;
  fromCache: boolean;
};

function iconFor(
  code: number | null | undefined,
  isDay = true,
): WeatherIconType {
  return function LocalWeatherGlyph(props: LucideProps) {
    return <WeatherGlyph code={code} isDay={isDay} {...props} />;
  };
}

function conditionTheme(
  code: number | null | undefined,
  isDay: boolean,
): string {
  if (code === 0) return isDay ? "theme-clear" : "theme-night";
  if (code === 45 || code === 48) return "theme-fog";
  if ([71, 73, 75, 77, 85, 86].includes(code ?? -1)) return "theme-snow";
  if (
    [51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 80, 81, 82, 95, 96, 99].includes(
      code ?? -1,
    )
  )
    return "theme-rain";
  return "theme-cloud";
}

/**
 * Posición de la barra diaria. Se aplica con variables CSS, no con `style`
 * en línea: la política de seguridad (CSP) del despliegue bloquea los estilos
 * en línea y las barras quedarían sin dibujar.
 */
function rangeVars(range: { left: number; width: number }): CSSProperties {
  return {
    ["--range-left" as string]: `${range.left.toFixed(2)}%`,
    ["--range-width" as string]: `${range.width.toFixed(2)}%`,
  };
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

function Brand() {
  return (
    <a className="brand" href={`#inicio`}>
      <span className="brand-mark">
        <Sun size={22} strokeWidth={2.3} aria-hidden="true" />
      </span>
      <span className="brand-word">
        URUKAIS<span>—EL CLIMA</span>
        <small>EL CIELO, MÁS CERCA</small>
      </span>
    </a>
  );
}

function CityCard({
  place,
  result,
  prefs,
  tone = "primary",
  actions,
}: {
  place: Place;
  result: WeatherResult | null;
  prefs: Preferences;
  tone?: "primary" | "secondary";
  actions?: ReactNode;
}) {
  const current = result?.data.current;
  const Icon = iconFor(current?.weather_code, current?.is_day !== 0);
  const tempUnit = prefs.temperature === "celsius" ? " °C" : " °F";
  const windUnit = prefs.wind === "kmh" ? " km/h" : " mph";
  return (
    <article className={`compare-card compare-card-${tone}`}>
      <div className="compare-card-top">
        <span className="station-label">
          <span className="station-dot" aria-hidden="true" />
          {tone === "primary" ? "ESTACIÓN PRINCIPAL" : "ESTACIÓN COMPARADA"}
        </span>
        <span className="compare-zone">
          {result?.data.timezone ?? "Zona local"}
        </span>
      </div>
      <h3 className="compare-city">{placeName(place)}</h3>
      {result ? (
        <>
          <div className="compare-current">
            <Icon size={40} aria-hidden="true" />
            <strong>{formatValue(current?.temperature_2m, tempUnit)}</strong>
          </div>
          <p className="compare-condition">
            {weatherLabel(current?.weather_code)}
            {typeof current?.apparent_temperature === "number" && (
              <span>
                Sensación {formatValue(current.apparent_temperature, tempUnit)}
              </span>
            )}
          </p>
          <dl className="compare-times">
            <div>
              <dt>Hora del dato</dt>
              <dd>
                {formatHour(current?.time, prefs.clock)}
                <span>{result.data.timezone}</span>
              </dd>
            </div>
            <div>
              <dt>Fecha válida</dt>
              <dd>
                {current?.time
                  ? formatDate(current.time.slice(0, 10))
                  : "No disponible"}
                <span>
                  {current?.time ? "Día local de la ciudad" : "Sin dato"}
                </span>
              </dd>
            </div>
          </dl>
          <p className="compare-note">
            Es la hora del dato consultado, no un reloj en directo.
          </p>
          <div className="compare-stats">
            <span>
              Viento
              <strong>{formatValue(current?.wind_speed_10m, windUnit)}</strong>
            </span>
            <span>
              Humedad
              <strong>
                {formatValue(current?.relative_humidity_2m, " %")}
              </strong>
            </span>
          </div>
          <DataCredit />
        </>
      ) : (
        <p className="compare-loading" role="status">
          Consultando esta ciudad…
        </p>
      )}
      {actions && <div className="compare-card-actions">{actions}</div>}
    </article>
  );
}

export default function App() {
  const [place, setPlace] = useState<Place>(initialPlace);
  const [linkPending, setLinkPending] = useState(() =>
    new URLSearchParams(window.location.search).has("city"),
  );
  const [result, setResult] = useState<WeatherResult | null>(null);
  const [loading, setLoading] = useState(true);
  const [weatherError, setWeatherError] = useState("");
  const [refresh, setRefresh] = useState(0);
  const [comparePlace, setComparePlace] = useState<Place | null>(null);
  const [compareResult, setCompareResult] = useState<WeatherResult | null>(
    null,
  );
  const [compareError, setCompareError] = useState("");
  const [compareRefresh, setCompareRefresh] = useState(0);
  const [query, setQuery] = useState("");
  const [matches, setMatches] = useState<Place[] | null>(null);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState("");
  const [searchMode, setSearchMode] = useState<"primary" | "compare">(
    "primary",
  );
  const [locationError, setLocationError] = useState("");
  const [locating, setLocating] = useState(false);
  const [locationPrompt, setLocationPrompt] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [active, setActive] = useState("inicio");
  const [prefs, setPrefs] = useState<Preferences>(() => readStored().prefs);
  const [lists, setLists] = useState<StoredLists>(() => readStored().lists);
  const [storageError, setStorageError] = useState(false);
  const [shareMessage, setShareMessage] = useState("");
  const [shareLink, setShareLink] = useState("");
  const [shareConfirm, setShareConfirm] = useState(false);
  const [listMessage, setListMessage] = useState("");
  const [clearTarget, setClearTarget] = useState<
    "favorites" | "recent" | "all" | null
  >(null);
  const lastRefresh = useRef(0);
  const lastCompareRefresh = useRef(0);
  const explicitlySelected = useRef<number | null>(null);
  const linkController = useRef<AbortController | null>(null);
  const searchController = useRef<AbortController | null>(null);
  const searchTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const searchInput = useRef<HTMLInputElement | null>(null);
  const menuToggle = useRef<HTMLButtonElement | null>(null);
  const savedPanels = useRef<
    Record<"favorites" | "recent", HTMLDivElement | null>
  >({
    favorites: null,
    recent: null,
  });
  const weather = result?.data;
  const current = weather?.current;
  const CurrentIcon = iconFor(current?.weather_code, current?.is_day !== 0);
  const hours = weather ? nextHours(weather) : [];
  const days = weather ? dailyForecast(weather) : [];
  const dayTemperatures = days
    .filter(
      (day) =>
        day.low != null &&
        day.high != null &&
        Number.isFinite(day.low) &&
        Number.isFinite(day.high) &&
        day.high >= day.low,
    )
    .flatMap((day) => [day.low!, day.high!]);
  const scaleMin = dayTemperatures.length ? Math.min(...dayTemperatures) : 0;
  const scaleMax = dayTemperatures.length ? Math.max(...dayTemperatures) : 0;
  const tempUnit = prefs.temperature === "celsius" ? " °C" : " °F";
  const windUnit = prefs.wind === "kmh" ? " km/h" : " mph";
  const stale = weather ? isStale(weather) : false;
  const incomplete =
    weather &&
    (current?.temperature_2m == null ||
      current?.relative_humidity_2m == null ||
      current?.wind_speed_10m == null ||
      !hours.length ||
      !days.length);
  const isFavorite = lists.favorites.some((item) => item.id === place.id);

  useEffect(() => {
    if (linkPending) return;
    const controller = new AbortController();
    const force = refresh !== lastRefresh.current;
    lastRefresh.current = refresh;
    getWeatherCached(place, prefs, controller.signal, force).then(
      (data) => {
        if (!controller.signal.aborted) {
          setResult(data);
          setWeatherError("");
          // Reus is the default example, not a user search. Record it only
          // after an explicit selection; other cities enter after a successful fetch.
          if (
            typeof place.id === "number" &&
            (place.id !== initialPlace.id ||
              explicitlySelected.current === place.id)
          )
            setLists((old) => rememberPlace(old, place));
          explicitlySelected.current = null;
          setLoading(false);
        }
      },
      (error: unknown) => {
        if (!controller.signal.aborted) {
          setWeatherError(
            error instanceof Error
              ? error.message
              : "No se pudo consultar el tiempo",
          );
          setLoading(false);
        }
      },
    );
    return () => controller.abort();
  }, [place, prefs, refresh, linkPending]);

  useEffect(() => {
    if (!comparePlace) return;
    const controller = new AbortController();
    const force = compareRefresh !== lastCompareRefresh.current;
    lastCompareRefresh.current = compareRefresh;
    getWeatherCached(comparePlace, prefs, controller.signal, force).then(
      (data) => {
        if (!controller.signal.aborted) {
          setCompareResult(data);
          setCompareError("");
          // Comparing a city is consulting it: it enters the history only once
          // the request succeeds, so a failed comparison records nothing.
          setLists((old) => rememberPlace(old, comparePlace));
        }
      },
      (error: unknown) => {
        if (!controller.signal.aborted)
          setCompareError(
            error instanceof Error ? error.message : "Error al comparar",
          );
      },
    );
    return () => controller.abort();
  }, [comparePlace, prefs, compareRefresh]);

  useEffect(() => {
    if (!writeStored(lists, prefs)) {
      queueMicrotask(() => setStorageError(true));
    }
  }, [lists, prefs]);
  useEffect(() => {
    const id = new URLSearchParams(window.location.search).get("city");
    if (!id) {
      if (new URLSearchParams(window.location.search).has("city")) {
        queueMicrotask(() => setLinkPending(false));
        queueMicrotask(() =>
          setSearchError(
            "El enlace de ciudad está vacío. Busca una ciudad manualmente.",
          ),
        );
      }
      return;
    }
    if (!/^\d{1,12}$/.test(id)) {
      queueMicrotask(() => setLinkPending(false));
      queueMicrotask(() =>
        setSearchError(
          "El enlace de ciudad no es válido. Busca una ciudad manualmente.",
        ),
      );
      return;
    }
    const controller = new AbortController();
    linkController.current = controller;
    getPlaceById(Number(id), controller.signal).then(
      (city) => {
        if (!controller.signal.aborted) {
          setPlace(city);
          setLinkPending(false);
          setResult(null);
          setLoading(true);
        }
      },
      () => {
        if (!controller.signal.aborted) {
          setLinkPending(false);
          setSearchError(
            "No pudimos abrir esa ciudad. Puedes buscarla manualmente.",
          );
        }
      },
    );
    return () => controller.abort();
  }, []);

  const performSearch = useCallback(async (term: string) => {
    searchController.current?.abort();
    setSearchError("");
    if (term.trim().length < 2) {
      setSearchError("Escribe al menos dos caracteres para buscar una ciudad.");
      setSearching(false);
      return;
    }
    const controller = new AbortController();
    searchController.current = controller;
    setSearching(true);
    try {
      const cities = await searchPlaces(term, controller.signal);
      if (!controller.signal.aborted) setMatches(cities);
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
  }, []);

  useEffect(() => {
    if (query.trim().length < 2) return;
    searchTimer.current = setTimeout(() => {
      void performSearch(query);
    }, 450);
    return () => {
      if (searchTimer.current) clearTimeout(searchTimer.current);
    };
  }, [query, performSearch]);
  useEffect(
    () => () => {
      searchController.current?.abort();
      if (searchTimer.current) clearTimeout(searchTimer.current);
    },
    [],
  );

  // Mobile virtual keyboards can shrink the visual viewport without changing
  // layout height. Reposition the search only if results would be obscured.
  useEffect(() => {
    const viewport = window.visualViewport;
    if (!viewport) return;
    const revealSearch = () => {
      const input = searchInput.current;
      if (!input || document.activeElement !== input) return;
      if (
        input.getBoundingClientRect().bottom - viewport.offsetTop >
        viewport.height - 150
      )
        document
          .getElementById("buscar")
          ?.scrollIntoView({ block: "start", behavior: "auto" });
    };
    viewport.addEventListener("resize", revealSearch);
    return () => viewport.removeEventListener("resize", revealSearch);
  }, []);

  useEffect(() => {
    if (typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort((a, b) => b.intersectionRatio - a.intersectionRatio)[0];
        if (visible) setActive(visible.target.id);
      },
      { rootMargin: "-15% 0px -65% 0px" },
    );
    for (const id of ["inicio", "tiempo", "prevision", "comparar", "acerca"]) {
      const el = document.getElementById(id);
      if (el) observer.observe(el);
    }
    return () => observer.disconnect();
  }, []);

  function submitSearch(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (searchTimer.current) clearTimeout(searchTimer.current);
    void performSearch(query);
  }

  function choosePlace(
    selected: Place,
    mode: "primary" | "compare" = searchMode,
  ) {
    if (mode === "compare" && selected.id === place.id) {
      setSearchError("Elige una ciudad distinta para comparar.");
      return;
    }
    if (mode === "compare") {
      setComparePlace(selected);
      setCompareResult(null);
      setCompareError("");
    } else {
      if (comparePlace?.id === selected.id) {
        setComparePlace(null);
        setCompareResult(null);
      }
      explicitlySelected.current =
        typeof selected.id === "number" ? selected.id : null;
      linkController.current?.abort();
      setLinkPending(false);
      setPlace(selected);
      setResult(null);
      setWeatherError("");
      setLoading(true);
      window.history.replaceState({}, "", window.location.pathname);
    }
    setQuery("");
    setMatches(null);
    setSearchError("");
    setShareMessage("");
    setShareLink("");
    setShareConfirm(false);
    setSearchMode("primary");
    setLocationError("");
    const section = document.getElementById(
      mode === "compare" ? "comparar" : "tiempo",
    );
    section?.scrollIntoView({
      behavior: window.matchMedia?.("(prefers-reduced-motion: reduce)").matches
        ? "auto"
        : "smooth",
      block: "start",
    });
  }

  function startCompare() {
    if (typeof place.id !== "number") {
      setLocationError(
        "No se comparan coordenadas GPS temporales. Busca una ciudad primero.",
      );
      return;
    }
    setSearchMode("compare");
    setMatches(null);
    setQuery("");
    setSearchError("");
    document.getElementById("buscar")?.scrollIntoView({ behavior: "auto" });
    searchInput.current?.focus();
  }

  function useLocation() {
    setLocationPrompt(false);
    setLocationError("");
    if (!navigator.geolocation) {
      setLocationError(
        "Tu navegador no admite la ubicación. Busca una ciudad manualmente.",
      );
      return;
    }
    setLocating(true);
    navigator.geolocation.getCurrentPosition(
      ({ coords }) => {
        setLocating(false);
        setSearchMode("primary");
        const selected: Place = {
          id: "gps",
          name: "Zona cercana a tu ubicación",
          latitude: coords.latitude,
          longitude: coords.longitude,
        };
        explicitlySelected.current = null;
        linkController.current?.abort();
        setLinkPending(false);
        setPlace(selected);
        setResult(null);
        setLoading(true);
        setComparePlace(null);
        window.history.replaceState({}, "", window.location.pathname);
        document.getElementById("tiempo")?.scrollIntoView({ behavior: "auto" });
      },
      (error) => {
        setLocating(false);
        setLocationError(
          error.code === 1
            ? "Permiso de ubicación denegado. Puedes buscar una ciudad manualmente."
            : "No se ha podido obtener tu ubicación. Reintenta o busca una ciudad.",
        );
      },
      { enableHighAccuracy: false, timeout: 10000, maximumAge: 300000 },
    );
  }

  function retryWeather() {
    setWeatherError("");
    setLoading(true);
    setRefresh((n) => n + 1);
  }
  function changePrefs(patch: Partial<Preferences>) {
    setPrefs((old) => ({ ...old, ...patch }));
    setResult(null);
    setCompareResult(null);
    setLoading(true);
  }
  function toggleFavorite() {
    if (typeof place.id !== "number") return;
    setListMessage(
      isFavorite
        ? "Ciudad eliminada de favoritas."
        : "Ciudad guardada en favoritas.",
    );
    setLists((old) => ({
      ...old,
      favorites: isFavorite
        ? old.favorites.filter((item) => item.id !== place.id)
        : [place, ...old.favorites].slice(0, 5),
    }));
  }

  async function shareCity() {
    setShareConfirm(false);
    if (typeof place.id !== "number") {
      setShareMessage(
        "No se comparten enlaces de ubicaciones GPS exactas. Busca una ciudad primero.",
      );
      return;
    }
    const url = new URL(window.location.href);
    url.search = `?city=${place.id}`;
    url.hash = "";
    setShareLink(url.toString());
    try {
      if (navigator.share) {
        await navigator.share({
          title: `El tiempo en ${place.name}`,
          url: url.toString(),
        });
        setShareMessage(
          "Enlace compartido. Al abrirlo se consultarán datos nuevos.",
        );
        return;
      }
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(url.toString());
        setShareMessage(
          "Enlace copiado. Al abrirlo se consultarán datos nuevos.",
        );
        return;
      }
      setShareMessage("Copia el enlace que aparece a continuación.");
    } catch (error) {
      if (error instanceof DOMException && error.name === "AbortError") return;
      setShareMessage(
        "No pudimos compartirlo. Copia el enlace que aparece a continuación.",
      );
    }
  }

  function removeCity(kind: "favorites" | "recent", id: Place["id"]) {
    setLists((old) => ({
      ...old,
      [kind]: old[kind].filter((city) => city.id !== id),
    }));
    setListMessage(
      `Ciudad eliminada de ${kind === "recent" ? "consultas recientes" : "favoritas"}.`,
    );
    // The removed row's button disappears; keep keyboard users inside the list.
    savedPanels.current[kind]?.focus();
  }
  function confirmClear() {
    if (!clearTarget) return;
    const kind = clearTarget;
    setLists((old) =>
      kind === "all" ? { favorites: [], recent: [] } : { ...old, [kind]: [] },
    );
    setListMessage(
      kind === "all"
        ? "Todas las ciudades guardadas se han borrado."
        : kind === "recent"
          ? "Historial borrado."
          : "Favoritas borradas.",
    );
    setClearTarget(null);
    savedPanels.current[kind === "recent" ? "recent" : "favorites"]?.focus();
  }

  const nav = [
    ["inicio", "Inicio"],
    ["tiempo", "El tiempo"],
    ["prevision", "Previsión"],
    ["comparar", "Comparar"],
    ["acerca", "Acerca de"],
  ];

  return (
    <div className="site-shell" id="inicio">
      <div className="top-line" aria-hidden="true" />
      <a href={`#contenido`} className="skip-link">
        Saltar al contenido principal
      </a>
      <header className="site-header container">
        <Brand />
        <nav
          className={menuOpen ? "nav-links open" : "nav-links"}
          aria-label="Navegación principal"
          onKeyDown={(event) => {
            if (event.key === "Escape") {
              setMenuOpen(false);
              menuToggle.current?.focus();
            }
          }}
        >
          {nav.map(([id, text]) => (
            <a
              key={id}
              href={`#${id}`}
              aria-current={active === id ? "location" : undefined}
              onClick={() => {
                setMenuOpen(false);
                setActive(id);
              }}
            >
              {text}
            </a>
          ))}
        </nav>
        <button
          className="header-location"
          type="button"
          onClick={() => setLocationPrompt(true)}
          disabled={locating}
          aria-label={locating ? "Localizando" : "Usar mi ubicación"}
        >
          <LocateFixed size={16} aria-hidden="true" />{" "}
          {locating ? "Localizando…" : "Mi ubicación"}
        </button>
        <button
          className="menu-toggle"
          ref={menuToggle}
          type="button"
          aria-label={menuOpen ? "Cerrar menú" : "Abrir menú"}
          aria-expanded={menuOpen}
          onClick={() => setMenuOpen(!menuOpen)}
        >
          {menuOpen ? <X size={24} /> : <Menu size={24} />}
        </button>
      </header>
      <main id="contenido">
        <section className="hero container" aria-labelledby="hero-title">
          <div className="hero-image" aria-hidden="true" />
          <div className="hero-content">
            <div className="eyebrow">
              <span className="live-pulse" /> OBSERVATORIO ATMOSFÉRICO
              <span className="eyebrow-index">/ 001</span>
            </div>
            <h1 id="hero-title">
              El clima de tu mundo,
              <span className="hero-accent">a tu manera.</span>
            </h1>
            <p>
              Condiciones actuales y previsión clara para cualquier rincón del
              mundo.
            </p>
            <div className="search-area" id="buscar">
              <label className="search-label" htmlFor="city-search">
                Buscar una ciudad
              </label>
              <form
                className="search-form"
                onSubmit={submitSearch}
                role="search"
              >
                <Search size={21} aria-hidden="true" />
                <input
                  ref={searchInput}
                  id="city-search"
                  autoComplete="off"
                  type="search"
                  placeholder="Busca una ciudad, por ejemplo Reus"
                  value={query}
                  onChange={(event) => {
                    searchController.current?.abort();
                    setSearching(false);
                    setQuery(event.target.value);
                    setMatches(null);
                    setSearchError("");
                  }}
                />
                {query && (
                  <button
                    className="clear-search"
                    type="button"
                    onClick={() => {
                      setQuery("");
                      setMatches(null);
                      setSearchError("");
                      searchInput.current?.focus();
                    }}
                    aria-label="Borrar texto de búsqueda"
                  >
                    <X size={16} />
                  </button>
                )}
                <button type="submit" disabled={searching}>
                  {searching ? (
                    "Buscando…"
                  ) : (
                    <>
                      <span>Explorar el clima</span>
                      <ArrowRight size={18} aria-hidden="true" />
                    </>
                  )}
                </button>
              </form>
              <p className="search-hint" aria-live="polite">
                {searchMode === "compare"
                  ? "Elige la segunda ciudad para comparar."
                  : linkPending
                    ? "Resolviendo ciudad del enlace…"
                    : `Ciudad consultada: ${placeName(place)}`}
              </p>
              <div
                className="search-announcement sr-only"
                role="status"
                aria-live="polite"
              >
                {searching
                  ? "Buscando ciudades"
                  : matches
                    ? `${matches.length} resultados de búsqueda`
                    : ""}
              </div>
              {searchError && (
                <div className="inline-alert" role="alert">
                  {searchError}{" "}
                  {query.trim().length >= 2 ? (
                    <button
                      type="button"
                      onClick={() => void performSearch(query)}
                    >
                      Reintentar
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => searchInput.current?.focus()}
                    >
                      Ir al buscador
                    </button>
                  )}
                </div>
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
                      <button
                        type="button"
                        className="text-link"
                        onClick={() => {
                          setMatches(null);
                          searchInput.current?.focus();
                        }}
                      >
                        Modificar búsqueda
                      </button>
                    </p>
                  )}
                </div>
              )}
            </div>
            <div className="hero-note">
              <Check size={14} aria-hidden="true" /> Datos de Open-Meteo{" "}
              <span /> Sin registro ni clave API
            </div>
          </div>
          <aside
            className="hero-observation"
            aria-label="Resumen del tiempo consultado"
          >
            <span className="hero-observation-label">
              ESTACIÓN SELECCIONADA / 01
            </span>
            <strong>
              {linkPending ? "Abriendo ciudad del enlace…" : placeName(place)}
            </strong>
            <span className="hero-observation-reading">
              {loading
                ? "Consultando datos…"
                : weatherError && !weather
                  ? "Datos no disponibles"
                  : formatValue(current?.temperature_2m, tempUnit)}
            </span>
            <span>
              {!loading && weather
                ? `${weatherError ? "Últimos datos disponibles · " : ""}${weatherLabel(current?.weather_code)} · ${formatHour(current?.time, prefs.clock)} · ${weather.timezone}`
                : "Datos de Open-Meteo cuando estén disponibles"}
            </span>
          </aside>
          <div className="hero-corner" aria-hidden="true">
            <span>URUKAIS / OBSERVATORIO</span>
            <Compass size={26} strokeWidth={1.2} />
          </div>
        </section>

        {locationPrompt && (
          <div
            className="container location-alert location-confirm"
            role="status"
          >
            <MapPin size={18} aria-hidden="true" />
            <span>
              Usaremos tu ubicación para consultar el tiempo cercano. Enviaremos
              las coordenadas a Open-Meteo desde tu navegador. No se guardan en
              listas, caché ni enlaces, y no se envían a la búsqueda geográfica.
              ¿Continuar?
            </span>
            <button type="button" onClick={useLocation}>
              Continuar y pedir permiso
            </button>
            <button
              type="button"
              onClick={() => setLocationPrompt(false)}
              aria-label="Cancelar ubicación"
            >
              <X size={17} />
            </button>
          </div>
        )}
        {locationError && (
          <div className="container location-alert" role="alert">
            <MapPin size={18} aria-hidden="true" />
            <span>
              <strong>No podemos acceder a tu ubicación.</strong>{" "}
              {locationError}
            </span>
            <button
              type="button"
              onClick={() =>
                locationError.includes("denegado")
                  ? searchInput.current?.focus()
                  : setLocationPrompt(true)
              }
            >
              {locationError.includes("denegado")
                ? "Buscar ciudad"
                : "Reintentar ubicación"}
            </button>
            <button
              type="button"
              onClick={() => setLocationError("")}
              aria-label="Cerrar aviso"
            >
              <X size={17} />
            </button>
          </div>
        )}
        {storageError && (
          <p className="container data-notice" role="status">
            El navegador no permite guardar preferencias o ciudades; funcionarán
            solo durante esta visita.
          </p>
        )}

        <div className="ticker container" aria-label="Información del servicio">
          <span>
            <span className="ticker-dot" /> FUENTE: OPEN-METEO
          </span>
          <span>
            COBERTURA GLOBAL <Globe2 size={15} aria-hidden="true" />
          </span>
          <span>
            {loading
              ? "CONSULTANDO DATOS"
              : weatherError
                ? "CONSULTA FALLIDA"
                : result?.fromCache
                  ? "DATOS EN MEMORIA"
                  : "CONSULTA COMPLETADA"}{" "}
            <RefreshCw size={14} aria-hidden="true" />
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
              <span className="section-kicker">01 / OBSERVACIÓN</span>
              <h2 id="weather-title">
                El tiempo <em>ahora.</em>
              </h2>
              <p>
                Condiciones actuales del modelo; pueden diferir de la previsión
                para esta hora.
              </p>
            </div>
            <button
              className="refresh-button"
              type="button"
              aria-label="Actualizar datos meteorológicos"
              onClick={retryWeather}
              disabled={loading}
            >
              <RefreshCw size={16} aria-hidden="true" /> Actualizar datos
            </button>
          </div>
          {loading ? (
            <div
              className="weather-grid"
              role="status"
              aria-label="Consultando datos meteorológicos"
            >
              <div className="state-panel current-card">
                <span className="loading-orbit" aria-hidden="true" />
                <h3>Consultando la atmósfera…</h3>
                <p>Obteniendo datos para {place.name}.</p>
              </div>
              <div className="metric-grid">
                <div className="metric-card skeleton" />
                <div className="metric-card skeleton" />
                <div className="metric-card metric-wide skeleton" />
              </div>
            </div>
          ) : weatherError && !weather ? (
            <div className="state-panel error-panel" role="alert">
              <div className="error-illustration" aria-hidden="true" />
              <h3>No podemos conectar con los datos meteorológicos</h3>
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
                <div
                  className={`weather-grid ${conditionTheme(current?.weather_code, current?.is_day !== 0)}`}
                >
                  <article className="current-card">
                    <div className="card-top">
                      <span className="tag">
                        <span className="tag-dot" /> DATOS DEL MODELO
                      </span>
                      <span className="card-id">OBSERVACIÓN / 001</span>
                    </div>
                    <div className="place-line">
                      <MapPin size={18} aria-hidden="true" />
                      <span>
                        {placeName(place)}
                        {typeof place.id !== "number" ? " · GPS temporal" : ""}
                      </span>
                    </div>
                    <div className="weather-main">
                      <div>
                        <div className="temperature">
                          {formatValue(current?.temperature_2m, tempUnit)}
                        </div>
                        <div className="weather-condition">
                          <CurrentIcon
                            size={27}
                            strokeWidth={1.6}
                            aria-hidden="true"
                          />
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
                          {formatValue(current?.apparent_temperature, tempUnit)}
                        </strong>
                      </span>
                      <span>
                        HORA DEL DATO{" "}
                        <strong>
                          {formatHour(current?.time, prefs.clock)} ·{" "}
                          {weather.timezone}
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
                        {formatValue(current?.relative_humidity_2m, " %")}
                      </strong>
                      <div className="metric-bottom">
                        Humedad relativa{" "}
                        <ArrowUpRight size={16} aria-hidden="true" />
                      </div>
                    </article>
                    <article className="metric-card">
                      <div className="metric-top">
                        <span>02 / VIENTO</span>
                        <WeatherGlyph
                          kind="wind"
                          size={23}
                          aria-hidden="true"
                        />
                      </div>
                      <strong>
                        {formatValue(current?.wind_speed_10m, windUnit)}
                      </strong>
                      <div className="metric-bottom">
                        <span>Velocidad a 10 m</span>
                        <span>
                          Rachas:{" "}
                          {formatValue(current?.wind_gusts_10m, windUnit)}
                        </span>
                      </div>
                    </article>
                    <article className="metric-card metric-wide">
                      <div className="metric-top">
                        <span>03 / PRECIPITACIÓN</span>
                        <Droplets size={23} aria-hidden="true" />
                      </div>
                      <strong>
                        {formatAmount(current?.precipitation, " mm")}
                      </strong>
                      <div className="metric-bottom">
                        Acumulada en los{" "}
                        {precipitationInterval(current?.interval)}
                      </div>
                    </article>
                  </div>
                </div>
                {weatherError && (
                  <p className="data-notice" role="alert">
                    No se pudo actualizar: {weatherError}. Se muestran los
                    últimos datos disponibles.{" "}
                    <button type="button" onClick={retryWeather}>
                      Reintentar
                    </button>
                  </p>
                )}
                <div className="data-status" role="status">
                  {result?.fromCache
                    ? "Datos en memoria (máximo 5 minutos). "
                    : ""}
                  Consultado a las{" "}
                  {formatQueryTime(
                    result!.fetchedAt,
                    weather.timezone,
                    prefs.clock,
                  )}{" "}
                  · {weather.timezone}.
                  {stale
                    ? " Atención: la hora del dato actual parece desactualizada."
                    : ""}
                </div>
                {incomplete && (
                  <p className="data-notice" role="status">
                    Algunos datos no están disponibles en este momento; se
                    indican como «No disponible».
                  </p>
                )}
                <div className="weather-actions">
                  <button
                    type="button"
                    onClick={toggleFavorite}
                    disabled={typeof place.id !== "number"}
                  >
                    <Heart
                      size={16}
                      fill={isFavorite ? "currentColor" : "none"}
                    />{" "}
                    {isFavorite ? "En favoritas" : "Guardar en favoritas"}
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShareConfirm(true);
                      setShareMessage("");
                      setShareLink("");
                    }}
                  >
                    <Share2 size={16} /> Compartir ciudad
                  </button>
                  <button type="button" onClick={startCompare}>
                    <Globe2 size={16} /> Comparar con otra
                  </button>
                </div>
                {shareConfirm && (
                  <div
                    className="share-result"
                    role="group"
                    aria-label="Confirmar enlace"
                  >
                    {typeof place.id === "number" ? (
                      <>
                        Compartirás «{placeName(place)}» mediante su ID público,
                        sin tus preferencias ni el pronóstico. Al abrirlo se
                        consultarán datos nuevos y se mostrará la hora local.
                        <button type="button" onClick={() => void shareCity()}>
                          Copiar o compartir enlace
                        </button>
                      </>
                    ) : (
                      "Esta vista es una ubicación GPS temporal: no se comparten coordenadas exactas. Busca una ciudad para compartirla."
                    )}
                    <button
                      type="button"
                      onClick={() => setShareConfirm(false)}
                    >
                      Cancelar
                    </button>
                  </div>
                )}
                {shareMessage && (
                  <div className="share-result" role="status">
                    {shareMessage}
                    {shareLink && (
                      <label>
                        Enlace a la ciudad{" "}
                        <input
                          readOnly
                          value={shareLink}
                          onFocus={(e) => e.target.select()}
                        />
                      </label>
                    )}
                  </div>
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
          className="controls-section container"
          aria-labelledby="controls-title"
        >
          <div className="section-heading">
            <div>
              <span className="section-kicker">
                // PERSONALIZA TU EXPERIENCIA
              </span>
              <h2 id="controls-title">
                A tu <em>medida.</em>
              </h2>
            </div>
          </div>
          <div className="controls-grid">
            <label>
              Temperatura{" "}
              <select
                aria-label="Unidad de temperatura"
                value={prefs.temperature}
                onChange={(e) =>
                  changePrefs({
                    temperature: e.target.value as Preferences["temperature"],
                  })
                }
              >
                <option value="celsius">Celsius (°C)</option>
                <option value="fahrenheit">Fahrenheit (°F)</option>
              </select>
            </label>
            <label>
              Viento{" "}
              <select
                aria-label="Unidad de viento"
                value={prefs.wind}
                onChange={(e) =>
                  changePrefs({ wind: e.target.value as Preferences["wind"] })
                }
              >
                <option value="kmh">Kilómetros por hora (km/h)</option>
                <option value="mph">Millas por hora (mph)</option>
              </select>
            </label>
            <label>
              Hora{" "}
              <select
                aria-label="Formato horario"
                value={prefs.clock}
                onChange={(e) =>
                  changePrefs({ clock: e.target.value as Preferences["clock"] })
                }
              >
                <option value="24">24 horas</option>
                <option value="12">12 horas</option>
              </select>
            </label>
          </div>
          <button
            type="button"
            className="clear-saved"
            onClick={() => changePrefs(defaultPreferences)}
            disabled={
              JSON.stringify(prefs) === JSON.stringify(defaultPreferences)
            }
          >
            Restablecer unidades y horario
          </button>
          <p className="controls-note">
            Estas preferencias se guardan solo en este navegador. Puedes
            restablecerlas aquí o borrarlas desde los ajustes del navegador.
          </p>
        </section>

        <section
          className="forecast-section container"
          id="prevision"
          aria-labelledby="forecast-title"
        >
          <div className="section-heading">
            <div>
              <span className="section-kicker">02 / PREVISIÓN</span>
              <h2 id="forecast-title">
                Lo que <em>viene.</em>
              </h2>
              <p>
                Pronóstico para {placeName(place)} · hora local:{" "}
                {weather?.timezone ?? "consultando"}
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
                    <h3>Previsión hora a hora</h3>
                  </div>
                  <span>
                    DESLIZA PARA VER MÁS{" "}
                    <ArrowRight size={15} aria-hidden="true" />
                  </span>
                </div>
                {hours.length ? (
                  <>
                    <div className="scroll-controls">
                      <button
                        type="button"
                        onClick={(e) =>
                          e.currentTarget.parentElement?.nextElementSibling?.scrollBy(
                            {
                              left: -260,
                              behavior: window.matchMedia?.(
                                "(prefers-reduced-motion: reduce)",
                              ).matches
                                ? "auto"
                                : "smooth",
                            },
                          )
                        }
                        aria-label="Ver horas anteriores"
                      >
                        <ArrowLeft size={16} />
                      </button>
                      <span>Desplaza la lista o utiliza las flechas</span>
                      <button
                        type="button"
                        onClick={(e) =>
                          e.currentTarget.parentElement?.nextElementSibling?.scrollBy(
                            {
                              left: 260,
                              behavior: window.matchMedia?.(
                                "(prefers-reduced-motion: reduce)",
                              ).matches
                                ? "auto"
                                : "smooth",
                            },
                          )
                        }
                        aria-label="Ver horas siguientes"
                      >
                        <ArrowRight size={16} />
                      </button>
                    </div>
                    <div
                      className="hours-scroll"
                      tabIndex={0}
                      role="region"
                      aria-label="Previsión por horas, desplázate horizontalmente para ver más"
                    >
                      {hours.map((hour, index) => {
                        const HourIcon = iconFor(hour.code);
                        return (
                          <div
                            className={`hour-item${index === 0 ? " hour-current" : ""}`}
                            key={hour.time}
                          >
                            {index === 0 && (
                              <span className="hour-badge">Hora en curso</span>
                            )}
                            {index > 0 &&
                              hour.time.slice(0, 10) !==
                                hours[index - 1].time.slice(0, 10) && (
                                <span className="hour-badge">
                                  {formatDay(hour.time.slice(0, 10), "long")}{" "}
                                  {formatDate(hour.time.slice(0, 10))}
                                </span>
                              )}
                            <span className="hour-time">
                              {formatHour(hour.time, prefs.clock)}
                            </span>
                            <span className="hour-node" aria-hidden="true" />
                            <HourIcon
                              size={30}
                              strokeWidth={1.5}
                              aria-label={weatherLabel(hour.code)}
                            />
                            <span className="hour-description">
                              {weatherLabel(hour.code)}
                            </span>
                            <strong>
                              {formatValue(hour.temperature, tempUnit)}
                            </strong>
                            <span
                              className="rain-chance"
                              aria-label={`Probabilidad de precipitación ${formatValue(hour.rain, " %")}`}
                            >
                              <Droplets size={12} aria-hidden="true" /> Prob.
                              precip. {formatValue(hour.rain, " %")}
                            </span>
                          </div>
                        );
                      })}
                    </div>
                    <p className="forecast-explainer">
                      Previsión para cada hora, no la medición de «condiciones
                      actuales». Gota: probabilidad de precipitación (no
                      cantidad); se refiere a la hora anterior a la indicada. La
                      probabilidad diaria es el máximo de las horas del día, no
                      la de una sola hora.
                    </p>
                  </>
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
                    {days.map((day) => {
                      const DayIcon = iconFor(day.code);
                      const range = temperatureRange(
                        day.low,
                        day.high,
                        scaleMin,
                        scaleMax,
                      );
                      return (
                        <div className="day-item" key={day.date}>
                          <span className="day-name">
                            {formatDay(day.date, "long")}
                            <small>{formatDate(day.date)}</small>
                          </span>
                          <span className="day-condition">
                            <DayIcon
                              size={22}
                              strokeWidth={1.5}
                              aria-hidden="true"
                            />
                            <span>
                              {weatherLabel(day.code)}
                              {day.isToday && (
                                <small className="day-today">Hoy</small>
                              )}
                            </span>
                          </span>
                          <span
                            className="day-rain"
                            aria-label={`Probabilidad máxima de precipitación ${formatValue(day.rain, " %")}`}
                          >
                            <small
                              className="day-rain-label"
                              aria-hidden="true"
                            >
                              Prob. máx.
                            </small>
                            <span className="day-rain-value">
                              <Droplets size={13} aria-hidden="true" />
                              {formatValue(day.rain, " %")}
                            </span>
                          </span>
                          <span className="day-temps">
                            <small>Mín. {formatValue(day.low, tempUnit)}</small>
                            <span>Máx. {formatValue(day.high, tempUnit)}</span>
                          </span>
                          {range && (
                            <span className="day-range" aria-hidden="true">
                              <span style={rangeVars(range)} />
                            </span>
                          )}
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <p className="no-data">Previsión diaria no disponible.</p>
                )}
              </div>
              <p className="forecast-explainer">
                Máximas y mínimas corresponden al día local completo. La cifra
                de lluvia es la <strong>probabilidad máxima</strong> de ese día,
                no la de una hora concreta. El icono resume la condición más
                significativa del día según el código diario de Open-Meteo.
              </p>
              <div className="forecast-credit">
                <DataCredit />
              </div>
            </div>
          ) : (
            <div className="forecast-placeholder" role="status">
              {loading
                ? "La previsión aparecerá en cuanto se reciban los datos."
                : "Consulta una ciudad para ver la previsión."}
            </div>
          )}
          {weather && !loading && (
            <details className="details-panel">
              <summary>Ver más detalles meteorológicos</summary>
              <div className="details-grid">
                <div>
                  <span>
                    Probabilidad de precipitación · primera hora mostrada
                  </span>
                  <strong>{formatValue(hours[0]?.rain, " %")}</strong>
                </div>
                <div>
                  <span>
                    Precipitación actual ·{" "}
                    {precipitationInterval(current?.interval)}
                  </span>
                  <strong>{formatAmount(current?.precipitation, " mm")}</strong>
                </div>
                <div>
                  <span>Rachas de viento · actuales</span>
                  <strong>
                    {formatValue(current?.wind_gusts_10m, windUnit)}
                  </strong>
                </div>
                <div>
                  <span>
                    Amanecer ·{" "}
                    {days[0] ? formatDate(days[0].date) : "día no disponible"}{" "}
                    (hora local)
                  </span>
                  <strong>{formatHour(days[0]?.sunrise, prefs.clock)}</strong>
                </div>
                <div>
                  <span>
                    Atardecer ·{" "}
                    {days[0] ? formatDate(days[0].date) : "día no disponible"}{" "}
                    (hora local)
                  </span>
                  <strong>{formatHour(days[0]?.sunset, prefs.clock)}</strong>
                </div>
                <div>
                  <span>
                    Máxima / mínima ·{" "}
                    {days[0] ? formatDate(days[0].date) : "día no disponible"}{" "}
                    (día local)
                  </span>
                  <strong>
                    {formatValue(days[0]?.high, tempUnit)} /{" "}
                    {formatValue(days[0]?.low, tempUnit)}
                  </strong>
                </div>
                <div>
                  <span>Índice UV · primera hora mostrada</span>
                  <strong>
                    {formatValue(hours[0]?.uv, "")} · {uvCategory(hours[0]?.uv)}
                  </strong>
                </div>
                <div>
                  <span>Visibilidad · primera hora mostrada</span>
                  <strong>
                    {hours[0]?.visibility == null
                      ? "No disponible"
                      : formatAmount(hours[0].visibility / 1000, " km")}
                  </strong>
                </div>
                <div>
                  <span>Presión al nivel del mar · actual</span>
                  <strong>{formatValue(current?.pressure_msl, " hPa")}</strong>
                </div>
                <div>
                  <span>Cobertura de nubes · actual</span>
                  <strong>{formatValue(current?.cloud_cover, " %")}</strong>
                </div>
              </div>
            </details>
          )}
          <details className="details-panel about-data">
            <summary>Sobre estos datos</summary>
            <div
              className="hours-key"
              role="group"
              aria-label="Las tres horas de la pantalla"
            >
              <p>
                <strong>Hora del dato.</strong> La hora local a la que
                corresponde la medición o el cálculo del modelo; es la que
                aparece en la tarjeta principal.
              </p>
              <p>
                <strong>Consultado a las.</strong> Cuándo hiciste la consulta.
                Puede ser más tarde que la hora del dato, porque el modelo se
                actualiza por intervalos.
              </p>
              <p>
                <strong>Previsión para esa hora.</strong> El valor previsto para
                esa misma hora en la lista horaria; puede no coincidir con las
                condiciones actuales.
              </p>
            </div>
            <p>
              Los datos proceden de{" "}
              <a
                href="https://open-meteo.com/"
                target="_blank"
                rel="noopener noreferrer"
              >
                Open-Meteo
              </a>
              . Las horas y fechas corresponden a{" "}
              <strong>
                {weather?.timezone ?? "la zona horaria de la ciudad"}
              </strong>
              . «Condiciones actuales» y «previsión para esta hora» son
              productos distintos y pueden diferir. La probabilidad de
              precipitación horaria indica la posibilidad de lluvia durante la
              hora anterior a la indicada; la diaria es la probabilidad máxima
              de las horas del día, no una media. La precipitación actual es un
              acumulado del intervalo indicado por la API (si está disponible),
              no una probabilidad. La presión está reducida al nivel del mar.
              Los pronósticos cambian al actualizarse los modelos. Para avisos
              de peligro consulta el servicio meteorológico oficial de tu país;
              esta aplicación no ofrece alertas oficiales.
            </p>
            <DataCredit />
          </details>
        </section>

        <section
          className="compare-section container"
          id="comparar"
          aria-labelledby="compare-title"
        >
          <div className="section-heading">
            <div>
              <span className="section-kicker">03 / COMPARACIÓN</span>
              <h2 id="compare-title">
                Dos ciudades, <em>dos horizontes.</em>
              </h2>
              <p>
                Condiciones actuales del modelo. Cada tarjeta indica la hora del
                dato y su fecha válida; no se comparan pronósticos de periodos
                distintos.
              </p>
            </div>
          </div>
          {result &&
            comparePlace &&
            compareResult &&
            (() => {
              const a =
                Date.parse(`${result.data.current?.time}Z`) -
                result.data.utc_offset_seconds * 1000;
              const b =
                Date.parse(`${compareResult.data.current?.time}Z`) -
                compareResult.data.utc_offset_seconds * 1000;
              return (
                (!Number.isFinite(a) ||
                  !Number.isFinite(b) ||
                  Math.abs(a - b) > 60 * 60 * 1000) && (
                  <p className="data-notice" role="status">
                    Los datos no son simultáneos; compara las horas válidas de
                    cada ciudad antes de interpretarlos.
                  </p>
                )
              );
            })()}
          <div className={`comparison-grid${comparePlace ? "" : " is-single"}`}>
            <CityCard place={place} result={result} prefs={prefs} />
            {!comparePlace ? (
              <div className="compare-slot">
                <div className="compare-slot-inner">
                  <Globe2 size={30} aria-hidden="true" />
                  <h3>Segundo horizonte</h3>
                  <p>
                    Añade otra ciudad para ver sus condiciones actuales junto a
                    la estación principal.
                  </p>
                  <button
                    type="button"
                    className="primary-button"
                    onClick={startCompare}
                  >
                    Añadir segunda ciudad{" "}
                    <ArrowRight size={16} aria-hidden="true" />
                  </button>
                </div>
              </div>
            ) : compareError && !compareResult ? (
              <div className="compare-card compare-card-secondary" role="alert">
                <span className="station-label">
                  <span className="station-dot" aria-hidden="true" />
                  ESTACIÓN COMPARADA
                </span>
                <h3 className="compare-city">{placeName(comparePlace)}</h3>
                <p className="compare-loading">
                  No hemos podido consultar sus datos: {compareError}
                </p>
                <div className="compare-card-actions">
                  <button
                    type="button"
                    className="text-link"
                    onClick={() => {
                      setCompareRefresh((n) => n + 1);
                      setCompareError("");
                    }}
                  >
                    Reintentar
                  </button>
                </div>
              </div>
            ) : (
              <CityCard
                place={comparePlace}
                result={compareResult}
                prefs={prefs}
                tone="secondary"
                actions={
                  <>
                    <button
                      type="button"
                      className="text-link"
                      onClick={startCompare}
                    >
                      <Globe2 size={15} aria-hidden="true" /> Cambiar ciudad
                    </button>
                    <button
                      type="button"
                      className="text-link text-link-quiet"
                      onClick={() => {
                        setComparePlace(null);
                        setCompareResult(null);
                        setCompareError("");
                      }}
                    >
                      <X size={15} aria-hidden="true" /> Quitar ciudad
                    </button>
                  </>
                }
              />
            )}
          </div>
          {comparePlace && compareError && compareResult && (
            <p className="data-notice" role="alert">
              No se pudo actualizar {comparePlace.name}: {compareError}.
              Conservamos su último dato válido.{" "}
              <button
                type="button"
                onClick={() => {
                  setCompareRefresh((n) => n + 1);
                  setCompareError("");
                }}
              >
                Reintentar
              </button>
            </p>
          )}
        </section>

        <section
          className="saved-section container"
          aria-labelledby="saved-title"
        >
          <div className="section-heading">
            <div>
              <span className="section-kicker">04 / TUS ESTACIONES</span>
              <h2 id="saved-title">
                Tus <em>estaciones.</em>
              </h2>
              <p>
                Guardadas solo en este navegador; no se sincronizan entre
                dispositivos.
              </p>
            </div>
          </div>
          <div className="saved-grid">
            <div
              className="saved-panel"
              ref={(node) => {
                savedPanels.current.favorites = node;
              }}
              tabIndex={-1}
              aria-labelledby="saved-favorites-title"
            >
              <div className="saved-panel-head">
                <h3 id="saved-favorites-title">
                  <Heart size={17} aria-hidden="true" /> Favoritas
                </h3>
                <span className="saved-count">
                  <span aria-hidden="true">{lists.favorites.length} / 5</span>
                  <span className="sr-only">
                    {lists.favorites.length} de 5 favoritas guardadas
                  </span>
                </span>
              </div>
              {lists.favorites.length ? (
                <ul className="station-cards">
                  {lists.favorites.map((city) => (
                    <li className="station-card" key={city.id}>
                      <div className="station-card-head">
                        <span className="station-label">
                          <span className="station-dot" aria-hidden="true" />
                          ESTACIÓN GUARDADA
                        </span>
                        <Heart
                          size={15}
                          aria-hidden="true"
                          className="station-heart"
                        />
                      </div>
                      <p className="station-name">{city.name}</p>
                      <p className="station-region">
                        {[city.admin1, city.country]
                          .filter(Boolean)
                          .join(", ") || "Región no disponible"}
                      </p>
                      <div className="station-actions">
                        <button
                          type="button"
                          className="station-consult"
                          onClick={() => choosePlace(city, "primary")}
                        >
                          Consultar
                        </button>
                        <button
                          type="button"
                          className="station-remove"
                          aria-label={`Quitar de favoritas: ${placeName(city)}`}
                          onClick={() => removeCity("favorites", city.id)}
                        >
                          <Trash2 size={14} aria-hidden="true" /> Quitar de
                          favoritas
                        </button>
                      </div>
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="saved-empty">
                  <span className="saved-empty-icon" aria-hidden="true">
                    <Antenna size={26} />
                  </span>
                  <p>
                    <strong>Tu observatorio está vacío.</strong> Guarda una
                    ciudad para volver a consultar su cielo rápidamente. La
                    ciudad inicial de ejemplo no se guarda sola.
                  </p>
                  <a href="#buscar" className="station-consult">
                    Buscar una ciudad{" "}
                    <ArrowRight size={15} aria-hidden="true" />
                  </a>
                </div>
              )}
              <button
                type="button"
                className="clear-saved"
                disabled={!lists.favorites.length}
                onClick={() => setClearTarget("favorites")}
              >
                <Trash2 size={15} aria-hidden="true" /> Borrar favoritas
              </button>
            </div>
            <div
              className="saved-panel"
              ref={(node) => {
                savedPanels.current.recent = node;
              }}
              tabIndex={-1}
              aria-labelledby="saved-recent-title"
            >
              <div className="saved-panel-head">
                <h3 id="saved-recent-title">
                  <RefreshCw size={17} aria-hidden="true" /> Consultas recientes
                </h3>
                <span className="saved-count">
                  <span aria-hidden="true">{lists.recent.length} / 5</span>
                  <span className="sr-only">
                    {lists.recent.length} de 5 consultas recientes guardadas
                  </span>
                </span>
              </div>
              {lists.recent.length ? (
                <ul className="history-cards">
                  {lists.recent.map((city) => (
                    <li className="history-card" key={city.id}>
                      <button
                        type="button"
                        className="history-open"
                        onClick={() => choosePlace(city, "primary")}
                      >
                        <MapPin size={16} aria-hidden="true" />
                        <span className="history-text">
                          <strong>{city.name}</strong>
                          <small>
                            {[city.admin1, city.country]
                              .filter(Boolean)
                              .join(", ") || "Región no disponible"}
                            {lists.favorites.some(
                              (fav) => fav.id === city.id,
                            ) && " · Favorita"}
                          </small>
                        </span>
                      </button>
                      <button
                        type="button"
                        className="history-remove"
                        aria-label={`Quitar de recientes: ${placeName(city)}`}
                        onClick={() => removeCity("recent", city.id)}
                      >
                        <X size={15} aria-hidden="true" />
                      </button>
                    </li>
                  ))}
                </ul>
              ) : (
                <div className="saved-empty">
                  <span className="saved-empty-icon" aria-hidden="true">
                    <Compass size={26} />
                  </span>
                  <p>
                    Aún no hay consultas recientes. Aquí aparecen las ciudades
                    que consultas o comparas; guardar una en favoritas no la
                    añade a esta lista. La ciudad de ejemplo solo entra al
                    consultarla.
                  </p>
                </div>
              )}
              <button
                type="button"
                className="clear-saved"
                disabled={!lists.recent.length}
                onClick={() => setClearTarget("recent")}
              >
                <Trash2 size={15} aria-hidden="true" /> Borrar historial
              </button>
            </div>
          </div>
          <button
            type="button"
            className="clear-saved clear-all"
            disabled={!lists.favorites.length && !lists.recent.length}
            onClick={() => setClearTarget("all")}
          >
            <Trash2 size={15} aria-hidden="true" /> Borrar todas las ciudades
            guardadas
          </button>
          {clearTarget && (
            <div
              className="clear-confirm"
              role="group"
              aria-label="Confirmar borrado"
            >
              <p>
                ¿Borrar{" "}
                {clearTarget === "all"
                  ? "todas las ciudades guardadas"
                  : clearTarget === "recent"
                    ? "el historial"
                    : "todas las favoritas"}
                ? Esta acción no se puede deshacer.
              </p>
              <button type="button" onClick={confirmClear}>
                Sí, borrar
              </button>
              <button type="button" onClick={() => setClearTarget(null)}>
                Cancelar
              </button>
            </div>
          )}
          {listMessage && (
            <p className="data-notice" role="status">
              {listMessage}
            </p>
          )}
          <p className="controls-note">
            «Tus estaciones» borra solo ciudades guardadas; las{" "}
            <strong>preferencias</strong> (unidades y formato horario) se
            restablecen en el panel de personalización, no aquí. Todo lo
            guardado desaparece si borras los datos del navegador. La ubicación
            GPS nunca se guarda en estas listas.
          </p>
        </section>

        <section
          className="about-section container"
          id="acerca"
          aria-labelledby="about-title"
        >
          <div className="about-visual">
            <div className="about-image">
              <picture>
                <source media="(max-width: 600px)" srcSet={stationMobile} />
                <img
                  src={stationDesktop}
                  alt="Ilustración: observatorio futurista de Urukais en una montaña, sobre un mar de nubes al atardecer"
                  width="1200"
                  height="509"
                  loading="lazy"
                />
              </picture>
              <span className="about-image-label">
                <span className="station-dot" aria-hidden="true" /> OBSERVATORIO
                / URUKAIS 001
              </span>
            </div>
            <span className="about-visual-line" aria-hidden="true" />
            <p className="about-visual-caption">
              Ilustración del proyecto: una vista del cielo que no representa el
              tiempo real de ninguna ciudad.
            </p>
          </div>
          <div className="about-copy">
            <span className="section-kicker">// MÁS ALLÁ DEL PRONÓSTICO</span>
            <h2 id="about-title">
              Diseñado para mirar <em>más lejos.</em>
            </h2>
            <p className="about-lead">
              Datos abiertos, una visión clara del cielo.
            </p>
            <p>
              Urukais-El clima transforma datos meteorológicos abiertos en una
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
                <strong>Datos abiertos</strong>
                <span>Fuente: Open-Meteo</span>
              </div>
            </div>
            <div className="about-actions">
              <a href={`#metodologia`} className="primary-button">
                Acerca del observatorio{" "}
                <ArrowUpRight size={16} aria-hidden="true" />
              </a>
              <a href="#buscar" className="text-link">
                Explorar otra ciudad <ArrowRight size={16} aria-hidden="true" />
              </a>
            </div>
          </div>
        </section>
        <section
          className="about-details container"
          id="metodologia"
          aria-labelledby="method-title"
        >
          <div className="section-heading">
            <div>
              <span className="section-kicker">ACERCA / EL PROYECTO</span>
              <h2 id="method-title">
                Acerca del <em>observatorio.</em>
              </h2>
              <p>
                Una interfaz para explorar previsiones locales, no un servicio
                de avisos oficiales.
              </p>
            </div>
          </div>
          <div className="about-details-grid">
            <article>
              <span className="panel-number">01</span>
              <h3>El proyecto</h3>
              <p>
                URUKAIS—EL CLIMA es una aplicación meteorológica en español,
                gratuita y sin cuentas, creada por{" "}
                <a
                  href="https://urukais.com/"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Manuel Casimiro Carrasco
                </a>
                .
              </p>
              <p>
                El autor mantiene el{" "}
                <a
                  href="https://libro.urukais.com/"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Libro del Desarrollador Web
                </a>
                , un manual abierto sobre el oficio.
              </p>
            </article>
            <article>
              <span className="panel-number">02</span>
              <h3>Datos y límites</h3>
              <p>
                La búsqueda y la previsión consultan Open-Meteo desde tu
                navegador. Los datos son orientativos, cambian con los modelos y
                no reemplazan las alertas oficiales de tu país.
              </p>
              <p>
                Los{" "}
                <a
                  href="https://open-meteo.com/en/licence"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  datos tienen licencia CC BY 4.0
                </a>
                ; revisa los{" "}
                <a
                  href="https://open-meteo.com/en/terms"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  términos de uso
                </a>{" "}
                antes de cualquier uso comercial.
              </p>
            </article>
            <article>
              <span className="panel-number">03</span>
              <h3>Privacidad</h3>
              <p>
                Tu ubicación GPS solo se solicita con tu permiso y se envía a
                Open-Meteo para consultar el tiempo cercano. La aplicación no la
                guarda en listas, caché ni enlaces compartidos.
              </p>
              <p>
                Ciudades y preferencias se guardan solo en este navegador. Desde
                «Tus estaciones» borras ciudades; las preferencias se
                restablecen en el panel de personalización o desde los ajustes
                del navegador. La búsqueda manual funciona sin GPS.
              </p>
            </article>
            <article>
              <span className="panel-number">04</span>
              <h3>Diseño y código</h3>
              <p>
                Ilustraciones generadas para este proyecto y optimizadas en
                WebP; no representan el tiempo real. Iconos meteorológicos SVG
                propios.
              </p>
              <p>
                Consulta el{" "}
                <a
                  href="https://github.com/urukaisk-maker/domingo-1-26"
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  repositorio en GitHub
                </a>{" "}
                y la{" "}
                <a href={`${import.meta.env.BASE_URL}LICENSE.txt`}>
                  licencia MIT del código
                </a>
                , separada de las condiciones de los datos y de las imágenes.
              </p>
            </article>
          </div>
        </section>
        <div className="earth-band container" aria-hidden="true">
          <img
            src={earthImage}
            alt=""
            width="1200"
            height="670"
            loading="lazy"
          />
          <span className="earth-line">
            EL MUNDO CAMBIA.
            <em> MANTENTE UN PASO ADELANTE.</em>
          </span>
          <span className="earth-rule" />
        </div>
      </main>
      <footer className="site-footer">
        <div className="container">
          <div className="footer-main">
            <div className="footer-brand">
              <Brand />
              <p>
                El clima de tu mundo, a tu manera. Una forma más clara de mirar
                al cielo.
              </p>
              <span className="version">VERSIÓN {version}</span>
            </div>
            <nav className="footer-col" aria-labelledby="footer-explore">
              <h3 id="footer-explore">EXPLORAR</h3>
              <a href={`#inicio`}>Inicio</a>
              <a href={`#tiempo`}>El tiempo</a>
              <a href={`#buscar`}>Buscador</a>
              <a href={`#prevision`}>Previsión</a>
              <a href={`#comparar`}>Comparador</a>
              <a href={`#acerca`}>Acerca del proyecto</a>
              <a href={`#metodologia`}>Metodología</a>
            </nav>
            <nav className="footer-col" aria-labelledby="footer-resources">
              <h3 id="footer-resources">RECURSOS</h3>
              <a
                href="https://github.com/urukaisk-maker/domingo-1-26"
                target="_blank"
                rel="noopener noreferrer"
              >
                GitHub <ArrowUpRight size={13} aria-hidden="true" />
              </a>
              <a
                href="https://libro.urukais.com/"
                target="_blank"
                rel="noopener noreferrer"
              >
                Libro del Desarrollador Web{" "}
                <ArrowUpRight size={13} aria-hidden="true" />
              </a>
              <a
                href="https://urukais.com/"
                target="_blank"
                rel="noopener noreferrer"
              >
                Urukais <ArrowUpRight size={13} aria-hidden="true" />
              </a>
              <a href={`${import.meta.env.BASE_URL}LICENSE.txt`}>
                Licencia MIT del código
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
                Datos · CC BY 4.0 <ArrowUpRight size={13} aria-hidden="true" />
              </a>
            </nav>
            <div className="footer-col footer-info">
              <h3>INFORMACIÓN</h3>
              <p>
                Los datos son orientativos y no sustituyen los avisos
                meteorológicos oficiales.
              </p>
              <p>
                Tu ubicación GPS solo se solicita con tu permiso y se envía a
                Open-Meteo para consultar el tiempo cercano. La aplicación no la
                guarda en listas, caché ni enlaces compartidos.
              </p>
              <p>
                Ciudades y preferencias se guardan localmente en tu navegador.
              </p>
            </div>
          </div>
          <p className="footer-credits">
            Ilustraciones originales generadas para Urukais-El clima y
            optimizadas en WebP · Iconos meteorológicos SVG propios · Otros
            iconos: Lucide (ISC) · Fuentes DM Sans y Space Grotesk (SIL OFL).
          </p>
          <p className="footer-credits footer-credits-licences">
            Código: MIT, © 2026 Manuel Casimiro Carrasco · Datos meteorológicos:
            Open-Meteo, CC BY 4.0 · Ilustraciones: generadas para este proyecto,
            condiciones por revisar antes de redistribuirlas.
          </p>
          <div className="footer-bottom">
            <span>
              © {new Date().getFullYear()} Manuel Casimiro Carrasco —{" "}
              <span className="footer-owner">Urukais-El clima</span>
            </span>
            <span>
              HECHO PARA EXPLORAR EL CIELO{" "}
              <ArrowUpRight size={14} aria-hidden="true" />
            </span>
          </div>
        </div>
      </footer>
      <a className="back-top" href={`#inicio`} aria-label="Volver al inicio">
        <ArrowUpRight size={18} aria-hidden="true" />
      </a>
    </div>
  );
}
