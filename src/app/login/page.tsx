"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { toast } from "sonner";
import { ShieldCheck, Database, Cpu, Link2, Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { APP_FULL_NAME, APP_NAME, UNIVERSITY_NAME } from "@/lib/constants";

export default function LoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("admin@mdu.ac.in");
  const [password, setPassword] = useState("Admin@12345");
  const [loading, setLoading] = useState(false);
  const [redirectTo, setRedirectTo] = useState("/dashboard");

  useEffect(() => {
    const param = new URLSearchParams(window.location.search).get("redirect");
    if (param && param.startsWith("/")) setRedirectTo(param);
  }, []);

  async function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    try {
      const res = await fetch("/api/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Sign in failed");
      toast.success("Welcome back");
      router.push(redirectTo);
      router.refresh();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Sign in failed");
      setLoading(false);
    }
  }

  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      {/* Brand panel */}
      <div className="relative hidden flex-col justify-between overflow-hidden bg-slate-950 p-10 text-slate-200 lg:flex">
        <div
          className="absolute inset-0 opacity-30"
          style={{
            backgroundImage:
              "radial-gradient(600px circle at 20% 10%, rgba(79,70,229,0.45), transparent 55%), radial-gradient(500px circle at 90% 90%, rgba(16,185,129,0.25), transparent 50%)",
          }}
        />
        <div className="relative flex items-center gap-2.5">
          <div className="flex size-9 items-center justify-center rounded-lg bg-indigo-500 text-white">
            <ShieldCheck className="size-5" />
          </div>
          <div className="leading-tight">
            <p className="font-heading text-lg font-semibold text-white">
              {APP_NAME}
            </p>
            <p className="text-xs text-slate-400">{UNIVERSITY_NAME}</p>
          </div>
        </div>

        <div className="relative space-y-6">
          <h1 className="font-heading text-3xl font-semibold leading-tight text-white">
            {APP_FULL_NAME}
          </h1>
          <p className="max-w-md text-sm text-slate-400">
            Manage the complete student lifecycle in a secure relational system
            while anchoring every degree certificate to a tamper-proof
            blockchain registry.
          </p>
          <ul className="space-y-3 text-sm">
            <li className="flex items-center gap-3">
              <Database className="size-4 text-indigo-400" />
              Full student records &amp; academic history
            </li>
            <li className="flex items-center gap-3">
              <Link2 className="size-4 text-indigo-400" />
              On-chain, publicly verifiable degree credentials
            </li>
            <li className="flex items-center gap-3">
              <Cpu className="size-4 text-indigo-400" />
              AI-driven student risk analytics
            </li>
          </ul>
        </div>

        <p className="relative text-xs text-slate-500">
          Hybrid Web2 / Web3 architecture · Polygon-compatible
        </p>
      </div>

      {/* Form panel */}
      <div className="flex items-center justify-center bg-background p-6">
        <div className="w-full max-w-sm space-y-8">
          <div className="space-y-2 lg:hidden">
            <div className="flex items-center gap-2">
              <div className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                <ShieldCheck className="size-4" />
              </div>
              <span className="font-heading text-lg font-semibold">
                {APP_NAME}
              </span>
            </div>
          </div>

          <div className="space-y-1.5">
            <h2 className="font-heading text-2xl font-semibold">
              Administrator sign in
            </h2>
            <p className="text-sm text-muted-foreground">
              Authorized university staff only.
            </p>
          </div>

          <form onSubmit={onSubmit} className="space-y-4">
            <div className="space-y-1.5">
              <Label htmlFor="email">Email</Label>
              <Input
                id="email"
                type="email"
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="password">Password</Label>
              <Input
                id="password"
                type="password"
                autoComplete="current-password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
              />
            </div>
            <Button type="submit" className="w-full" size="lg" disabled={loading}>
              {loading && <Loader2 className="size-4 animate-spin" />}
              {loading ? "Signing in…" : "Sign in"}
            </Button>
          </form>

          <div className="rounded-lg border border-dashed bg-muted/40 p-3 text-xs text-muted-foreground">
            <p className="font-medium text-foreground">Demo credentials</p>
            <p className="mt-1 font-mono">admin@mdu.ac.in · Admin@12345</p>
          </div>

          <p className="text-center text-xs text-muted-foreground">
            Need to verify a degree?{" "}
            <Link href="/verify" className="font-medium text-primary underline-offset-4 hover:underline">
              Public verification portal
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}
