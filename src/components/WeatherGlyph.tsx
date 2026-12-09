import type { SVGProps } from "react";

type Kind =
  | "clear"
  | "cloud"
  | "partly"
  | "rain"
  | "storm"
  | "snow"
  | "fog"
  | "wind"
  | "unknown";

type Props = SVGProps<SVGSVGElement> & {
  code?: number | null;
  isDay?: boolean;
  kind?: Kind;
  size?: number | string;
};

function kindFor(code: number | null | undefined): Kind {
  if (code === 0) return "clear";
  if (code === 1 || code === 2) return "partly";
  if (code === 3) return "cloud";
  if (code == null) return "unknown";
  if (code === 45 || code === 48) return "fog";
  if ([51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 80, 81, 82].includes(code))
    return "rain";
  if ([71, 73, 75, 77, 85, 86].includes(code)) return "snow";
  if ([95, 96, 99].includes(code)) return "storm";
  return "unknown";
}

/** A local, two-tone SVG family; the accompanying weather label supplies its meaning. */
export function WeatherGlyph({
  code,
  isDay = true,
  kind,
  size = 32,
  ...rest
}: Props) {
  const condition = kind ?? kindFor(code);
  const showCloud = [
    "cloud",
    "partly",
    "rain",
    "storm",
    "snow",
    "fog",
  ].includes(condition);
  const showLight = condition === "clear" || condition === "partly";
  return (
    <svg
      xmlns="http://www.w3.org/2000/svg"
      viewBox="0 0 64 64"
      width={size}
      height={size}
      fill="none"
      strokeLinecap="round"
      strokeLinejoin="round"
      strokeWidth="2.6"
      {...rest}
    >
      {showLight &&
        (isDay ? (
          <g stroke="#ffae68">
            <circle
              cx={condition === "partly" ? 23 : 32}
              cy={condition === "partly" ? 22 : 30}
              r="10"
              fill="#ff9c5426"
            />
            <path
              d={
                condition === "partly"
                  ? "M23 5v-3 M23 42v-3 M6 22H3 M43 22h-3 M11 10l-3-3 M35 10l3-3"
                  : "M32 6V2 M32 58v4 M8 30H3 M61 30h-5 M14 12l-4-4 M50 12l4-4 M14 48l-4 4 M50 48l4 4"
              }
            />
          </g>
        ) : (
          <g stroke="#d5e8fa" fill="#c9d9ea18">
            <path d="M37 9a21 21 0 1 0 17 35A22 22 0 0 1 37 9Z" />
            <path d="M49 9v7 M45.5 12.5h7" stroke="#b9ef9f" strokeWidth="1.7" />
          </g>
        ))}
      {showCloud && (
        <path
          d="M15 45h33a10 10 0 0 0 1-20 14 14 0 0 0-25-4 11 11 0 0 0-9 24Z"
          fill="#bacad324"
          stroke="#d4e0e3"
        />
      )}
      {condition === "rain" && (
        <g stroke="#a3d4ed">
          <path d="m21 50-3 8 M34 50l-3 8 M47 50l-3 8" />
        </g>
      )}
      {condition === "storm" && (
        <path
          d="m34 46-9 12h9l-4 6 15-15h-9l4-5"
          fill="#ffa86477"
          stroke="#ffb377"
        />
      )}
      {condition === "snow" && (
        <g stroke="#d9ebf3">
          <path d="M18 54h9 M22.5 49.5v9 M37 54h9 M41.5 49.5v9" />
        </g>
      )}
      {condition === "fog" && (
        <g stroke="#a8b9c0">
          <path d="M8 51h48 M14 57h34 M8 62h25" />
        </g>
      )}
      {condition === "unknown" && (
        <g stroke="#c3d0d0">
          <circle cx="32" cy="32" r="24" />
          <path d="M26 24a7 7 0 1 1 10 6c-3 2-4 4-4 8 M32 46h.01" />
        </g>
      )}
      {condition === "wind" && (
        <g stroke="#bde7ad">
          <path d="M5 24h37c9 0 9-12 1-12-5 0-7 3-7 6 M5 33h48c10 0 10 14 1 14-5 0-7-3-7-6 M5 43h24c8 0 8 12 0 12-4 0-6-2-6-5" />
        </g>
      )}
    </svg>
  );
}
