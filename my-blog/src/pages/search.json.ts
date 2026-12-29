import { posts, publicInfo } from "../lib/posts";
export const GET = () =>
  Response.json(
    import.meta.env.DEV
      ? posts.map((p) => ({ ...publicInfo(p), body: p.source }))
      : [],
  );
