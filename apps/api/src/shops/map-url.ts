const SHORT_MAP_HOSTS = new Map<string, string>([
  ["maps.app.goo.gl", "maps.app.goo.gl"],
  ["goo.gl", "goo.gl"],
]);
const SAFE_SHORT_PATH_REGEX = /^\/[A-Za-z0-9._~:/?#@!$&'()*+,;=%-]*$/;

export interface MapCoords {
  lat: number;
  lng: number;
}

export function extractCoordsFromMapUrl(url: string): MapCoords | null {
  const trimmed = url.trim();
  if (!trimmed) return null;

  // Prefer !3d<lat>!4d<lng> (exact pin coordinates in Google Maps place URLs)
  const pinMatch = /!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/.exec(trimmed);
  if (pinMatch?.[1] && pinMatch[2]) {
    const lat = Number(pinMatch[1]);
    const lng = Number(pinMatch[2]);
    if (
      Number.isFinite(lat) &&
      Number.isFinite(lng) &&
      Math.abs(lat) <= 90 &&
      Math.abs(lng) <= 180
    ) {
      return { lat, lng };
    }
  }

  // Fallback to @<lat>,<lng>
  const atMatch = /@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)/.exec(trimmed);
  if (atMatch?.[1] && atMatch[2]) {
    const lat = Number(atMatch[1]);
    const lng = Number(atMatch[2]);
    if (
      Number.isFinite(lat) &&
      Number.isFinite(lng) &&
      Math.abs(lat) <= 90 &&
      Math.abs(lng) <= 180
    ) {
      return { lat, lng };
    }
  }

  try {
    const parsed = new URL(trimmed);
    for (const key of ["q", "query", "ll", "center"]) {
      const val = parsed.searchParams.get(key)?.trim();
      if (!val) continue;
      const coordMatch = /^(-?\d+(?:\.\d+)?)\s*,\s*(-?\d+(?:\.\d+)?)$/.exec(val);
      if (coordMatch?.[1] && coordMatch[2]) {
        const lat = Number(coordMatch[1]);
        const lng = Number(coordMatch[2]);
        if (
          Number.isFinite(lat) &&
          Number.isFinite(lng) &&
          Math.abs(lat) <= 90 &&
          Math.abs(lng) <= 180
        ) {
          return { lat, lng };
        }
      }
    }
  } catch {
    return null;
  }

  return null;
}

export async function resolveCoordsFromMapUrl(url: string): Promise<MapCoords | null> {
  const direct = extractCoordsFromMapUrl(url);
  if (direct) return direct;

  let current = url.trim();
  for (let hop = 0; hop < 3; hop++) {
    let parsed: URL;
    try {
      parsed = new URL(current);
    } catch {
      return null;
    }
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return null;
    if (parsed.username || parsed.password) return null;
    const allowedHost = SHORT_MAP_HOSTS.get(parsed.hostname.toLowerCase());
    if (!allowedHost) return null;
    const pathAndQuery = `${parsed.pathname}${parsed.search}`;
    if (!SAFE_SHORT_PATH_REGEX.test(pathAndQuery)) return null;
    // Construct a fresh HTTPS URL using only the allowlisted host constant
    const safeTarget = new URL(pathAndQuery, `https://${allowedHost}`);
    if (safeTarget.hostname !== allowedHost) return null;

    try {
      const res = await fetch(safeTarget.toString(), {
        method: "GET",
        redirect: "manual",
        headers: {
          "User-Agent": "Mozilla/5.0 (compatible; QveyraBot/1.0; +https://qveyra.com)",
        },
        signal: AbortSignal.timeout(4000),
      });
      const location = res.headers.get("location");
      if (!location) return null;
      const nextUrl = new URL(location, current).toString();
      const coords = extractCoordsFromMapUrl(nextUrl);
      if (coords) return coords;
      current = nextUrl;
    } catch {
      return null;
    }
  }

  return null;
}
