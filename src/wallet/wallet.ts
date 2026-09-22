import { useCallback, useEffect, useMemo, useState } from "react";
import { CONFIG } from "../config";
import type { Eip1193Provider } from "./eip1193";

export interface WalletSnapshot { account?: string; chainId: string | null; disconnected: boolean }
export type WalletStatus = "unavailable" | "disconnected" | "connected" | "wrong-network" | "ready";

function accounts(value: unknown): string[] {
  return Array.isArray(value) ? value.filter((item): item is string => typeof item === "string" && /^0x[0-9a-fA-F]{40}$/.test(item)) : [];
}

export function isStudionet(chainId: string | null): boolean {
  return chainId?.toLowerCase() === CONFIG.chainIdHex.toLowerCase();
}

export function errorCode(error: unknown): number | undefined {
  if (typeof error !== "object" || error === null || !("code" in error)) return undefined;
  return typeof error.code === "number" ? error.code : undefined;
}

export async function connectProvider(provider: Eip1193Provider): Promise<WalletSnapshot> {
  const selected = await provider.request({ method: "eth_requestAccounts" });
  const chain = await provider.request({ method: "eth_chainId" });
  return { account: accounts(selected)[0], chainId: typeof chain === "string" ? chain : null, disconnected: false };
}

export async function switchToStudionet(provider: Eip1193Provider): Promise<void> {
  const request = { method: "wallet_switchEthereumChain", params: [{ chainId: CONFIG.chainIdHex }] };
  try { await provider.request(request); }
  catch (error) {
    if (errorCode(error) !== 4902) throw error;
    await provider.request({ method: "wallet_addEthereumChain", params: [CONFIG.walletNetwork] });
    await provider.request(request);
  }
}

export function observeProvider(
  provider: Eip1193Provider,
  update: (snapshot: WalletSnapshot) => void,
  failure: (error: unknown) => void,
): () => void {
  let snapshot: WalletSnapshot = { chainId: null, disconnected: false };
  const emit = (patch: Partial<WalletSnapshot>) => { snapshot = { ...snapshot, ...patch }; update(snapshot); };
  const accountListener = (...args: unknown[]) => emit({ account: accounts(args[0])[0], disconnected: false });
  const chainListener = (...args: unknown[]) => emit({ chainId: typeof args[0] === "string" ? args[0] : null, disconnected: false });
  const disconnectListener = () => emit({ account: undefined, chainId: null, disconnected: true });

  void Promise.all([provider.request({ method: "eth_accounts" }), provider.request({ method: "eth_chainId" })])
    .then(([selected, chain]) => emit({ account: accounts(selected)[0], chainId: typeof chain === "string" ? chain : null }))
    .catch(failure);
  provider.on?.("accountsChanged", accountListener);
  provider.on?.("chainChanged", chainListener);
  provider.on?.("disconnect", disconnectListener);
  return () => {
    provider.removeListener?.("accountsChanged", accountListener);
    provider.removeListener?.("chainChanged", chainListener);
    provider.removeListener?.("disconnect", disconnectListener);
  };
}

export function walletStatus(provider: Eip1193Provider | undefined, snapshot: WalletSnapshot): WalletStatus {
  if (!provider) return "unavailable";
  if (!snapshot.account || snapshot.disconnected) return "disconnected";
  if (!snapshot.chainId) return "connected";
  return isStudionet(snapshot.chainId) ? "ready" : "wrong-network";
}

export function useWallet() {
  const [provider, setProvider] = useState<Eip1193Provider>();
  const [snapshot, setSnapshot] = useState<WalletSnapshot>({ chainId: null, disconnected: false });
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string>();
  useEffect(() => {
    const injected = window.ethereum;
    setProvider(injected);
    if (!injected) return;
    return observeProvider(injected, setSnapshot, (cause) => setError(cause instanceof Error ? cause.message : String(cause)));
  }, []);
  const connect = useCallback(async () => {
    if (!provider) return;
    setBusy(true); setError(undefined);
    try { setSnapshot(await connectProvider(provider)); }
    catch (cause) { setError(cause instanceof Error ? cause.message : String(cause)); }
    finally { setBusy(false); }
  }, [provider]);
  const switchNetwork = useCallback(async () => {
    if (!provider) return;
    setBusy(true); setError(undefined);
    try {
      await switchToStudionet(provider);
      const chain = await provider.request({ method: "eth_chainId" });
      setSnapshot((current) => ({ ...current, chainId: typeof chain === "string" ? chain : null, disconnected: false }));
    } catch (cause) { setError(cause instanceof Error ? cause.message : String(cause)); }
    finally { setBusy(false); }
  }, [provider]);
  const status = useMemo(() => walletStatus(provider, snapshot), [provider, snapshot]);
  return { ...snapshot, provider, busy, error, status, connect, switchNetwork };
}
