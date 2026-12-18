import type { SaleStatus, ShareStatus } from "@/lib/engine";

type Tone = "wait" | "move" | "done" | "bad" | "muted";

const shareLabels: Record<ShareStatus, [string, Tone]> = {
  pending: ["Queued", "wait"],
  sending: ["Sending", "move"],
  inflight: ["On the way", "move"],
  success: ["Paid", "done"],
  failed: ["Failed", "bad"],
  unknown: ["Needs a check", "bad"],
};

const saleLabels: Record<SaleStatus, [string, Tone]> = {
  open: ["Waiting for payment", "wait"],
  paid: ["Paid", "done"],
  expired: ["Expired", "muted"],
  cancelled: ["Cancelled", "muted"],
};

const toneClass: Record<Tone, string> = {
  wait: "bg-black/[0.05] text-black/70",
  move: "bg-accent/15 text-navy",
  done: "bg-[#e6f4ea] text-[#1d6b34]",
  bad: "bg-[#fdecea] text-[#a1271b]",
  muted: "bg-black/[0.04] text-black/45",
};

function Chip({ label, tone }: { label: string; tone: Tone }) {
  return (
    <span className={`inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-medium ${toneClass[tone]}`}>
      {tone === "move" && <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-accent" aria-hidden="true" />}
      {label}
    </span>
  );
}

export function ShareChip({ status }: { status: ShareStatus }) {
  const [label, tone] = shareLabels[status];
  return <Chip label={label} tone={tone} />;
}

export function SaleChip({ status }: { status: SaleStatus }) {
  const [label, tone] = saleLabels[status];
  return <Chip label={label} tone={tone} />;
}
