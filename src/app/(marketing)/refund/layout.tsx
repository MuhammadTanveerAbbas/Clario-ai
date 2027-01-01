import type { Metadata } from "next";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = {
  ...pageMetadata({
    title: "Refund Policy",
    description: "Clario's refund window and how to request a refund.",
    path: "/refund",
  }),
  robots: { index: true, follow: true },
};

export default function RefundLayout({ children }: { children: React.ReactNode }) {
  return children;
}
