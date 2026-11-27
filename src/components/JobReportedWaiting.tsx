import React, { useEffect, useState } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import { arrivalTimestampOf, formatReportedAt, waitingLabel } from '../utils/jobWait';

type Props = {
  createdAt?: string | null;
  arrivedAt?: string | null;
  status?: string | null;
};

export function JobReportedWaiting({ createdAt, arrivedAt, status }: Props) {
  const [now, setNow] = useState(Date.now());
  const frozen =
    Boolean(arrivedAt) ||
    ['ARRIVED', 'IN_PROGRESS', 'COMPLETED'].includes(String(status || '').toUpperCase());

  useEffect(() => {
    if (frozen || !createdAt) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [frozen, createdAt]);

  const reported = formatReportedAt(createdAt);
  const waiting = waitingLabel(createdAt, arrivedAt, status, now);
  if (!reported && !waiting) return null;

  return (
    <View style={styles.wrap}>
      {reported ? (
        <Text style={styles.line}>
          <Text style={styles.label}>Reported </Text>
          {reported}
        </Text>
      ) : null}
      {waiting ? (
        <Text style={styles.line}>
          {waiting.startsWith('Waited') ? null : <Text style={styles.label}>Waiting </Text>}
          {waiting}
        </Text>
      ) : null}
    </View>
  );
}

export function jobArrivedAt(request: {
  arrived_at?: string | null;
  job?: { arrived_at?: string | null } | null;
}): string | null {
  return arrivalTimestampOf(request);
}

const styles = StyleSheet.create({
  wrap: { marginTop: 8, gap: 2 },
  line: { fontSize: 13, color: '#334155', lineHeight: 18 },
  label: { fontSize: 13, fontWeight: '700', color: '#64748b' },
});
