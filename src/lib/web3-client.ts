// Client-side MetaMask (EIP-1193) wallet integration.

type Eip1193Provider = {
  request: (args: { method: string; params?: unknown[] }) => Promise<unknown>;
  on?: (event: string, handler: (...args: unknown[]) => void) => void;
  removeListener?: (
    event: string,
    handler: (...args: unknown[]) => void,
  ) => void;
};

declare global {
  interface Window {
    ethereum?: Eip1193Provider;
  }
}

export function isMetaMaskAvailable(): boolean {
  return typeof window !== "undefined" && Boolean(window.ethereum);
}

/** Prompts the user to connect a wallet; returns the selected account. */
export async function connectWallet(): Promise<{
  address: string;
  chainId: string;
}> {
  if (!isMetaMaskAvailable()) {
    throw new Error("MetaMask (or a compatible Web3 wallet) is not installed");
  }
  const ethereum = window.ethereum!;
  const accounts = (await ethereum.request({
    method: "eth_requestAccounts",
  })) as string[];
  if (!accounts || accounts.length === 0) {
    throw new Error("No wallet account was selected");
  }
  const chainId = (await ethereum.request({
    method: "eth_chainId",
  })) as string;
  return { address: accounts[0], chainId };
}

/** Returns an already-authorized account without prompting, if any. */
export async function getConnectedWallet(): Promise<string | null> {
  if (!isMetaMaskAvailable()) return null;
  try {
    const accounts = (await window.ethereum!.request({
      method: "eth_accounts",
    })) as string[];
    return accounts?.[0] ?? null;
  } catch {
    return null;
  }
}
