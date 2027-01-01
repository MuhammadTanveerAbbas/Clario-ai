import type { Metadata } from "next";
import Link from "next/link";
import { pageMetadata } from "@/lib/seo";

export const metadata: Metadata = {
  ...pageMetadata({
    title: "About",
    ogTitle: "About Clario",
    description:
      "What Clario is, who it is for, how it works, what it costs, and who builds it.",
    path: "/about",
  }),
  robots: { index: true, follow: true },
};

const STYLES = `
  *,*::before,*::after{box-sizing:border-box;margin:0;padding:0}
  :root{--o:var(--brand);--bk:var(--color-ink);--g7:#44403c;--g5:var(--color-muted);--g4:#a8a29e;--w:var(--color-paper);--serif:var(--font-fraunces),Georgia,serif;--sans:var(--font-inter),system-ui,sans-serif}
  body{font-family:var(--sans);background:var(--w);color:var(--bk);-webkit-font-smoothing:antialiased}
  .about-wrap{max-width:740px;margin:0 auto;padding:64px 5% 80px}
  @media(max-width:480px){.about-wrap{padding:40px 5% 60px}}
  .about-h1{font-family:var(--serif);font-size:clamp(2rem,3.5vw,3rem);font-weight:300;letter-spacing:-.03em;color:var(--bk);margin-bottom:8px}
  .about-h1 em{font-style:italic;color:var(--o)}
  .about-lead{font-size:1rem;color:var(--g7);line-height:1.7;margin-bottom:36px;max-width:60ch}
  .about-section{margin-bottom:36px}
  .about-h2{font-family:var(--serif);font-size:1.3rem;font-weight:300;letter-spacing:-.02em;color:var(--bk);margin-bottom:10px}
  .about-p{font-size:.88rem;color:var(--g7);line-height:1.8;margin-bottom:10px}
  .about-ul{padding-left:18px;margin-bottom:10px}
  .about-ul li{font-size:.88rem;color:var(--g7);line-height:1.8;margin-bottom:5px}
  .about-a{color:var(--o);text-decoration:none}
  .about-a:hover{text-decoration:underline}
`;

export default function AboutPage() {
  return (
    <>
      <style dangerouslySetInnerHTML={{ __html: STYLES }} />
      <div className="about-wrap">
        <h1 className="about-h1">
          About <em>Clario.</em>
        </h1>
        <p className="about-lead">
          Clario is an AI content workspace for creators and teams. Paste an
          article, a URL, or a YouTube link and turn it into summaries, remixes
          for each platform, chat answers, and brand voice writing in one place.
        </p>

        <section className="about-section">
          <h2 className="about-h2">What it does</h2>
          <ul className="about-ul">
            <li>Summarizer for text, articles, URLs, and YouTube videos.</li>
            <li>Remix Studio for platform-native posts, threads, scripts, and outlines.</li>
            <li>AI Chat with saved conversation history.</li>
            <li>Brand Voice, Comment Generator, Repurpose, and a creator Toolkit.</li>
            <li>Templates, Queue, Calendar, AI Memory, Downloader, and unified History.</li>
            <li>Usage tracking and Stripe billing for the Free and Pro plans.</li>
          </ul>
        </section>

        <section className="about-section">
          <h2 className="about-h2">Who it is for</h2>
          <p className="about-p">
            Creators, writers, and small teams who publish across several
            platforms and want to reuse one piece of content instead of starting
            from a blank page each time.
          </p>
        </section>

        <section className="about-section">
          <h2 className="about-h2">How it works</h2>
          <p className="about-p">
            Create an account, choose a tool, and run a request. AI calls go
            through Groq. Usage is checked and recorded before each request so
            limits are enforced server-side. Your data is stored in Supabase
            with row level security on user tables.
          </p>
        </section>

        <section className="about-section">
          <h2 className="about-h2">Price</h2>
          <p className="about-p">
            Free includes 100 AI requests a month, 3 Remix formats per run, and
            1 Brand Voice. Pro is $19 per month or $180 per year and includes
            1,000 requests a month, all 10 Remix formats, and 3 Brand Voices.
            See <Link href="/pricing" className="about-a">pricing</Link> for the
            current plan table.
          </p>
        </section>

        <section className="about-section">
          <h2 className="about-h2">Data and privacy</h2>
          <p className="about-p">
            Submitted content is not used to train AI models. Row level security
            isolates user data, and payments are handled by Stripe. Read the{" "}
            <Link href="/privacy" className="about-a">privacy policy</Link> for
            details.
          </p>
        </section>

        <section className="about-section" id="contact">
          <h2 className="about-h2">Who builds it and how to reach out</h2>
          <p className="about-p">
            Clario is built and maintained by Muhammad Tanveer Abbas. Questions,
            feedback, and bug reports go to{" "}
            <a
              href="mailto:muhammadtanveerabbas.contact@gmail.com"
              className="about-a"
            >
              muhammadtanveerabbas.contact@gmail.com
            </a>
            .
          </p>
          <p className="about-p">
            <a
              href="https://muhammadtanveerabbas.vercel.app"
              className="about-a"
              target="_blank"
              rel="noopener noreferrer"
            >
              Website
            </a>
            {" · "}
            <a
              href="https://github.com/muhammadtanveerabbas"
              className="about-a"
              target="_blank"
              rel="noopener noreferrer"
            >
              GitHub
            </a>
            {" · "}
            <a
              href="https://linkedin.com/in/muhammadtanveerabbas"
              className="about-a"
              target="_blank"
              rel="noopener noreferrer"
            >
              LinkedIn
            </a>
            {" · "}
            <a
              href="https://x.com/m_tanveerabbas"
              className="about-a"
              target="_blank"
              rel="noopener noreferrer"
            >
              X
            </a>
          </p>
        </section>
      </div>
    </>
  );
}
