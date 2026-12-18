"use client";

import QRCode from "qrcode";
import { useEffect, useState } from "react";

export function InvoiceQR({ invoice }: { invoice: string }) {
  const [svg, setSvg] = useState<string | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    let cancelled = false;
    QRCode.toString(invoice.toUpperCase(), { type: "svg", errorCorrectionLevel: "M", margin: 1 })
      .then((s) => !cancelled && setSvg(s))
      .catch(() => !cancelled && setSvg(null));
    return () => {
      cancelled = true;
    };
  }, [invoice]);

  const copy = async () => {
    await navigator.clipboard.writeText(invoice);
    setCopied(true);
    setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div className="flex flex-col items-center gap-3">
      <div
        className="aspect-square w-full max-w-[240px] rounded-[16px] border border-black/10 bg-white p-3 [&_svg]:h-full [&_svg]:w-full"
        role="img"
        aria-label="QR code of the payment request"
        // The SVG comes from the qrcode library, built from the invoice string only.
        dangerouslySetInnerHTML={svg ? { __html: svg } : undefined}
      />
      <div className="flex w-full max-w-[320px] items-center gap-2 rounded-[10px] bg-black/[0.04] p-1.5 pl-3">
        <code className="min-w-0 flex-1 truncate text-xs text-black/60" title={invoice}>
          {invoice}
        </code>
        <button
          type="button"
          onClick={() => void copy()}
          className="shrink-0 rounded-[8px] bg-white px-3 py-1.5 text-xs font-medium shadow-[0_0_0_1px_rgba(0,0,0,0.08)] hover:bg-black/[0.02]"
        >
          {copied ? "Copied" : "Copy request"}
        </button>
      </div>
    </div>
  );
}
