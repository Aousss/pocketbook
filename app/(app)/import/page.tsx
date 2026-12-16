import type { Metadata } from "next";
import { PageHeader } from "@/components/page-header";
import { ComingSoon } from "@/components/coming-soon";

export const metadata: Metadata = { title: "Import data" };

export default function ImportPage() {
  return (
    <>
      <PageHeader title="Import data" subtitle="Bring in transactions exported from your tracking app" />
      <ComingSoon phase={3} />
    </>
  );
}
