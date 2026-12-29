import { absolute } from "../config";
import { posts } from "../lib/posts";
export const GET = () =>
  new Response(
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
      ["", "archive/", "articles/", ...posts.map((p) => "post/" + p.id + "/")]
        .map(
          (s) =>
            "<url><loc>" +
            absolute(s).replaceAll("&", "&amp;") +
            "</loc></url>",
        )
        .join("") +
      "</urlset>",
  );
