import { useEffect, useRef, useState } from 'react';
import type { MapCoord } from '../utils/drivingDirections';
import { haversineDistanceKm } from '../utils/distanceKm';
import {
  type CachedRoadRoute,
  etaFromDurationSeconds,
  fetchOsrmDrivingRoute,
  remainingRouteStats,
  shouldReroute,
  trimRouteAhead,
} from '../utils/roadRoute';

export type LiveRoadRoute = {
  coordinates: MapCoord[];
  distanceKm: number;
  durationS: number | null;
  approximate: boolean;
  etaLabel: string | null;
  badgeText: string;
};

function formatKm(km: number): string {
  if (km < 0.1) return `${Math.round(km * 1000)} m`;
  if (km < 1) return `${km.toFixed(2)} km`;
  return `${km.toFixed(1)} km`;
}

export function useRoadRoute(
  from: MapCoord | null,
  to: MapCoord | null,
  enabled: boolean,
  status?: string,
): LiveRoadRoute | null {
  const [info, setInfo] = useState<LiveRoadRoute | null>(null);
  const lastRouteRef = useRef<CachedRoadRoute | null>(null);
  const genRef = useRef(0);

  useEffect(() => {
    if (!enabled || !from || !to) {
      genRef.current += 1;
      lastRouteRef.current = null;
      setInfo(null);
      return;
    }

    const publishRoad = (cached: CachedRoadRoute, mechanic: MapCoord) => {
      const trimmed = cached.approximate ? cached.coordinates : trimRouteAhead(cached.coordinates, mechanic);
      const { remainM, remainS } = cached.approximate
        ? { remainM: cached.distanceM, remainS: cached.durationS }
        : remainingRouteStats(trimmed, cached);
      const distanceKm = remainM / 1000;
      const eta = etaFromDurationSeconds(remainS, status);
      lastRouteRef.current = cached;
      const badgeText = cached.approximate
        ? [formatKm(distanceKm), eta?.label, "approximate"].filter(Boolean).join(" · ")
        : [formatKm(distanceKm) + " road", eta?.label].filter(Boolean).join(" · ");
      setInfo({
        coordinates: trimmed,
        distanceKm,
        durationS: remainS,
        approximate: cached.approximate,
        etaLabel: eta?.label ?? null,
        badgeText,
      });
        };

    if (
      !shouldReroute({
        lastRoute: lastRouteRef.current,
        now: Date.now(),
        mechanic: from,
        owner: to,
      })
    ) {
      publishRoad(lastRouteRef.current!, from);
      return;
    }

    const ac = new AbortController();
    const gen = (genRef.current += 1);
    const origin = from;
    const dest = to;

    void (async () => {
      try {
        const result = await fetchOsrmDrivingRoute(origin, dest, { signal: ac.signal });
        if (gen !== genRef.current) return;
        publishRoad(
          {
            ...result,
            owner: dest,
            from: origin,
            fetchedAt: Date.now(),
            approximate: false,
            latlngs: result.coordinates.map((c) => [c.latitude, c.longitude]),
          },
          origin,
        );
      } catch (err) {
        if (gen !== genRef.current) return;
        if ((err as { name?: string })?.name === 'AbortError') return;
        const prev = lastRouteRef.current;
        if (prev && !prev.approximate) {
          publishRoad(prev, origin);
          return;
        }
        const km = haversineDistanceKm(origin.latitude, origin.longitude, dest.latitude, dest.longitude);
        publishRoad(
          {
            coordinates: [origin, dest],
            distanceM: km * 1000,
            durationS: (km / 24) * 3600,
            owner: dest,
            from: origin,
            fetchedAt: Date.now(),
            approximate: true,
            latlngs: [
              [origin.latitude, origin.longitude],
              [dest.latitude, dest.longitude],
            ],
          },
          origin,
        );
      }
    })();

    return () => {
      ac.abort();
      genRef.current += 1;
    };
  }, [
    enabled,
    from?.latitude,
    from?.longitude,
    to?.latitude,
    to?.longitude,
    status,
  ]);

  return info;
}

export function useMovementHeading(coord: MapCoord | null): number | null {
  const prev = useRef<MapCoord | null>(null);
  const [heading, setHeading] = useState<number | null>(null);

  useEffect(() => {
    if (!coord) return;
    const last = prev.current;
    if (last) {
      const moved = haversineish(last, coord);
      if (moved > 4) {
        setHeading(bearing(last, coord));
      }
    }
    prev.current = coord;
  }, [coord?.latitude, coord?.longitude]);

  return heading;
}

function haversineish(a: MapCoord, b: MapCoord): number {
  const R = 6371000;
  const dLat = ((b.latitude - a.latitude) * Math.PI) / 180;
  const dLng = ((b.longitude - a.longitude) * Math.PI) / 180;
  const lat1 = (a.latitude * Math.PI) / 180;
  const lat2 = (b.latitude * Math.PI) / 180;
  const h =
    Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLng / 2) ** 2;
  return R * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

function bearing(a: MapCoord, b: MapCoord): number {
  const φ1 = (a.latitude * Math.PI) / 180;
  const φ2 = (b.latitude * Math.PI) / 180;
  const λ = ((b.longitude - a.longitude) * Math.PI) / 180;
  const y = Math.sin(λ) * Math.cos(φ2);
  const x = Math.cos(φ1) * Math.sin(φ2) - Math.sin(φ1) * Math.cos(φ2) * Math.cos(λ);
  return (Math.atan2(y, x) * 180) / Math.PI;
}
