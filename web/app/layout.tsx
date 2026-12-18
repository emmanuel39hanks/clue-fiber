import type { Metadata } from "next";
import { Bricolage_Grotesque, DM_Sans, Google_Sans_Flex } from "next/font/google";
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

const description =
  "Clue pays a business's co-owners their share of every sale within seconds. The customer pays one Fiber invoice; the business's node splits it by the ownership table recorded on CKB.";

export const metadata: Metadata = {
  title: "Clue: every sale, split to every owner in seconds",
  description,
  icons: {
    icon: [
      { url: "/favicon.svg", type: "image/svg+xml" },
      { url: "/favicon.ico", sizes: "any" },
    ],
    apple: "/apple-touch-icon.png",
  },
  openGraph: {
    title: "Clue: every sale, split to every owner in seconds",
    description,
    siteName: "Clue",
    type: "website",
  },
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="en"
      className={`${dmSans.variable} ${bricolage.variable} ${googleSans.variable} antialiased`}
    >
      <body className="min-h-full bg-white font-body text-black">{children}</body>
    </html>
  );
}
