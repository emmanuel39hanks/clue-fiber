"use client";

// One live connection to the engine, shared by every /app page.
import { createContext, useContext, type ReactNode } from "react";
import { useEngineState, type LiveState } from "@/lib/useEngineState";

const EngineContext = createContext<LiveState | null>(null);

export function EngineProvider({ children }: { children: ReactNode }) {
  const live = useEngineState();
  return <EngineContext.Provider value={live}>{children}</EngineContext.Provider>;
}

export function useEngine(): LiveState {
  const ctx = useContext(EngineContext);
  if (!ctx) throw new Error("useEngine must be used inside <EngineProvider>");
  return ctx;
}
