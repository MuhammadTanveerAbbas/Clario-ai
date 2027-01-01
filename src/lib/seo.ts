import type { Metadata } from "next";

export const OG_ALT = "Clario: AI content workspace for creators and teams";

/**
 * Full Open Graph and X metadata for a public page.
 * Kept in one helper because child metadata replaces the layout object
 * shallowly, which would otherwise drop site name, locale, type, and images.
 */
export function pageMetadata({
  title,
  ogTitle,
  description,
  path,
}: {
  title: string;
  ogTitle?: string;
  description: string;
  path: string;
}): Metadata {
  const socialTitle = ogTitle ?? title;
  return {
    title,
    description,
    alternates: { canonical: path },
    openGraph: {
      type: "website",
      siteName: "Clario",
      locale: "en_US",
      url: path,
      title: socialTitle,
      description,
      images: [
        { url: "/opengraph-image", width: 1200, height: 630, alt: OG_ALT },
      ],
    },
    twitter: {
      card: "summary_large_image",
      site: "@m_tanveerabbas",
      creator: "@m_tanveerabbas",
      title: socialTitle,
      description,
      images: [
        { url: "/twitter-image", width: 1200, height: 630, alt: OG_ALT },
      ],
    },
  };
}
