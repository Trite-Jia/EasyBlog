// Store only article paths and their last push times in the Actions cache.
import fs from "node:fs";
import { execFileSync } from "node:child_process";
const file = ".push-times.json";
if (process.env.GITHUB_EVENT_NAME === "push") {
  const event = JSON.parse(
    fs.readFileSync(process.env.GITHUB_EVENT_PATH, "utf8"),
  );
  const last = fs.existsSync(file)
    ? JSON.parse(fs.readFileSync(file, "utf8"))
    : {};
  const raw = event.repository?.pushed_at;
  const stamp = typeof raw === "number" ? raw * 1000 : Date.parse(raw);
  if (
    Number.isFinite(stamp) &&
    /^[a-f0-9]{40}$/.test(event.before) &&
    !/^0+$/.test(event.before)
  ) {
    try {
      const changed = execFileSync(
        "git",
        [
          "-c",
          "core.quotePath=false",
          "log",
          "--no-renames",
          "--format=",
          "--name-only",
          "--relative=",
          event.before + "..HEAD",
          "--",
          "src/writing",
          "../posts",
        ],
        { encoding: "utf8" },
      );
      for (const name of changed.split(/\r?\n/)) {
        if (!/\.(md|mdx)$/i.test(name)) continue;
        if (fs.existsSync("../" + name)) last[name] = stamp;
        else delete last[name];
      }
      fs.writeFileSync(file, JSON.stringify(last));
    } catch {
      console.warn("无法取得本次推送的范围，回退到 Git 历史");
    }
  }
}
