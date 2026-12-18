"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { OwnersEditor, newRow, toRegistryOwners, validateRows, type OwnerRow } from "@/components/app/OwnersEditor";
import { Card, PageHeader, buttonClass, inputClass } from "@/components/app/ui";
import { useSession } from "@/components/app/WalletProvider";
import { engine, explorerTx, FAUCET_URL, percent } from "@/lib/engine";
import { truncate } from "@/lib/format";
import { createRegistry, isCapacityError } from "@/lib/registry";

const STEPS = ["Business", "Owners", "Publish"];

function StepIndicator({ step }: { step: number }) {
  return (
    <ol className="flex items-center gap-2 md:gap-3" aria-label="Setup steps">
      {STEPS.map((label, i) => (
        <li key={label} className="flex items-center gap-2 md:gap-3">
          <span
            className={`flex h-8 w-8 items-center justify-center rounded-full text-xs font-semibold ${i < step ? "bg-emerald-500 text-white" : i === step ? "bg-black text-white" : "bg-black/5 text-black/40"}`}
            aria-current={i === step ? "step" : undefined}
          >
            {i < step ? "✓" : i + 1}
          </span>
          <span className={`text-sm ${i === step ? "font-medium text-black" : "text-black/40"}`}>{label}</span>
          {i < STEPS.length - 1 && <span className="h-px w-6 bg-black/10 md:w-12" aria-hidden="true" />}
        </li>
      ))}
    </ol>
  );
}

type Publishing = { stage: "idle" } | { stage: "working"; note: string } | { stage: "waiting"; id: string; txHash: string } | { stage: "error"; text: string; faucet?: boolean };

export default function NewBusinessPage() {
  const router = useRouter();
  const { address, signedIn, signer, connect, signIn, signingIn, refreshMe } = useSession();
  const [step, setStep] = useState(0);
  const [name, setName] = useState("");
  const [rows, setRows] = useState<OwnerRow[]>([]);
  const [pub, setPub] = useState<Publishing>({ stage: "idle" });
  const { errors, total } = validateRows(rows);

  // Start with the admin as the first owner.
  useEffect(() => {
    if (address && rows.length === 0) queueMicrotask(() => setRows([newRow({ address, percent: "100" })]));
  }, [address, rows.length]);

  // Wait for CKB to confirm the registry, then open the dashboard.
  useEffect(() => {
    if (pub.stage !== "waiting") return;
    const t = setInterval(async () => {
      try {
        const b = await engine.business(pub.id);
        if (b.status === "active") {
          clearInterval(t);
          await refreshMe();
          router.push(`/app/b/${encodeURIComponent(pub.id)}`);
        }
      } catch {
        // keep polling
      }
    }, 4000);
    return () => clearInterval(t);
  }, [pub, refreshMe, router]);

  const publish = async () => {
    if (!signer) return;
    setPub({ stage: "working", note: "Creating the business…" });
    try {
      const { id } = await engine.createBusiness(name.trim());
      setPub({ stage: "working", note: "Confirm the transaction in your wallet…" });
      const { typeArgs, txHash } = await createRegistry(signer, id, toRegistryOwners(rows));
      await engine.registerRegistry(id, typeArgs, txHash);
      setPub({ stage: "waiting", id, txHash });
    } catch (e) {
      setPub(
        isCapacityError(e)
          ? { stage: "error", text: "Your wallet needs testnet CKB to create the split record (about 200 CKB, which stays in the record).", faucet: true }
          : { stage: "error", text: e instanceof Error ? e.message : String(e) },
      );
    }
  };

  if (!address || !signedIn) {
    return (
      <div className="mx-auto max-w-[640px] py-6 md:py-12">
        <Card>
          <div className="flex flex-col items-start gap-4">
            <h1 className="font-display text-2xl font-bold text-black">{address ? "Sign in to continue" : "Connect your wallet to continue"}</h1>
            <p className="text-sm text-black/50">The wallet that sets up a business becomes its admin. It signs the split on CKB and is the only one that can change it.</p>
            {address ? (
              <button type="button" onClick={() => void signIn()} disabled={signingIn} className={buttonClass.primary}>
                {signingIn ? "Check your wallet…" : "Sign message"}
              </button>
            ) : (
              <button type="button" onClick={connect} className={buttonClass.primary}>
                Connect wallet
              </button>
            )}
          </div>
        </Card>
      </div>
    );
  }

  return (
    <div className="flex flex-col gap-6 md:gap-8">
      <PageHeader title="New business" sub="Set up the business, its owners and their shares, then record the split on CKB." />
      <StepIndicator step={step} />

      {step === 0 && (
        <Card title="Name your business">
          <label className="flex max-w-[460px] flex-col gap-1.5 text-xs font-medium text-black/60">
            Business name
            <input autoFocus value={name} onChange={(e) => setName(e.target.value)} maxLength={60} placeholder="Northside Bakery" className={inputClass} />
          </label>
          <p className="mt-2 text-xs text-black/40">
            You&apos;ll be the admin, signing from <span className="font-mono">{truncate(address, 10, 6)}</span>.
          </p>
          <div className="mt-6 flex justify-end">
            <button type="button" onClick={() => setStep(1)} disabled={name.trim().length < 2} className={buttonClass.primary}>
              Continue
            </button>
          </div>
        </Card>
      )}

      {step === 1 && (
        <Card title="Owners and shares" sub="Each owner is paid their share of every sale. Shares must add up to 100%.">
          <OwnersEditor rows={rows} onChange={setRows} />
          {errors.length > 0 && rows.length > 0 && (
            <ul className="mt-4 list-disc pl-5 text-xs text-red-500" aria-live="polite">
              {errors.map((e) => (
                <li key={e}>{e}</li>
              ))}
            </ul>
          )}
          <div className="mt-6 flex justify-between">
            <button type="button" onClick={() => setStep(0)} className={buttonClass.secondary}>
              Back
            </button>
            <button type="button" onClick={() => setStep(2)} disabled={errors.length > 0 || total !== 10_000} className={buttonClass.primary}>
              Review
            </button>
          </div>
        </Card>
      )}

      {step === 2 && (
        <Card title="Review and publish" sub="Publishing creates the split record on CKB testnet, signed by your wallet.">
          <div className="rounded-[16px] border border-black/10">
            <div className="flex items-center justify-between border-b border-black/10 px-4 py-3">
              <p className="text-sm font-semibold text-black">{name}</p>
              <p className="text-xs text-black/40">Version 1</p>
            </div>
            {toRegistryOwners(rows).map((o) => (
              <div key={o.id} className="flex items-center gap-3 border-b border-black/10 px-4 py-3 last:border-0">
                <p className="min-w-0 flex-1 truncate text-sm text-black">{o.name}</p>
                <p className="hidden font-mono text-xs text-black/40 sm:block">{truncate(o.address ?? "", 10, 6)}</p>
                <p className="w-16 text-right text-sm font-semibold text-black tabular-nums">{percent(o.bps)}</p>
              </div>
            ))}
          </div>
          <p className="mt-4 text-xs text-black/50">
            The record holds about 200 testnet CKB (returned if it&apos;s ever removed) plus a tiny network fee. Need testnet CKB?{" "}
            <a href={FAUCET_URL} target="_blank" rel="noreferrer" className="font-medium text-accent hover:underline">
              Use the faucet
            </a>
            .
          </p>

          {pub.stage === "waiting" ? (
            <div className="mt-6 flex items-center gap-3 rounded-[16px] border border-accent/20 bg-accent/[0.06] p-4" role="status">
              <span className="h-2.5 w-2.5 shrink-0 animate-pulse rounded-full bg-accent" aria-hidden="true" />
              <p className="text-sm text-black">
                Waiting for CKB to confirm…{" "}
                <a href={explorerTx(pub.txHash)} target="_blank" rel="noreferrer" className="font-medium text-accent hover:underline">
                  View transaction
                </a>
                . Your dashboard opens when it&apos;s confirmed, usually within a minute.
              </p>
            </div>
          ) : (
            <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
              <button type="button" onClick={() => setStep(1)} disabled={pub.stage === "working"} className={buttonClass.secondary}>
                Back
              </button>
              <button type="button" onClick={() => void publish()} disabled={pub.stage === "working" || !signer} className={buttonClass.primary}>
                {pub.stage === "working" ? pub.note : "Publish to CKB"}
              </button>
            </div>
          )}
          {pub.stage === "error" && (
            <p className="mt-4 text-sm text-red-500" role="alert">
              {pub.text}{" "}
              {pub.faucet && (
                <a href={FAUCET_URL} target="_blank" rel="noreferrer" className="font-medium underline">
                  Get testnet CKB
                </a>
              )}
            </p>
          )}
        </Card>
      )}

      <p className="text-xs text-black/40">
        Just looking?{" "}
        <Link href="/app/b/demo" className="font-medium text-accent hover:underline">
          Open the demo business
        </Link>
        .
      </p>
    </div>
  );
}
