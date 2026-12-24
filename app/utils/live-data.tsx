import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useHref, useRevalidator } from "react-router";

const LiveDataContext = createContext({
  paused: false,
  pause: () => {},
  resume: () => {},
});

interface LiveDataProps {
  children: React.ReactNode;
}

type Versions = Record<string, string>;
interface ChangedEvent {
  resource: string;
  version: string;
}

export function LiveDataProvider({ children }: LiveDataProps) {
  const revalidator = useRevalidator();
  const liveUrl = useHref("/events/live");
  const [pauseCount, setPauseCount] = useState(0);
  const paused = pauseCount > 0;
  const pause = useCallback(() => setPauseCount((count) => count + 1), []);
  const resume = useCallback(() => setPauseCount((count) => Math.max(0, count - 1)), []);

  // This ref is a bit sus but it's needed to ensure the SSE handshake does
  // not re-establish on every revalidation. The SSE stream is always stable
  const revalidatorRef = useRef(revalidator);
  revalidatorRef.current = revalidator;

  const versionsRef = useRef<Versions>({});
  const isTabDirtyRef = useRef(false);
  const needsRevalidateRef = useRef(false);
  const hasConnectedRef = useRef(false);

  const eventSourceRef = useRef<EventSource | null>(null);
  const reconnectTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const backoffRef = useRef(1000);

  const revalidateIfIdle = useCallback(() => {
    if (revalidatorRef.current.state === "idle") {
      needsRevalidateRef.current = false;
      revalidatorRef.current.revalidate();
    } else {
      // A change arrived mid-revalidation. Remember it so the update is not
      // lost when the in-flight revalidation finishes.
      needsRevalidateRef.current = true;
    }
  }, []);

  // Run a revalidation that was deferred because another one was in flight.
  useEffect(() => {
    if (revalidator.state === "idle" && needsRevalidateRef.current) {
      needsRevalidateRef.current = false;
      revalidatorRef.current.revalidate();
    }
  }, [revalidator.state]);

  // SSE connection
  useEffect(() => {
    if (paused) {
      if (eventSourceRef.current) {
        eventSourceRef.current.close();
        eventSourceRef.current = null;
      }

      return;
    }

    function connect() {
      const sse = new EventSource(liveUrl);
      eventSourceRef.current = sse;

      sse.addEventListener("hello", (e) => {
        backoffRef.current = 1000;
        try {
          const next = JSON.parse(e.data) as Versions;
          const previous = versionsRef.current;
          // On reconnect, catch up on changes that happened while the stream
          // was closed (for example while a dialog paused live data).
          const changed =
            hasConnectedRef.current && Object.keys(next).some((key) => previous[key] !== next[key]);
          versionsRef.current = next;
          hasConnectedRef.current = true;
          if (changed) {
            revalidateIfIdle();
          }
        } catch {}
      });

      sse.addEventListener("changed", (e) => {
        try {
          const data = JSON.parse(e.data) as ChangedEvent;
          const current = versionsRef.current[data.resource];
          if (current !== undefined && data.version === current) {
            return;
          }

          versionsRef.current = {
            ...versionsRef.current,
            [data.resource]: data.version,
          };

          if (document.visibilityState !== "visible") {
            isTabDirtyRef.current = true;
            return;
          }

          revalidateIfIdle();
        } catch {}
      });

      sse.onerror = () => {
        sse.close();
        eventSourceRef.current = null;
        const delay = backoffRef.current;
        backoffRef.current = Math.min(delay * 2, 30_000);
        reconnectTimer.current = setTimeout(connect, delay);
      };
    }

    connect();
    return () => {
      if (eventSourceRef.current) {
        eventSourceRef.current.close();
        eventSourceRef.current = null;
      }

      if (reconnectTimer.current) {
        clearTimeout(reconnectTimer.current);
        reconnectTimer.current = null;
      }
    };
  }, [paused, revalidateIfIdle, liveUrl]);

  // If the tab becomes visible and is marked dirty, revalidate
  useEffect(() => {
    const visibilityCallback = () => {
      if (document.visibilityState === "visible" && isTabDirtyRef.current) {
        isTabDirtyRef.current = false;
        revalidateIfIdle();
      }
    };

    document.addEventListener("visibilitychange", visibilityCallback);
    return () => {
      document.removeEventListener("visibilitychange", visibilityCallback);
    };
  }, [revalidateIfIdle]);

  // Force a revalidation when the app comes back online
  useEffect(() => {
    window.addEventListener("online", revalidateIfIdle);
    return () => {
      window.removeEventListener("online", revalidateIfIdle);
    };
  }, [revalidateIfIdle]);

  return (
    <LiveDataContext.Provider value={{ paused, pause, resume }}>
      {children}
    </LiveDataContext.Provider>
  );
}

export function useLiveData() {
  const { pause, resume } = useContext(LiveDataContext);

  // Stable, so effects can pause on mount and resume on unmount.
  return useMemo(() => ({ pause, resume }), [pause, resume]);
}
