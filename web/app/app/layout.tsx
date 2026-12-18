import type { Metadata } from "next";
import { AppShell } from "@/components/app/AppShell";
import { EngineProvider } from "@/components/app/EngineProvider";

export const metadata: Metadata = {
  title: "Clue app",
};

export default function AppLayout({ children }: LayoutProps<"/app">) {
  return (
    <EngineProvider>
      <AppShell>{children}</AppShell>
    </EngineProvider>
  );
}
