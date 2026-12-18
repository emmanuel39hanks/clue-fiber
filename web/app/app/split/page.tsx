"use client";

import { Loading, PageTitle, Panel } from "@/components/app/AppShell";
import { CurrentSplit } from "@/components/app/CurrentSplit";
import { useEngine } from "@/components/app/EngineProvider";
import { EngineNotices } from "@/components/app/EngineNotices";
import { SplitEditor } from "@/components/app/SplitEditor";
import { SplitHistory } from "@/components/app/SplitHistory";

export default function SplitPage() {
  const { state, loading } = useEngine();

  return (
    <>
      <PageTitle
        title="Who owns what"
        sub="The split is a record on CKB that every owner can check. Change it here, and the next sale follows the new shares. Past sales keep the split they were paid under."
      />
      {loading && !state ? (
        <Loading label="Connecting to the engine" />
      ) : state ? (
        <div className="flex flex-col gap-5">
        <EngineNotices state={state} />
        <div className="grid gap-5 lg:grid-cols-[1fr_1fr]">
          <div className="flex flex-col gap-5">
            <Panel title="Current split">
              <CurrentSplit state={state} />
            </Panel>
            <Panel title="History">
              <SplitHistory history={state.tableHistory} />
            </Panel>
          </div>
          <Panel title="Change the split">
            {state.table ? (
              <SplitEditor key={state.table.version} owners={state.table.owners} takenIds={state.tableHistory.flatMap((t) => t.owners.map((o) => o.id))} />
            ) : (
              <p className="text-sm text-black/50">The editor opens once the first split has been published on CKB.</p>
            )}
          </Panel>
        </div>
        </div>
      ) : null}
    </>
  );
}
