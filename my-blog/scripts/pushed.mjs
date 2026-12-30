import fs from "node:fs";
import { articleDates } from "./dates.mjs";

const file = ".push-times.json";
const cache = fs.existsSync(file)
  ? JSON.parse(fs.readFileSync(file, "utf8"))
  : {};
let push = null;
if (process.env.GITHUB_EVENT_NAME === "push") {
  const event = JSON.parse(
    fs.readFileSync(process.env.GITHUB_EVENT_PATH, "utf8"),
  );
  const raw = event.repository?.pushed_at;
  push = {
    before: event.before,
    stamp: typeof raw === "number" ? raw * 1000 : Date.parse(raw),
  };
}
fs.writeFileSync(
  file,
  JSON.stringify(articleDates(process.cwd(), cache, push)),
);
