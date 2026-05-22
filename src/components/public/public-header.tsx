import Link from "next/link";
import { ShieldCheck } from "lucide-react";
import { cn } from "@/lib/utils";
import { buttonVariants } from "@/components/ui/button";
import { APP_NAME, UNIVERSITY_NAME } from "@/lib/constants";

export function PublicHeader({
  active,
}: {
  active?: "verify" | "transparency";
}) {
  return (
    <header className="border-b bg-background">
      <div className="mx-auto flex max-w-5xl items-center justify-between px-6 py-3">
        <Link href="/" className="flex items-center gap-2.5">
          <div className="flex size-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
            <ShieldCheck className="size-4" />
          </div>
          <div className="leading-tight">
            <p className="font-heading text-sm font-semibold">{APP_NAME}</p>
            <p className="text-[11px] text-muted-foreground">
              {UNIVERSITY_NAME}
            </p>
          </div>
        </Link>
        <nav className="flex items-center gap-1">
          <Link
            href="/verify"
            className={cn(
              "rounded-lg px-3 py-1.5 text-sm font-medium",
              active === "verify"
                ? "text-foreground"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            Verify
          </Link>
          <Link
            href="/transparency"
            className={cn(
              "rounded-lg px-3 py-1.5 text-sm font-medium",
              active === "transparency"
                ? "text-foreground"
                : "text-muted-foreground hover:text-foreground",
            )}
          >
            Transparency
          </Link>
          <Link href="/login" className={cn(buttonVariants({ size: "sm" }))}>
            Admin Login
          </Link>
        </nav>
      </div>
    </header>
  );
}
