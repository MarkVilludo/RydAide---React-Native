import React, { useEffect, useRef } from 'react';
import { AppState, type AppStateStatus } from 'react-native';
import { fetchActiveHelpRequest } from '../api/helpRequests';
import { useAuth } from '../context/AuthContext';
import { markLaunchStep } from '../utils/launchSteps';
import { navigateOwnerStackScreen } from '../navigation/nestedNavigate';
import {
  consumePendingNotificationNavigation,
  navigateFromNotification,
} from '../navigation/notificationNavigation';
import { isOwnerLiveHelpRequest } from '../utils/helpRequestStatus';

export function OwnerActiveJobRecovery() {
  const { user } = useAuth();
  const coldStart = useRef(true);

  useEffect(() => {
    const activeRole = user?.active_role ?? user?.role;
    if (activeRole !== 'owner') {
      return;
    }

    const recover = async (navigateToActive: boolean) => {
      try {
        const pending = consumePendingNotificationNavigation();
        if (pending && pending.role === 'owner') {
          await navigateFromNotification(user!, pending);
          return;
        }

        if (!navigateToActive) {
          return;
        }

        const active = await fetchActiveHelpRequest();
        if (active && isOwnerLiveHelpRequest(active)) {
          navigateOwnerStackScreen('ActiveHelpRequest', { helpRequestId: active.id });
        }
      } catch {
        /* stay on current screen — never crash the session on recovery */
      }
    };

    let coldStartTimer: ReturnType<typeof setTimeout> | undefined;
    if (coldStart.current) {
      coldStart.current = false;
      // Runs under the launch loading screen, which waits for it — so a redirect to the
      // active job happens before anything is shown (no dashboard → job flash).
      coldStartTimer = setTimeout(() => {
        void recover(true).finally(() => markLaunchStep('recovery'));
      }, 100);
    }

    const onState = (state: AppStateStatus) => {
      if (state === 'active') {
        void recover(false);
      }
    };
    const sub = AppState.addEventListener('change', onState);
    return () => {
      if (coldStartTimer) clearTimeout(coldStartTimer);
      sub.remove();
    };
  }, [user]);

  return null;
}
