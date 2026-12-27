import type { NextConfig } from "next";

if (process.env.APP_MODE === "local" && process.env.NODE_ENV === "production") {
  throw new Error("APP_MODE=local must not be used for a production build");
}

const nextConfig: NextConfig = {
  output: "standalone",
  compress: false,

  env: {
    NEXT_PUBLIC_DOMAIN_BASE_URL:
      process.env.NODE_ENV === "production"
        ? "https://clientonboardingportal.sg.ascentium.com"
        : "http://localhost:3000",
    NEXT_PUBLIC_POSTHOG_HOST: "https://us.i.posthog.com",
    NEXT_PUBLIC_MIXPANEL_TOKEN:
      process.env.NODE_ENV === "production"
        ? "47212f72edf40fd71a12d8ad8bb3b121"
        : "",
    NEXT_PROCESS_SYSTEM: "SG Onboarding",
    // Lets browser code switch tracking off in local mode
    NEXT_PUBLIC_APP_MODE: process.env.APP_MODE ?? "",

  },
  compiler: {
    styledComponents: true,
  },

  experimental: {
    serverActions: {
      allowedOrigins: [
        "icg-uat-app-sea-cportal-01.azurewebsites.net",
        "icg-prod-app-sea-cp-cwa-01.azurewebsites.net",
        "icg-prod-app-sea-apim-01.azure-api.net",
        "clientonboardingportal.incorp.asia",
        "uat-clientonboardingportal.incorp.asia",
        "uat-clientonboardingportal.sg.ascentium.com",
        "clientonboardingportal.sg.ascentium.com"
      ],
    },
  },

  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [
          {
            key: "X-Content-Type-Options",
            value: "nosniff",
          },
          {
            key: "X-Frame-Options",
            value: "DENY",
          },
          {
            key: "X-XSS-Protection",
            value: "1; mode=block",
          },
          {
            key: "Referrer-Policy",
            value: "strict-origin-when-cross-origin",
          },
          {
            key: "Permissions-Policy",
            value: "camera=(), microphone=(), geolocation=(), payment=()",
          },
          {
            key: "Strict-Transport-Security",
            value: "max-age=31536000; includeSubDomains; preload",
          },
          {
            key: "Content-Security-Policy",
            value: [
              "default-src 'self'",
              "script-src 'self' 'unsafe-inline' https://cdn.mixpanel.com https://www.clarity.ms https://*.posthog.com https://us.i.posthog.com",
              "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
              "font-src 'self' data: https://fonts.gstatic.com 'unsafe-inline'",
              "img-src 'self' data: blob: https:",
              "connect-src 'self' https://*.mixpanel.com https://www.clarity.ms https://*.clarity.ms https://www.onemap.gov.sg https://places.googleapis.com https://icg-prod-app-sea-cp-cwa-01.azurewebsites.net https://icg-prod-app-sea-apim-01.azure-api.net https://uat-clientonboardingportal.incorp.asia https://uat-clientonboardingportal.sg.ascentium.com https://clientonboardingportal.sg.ascentium.com https://clientonboardingportal.incorp.asia https://*.posthog.com https://us.i.posthog.com https://app.posthog.com",
              "frame-ancestors 'none'",
              "base-uri 'self'",
              "form-action 'self'",
              "object-src 'none'",
              "upgrade-insecure-requests",
            ].join("; "),
          },
        ],
      },
    ];
  },
};

export default nextConfig;