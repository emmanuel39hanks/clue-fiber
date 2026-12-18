"use client";

import { Loading } from "./AppShell";
import { useEngine } from "./EngineProvider";
import { OwnerStream } from "./OwnerStream";

export function OwnerView({ ownerId }: { ownerId: string }) {
  const { state, loading } = useEngine();
  if (loading && !state) return <Loading label="Connecting to the engine" />;
  if (!state) return null;
  return <OwnerStream state={state} ownerId={ownerId} />;
}
