"use client";

import { useEffect, useState } from "react";
import { DEMO_BUSINESS_ID, engine, type Business, type EngineState } from "./engine";

// Several landing sections read the same demo data; share one request across them.
let cache: { at: number; request: Promise<EngineState> } | null = null;
function fetchDemoState(): Promise<EngineState> {
  if (cache && Date.now() - cache.at < 4000) return cache.request;
  const request = engine.state(DEMO_BUSINESS_ID);
  cache = { at: Date.now(), request };
  request.catch(() => {
    if (cache?.request === request) cache = null;
  });
  return request;
}

export type DemoState = { state: EngineState | null; settled: boolean; offline: boolean };

/** The public demo business's state. `settled` becomes true once the first request has finished. */
export function useDemoState(pollMs = 0): DemoState {
  const [snap, setSnap] = useState<DemoState>({ state: null, settled: false, offline: false });

  useEffect(() => {
    let alive = true;
    const load = async () => {
      try {
        const state = await fetchDemoState();
        if (alive) setSnap({ state, settled: true, offline: false });
      } catch {
        if (alive) setSnap((s) => ({ ...s, settled: true, offline: true }));
      }
    };
    void load();
    if (!pollMs) {
      return () => {
        alive = false;
      };
    }
    const timer = setInterval(load, pollMs);
    return () => {
      alive = false;
      clearInterval(timer);
    };
  }, [pollMs]);

  return snap;
}

/** The public demo business's details (for the link to its split on the explorer). */
export function useDemoBusiness(): Business | null {
  const [business, setBusiness] = useState<Business | null>(null);
  useEffect(() => {
    let alive = true;
    engine
      .business(DEMO_BUSINESS_ID)
      .then((b) => alive && setBusiness(b))
      .catch(() => undefined);
    return () => {
      alive = false;
    };
  }, []);
  return business;
}
