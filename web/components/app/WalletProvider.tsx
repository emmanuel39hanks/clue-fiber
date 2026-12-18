"use client";

// The CKB wallet connection (CCC: JoyID, MetaMask, UniSat and others) and the signed-in session with the engine.
import { ccc } from "@ckb-ccc/connector-react";
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { clearSession, engine, EngineError, getSession, saveSession, type Me, type Session } from "@/lib/engine";

type SessionState = {
  /** The connected wallet's CKB address, or null. */
  address: string | null;
  signer: ccc.Signer | undefined;
  walletName: string | null;
  /** True when the engine session belongs to the connected address. */
  signedIn: boolean;
  me: Me | null;
  connect: () => void;
  disconnect: () => void;
  signIn: () => Promise<void>;
  signingIn: boolean;
  signInError: string | null;
  refreshMe: () => Promise<void>;
};

const SessionContext = createContext<SessionState | null>(null);

function SessionProvider({ children }: { children: ReactNode }) {
  const { open, disconnect: disconnectWallet, wallet } = ccc.useCcc();
  const signer = ccc.useSigner();
  const [address, setAddress] = useState<string | null>(null);
  const [session, setSession] = useState<Session | null>(null);
  const [me, setMe] = useState<Me | null>(null);
  const [signingIn, setSigningIn] = useState(false);
  const [signInError, setSignInError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    if (!signer) {
      queueMicrotask(() => !cancelled && setAddress(null));
      return () => {
        cancelled = true;
      };
    }
    signer
      .getRecommendedAddress()
      .then((a) => !cancelled && setAddress(a))
      .catch(() => !cancelled && setAddress(null));
    return () => {
      cancelled = true;
    };
  }, [signer]);

  // Pick up a saved session for this address.
  useEffect(() => {
    const saved = getSession();
    queueMicrotask(() => setSession(saved && address && saved.address === address ? saved : null));
  }, [address]);

  const refreshMe = useCallback(async () => {
    if (!session) {
      setMe(null);
      return;
    }
    try {
      setMe(await engine.me());
    } catch (e) {
      if (e instanceof EngineError && e.status === 401) setSession(null);
      setMe(null);
    }
  }, [session]);

  useEffect(() => {
    queueMicrotask(() => void refreshMe());
  }, [refreshMe]);

  const signIn = useCallback(async () => {
    if (!signer || !address) return;
    setSigningIn(true);
    setSignInError(null);
    try {
      const { message } = await engine.challenge(address);
      const sig = await signer.signMessage(message);
      const s = await engine.verify(address, message, { signature: sig.signature, identity: sig.identity, signType: String(sig.signType) });
      saveSession(s);
      setSession(s);
    } catch (e) {
      setSignInError(e instanceof Error ? e.message : String(e));
    } finally {
      setSigningIn(false);
    }
  }, [signer, address]);

  const disconnect = useCallback(() => {
    clearSession();
    setSession(null);
    setMe(null);
    disconnectWallet();
  }, [disconnectWallet]);

  const value = useMemo<SessionState>(
    () => ({
      address,
      signer,
      walletName: wallet?.name ?? null,
      signedIn: Boolean(session && address && session.address === address),
      me,
      connect: () => void open(),
      disconnect,
      signIn,
      signingIn,
      signInError,
      refreshMe,
    }),
    [address, signer, wallet, session, me, open, disconnect, signIn, signingIn, signInError, refreshMe],
  );

  return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
}

export function WalletProvider({ children }: { children: ReactNode }) {
  const client = useMemo(() => new ccc.ClientPublicTestnet(), []);
  return (
    <ccc.Provider defaultClient={client} name="Clue">
      <SessionProvider>{children}</SessionProvider>
    </ccc.Provider>
  );
}

export function useSession(): SessionState {
  const ctx = useContext(SessionContext);
  if (!ctx) throw new Error("useSession must be used inside <WalletProvider>");
  return ctx;
}
