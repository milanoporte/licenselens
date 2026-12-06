import { describe, expect, it, vi } from "vitest";
import type { Eip1193Provider } from "./eip1193";
import { connectProvider, isStudionet, observeProvider, switchToStudionet, walletStatus } from "./wallet";

function provider(request = vi.fn().mockResolvedValue([])) {
  const listeners = new Map<string, (...args: unknown[]) => void>();
  const value: Eip1193Provider = {
    request,
    on: vi.fn((event, listener) => listeners.set(event, listener)),
    removeListener: vi.fn((event, listener) => { if (listeners.get(event) === listener) listeners.delete(event); }),
  };
  return { value, listeners };
}

describe("direct EIP-1193 wallet behavior", () => {
  it("requests accounts only during explicit connection", async () => {
    const request = vi.fn().mockResolvedValueOnce(["0x1111111111111111111111111111111111111111"]).mockResolvedValueOnce("0xF22F");
    await expect(connectProvider({ request })).resolves.toMatchObject({ account: "0x1111111111111111111111111111111111111111", chainId: "0xF22F" });
    expect(request.mock.calls.map(([arg]) => arg.method)).toEqual(["eth_requestAccounts", "eth_chainId"]);
  });
  it("does not automatically request account permission", async () => {
    const request = vi.fn().mockImplementation(({ method }) => Promise.resolve(method === "eth_chainId" ? "0x1" : []));
    const observed = provider(request);
    const cleanup = observeProvider(observed.value, vi.fn(), vi.fn());
    await Promise.resolve(); await Promise.resolve();
    expect(request.mock.calls.map(([arg]) => arg.method)).toEqual(["eth_accounts", "eth_chainId"]);
    expect(request).not.toHaveBeenCalledWith(expect.objectContaining({ method: "eth_requestAccounts" })); cleanup();
  });
  it("detects Studionet and wrong networks case-insensitively", () => {
    expect(isStudionet("0xF22D")).toBe(true); expect(isStudionet("0xf22d")).toBe(true); expect(isStudionet("0xF22F")).toBe(false); expect(isStudionet("0x1")).toBe(false);
    expect(walletStatus({ request: vi.fn() }, { account: "0x1111111111111111111111111111111111111111", chainId: "0x1", disconnected: false })).toBe("wrong-network");
  });
  it("switches to an existing chain", async () => {
    const request = vi.fn().mockResolvedValue(undefined); await switchToStudionet({ request });
    expect(request).toHaveBeenCalledOnce(); expect(request.mock.calls[0][0]).toMatchObject({ method: "wallet_switchEthereumChain" });
  });
  it("adds unknown Studionet on 4902 then switches", async () => {
    const request = vi.fn().mockRejectedValueOnce({ code: 4902 }).mockResolvedValue(undefined); await switchToStudionet({ request });
    expect(request.mock.calls.map(([arg]) => arg.method)).toEqual(["wallet_switchEthereumChain", "wallet_addEthereumChain", "wallet_switchEthereumChain"]);
  });
  it("updates on account and chain events and handles disconnect", async () => {
    const observed = provider(vi.fn().mockResolvedValue([])); const updates: unknown[] = [];
    const cleanup = observeProvider(observed.value, (value) => updates.push(value), vi.fn()); await Promise.resolve(); await Promise.resolve();
    observed.listeners.get("accountsChanged")?.(["0x2222222222222222222222222222222222222222"]);
    observed.listeners.get("chainChanged")?.("0xF22F"); observed.listeners.get("disconnect")?.({ code: 4900 });
    expect(updates).toContainEqual({ account: "0x2222222222222222222222222222222222222222", chainId: "0xF22F", disconnected: false });
    expect(updates.at(-1)).toMatchObject({ account: undefined, chainId: null, disconnected: true }); cleanup();
  });
  it("subscribes once and cleans up every listener", () => {
    const observed = provider(); const cleanup = observeProvider(observed.value, vi.fn(), vi.fn());
    expect(observed.value.on).toHaveBeenCalledTimes(3); cleanup();
    expect(observed.value.removeListener).toHaveBeenCalledTimes(3); expect(observed.listeners.size).toBe(0);
  });
});
