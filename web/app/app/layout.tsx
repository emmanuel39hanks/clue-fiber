import type { Metadata } from "next";
import { Suspense } from "react";
import { ConsoleFallback, ConsoleShell } from "@/components/app/ConsoleShell";
import { WalletProvider } from "@/components/app/WalletProvider";

export const metadata: Metadata = {
  title: "Clue console",
};

export default function ConsoleLayout({ children }: LayoutProps<"/app">) {
  return (
    <WalletProvider>
      <Suspense fallback={<ConsoleFallback />}>
        <ConsoleShell>{children}</ConsoleShell>
      </Suspense>
    </WalletProvider>
  );
}
