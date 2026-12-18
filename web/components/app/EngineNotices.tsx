"use client";

import type { EngineState } from "@/lib/engine";

function Banner({ title, body }: { title: string; body: string }) {
  return (
    <div className="flex items-start gap-3 rounded-[16px] border border-amber-200 bg-amber-50 p-4 md:p-5" role="status">
      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-amber-100 text-sm font-bold text-amber-700" aria-hidden="true">
        !
      </span>
      <div className="min-w-0">
        <p className="text-sm font-medium text-black">{title}</p>
        <p className="mt-0.5 break-words text-xs text-black/50">{body}</p>
      </div>
    </div>
  );
}

/** Problems the engine reports: a failed poll of the Fiber node, or a split it couldn't read from CKB. */
export function EngineNotices({ state }: { state: EngineState }) {
  const { lastError, tableError } = state.engine;
  if (!lastError && !tableError) return null;
  return (
    <div className="flex flex-col gap-3">
      {tableError &&
        (state.table ? (
          <Banner title="The split on CKB couldn't be refreshed" body={`Payments keep using version ${state.table.version} until it can be read again. ${tableError}`} />
        ) : (
          <Banner title="Payments can start once the split is confirmed on CKB" body={`The engine needs the ownership record on CKB to know who gets what. ${tableError}`} />
        ))}
      {lastError && <Banner title="The payment node reported a problem" body={lastError} />}
    </div>
  );
}
