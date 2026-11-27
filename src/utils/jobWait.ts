const MANILA = 'Asia/Manila';

/** "Nov 24, 2026 · 5:02 PM" in Asia/Manila. */
export function formatReportedAt(iso: string | null | undefined): string {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const fmt = new Intl.DateTimeFormat('en-US', {
    timeZone: MANILA,
    month: 'short',
    day: 'numeric',
    year: 'numeric',
    hour: 'numeric',
    minute: '2-digit',
    hour12: true,
  });
  const parts = fmt.formatToParts(d);
  const get = (type: Intl.DateTimeFormatPartTypes) => parts.find((p) => p.type === type)?.value ?? '';
  return `${get('month')} ${get('day')}, ${get('year')} · ${get('hour')}:${get('minute')} ${get('dayPeriod')}`;
}

/** "12 min" or "1 h 05 min". */
export function formatWaitDuration(seconds: number): string {
  const s = Math.max(0, Math.floor(seconds));
  const h = Math.floor(s / 3600);
  const m = Math.floor((s % 3600) / 60);
  if (h > 0) return `${h} h ${String(m).padStart(2, '0')} min`;
  if (m < 1) return '< 1 min';
  return `${m} min`;
}

export function waitingLabel(
  createdAt: string | null | undefined,
  arrivedAt: string | null | undefined,
  status: string | null | undefined,
  nowMs = Date.now(),
): string {
  const created = createdAt ? Date.parse(createdAt) : NaN;
  if (!Number.isFinite(created)) return '';
  const s = String(status || '').toUpperCase();
  const arrived = arrivedAt ? Date.parse(arrivedAt) : NaN;
  const frozen =
    Number.isFinite(arrived) || ['ARRIVED', 'IN_PROGRESS', 'COMPLETED'].includes(s);
  const end = frozen && Number.isFinite(arrived) ? arrived : nowMs;
  const dur = formatWaitDuration((end - created) / 1000);
  return frozen ? `Waited ${dur}` : dur;
}

export function arrivalTimestampOf(request: {
  arrived_at?: string | null;
  job?: { arrived_at?: string | null } | null;
}): string | null {
  return request.arrived_at || request.job?.arrived_at || null;
}
