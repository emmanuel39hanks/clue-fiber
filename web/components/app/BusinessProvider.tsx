"use client";

// One live connection per business, shared by every page of that business.
import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from "react";
import { DEMO_BUSINESS_ID, engine, type Business } from "@/lib/engine";
import { useEngineState, type LiveState } from "@/lib/useEngineState";
import { useSession } from "./WalletProvider";

export type BusinessContext = LiveState & {
  businessId: string;
  business: Business | null;
  isDemo: boolean;
  /** The connected, signed-in wallet is this business's admin. */
  isAdmin: boolean;
  /** Can take payments here: the admin, or anyone on the public demo. */
  canSell: boolean;
  refreshBusiness: () => Promise<void>;
};

const Ctx = createContext<BusinessContext | null>(null);

export function BusinessProvider({ businessId, children }: { businessId: string; children: ReactNode }) {
  const live = useEngineState(businessId);
  const { address, signedIn } = useSession();
  const [business, setBusiness] = useState<Business | null>(null);

  const refreshBusiness = useCallback(async () => {
    try {
      setBusiness(await engine.business(businessId));
    } catch {
      setBusiness(null);
    }
  }, [businessId]);

  // Refetch the business record when its table version changes (a new split may have been registered).
  const version = live.state?.table?.version;
  useEffect(() => {
    queueMicrotask(() => void refreshBusiness());
  }, [refreshBusiness, version]);

  const isDemo = businessId === DEMO_BUSINESS_ID;
  const isAdmin = Boolean(signedIn && address && business?.adminAddress === address);
  const value: BusinessContext = { ...live, businessId, business, isDemo, isAdmin, canSell: isDemo || isAdmin, refreshBusiness };
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useBusiness(): BusinessContext {
  const ctx = useContext(Ctx);
  if (!ctx) throw new Error("useBusiness must be used inside a business page");
  return ctx;
}

/** The current business, or null on pages outside one (overview, onboarding). */
export function useBusinessOptional(): BusinessContext | null {
  return useContext(Ctx);
}
