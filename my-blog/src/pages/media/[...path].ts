import { media } from "../../lib/render";
import { readFileSync } from "node:fs";
export function getStaticPaths() {
  return [...media].map(([path, file]) => ({
    params: { path },
    props: { file },
  }));
}
export function GET({ props }) {
  return new Response(readFileSync(props.file));
}
