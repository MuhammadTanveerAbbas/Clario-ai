import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = pageMetadata({
  title: "Pricing - Free and Pro plans",
  description:
    "Clario pricing. Free plan with 100 AI requests a month and 3 Remix formats. Pro plan with 1,000 requests, all 10 Remix formats and 3 brand voices.",
  path: "/pricing",
});

export default function PricingLayout({ children }: { children: React.ReactNode }) {
  return children;
}
