import type { Metadata } from "next";
import { Dashboard } from "@/components/Dashboard";
import { loadBuildDocuments } from "@/lib/templates";

export const metadata: Metadata = { title: "My documents | Prelegal" };

export default function DashboardPage() {
  return <Dashboard documents={loadBuildDocuments()} />;
}
