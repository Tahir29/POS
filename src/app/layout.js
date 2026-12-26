// Root layout — wraps the entire app in Providers.
import Script from "next/script";
import Providers from '@/components/shared/Providers';
import RehydrationGuard from '@/components/shared/RehydrationGuard';
import ServiceWorkerRegistration from '@/components/shared/ServiceWorkerRegistration';
import "./globals.css";

const GA_MEASUREMENT_ID = process.env.NEXT_PUBLIC_GA_MEASUREMENT_ID;

export const metadata = {
  title: 'Lucira POS',
  description: 'Point of Sale System — Lucira Jewelry',
  icons: {
    icon: "https://luciraonline.myshopify.com/cdn/shop/files/Favicon_New_10.png?crop=center&height=32&v=1767615434&width=32",
    apple: "https://luciraonline.myshopify.com/cdn/shop/files/Favicon_New_10.png?crop=center&height=32&v=1767615434&width=32",
  },
  manifest: '/manifest.json',
  appleWebApp: {
    capable: true,
    statusBarStyle: 'default',
    title: 'Lucira POS',
  },
  other: {
    'apple-mobile-web-app-capable': 'yes',
  },
};

export const viewport = {
  // Matches the warm app background (redesign 2026-12-26), so the installed app's title bar blends into the page.
  themeColor: '#FAF6F3',
};

// Frosted glass is heavy work for a weak graphics chip. On a device that reports little memory or few CPU cores,
// mark <html> as solid-ui before anything paints, so every glass layer shows as a plain panel instead (globals.css).
// localStorage 'pos.solidUi' = '1' forces solid, '0' forces glass, for a store that wants the other look.
const SOLID_UI_CHECK = `try{var f=localStorage.getItem('pos.solidUi');var n=navigator;var weak=(n.deviceMemory&&n.deviceMemory<=2)||(n.hardwareConcurrency&&n.hardwareConcurrency<=2);if(f==='1'||(f!=='0'&&weak))document.documentElement.classList.add('solid-ui');}catch(e){}`;

export default function RootLayout({ children }) {
  return (
    <html
      lang="en"
      className="font-figtree h-full antialiased"
      suppressHydrationWarning
    >
      <body className="min-h-full flex flex-col antialiased" suppressHydrationWarning>
        <Script id="solid-ui-check" strategy="beforeInteractive">{SOLID_UI_CHECK}</Script>
        {GA_MEASUREMENT_ID && (
          <>
            <Script
              src={`https://www.googletagmanager.com/gtag/js?id=${GA_MEASUREMENT_ID}`}
              strategy="afterInteractive"
            />
            <Script id="ga4-init" strategy="afterInteractive">
              {`
                window.dataLayer = window.dataLayer || [];
                function gtag(){dataLayer.push(arguments);}
                gtag('js', new Date());
                gtag('config', '${GA_MEASUREMENT_ID}');
                // Tags EVERY event in this GA4 property as POS-originated —
                // including GA4's own automatically-collected events
                // (page_view, session_start, ...) that never go through
                // tracker.js. See src/lib/analytics/events.js and the
                // analytics docs for why this exists: this app may one day
                // share a GA4 property with the Shopify storefront, and
                // "utm_source" is how the two get told apart in reports.
                gtag('set', 'user_properties', { utm_source: 'pos' });
              `}
            </Script>
          </>
        )}
        <Providers>
          <RehydrationGuard />
          <ServiceWorkerRegistration />
          {children}
        </Providers>
      </body>
    </html>
  );
}
