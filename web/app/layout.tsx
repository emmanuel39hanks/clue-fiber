import type { Metadata, Viewport } from "next";
import { Bricolage_Grotesque, DM_Sans, Google_Sans_Flex } from "next/font/google";
import { SITE_NAME, SITE_URL, description, title } from "@/lib/site";
import "./globals.css";

const dmSans = DM_Sans({
  variable: "--font-dm-sans",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

const bricolage = Bricolage_Grotesque({
  variable: "--font-bricolage",
  subsets: ["latin"],
  weight: ["400", "500", "600", "700"],
});

const googleSans = Google_Sans_Flex({
  variable: "--font-google-sans",
  subsets: ["latin"],
  weight: ["400", "500", "600"],
});

export const metadata: Metadata = {
  metadataBase: new URL(SITE_URL),
  title: { default: title, template: `%s · ${SITE_NAME}` },
  description,
  applicationName: SITE_NAME,
  keywords: ["shared ownership", "split payments", "co-owners", "business partners", "instant payouts", "revenue split", "Fiber Network", "CKB"],
  authors: [{ name: SITE_NAME, url: SITE_URL }],
  openGraph: { title, description, siteName: SITE_NAME, url: SITE_URL, type: "website", locale: "en_US" },
  twitter: { card: "summary_large_image", title, description },
  robots: { index: true, follow: true },
};

export const viewport: Viewport = {
  themeColor: "#ffffff",
  colorScheme: "light",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="en" className={`${dmSans.variable} ${bricolage.variable} ${googleSans.variable} antialiased`}>
      <body className="min-h-full bg-white font-body text-black">{children}</body>
    </html>
  );
}
