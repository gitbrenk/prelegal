import { AppHeader } from "@/components/AppHeader";
import { RequireAuth } from "@/components/auth/RequireAuth";
import { SiteFooter } from "@/components/Disclaimer";

/** The signed-in part of the app: header, page and footer. */
export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <RequireAuth>
      <AppHeader />
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-8">{children}</main>
      <SiteFooter />
    </RequireAuth>
  );
}
