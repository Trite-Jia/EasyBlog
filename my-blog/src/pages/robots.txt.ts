import { absolute } from "../config";
export const GET = () =>
  new Response("User-agent: *\nAllow: /\nSitemap: " + absolute("sitemap.xml"));
