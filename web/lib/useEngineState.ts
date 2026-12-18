"use client";

// Live state of one business: fetches its state, then refetches on every change event from its SSE stream.
import { useCallback, useEffect, useRef, useState } from "react";
import { engine, EngineError, type EngineState } from "./engine";

export type LiveState = {
  state: EngineState | null;
  error: EngineError | null;
  loading: boolean;
  live: boolean;
  refresh: () => Promise<void>;
};

export function useEngineState(businessId: string): LiveState {
  const [state, setState] = useState<EngineState | null>(null);
  const [error, setError] = useState<EngineError | null>(null);
  const [loading, setLoading] = useState(true);
  const [live, setLive] = useState(false);
  const inFlight = useRef(false);
  const again = useRef(false);

  const refresh = useCallback(async () => {
    // Coalesce bursts of change events into at most one extra fetch.
    if (inFlight.current) {
      again.current = true;
      return;
    }
    inFlight.current = true;
    try {
      do {
        again.current = false;
        setState(await engine.state(businessId));
        setError(null);
      } while (again.current);
    } catch (e) {
      setError(e instanceof EngineError ? e : new EngineError(0, String(e)));
    } finally {
      inFlight.current = false;
      setLoading(false);
    }
  }, [businessId]);

  useEffect(() => {
    let source: EventSource | null = null;
    let retry: ReturnType<typeof setTimeout> | null = null;
    let closed = false;
    let delay = 1000;

    const connect = () => {
      source = new EventSource(engine.eventsUrl(businessId));
      source.onopen = () => {
        delay = 1000;
        setLive(true);
      };
      source.addEventListener("hello", () => {
        delay = 1000;
        setLive(true);
        void refresh();
      });
      source.addEventListener("change", () => void refresh());
      source.onerror = () => {
        setLive(false);
        source?.close();
        if (closed) return;
        retry = setTimeout(connect, delay);
        delay = Math.min(delay * 2, 15_000);
        void refresh();
      };
    };

    // Fetch straight away; the stream then triggers refetches as things change.
    queueMicrotask(() => void refresh());
    connect();
    // A slow safety poll in case an event is missed.
    const poll = setInterval(() => void refresh(), 15_000);
    return () => {
      closed = true;
      source?.close();
      if (retry) clearTimeout(retry);
      clearInterval(poll);
    };
  }, [businessId, refresh]);

  return { state, error, loading, live, refresh };
}
