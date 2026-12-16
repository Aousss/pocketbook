import type { Metadata } from "next";
import { PageHeader } from "@/components/page-header";
import { ThemeSetting } from "@/components/theme-setting";

export const metadata: Metadata = { title: "Settings" };

export default function SettingsPage() {
  return (
    <>
      <PageHeader
        title="Settings"
        subtitle="Preferences for how your data is shown and imported"
      />
      <section className="max-w-186 rounded-xl border bg-card p-6 shadow-s">
        <h2 className="mb-4 text-h3 font-bold">General</h2>
        <ThemeSetting />
      </section>
    </>
  );
}
