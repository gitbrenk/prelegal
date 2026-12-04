"use client";

import { useRouter } from "next/navigation";
import { useEffect } from "react";
import { PageSpinner } from "../ui/Spinner";
import { useAuth } from "./AuthProvider";

/** Shows `children` to signed-in users and sends everyone else to the sign-in screen. */
export function RequireAuth({ children }: { children: React.ReactNode }) {
  const { status } = useAuth();
  const router = useRouter();

  useEffect(() => {
    if (status === "anonymous") router.replace("/login/");
  }, [status, router]);

  if (status !== "authenticated") return <PageSpinner />;
  return children;
}
