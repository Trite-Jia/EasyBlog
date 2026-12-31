import { pages, publicInfo } from "../lib/posts";
export const GET = () =>
  Response.json(
    import.meta.env.DEV
      ? pages.map((p) => ({ ...publicInfo(p), body: p.source }))
      : [],
  );
