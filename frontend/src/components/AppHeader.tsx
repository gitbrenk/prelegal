"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useAuth } from "./auth/AuthProvider";
import { Button, buttonClass } from "./ui/Button";
import { Logo } from "./ui/Logo";

export function AppHeader() {
  const auth = useAuth();
  const router = useRouter();
  const [signingOut, setSigningOut] = useState(false);

  async function handleSignOut() {
    setSigningOut(true);
    await auth.signOut();
    router.replace("/login/");
  }

  return (
    <header className="sticky top-0 z-10 border-b border-slate-200 bg-white/90 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-4 px-4 sm:px-8">
        <Link href="/" className="rounded-md focus-visible:outline-2 focus-visible:outline-indigo-600">
          <Logo />
        </Link>
        <nav aria-label="Account" className="flex items-center gap-2 sm:gap-4">
          <Link href="/" className={buttonClass("ghost", "sm")}>
            My documents
          </Link>
          <Link href="/draft/" className={`${buttonClass("primary", "sm")} hidden sm:inline-flex`}>
            New document
          </Link>
          {auth.user && (
            <span className="hidden max-w-48 truncate text-sm text-slate-500 md:inline" title={auth.user.email}>
              {auth.user.email}
            </span>
          )}
          <Button variant="secondary" size="sm" loading={signingOut} onClick={handleSignOut}>
            Sign out
          </Button>
        </nav>
      </div>
    </header>
  );
}
