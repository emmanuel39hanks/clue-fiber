"use client";

import type { EngineState } from "@/lib/engine";

/** Problems the engine reports: a failed poll of the Fiber node, or a split it couldn't read from CKB. */
export function EngineNotices({ state }: { state: EngineState }) {
  const { lastError, tableError } = state.engine;
  if (!lastError && !tableError) return null;
  return (
    <div className="flex flex-col gap-2">
      {tableError && (
        <div className="rounded-[12px] bg-[#fff6e0] px-4 py-3 text-sm text-[#7a5300]" role="status">
          <p className="font-medium">
            {state.table ? "The split on CKB couldn't be refreshed." : "Sales can't start until the split is published on CKB."}
          </p>
          <p className="mt-1">
            {state.table
              ? `Sales keep using version ${state.table.version} until it can be read again.`
              : "The engine needs the ownership record on CKB to know who gets what."}{" "}
            <span className="text-[#7a5300]/80">Details: {tableError}</span>
          </p>
        </div>
      )}
      {lastError && (
        <p className="rounded-[12px] bg-[#fff6e0] px-4 py-3 text-sm text-[#7a5300]" role="status">
          The engine reported a problem: {lastError}
        </p>
      )}
    </div>
  );
}
