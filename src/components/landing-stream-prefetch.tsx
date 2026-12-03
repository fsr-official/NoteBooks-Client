"use client";

import { useEffect } from "react";
import { STREAMS } from "@/lib/library-streams";
import { apiClient } from "@/lib/api-client";

type IdleDeadlineLike = {
  didTimeout: boolean;
  timeRemaining: () => number;
};

type IdleWindow = Window & {
  requestIdleCallback?: (
    callback: (deadline: IdleDeadlineLike) => void,
    options?: { timeout: number },
  ) => number;
  cancelIdleCallback?: (handle: number) => void;
};

const publicStreamIds = STREAMS.map(({ id }) => id);

export default function LandingStreamPrefetch() {
  useEffect(() => {
    let cancelled = false;
    let scheduledHandle: number | null = null;
    let scheduledAsIdleWork = false;
    let nextUrlIndex = 0;
    let activeRequest: AbortController | null = null;
    const idleWindow = window as IdleWindow;

    const prefetchNext = async () => {
      if (cancelled || nextUrlIndex >= publicStreamIds.length) return;

      const stream = publicStreamIds[nextUrlIndex];
      nextUrlIndex += 1;
      const controller = new AbortController();
      activeRequest = controller;

      try {
        await apiClient.getPublicTreeIndex(stream, {
          cache: "force-cache",
          signal: controller.signal,
        });
      } catch {
        // Prefetch is optional; a failed public index must not affect the landing page.
      } finally {
        if (activeRequest === controller) activeRequest = null;
        if (!cancelled) scheduleNext();
      }
    };

    const scheduleNext = () => {
      if (cancelled || nextUrlIndex >= publicStreamIds.length) return;

      if (idleWindow.requestIdleCallback) {
        scheduledAsIdleWork = true;
        scheduledHandle = idleWindow.requestIdleCallback((deadline) => {
          scheduledHandle = null;
          if (cancelled) return;
          if (!deadline.didTimeout && deadline.timeRemaining() < 1) {
            scheduleNext();
            return;
          }
          void prefetchNext();
        }, { timeout: 4000 });
        return;
      }

      scheduledAsIdleWork = false;
      scheduledHandle = window.setTimeout(() => {
        scheduledHandle = null;
        void prefetchNext();
      }, 1200);
    };

    scheduleNext();

    return () => {
      cancelled = true;
      activeRequest?.abort();
      if (scheduledHandle !== null) {
        if (scheduledAsIdleWork) idleWindow.cancelIdleCallback?.(scheduledHandle);
        else window.clearTimeout(scheduledHandle);
      }
    };
  }, []);

  return null;
}
