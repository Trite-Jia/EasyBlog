import fs from "node:fs";
import path from "node:path";
import { createHash, randomUUID } from "node:crypto";

const config = new Set([
  "note-metadata.json",
  "note-structure.txt",
  "note-order.txt",
]);
const store = path.resolve(".easyblog", "undo");
const index = path.join(store, "history.json");
const labels = {
  sort: "排序",
  type: "更改类型",
  move: "移动或改名",
  create: "新建",
  import: "导入或替换",
  delete: "删除",
  clean: "清理资源",
};
function guard(ok, message = "撤销记录无效") {
  if (!ok) throw Error(message);
}
function noLink(p) {
  const st = fs.lstatSync(p, { throwIfNoEntry: false });
  guard(!st?.isSymbolicLink(), "不能对链接使用撤销：" + p);
  return st;
}
function target(key) {
  guard(
    config.has(key) ||
      (/^posts\//.test(key) &&
        key.split("/").every((p) => p && !/^[.]|[. ]$|[:\\\x00-\x1f]/.test(p))),
  );
  let f = process.cwd();
  for (const part of key.split("/")) {
    f = path.join(f, part);
    noLink(f);
  }
  return f;
}
function fingerprint(file) {
  const st = noLink(file);
  if (!st) return null;
  const hash = createHash("sha256");
  if (st.isDirectory()) {
    for (const name of fs.readdirSync(file).sort())
      hash.update(JSON.stringify([name, fingerprint(path.join(file, name))]));
    return "dir:" + hash.digest("hex");
  }
  guard(st.isFile());
  return hash.update(fs.readFileSync(file)).digest("hex");
}
function folder(id) {
  guard(/^[0-9a-f-]{36}$/.test(id));
  const p = path.join(store, id);
  noLink(p);
  return p;
}
function read() {
  noLink(path.dirname(store));
  noLink(store);
  return noLink(index)
    ? JSON.parse(fs.readFileSync(index, "utf8"))
    : { steps: [] };
}
function write(head, steps) {
  fs.mkdirSync(store, { recursive: true });
  const tmp = path.join(store, randomUUID() + ".tmp");
  fs.writeFileSync(tmp, JSON.stringify({ head, steps }), { flag: "wx" });
  fs.renameSync(tmp, index);
}
function discard(id) {
  try {
    fs.rmSync(folder(id), { recursive: true, force: true });
  } catch {
    /* A locked cache must not invalidate the restored notes. */
  }
}
export function clearHistory() {
  const { steps } = read();
  if (steps.length) {
    write("", []);
    for (const step of steps) discard(step.id);
  }
}
export function history(head) {
  const h = read();
  const steps = h.head === head ? h.steps : [];
  return {
    count: steps.length,
    label: steps.at(-1)?.label || "",
    id: steps.at(-1)?.id || "",
  };
}
function backup(src, dest) {
  const st = noLink(src);
  if (st.isDirectory()) {
    fs.mkdirSync(dest);
    for (const name of fs.readdirSync(src))
      backup(path.join(src, name), path.join(dest, name));
  } else {
    fs.copyFileSync(src, dest, fs.constants.COPYFILE_EXCL);
    fs.utimesSync(dest, st.atime, st.mtime);
  }
}
let recording;
export function remember(file) {
  if (!recording) return;
  let key = path.relative(process.cwd(), file).replaceAll("\\", "/");
  target(key);
  // Remember missing parents as a unit so an import leaves no empty folders behind.
  while (
    key.startsWith("posts/") &&
    path.posix.dirname(key) !== "posts" &&
    !fs.existsSync(path.dirname(target(key)))
  )
    key = path.posix.dirname(key);
  if (recording.files.some((x) => key === x.key || key.startsWith(x.key + "/")))
    return;
  const src = target(key),
    before = fingerprint(src),
    slot = recording.files.length;
  if (before !== null)
    backup(src, path.join(folder(recording.id), String(slot)));
  recording.files.push({ key, before, slot });
}
export function record(q, head, run) {
  if (!Object.hasOwn(labels, q.op)) return run();
  const previous = read();
  const step = {
    id: randomUUID(),
    label: labels[q.op] + (q.key ? " · " + q.key : ""),
    files: [],
  };
  fs.mkdirSync(folder(step.id), { recursive: true });
  recording = step;
  let result;
  try {
    result = run();
    if (result.movedTo) step.move = { from: q.key, to: result.movedTo };
    return result;
  } finally {
    recording = null;
    step.files = step.files.filter(
      (f) => (f.after = fingerprint(target(f.key))) !== f.before,
    );
    if (!step.files.length) discard(step.id);
    else {
      const same = previous.head === head;
      write(head, [...(same ? previous.steps : []), step]);
      if (!same) for (const old of previous.steps) discard(old.id);
    }
  }
}
export function undo(head, id) {
  const h = read(),
    step = h.steps.at(-1);
  guard(step && h.head === head && step.id === id, "撤销记录已变化，请刷新");
  const dir = folder(id);
  const files = step.files.map((f) => {
    const live = target(f.key);
    guard(Number.isSafeInteger(f.slot) && f.slot >= 0);
    const backup = path.join(dir, String(f.slot));
    guard(fingerprint(live) === f.after, "检测到外部修改，未覆盖 " + f.key);
    guard(fingerprint(backup) === f.before, "撤销备份不完整 " + f.key);
    return { live, backup, after: f.after, before: f.before };
  });
  const reversed = [];
  try {
    for (const f of files) {
      if (f.after !== null) {
        const temp = path.join(dir, randomUUID());
        fs.renameSync(f.live, temp);
        reversed.push([temp, f.live]);
      }
      if (f.before !== null) {
        fs.renameSync(f.backup, f.live);
        reversed.push([f.live, f.backup]);
      }
    }
    write(head, h.steps.slice(0, -1));
  } catch (err) {
    for (const [src, dest] of reversed.reverse()) fs.renameSync(src, dest);
    throw err;
  }
  discard(id);
  return {
    message: "已撤销" + step.label,
    movedFrom: step.move?.to,
    movedTo: step.move?.from,
  };
}
