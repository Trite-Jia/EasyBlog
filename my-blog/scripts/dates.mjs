import { execFileSync } from "node:child_process";

// Follow main in commit order. A deletion ends the lifetime of that path.
export function articleDates(cwd, cache = {}, push = null) {
  const git = (...args) =>
    execFileSync("git", args, {
      cwd,
      encoding: "utf8",
      maxBuffer: 64 * 1024 * 1024,
    });
  const paths = ["--", "src/writing", "../posts"];
  const pushed = new Set();
  if (
    push &&
    /^[a-f0-9]{40}$/.test(push.before) &&
    !/^0+$/.test(push.before) &&
    Number.isFinite(push.stamp) &&
    push.stamp > 0
  ) {
    try {
      for (const id of git(
        "rev-list",
        "--first-parent",
        push.before + "..HEAD",
        ...paths,
      )
        .trim()
        .split("\n"))
        pushed.add(id);
    } catch {
      console.warn("无法取得推送范围，改用提交时间");
    }
  }
  const log = git(
    "log",
    "--first-parent",
    "--reverse",
    "--no-renames",
    "--format=%H:%ct",
    "--name-status",
    "-z",
    "--relative=",
    ...paths,
  ).split("\0");
  const dates = {};
  let commit, time;
  for (let i = 0; i < log.length - 1; i++) {
    const token = log[i].trim();
    if (token.includes(":")) {
      const [id, seconds] = token.split(":");
      commit = id;
      time = pushed.has(id) ? push.stamp : Number(seconds) * 1000;
      continue;
    }
    const name = log[++i];
    if (!/\.mdx?$/i.test(name)) continue;
    if (token === "D") {
      delete dates[name];
      continue;
    }
    const saved = cache[name];
    const previous = token === "A" ? undefined : dates[name];
    const publishedId = previous?.publishedId ?? commit;
    const published =
      saved?.publishedId === publishedId
        ? saved.published
        : (previous?.published ?? time);
    const modified = saved?.modifiedId === commit ? saved.modified : time;
    dates[name] = { publishedId, published, modifiedId: commit, modified };
  }
  // The original cache recorded only the last push, keyed by file path.
  for (const [name, entry] of Object.entries(dates)) {
    const old = cache[name];
    if (
      typeof old === "number" &&
      !pushed.has(entry.modifiedId) &&
      old >= entry.modified
    ) {
      entry.modified = old;
      if (entry.publishedId === entry.modifiedId) entry.published = old;
    }
  }
  return dates;
}
