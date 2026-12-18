"use client";

import { useEffect, useRef, useState } from "react";

type Owner = { name: string; share: number; color: string; y: number };

const OWNERS: Owner[] = [
  { name: "Ama", share: 50, color: "#6E98FB", y: 44 },
  { name: "Tomas", share: 30, color: "#A9C1FD", y: 130 },
  { name: "Lin", share: 20, color: "#FFFFFF", y: 216 },
];

const SALES = [12.0, 4.5, 7.25, 18.4, 3.8, 9.6];

const SOURCE = { x: 62, y: 130 };
const TARGET_X = 252;

function pathTo(y: number) {
  return `M ${SOURCE.x} ${SOURCE.y} C ${SOURCE.x + 90} ${SOURCE.y}, ${TARGET_X - 90} ${y}, ${TARGET_X} ${y}`;
}

function cut(amount: number, share: number) {
  return Math.round(amount * share) / 100;
}

const amount = (n: number) => n.toLocaleString("en", { maximumFractionDigits: 2 });
const money = (n: number) => `${amount(n)} CKB`;

type Phase = "incoming" | "splitting" | "landed";

export default function SplitDemo() {
  const [round, setRound] = useState(0);
  const [phase, setPhase] = useState<Phase>("landed");
  const [totals, setTotals] = useState<number[]>(() =>
    OWNERS.map((o) => cut(SALES[0], o.share)),
  );
  const [reduced, setReduced] = useState(false);
  const motionRefs = useRef<(SVGAnimationElement | null)[]>([]);

  const sale = SALES[round % SALES.length];

  useEffect(() => {
    const query = window.matchMedia("(prefers-reduced-motion: reduce)");
    const update = () => setReduced(query.matches);
    update();
    query.addEventListener("change", update);
    return () => query.removeEventListener("change", update);
  }, []);

  useEffect(() => {
    if (reduced) return;
    let timer: ReturnType<typeof setTimeout>;
    if (phase === "landed") {
      timer = setTimeout(() => {
        setRound((r) => r + 1);
        setPhase("incoming");
      }, 2200);
    } else if (phase === "incoming") {
      timer = setTimeout(() => setPhase("splitting"), 900);
    } else {
      motionRefs.current.forEach((m) => m?.beginElement());
      timer = setTimeout(() => {
        setTotals((t) => t.map((v, i) => v + cut(sale, OWNERS[i].share)));
        setPhase("landed");
      }, 950);
    }
    return () => clearTimeout(timer);
  }, [phase, reduced, sale]);

  const salesCount = round + 1;

  return (
    <div className="relative w-full rounded-[20px] border border-white/10 bg-white/[0.04] p-5 backdrop-blur-[12px] md:p-6">
      <div className="flex items-center justify-between text-sm text-white/60">
        <span>Corner café, 3 owners</span>
        <span>{salesCount} {salesCount === 1 ? "sale" : "sales"} today</span>
      </div>

      <svg
        viewBox="0 0 360 260"
        className="mt-3 block h-auto w-full"
        aria-hidden="true"
      >
        {OWNERS.map((o) => (
          <path
            key={o.name}
            d={pathTo(o.y)}
            fill="none"
            stroke="rgba(255,255,255,0.14)"
            strokeWidth="1.5"
          />
        ))}

        {/* incoming payment */}
        <circle cx={SOURCE.x} cy={SOURCE.y} r="30" fill="#0B3085" />
        {phase === "incoming" && !reduced && (
          <circle
            className="clue-pulse"
            cx={SOURCE.x}
            cy={SOURCE.y}
            r="30"
            fill="none"
            stroke="#6E98FB"
            strokeWidth="2"
          />
        )}
        <text
          x={SOURCE.x}
          y={SOURCE.y - 3}
          textAnchor="middle"
          fill="#fff"
          fontSize="13"
          fontWeight="600"
          style={{ fontFamily: "var(--font-bricolage)" }}
        >
          {amount(sale)}
        </text>
        <text
          x={SOURCE.x}
          y={SOURCE.y + 13}
          textAnchor="middle"
          fill="rgba(255,255,255,0.6)"
          fontSize="9"
        >
          CKB sale
        </text>

        {/* travelling shares */}
        {OWNERS.map((o, i) => (
          <circle
            key={o.name}
            r="5"
            fill={o.color}
            opacity={phase === "splitting" ? 1 : 0}
          >
            <animateMotion
              ref={(el) => {
                motionRefs.current[i] = el as SVGAnimationElement | null;
              }}
              begin="indefinite"
              dur="0.9s"
              fill="freeze"
              path={pathTo(o.y)}
            />
          </circle>
        ))}

        {/* owners */}
        {OWNERS.map((o, i) => (
          <g key={o.name}>
            <rect
              x={TARGET_X}
              y={o.y - 30}
              width="100"
              height="60"
              rx="12"
              fill="rgba(255,255,255,0.06)"
              stroke="rgba(255,255,255,0.12)"
            />
            <circle cx={TARGET_X + 14} cy={o.y - 14} r="4" fill={o.color} />
            <text x={TARGET_X + 24} y={o.y - 10} fill="#fff" fontSize="11" fontWeight="500">
              {o.name}
            </text>
            <text
              x={TARGET_X + 90}
              y={o.y - 10}
              textAnchor="end"
              fill="rgba(255,255,255,0.55)"
              fontSize="10"
            >
              {o.share}%
            </text>
            <text
              x={TARGET_X + 12}
              y={o.y + 16}
              fill="#fff"
              fontSize="15"
              fontWeight="600"
              style={{ fontFamily: "var(--font-bricolage)" }}
            >
              {money(totals[i])}
            </text>
            {phase === "landed" && round > 0 && !reduced && (
              <text
                key={`${round}-${o.name}`}
                className="clue-rise"
                x={TARGET_X + 90}
                y={o.y + 16}
                textAnchor="end"
                fill={o.color}
                fontSize="10"
                fontWeight="600"
              >
                +{money(cut(sale, o.share))}
              </text>
            )}
          </g>
        ))}
      </svg>

      <p className="sr-only" aria-live="polite">
        {phase === "landed"
          ? `Sale of ${money(sale)} split: ${OWNERS.map(
              (o) => `${o.name} ${money(cut(sale, o.share))}`,
            ).join(", ")}.`
          : ""}
      </p>

      <p className="mt-3 text-xs leading-5 text-white/50">
        Illustration with testnet CKB amounts. Each share travels as its own
        Fiber payment.
      </p>
    </div>
  );
}
