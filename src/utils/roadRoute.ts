/**
 * Road-following routes for the live job map.
 * Uses the public OSRM demo (router.project-osrm.org) via plain fetch.
 * If OSRM fails, callers should fall back to a straight line + haversine ETA.
 * Fine for low-volume development; production should self-host or use a paid provider.
 */
import type { MapCoord } from './drivingDirections';
import { haversineDistanceKm } from './distanceKm';

export const OSRM_ROUTE_BASE = 'https://router.project-osrm.org/route/v1/driving';
export const OSRM_TIMEOUT_MS = 5000;
export const REROUTE_OFF_ROUTE_METERS = 50;
export const REROUTE_MAX_AGE_MS = 30000;
export const ARRIVAL_RADIUS_METERS = 80;
export const ARRIVAL_ACCURACY_CAP_METERS = 40;
export const ARRIVAL_DWELL_MS = 10000;

export type RoadRouteResult = {
  coordinates: MapCoord[];
  distanceM: number;
  durationS: number;
};

export type CachedRoadRoute = RoadRouteResult & {
  owner: MapCoord;
  from: MapCoord;
  fetchedAt: number;
  approximate: boolean;
  latlngs: Array<[number, number]>;
};

export function osrmRouteUrl(from: MapCoord, to: MapCoord): string {
  return `${OSRM_ROUTE_BASE}/${from.longitude},${from.latitude};${to.longitude},${to.latitude}?overview=full&geometries=geojson`;
}

export function haversineMeters(lat1: number, lng1: number, lat2: number, lng2: number): number {
  return haversineDistanceKm(lat1, lng1, lat2, lng2) * 1000;
}

export function bearingDegrees(lat1: number, lng1: number, lat2: number, lng2: number): number {
  const φ1 = (lat1 * Math.PI) / 180;
  const φ2 = (lat2 * Math.PI) / 180;
  const λ = ((lng2 - lng1) * Math.PI) / 180;
  const y = Math.sin(λ) * Math.cos(φ2);
  const x = Math.cos(φ1) * Math.sin(φ2) - Math.sin(φ1) * Math.cos(φ2) * Math.cos(λ);
  return (Math.atan2(y, x) * 180) / Math.PI;
}

export function closestPointOnSegment(
  p: MapCoord,
  a: MapCoord,
  b: MapCoord,
): MapCoord & { t: number } {
  const vx = b.longitude - a.longitude;
  const vy = b.latitude - a.latitude;
  const c2 = vx * vx + vy * vy;
  let t = c2 === 0 ? 0 : ((p.longitude - a.longitude) * vx + (p.latitude - a.latitude) * vy) / c2;
  t = Math.max(0, Math.min(1, t));
  return { latitude: a.latitude + t * vy, longitude: a.longitude + t * vx, t };
}

function toLatLngs(coords: MapCoord[]): Array<[number, number]> {
  return coords.map((c) => [c.latitude, c.longitude]);
}

function fromLatLngs(latlngs: Array<[number, number]>): MapCoord[] {
  return latlngs.map(([latitude, longitude]) => ({ latitude, longitude }));
}

export function minDistanceToRouteMeters(point: MapCoord, route: MapCoord[]): number {
  if (!route.length) return Number.POSITIVE_INFINITY;
  if (route.length === 1) {
    return haversineMeters(point.latitude, point.longitude, route[0].latitude, route[0].longitude);
  }
  let min = Number.POSITIVE_INFINITY;
  for (let i = 0; i < route.length - 1; i += 1) {
    const c = closestPointOnSegment(point, route[i], route[i + 1]);
    min = Math.min(min, haversineMeters(point.latitude, point.longitude, c.latitude, c.longitude));
  }
  return min;
}

export function polylineDistanceMeters(route: MapCoord[]): number {
  let dist = 0;
  for (let i = 0; i < route.length - 1; i += 1) {
    dist += haversineMeters(
      route[i].latitude,
      route[i].longitude,
      route[i + 1].latitude,
      route[i + 1].longitude,
    );
  }
  return dist;
}

export function trimRouteAhead(route: MapCoord[], point: MapCoord): MapCoord[] {
  if (route.length < 2) return route.slice();
  let bestI = 0;
  let bestDist = Number.POSITIVE_INFINITY;
  let bestPoint: MapCoord = route[0];
  for (let i = 0; i < route.length - 1; i += 1) {
    const c = closestPointOnSegment(point, route[i], route[i + 1]);
    const d = haversineMeters(point.latitude, point.longitude, c.latitude, c.longitude);
    if (d < bestDist) {
      bestDist = d;
      bestI = i;
      bestPoint = c;
    }
  }
  const rest = route.slice(bestI + 1);
  if (
    rest.length &&
    haversineMeters(bestPoint.latitude, bestPoint.longitude, rest[0].latitude, rest[0].longitude) < 2
  ) {
    return [bestPoint, ...rest.slice(1)];
  }
  return [bestPoint, ...rest];
}

export function shouldReroute({
  lastRoute,
  now,
  mechanic,
  owner,
  offRouteMeters = REROUTE_OFF_ROUTE_METERS,
  maxAgeMs = REROUTE_MAX_AGE_MS,
}: {
  lastRoute: CachedRoadRoute | null;
  now: number;
  mechanic: MapCoord;
  owner: MapCoord;
  offRouteMeters?: number;
  maxAgeMs?: number;
}): boolean {
  if (!lastRoute || !lastRoute.coordinates?.length) return true;
  if (lastRoute.approximate) {
    return now - (lastRoute.fetchedAt || 0) >= Math.min(maxAgeMs, 10000);
  }
  if (haversineMeters(owner.latitude, owner.longitude, lastRoute.owner.latitude, lastRoute.owner.longitude) > 30) {
    return true;
  }
  const off = minDistanceToRouteMeters(mechanic, lastRoute.coordinates);
  if (off > offRouteMeters) return true;
  if (now - (lastRoute.fetchedAt || 0) >= maxAgeMs) return true;
  return false;
}

export function etaFromDurationSeconds(
  seconds: number | null | undefined,
  status?: string,
): { label: string; minutes_min: number; minutes_max: number } | null {
  const s = String(status || '').toUpperCase();
  if (s === 'ARRIVED') return { label: 'Arrived', minutes_min: 0, minutes_max: 0 };
  if (s === 'IN_PROGRESS') return null;
  if (seconds == null || Number.isNaN(Number(seconds))) return null;
  if (seconds < 90) return { label: 'Arriving', minutes_min: 0, minutes_max: 2 };
  const minutes = Math.max(1, Math.round(Number(seconds) / 60));
  return { label: `${minutes} min`, minutes_min: minutes, minutes_max: minutes };
}

export function remainingRouteStats(
  trimmed: MapCoord[],
  source: { distanceM: number; durationS: number },
): { remainM: number; remainS: number } {
  const remainM = polylineDistanceMeters(trimmed);
  const remainS = source.distanceM > 0 ? source.durationS * (remainM / source.distanceM) : source.durationS;
  return { remainM, remainS };
}

export async function fetchOsrmDrivingRoute(
  from: MapCoord,
  to: MapCoord,
  { signal, timeoutMs = OSRM_TIMEOUT_MS }: { signal?: AbortSignal; timeoutMs?: number } = {},
): Promise<RoadRouteResult> {
  const ctrl = new AbortController();
  const timer = setTimeout(() => ctrl.abort(), timeoutMs);
  if (signal) {
    if (signal.aborted) ctrl.abort();
    else signal.addEventListener('abort', () => ctrl.abort(), { once: true });
  }
  try {
    const res = await fetch(osrmRouteUrl(from, to), {
      signal: ctrl.signal,
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) throw new Error(`OSRM ${res.status}`);
    const data = (await res.json()) as {
      code?: string;
      routes?: { distance?: number; duration?: number; geometry?: { coordinates?: [number, number][] } }[];
    };
    const route = data?.routes?.[0];
    if (data?.code !== 'Ok' || !route?.geometry?.coordinates?.length) {
      throw new Error('OSRM no route');
    }
    return {
      coordinates: route.geometry.coordinates.map(([lng, lat]) => ({ latitude: lat, longitude: lng })),
      distanceM: Number(route.distance),
      durationS: Number(route.duration),
    };
  } finally {
    clearTimeout(timer);
  }
}

/** True when the mechanic is close enough to count as arriving, allowing for GPS accuracy. */
export function isWithinArrivalRadius(
  distanceMeters: number,
  accuracyMeters?: number | null,
  radiusMeters = ARRIVAL_RADIUS_METERS,
): boolean {
  const buffer = Math.min(Math.max(accuracyMeters ?? 0, 0), ARRIVAL_ACCURACY_CAP_METERS);
  return distanceMeters <= radiusMeters + buffer;
}

export { toLatLngs, fromLatLngs };
