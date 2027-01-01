import type { MetadataRoute } from "next";

const baseUrl =
  process.env.NEXT_PUBLIC_APP_URL?.replace(/\/$/, "") ||
  "https://clario-hub.vercel.app";

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [
      {
        userAgent: "*",
        allow: "/",
        disallow: [
          "/api/",
          "/auth/",
          "/sign-in",
          "/sign-up",
          "/forgot-password",
          "/reset-password",
          "/dashboard",
          "/settings",
          "/admin",
          "/chat",
          "/summarizer",
          "/remix",
          "/brand-voice",
          "/comments",
          "/repurpose",
          "/downloader",
          "/toolkit",
          "/templates",
          "/queue",
          "/calendar",
          "/ai-memory",
          "/history",
        ],
      },
      {
        userAgent: [
          "GPTBot",
          "ChatGPT-User",
          "ClaudeBot",
          "anthropic-ai",
          "PerplexityBot",
          "Google-Extended",
        ],
        allow: ["/", "/about", "/pricing", "/privacy", "/terms", "/refund", "/llms.txt"],
        disallow: [
          "/api/",
          "/auth/",
          "/sign-in",
          "/sign-up",
          "/forgot-password",
          "/reset-password",
          "/dashboard",
          "/settings",
          "/admin",
          "/chat",
          "/summarizer",
          "/remix",
          "/brand-voice",
          "/comments",
          "/repurpose",
          "/downloader",
          "/toolkit",
          "/templates",
          "/queue",
          "/calendar",
          "/ai-memory",
          "/history",
        ],
      },
    ],
    sitemap: `${baseUrl}/sitemap.xml`,
    host: baseUrl,
  };
}
