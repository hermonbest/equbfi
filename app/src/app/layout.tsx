import type { Metadata } from "next";
import { Geist_Mono, Space_Grotesk } from "next/font/google";
import "@solana/wallet-adapter-react-ui/styles.css";
import "./globals.css";
import { WalletContextProvider } from "@/components/WalletContextProvider";

const spaceGrotesk = Space_Grotesk({
  variable: "--font-space-grotesk",
  subsets: ["latin"],
  weight: ["400", "500", "700"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "EqubFi — Trustless Rotating Savings on Solana",
  description:
    "Decentralized rotating savings (ROSCA / Equb) with security stakes, winner holdbacks, and permissionless default protection on Solana.",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html
      lang="en"
      suppressHydrationWarning
      className={`${spaceGrotesk.variable} ${geistMono.variable} h-full antialiased`}
    >
      <head>
        <script
          dangerouslySetInnerHTML={{
            __html: `(function(){try{var m=localStorage.getItem('equbfi-mode');if(m==='light'||m==='dark'){document.documentElement.dataset.mode=m;}else if(window.matchMedia('(prefers-color-scheme: dark)').matches){document.documentElement.dataset.mode='dark';}else{document.documentElement.dataset.mode='light';}}catch(e){}})();`,
          }}
        />
      </head>
      <body className="min-h-full flex flex-col bg-paper text-ink">
        <WalletContextProvider>{children}</WalletContextProvider>
      </body>
    </html>
  );
}
