import type { Metadata } from "next";
// import { DM_Sans } from "next/font/google";
import localFont from "next/font/local";
import "./globals.css";
import "react-phone-input-2/lib/style.css";
import { Loader2 } from "lucide-react";
import { Suspense } from "react";
import Script from "next/script";
import { isLocalMode } from "@/main/services/local/localMode";
import 'react-datepicker/dist/react-datepicker.css';

const dmSans = localFont({
  src: [
    {
      path: "../public/fonts/DMSans-VariableFont.ttf",
      weight: "400 700", // Variable font supports range
      style: "normal",
    },
    {
      path: "../public/fonts/DMSans-Italic-VariableFont.ttf",
      weight: "400 700", // Variable font supports range
      style: "italic",
    },
  ],
  variable: "--font-dm-sans",
  display: "swap",
});

// const inter = DM_Sans({ subsets: ["latin"] });

export const metadata: Metadata = {
  title: " Client Onboarding Portal",
  description: "Self-service platform for company incorporation",
  icons: {
    icon: [
      {
        url: "https://www.ascentium.com/hubfs/assets/img/A%20-%20Logo%20-%20Favicon.png",
        sizes: "32x32",
        type: "image/png",
      },
      {
        url: "https://www.ascentium.com/hubfs/assets/img/A%20-%20Logo%20-%20Favicon.png",
        sizes: "192x192",
        type: "image/png",
      },
    ],
    apple: [
      {
        url: "https://www.ascentium.com/hubfs/assets/img/A%20-%20Logo%20-%20Favicon.png",
        sizes: "180x180",
        type: "image/png",
      },
    ],
  },
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="en">
      <body className={dmSans.className}>
        {/* Microsoft Clarity Script */}
        {!isLocalMode() && (
          <Script id="clarity-script" strategy="afterInteractive">
            {`
              (function(c,l,a,r,i,t,y){
                c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};
                t=l.createElement(r);t.async=1;t.src="https://www.clarity.ms/tag/"+i;
                y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y);
              })(window, document, "clarity", "script", "${process.env.CLARITY_ID}");
            `}
          </Script>
        )}
        <Suspense
            fallback={
              <div className="fixed inset-0 flex items-center justify-center z-50">
                <div className="absolute inset-0 bg-black/30 backdrop-blur-sm"></div>
                <Loader2 className="animate-spin text-primary h-8 w-8" />
              </div>
            }
          >
            {children}
          </Suspense>
      </body>
    </html>
  );
}
