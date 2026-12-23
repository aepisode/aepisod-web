import type { Metadata } from "next";
import localFont from "next/font/local";
import "./globals.css";

const paperlogy = localFont({
  src: "./fonts/Paperlogy-6SemiBold.woff2",
  weight: "600",
  variable: "--font-paperlogy",
});

export const metadata: Metadata = {
  title: "애피소드",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ko" className={paperlogy.variable}>
      <body
        data-clarity-mask="true"
        className="min-h-dvh font-sans antialiased"
      >
        {children}
      </body>
    </html>
  );
}
