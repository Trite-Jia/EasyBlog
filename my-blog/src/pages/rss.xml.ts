import { absolute, profile } from "../config";
import { posts } from "../lib/posts";
const escape = (s: string) =>
  s.replaceAll("&", "&amp;").replaceAll("<", "&lt;").replaceAll(">", "&gt;");
export const GET = () =>
  new Response(
    `<?xml version="1.0" encoding="UTF-8"?><rss version="2.0"><channel><title>${escape(profile.brand)}</title><link>${absolute()}</link><description>${escape(profile.bio)}</description>${posts
      .slice(0, 30)
      .map((p) => {
        const link = escape(new URL(p.href, absolute()).href);
        return `<item><title>${escape(p.title)}</title><link>${link}</link><guid>${link}</guid><pubDate>${new Date(p.published).toUTCString()}</pubDate><description>${escape(p.summary)}</description></item>`;
      })
      .join("")}</channel></rss>`,
    { headers: { "Content-Type": "application/rss+xml" } },
  );
