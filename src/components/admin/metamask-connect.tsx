"use client";

import { useEffect, useState } from "react";
import { Wallet, Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  connectWallet,
  getConnectedWallet,
} from "@/lib/web3-client";
import { shortHash } from "@/lib/format";

export function MetaMaskConnect() {
  const [address, setAddress] = useState<string | null>(null);
  const [connecting, setConnecting] = useState(false);

  useEffect(() => {
    let mounted = true;
    getConnectedWallet().then((a) => {
      if (mounted) setAddress(a);
    });

    const eth = typeof window !== "undefined" ? window.ethereum : undefined;
    const onAccountsChanged = (...args: unknown[]) => {
      const accounts = args[0] as string[] | undefined;
      setAddress(accounts && accounts.length > 0 ? accounts[0] : null);
    };
    eth?.on?.("accountsChanged", onAccountsChanged);

    return () => {
      mounted = false;
      eth?.removeListener?.("accountsChanged", onAccountsChanged);
    };
  }, []);

  async function onConnect() {
    setConnecting(true);
    try {
      const { address: connected } = await connectWallet();
      setAddress(connected);
      await fetch("/api/auth/wallet", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ walletAddress: connected }),
      }).catch(() => {});
      toast.success("Wallet connected");
    } catch (e) {
      toast.error(e instanceof Error ? e.message : "Could not connect wallet");
    } finally {
      setConnecting(false);
    }
  }

  if (address) {
    return (
      <div
        className="flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-2.5 py-1.5 text-xs font-medium text-emerald-700"
        title={address}
      >
        <Wallet className="size-3.5" />
        <span className="font-mono">{shortHash(address, 6, 4)}</span>
      </div>
    );
  }

  return (
    <Button
      variant="outline"
      size="sm"
      onClick={onConnect}
      disabled={connecting}
    >
      {connecting ? (
        <Loader2 className="size-4 animate-spin" />
      ) : (
        <Wallet className="size-4" />
      )}
      Connect Wallet
    </Button>
  );
}
