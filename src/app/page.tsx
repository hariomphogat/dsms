import Link from "next/link";
import {
  ShieldCheck,
  ArrowRight,
  Database,
  Link2,
  Cpu,
  FileCheck2,
  Eye,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { buttonVariants } from "@/components/ui/button";
import {
  APP_FULL_NAME,
  APP_NAME,
  COPYRIGHT_HOLDER,
  UNIVERSITY_NAME,
} from "@/lib/constants";

export default function HomePage() {
  return (
    <main className="flex min-h-screen flex-col bg-slate-950 text-slate-200">
      {/* Nav */}
      <header className="mx-auto flex w-full max-w-6xl items-center justify-between px-6 py-5">
        <div className="flex items-center gap-2.5">
          <div className="flex size-8 items-center justify-center rounded-lg bg-indigo-500 text-white">
            <ShieldCheck className="size-5" />
          </div>
          <div className="leading-tight">
            <p className="font-heading font-semibold text-white">{APP_NAME}</p>
            <p className="text-[11px] text-slate-400">{UNIVERSITY_NAME}</p>
          </div>
        </div>
        <nav className="flex items-center gap-2">
          <Link
            href="/verify"
            className="rounded-lg px-3 py-1.5 text-sm text-slate-300 hover:text-white"
          >
            Verify
          </Link>
          <Link
            href="/transparency"
            className="rounded-lg px-3 py-1.5 text-sm text-slate-300 hover:text-white"
          >
            Transparency
          </Link>
          <Link
            href="/login"
            className={cn(
              buttonVariants({ size: "sm" }),
              "bg-indigo-500 text-white hover:bg-indigo-400",
            )}
          >
            Admin Login
          </Link>
        </nav>
      </header>

      {/* Hero */}
      <section className="relative overflow-hidden">
        <div
          className="absolute inset-0 opacity-40"
          style={{
            backgroundImage:
              "radial-gradient(700px circle at 25% 0%, rgba(79,70,229,0.5), transparent 55%), radial-gradient(600px circle at 85% 30%, rgba(16,185,129,0.22), transparent 50%)",
          }}
        />
        <div className="relative mx-auto max-w-3xl px-6 py-24 text-center">
          <span className="inline-flex items-center gap-1.5 rounded-full border border-slate-700 bg-slate-900/60 px-3 py-1 text-xs text-slate-300">
            <Link2 className="size-3.5 text-indigo-400" />
            Hybrid Web2 / Web3 architecture
          </span>
          <h1 className="mt-6 font-heading text-4xl font-semibold leading-tight text-white sm:text-5xl">
            {APP_FULL_NAME}
          </h1>
          <p className="mx-auto mt-5 max-w-xl text-base text-slate-400">
            A complete student lifecycle management system that anchors every
            degree certificate to an immutable blockchain registry — making
            credentials instantly and publicly verifiable.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <Link
              href="/verify"
              className={cn(
                buttonVariants({ size: "lg" }),
                "gap-1.5 bg-white text-slate-950 hover:bg-slate-200",
              )}
            >
              <FileCheck2 className="size-4" />
              Verify a Degree
            </Link>
            <Link
              href="/login"
              className={cn(
                buttonVariants({ variant: "outline", size: "lg" }),
                "gap-1.5 border-slate-700 bg-transparent text-white hover:bg-slate-800",
              )}
            >
              University Portal
              <ArrowRight className="size-4" />
            </Link>
          </div>
        </div>
      </section>

      {/* Features */}
      <section className="mx-auto grid max-w-5xl gap-4 px-6 pb-16 sm:grid-cols-3">
        <Feature
          icon={Database}
          title="Legacy Records System"
          text="Admissions, attendance, assignments and project grades tracked in a structured relational database."
        />
        <Feature
          icon={Cpu}
          title="AI Risk Analytics"
          text="A logistic-regression model flags students at risk of dropping out, with an explainable score breakdown."
        />
        <Feature
          icon={Eye}
          title="Public Verification"
          text="Anyone can confirm a degree's authenticity on-chain — tampering of even one byte is detected instantly."
        />
      </section>

      {/* How it works */}
      <section className="mx-auto max-w-4xl px-6 pb-24">
        <div className="rounded-2xl border border-slate-800 bg-slate-900/50 p-8">
          <h2 className="text-center font-heading text-xl font-semibold text-white">
            How credential verification works
          </h2>
          <div className="mt-8 grid gap-6 sm:grid-cols-3">
            <Step
              n={1}
              title="Issue"
              text="The university generates a degree PDF and records its SHA-256 hash on the blockchain."
            />
            <Step
              n={2}
              title="Share"
              text="The graduate shares the degree PDF with an employer or agency."
            />
            <Step
              n={3}
              title="Verify"
              text="The verifier uploads the file; its hash is checked against the chain in seconds."
            />
          </div>
        </div>
      </section>

      <footer className="border-t border-slate-800 px-6 py-6 text-center text-xs text-slate-500">
        © {new Date().getFullYear()} {COPYRIGHT_HOLDER} · {APP_NAME} ·{" "}
        {UNIVERSITY_NAME}
      </footer>
    </main>
  );
}

function Feature({
  icon: Icon,
  title,
  text,
}: {
  icon: typeof Database;
  title: string;
  text: string;
}) {
  return (
    <div className="rounded-xl border border-slate-800 bg-slate-900/50 p-5">
      <div className="flex size-9 items-center justify-center rounded-lg bg-indigo-500/15 text-indigo-400">
        <Icon className="size-5" />
      </div>
      <h3 className="mt-3 font-heading text-sm font-semibold text-white">
        {title}
      </h3>
      <p className="mt-1.5 text-sm text-slate-400">{text}</p>
    </div>
  );
}

function Step({ n, title, text }: { n: number; title: string; text: string }) {
  return (
    <div className="text-center">
      <div className="mx-auto flex size-9 items-center justify-center rounded-full bg-indigo-500 font-heading text-sm font-semibold text-white">
        {n}
      </div>
      <h3 className="mt-3 font-heading text-sm font-semibold text-white">
        {title}
      </h3>
      <p className="mt-1 text-sm text-slate-400">{text}</p>
    </div>
  );
}
