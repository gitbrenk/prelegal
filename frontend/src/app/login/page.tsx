import type { Metadata } from "next";
import { AuthForm } from "@/components/auth/AuthForm";
import { SiteFooter } from "@/components/Disclaimer";
import { Logo } from "@/components/ui/Logo";

export const metadata: Metadata = { title: "Sign in | Prelegal" };

const POINTS = [
  "Chat with an AI assistant that picks the right agreement for you",
  "11 Common Paper standard agreements, from NDAs to data processing",
  "Live preview, PDF download, and your drafts saved as you go",
];

export default function LoginPage() {
  return (
    <>
      <main className="flex flex-1 items-center bg-gradient-to-b from-indigo-50 via-slate-50 to-slate-50">
        <div className="mx-auto grid w-full max-w-6xl items-center gap-12 px-4 py-16 sm:px-8 lg:grid-cols-2">
          <div className="space-y-6">
            <Logo />
            <h2 className="text-4xl font-semibold tracking-tight text-balance text-slate-900">
              Draft legal agreements in minutes, not days.
            </h2>
            <ul className="space-y-3 text-slate-700">
              {POINTS.map((point) => (
                <li key={point} className="flex gap-3">
                  <svg aria-hidden="true" viewBox="0 0 20 20" className="mt-0.5 size-5 shrink-0 fill-indigo-600">
                    <path d="M8 13.6 4.4 10l-1.4 1.4L8 16.4l9-9L15.6 6z" />
                  </svg>
                  {point}
                </li>
              ))}
            </ul>
          </div>
          <div className="flex justify-center lg:justify-end">
            <AuthForm />
          </div>
        </div>
      </main>
      <SiteFooter />
    </>
  );
}
