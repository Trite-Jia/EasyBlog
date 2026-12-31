import { remember, history, record, undo, clearHistory } from "./undo.mjs";
import fs from "node:fs";
import path from "node:path";
import { execFileSync } from "node:child_process";
import { createHash, randomUUID } from "node:crypto";
import { articleDates } from "../my-blog/scripts/dates.mjs";
import { kind, parseTypes } from "./structure.mjs";

const root = process.cwd(),
  base = path.join(root, "posts");
const meta = "note-metadata.json",
  order = "note-order.txt",
  structure = "note-structure.txt";
const config = [meta, order, structure];
const exists = fs.existsSync,
  read = (f) => fs.readFileSync(f, "utf8"),
  hash = (b) => createHash("sha256").update(b).digest("hex");
const slash = (s) => s.replaceAll("\\", "/"),
  join = path.posix.join,
  dir = (k) => (path.posix.dirname(k) === "." ? "" : path.posix.dirname(k));
const inside = (p, d) => p === d || p.startsWith(d + "/");
const md = /\.mdx?$/i,
  asset = /(^|\/)assets\//i;
function check(ok, msg) {
  if (!ok) throw Error(msg);
}
function safe(k) {
  check(
    typeof k === "string" &&
      (!k ||
        k
          .split("/")
          .every(
            (x) =>
              x &&
              !/^[.]|[. ]$|[<>:"\\|?*\x00-\x1f]|^(con|prn|aux|nul|com\d|lpt\d)(\.|$)/i.test(
                x,
              ),
          )),
    "无效路径 " + k,
  );
  return k;
}
function disk(k) {
  return path.join(base, safe(k));
}
function walk(folder, fn, prefix = "") {
  check(!fs.lstatSync(folder).isSymbolicLink(), "不支持链接目录 " + folder);
  for (const item of fs.readdirSync(folder, { withFileTypes: true })) {
    if (item.name.startsWith(".")) continue;
    const k = safe(prefix + item.name);
    check(!item.isSymbolicLink(), "不支持符号链接 " + k);
    fn(k, item.isDirectory());
    if (item.isDirectory()) walk(path.join(folder, item.name), fn, k + "/");
  }
}
function save(f, bytes) {
  remember(f);
  fs.mkdirSync(path.dirname(f), { recursive: true });
  const temp = path.join(path.dirname(f), "." + randomUUID() + ".tmp");
  fs.writeFileSync(temp, bytes, { flag: "wx" });
  fs.renameSync(temp, f);
}
const env = {
  ...process.env,
  GIT_TERMINAL_PROMPT: "0",
  GIT_SSH_COMMAND:
    "ssh -o BatchMode=yes -o ConnectTimeout=8 -o StrictHostKeyChecking=yes",
};
const run = (cmd, args, opts = {}) =>
  execFileSync(cmd, args, {
    windowsHide: true,
    encoding: "utf8",
    env,
    stdio: ["ignore", "pipe", "pipe"],
    maxBuffer: 64 * 1024 * 1024,
    timeout: 120000,
    ...opts,
  });
const git = (...args) => run("git", args).trimEnd();
const managed = (f) =>
  config.includes(f) ||
  (f.startsWith("posts/") && (md.test(f) || asset.test(f)));
function gitState(fetch = false) {
  const head = git("rev-parse", "HEAD"),
    branch = git("rev-parse", "--abbrev-ref", "HEAD");
  const rows = git("status", "--porcelain=v1", "-z", "--no-renames", "-uall")
    .split("\0")
    .filter(Boolean);
  const changes = rows.filter((x) => managed(x.slice(3)));
  const flags = Object.fromEntries(
    changes.map((x) => [
      x.slice(3),
      x.startsWith("?")
        ? "新增"
        : x.slice(0, 2).includes("D")
          ? "删除"
          : "修改",
    ]),
  );
  const gitDir = git("rev-parse", "--absolute-git-dir");
  const locked = [
    "rebase-merge",
    "rebase-apply",
    "MERGE_HEAD",
    "CHERRY_PICK_HEAD",
    "REVERT_HEAD",
    "BISECT_LOG",
    "index.lock",
  ].some((f) => exists(path.join(gitDir, f)));
  let offline = false;
  if (fetch)
    try {
      git(
        "fetch",
        "--quiet",
        "--no-tags",
        "origin",
        "main:refs/remotes/origin/main",
      );
    } catch {
      offline = true;
    }
  let ahead = 0,
    behind = 0;
  try {
    [ahead, behind] = git(
      "rev-list",
      "--left-right",
      "--count",
      "HEAD...origin/main",
    )
      .split(/\s+/)
      .map(Number);
  } catch {
    offline = true;
  }
  const blocked =
    branch !== "main"
      ? "未处于 main 分支"
      : locked
        ? "Git 操作未完成"
        : rows.some((x) => ![" ", "?"].includes(x[0]))
          ? "已有暂存或冲突，请先用 Git 处理"
          : behind
            ? ahead
              ? "本地与远程已分叉"
              : "本地落后，请先同步 main"
            : rows.length !== changes.length
              ? "有笔记以外的改动，请先用 Git 处理"
              : "";
  const commit = !blocked && (changes.length > 0 || ahead > 0),
    publish = !blocked && !offline && !rows.length && ahead === 0;
  const state =
    blocked ||
    (changes.length
      ? changes.length + " 个文件待提交"
      : ahead
        ? ahead + " 个提交待推送"
        : "工作区干净");
  return {
    head,
    flags,
    commit,
    publish,
    ahead,
    blocked,
    offline,
    info: branch + "   ·   " + state + (offline ? "   ·   无法连接远程" : ""),
  };
}
function refs(file, text) {
  const result = [];
  for (const m of text.matchAll(
    /\]\(\s*(?:<([^>\n]+)>|((?:[^()\s\\]|\\.|(?:\([^()\n]*\)))+))|(?:src|href|poster)\s*=\s*["']([^"']+)["']|^\s*\[[^\]]+\]:\s*<?([^>\n\s]+)|\[\[([^|\]]+)/gim,
  )) {
    const raw = m.slice(1).find(Boolean);
    if (!raw || /^(?:[a-z]+:|\/)/i.test(raw)) continue;
    let src = raw
      .split(/[?#]/)[0]
      .replaceAll("&amp;", "&")
      .replace(/\\([ ()])/g, "$1");
    try {
      src = decodeURIComponent(src);
    } catch {}
    const key = join(dir(file), slash(src));
    if (!asset.test(key) || key.startsWith("../")) continue;
    result.push({
      key,
      src: slash(src),
      line: text.slice(0, m.index).split("\n").length,
    });
  }
  return result;
}
const size = (n) =>
  n < 1024
    ? n + " B"
    : n < 1048576
      ? (n / 1024).toFixed(1) + " KB"
      : (n / 1048576).toFixed(1) + " MB";
const date = (n) =>
  n
    ? new Date(n + 28800000).toISOString().slice(0, 16).replace("T", " ")
    : "待提交";
const sorted = (o) =>
  Object.fromEntries(
    Object.entries(o).sort(([a], [b]) => a.localeCompare(b, "en")),
  );
function scan(fetch = false, structureOnly = false) {
  for (const f of config)
    if (exists(f)) check(!fs.lstatSync(f).isSymbolicLink(), "配置不能是链接");
  const state = structureOnly ? null : gitState(fetch);
  const types = parseTypes(exists(structure) ? read(structure) : "");
  let seq = exists(order)
    ? read(order)
        .split(/\r?\n/)
        .map((x) => x.trim().replace(/\.md$/i, ""))
        .filter(Boolean)
    : [];
  const ids = exists(meta) ? JSON.parse(read(meta)) : {};
  check(
    new Set(Object.values(ids)).size === Object.keys(ids).length,
    "笔记 ID 重复",
  );
  const old =
    !structureOnly && git("ls-tree", "--name-only", "HEAD", meta)
      ? JSON.parse(git("show", "HEAD:" + meta))
      : {};
  const from = new Map(Object.entries(old).map(([k, v]) => [v, k]));
  const dates = structureOnly ? {} : articleDates(path.resolve("my-blog"));
  const nodes = new Map(),
    resources = new Map(),
    links = new Map(),
    texts = new Map(),
    digests = new Map();
  let words = 0,
    total = 0;
  walk(base, (key, folder) => {
    if (asset.test(key + "/")) {
      if (folder || structureOnly) return;
      const file = disk(key),
        length = fs.statSync(file).size;
      total += length;
      const sum = hash(fs.readFileSync(file));
      digests.set(sum, (digests.get(sum) || 0) + 1);
      resources.set(key, {
        key,
        name: path.basename(key),
        size: size(length),
        sum,
        length,
      });
      return;
    }
    if (!folder && !md.test(key)) return;
    const k = folder ? key : key.replace(md, "");
    const n = nodes.get(k) || {
      key: k,
      name: path.basename(k),
      folder: false,
      file: "",
      status: "",
      size: "",
      published: "",
      modified: "",
      words: 0,
    };
    nodes.set(k, n);
    if (folder) {
      n.folder = true;
      return;
    }
    check(!n.file, "同名文档 " + key);
    if (structureOnly) {
      n.file = key;
      return;
    }
    const text = read(disk(key)),
      f = "posts/" + key;
    texts.set(key, text);
    const d = dates[from.get(ids[f]) || f];
    n.file = key;
    n.status = state.flags[f] || "";
    n.published = date(d?.published);
    n.modified = date(d?.modified);
    n.size = size(fs.statSync(disk(key)).size);
    n.words = text.replace(/\s/g, "").length;
    words += n.words;
    for (const { key: target, line } of refs(key, text)) {
      if (!links.has(target)) links.set(target, []);
      links.get(target).push(key + "  L" + line);
    }
  });
  // Windows resolves file names case-insensitively. Never offer such files for cleanup.
  const byName = new Map(
    [...resources.keys()].map((k) => [k.toLowerCase(), k]),
  );
  for (const [k, v] of [...links]) {
    const actual = byName.get(k.toLowerCase());
    if (actual && actual !== k)
      links.set(actual, [...(links.get(actual) || []), ...v]);
  }
  for (const k of links.keys())
    if (!resources.has(k))
      resources.set(k, {
        key: k,
        name: path.basename(k),
        size: "—",
        missing: true,
      });
  for (const a of resources.values()) {
    const list = links.get(a.key) || [];
    a.count = list.length;
    a.duplicate = digests.get(a.sum) > 1;
    a.status = a.missing ? "失效" : !list.length ? "未引用" : "正常";
    a.detail = a.key + "\n" + list.join("\n");
  }
  const rank = (k) => {
    const i = seq.indexOf(k);
    return i < 0 ? Infinity : i;
  };
  const items = [...nodes.values()].sort(
    (a, b) =>
      rank(a.key) - rank(b.key) ||
      a.name.localeCompare(b.name, "zh-CN", { numeric: true }),
  );
  for (const n of items) {
    n.type = n.folder || types.has(n.key) ? kind(n.key, types) : "文章";
    n.custom = types.has(n.key);
    n.id = ids["posts/" + n.file] || "";
  }
  return {
    state,
    types,
    seq,
    ids,
    nodes,
    items,
    texts,
    assets: [...resources.values()],
    words,
    total: size(total),
  };
}
function persist(s) {
  const ids = {};
  for (const n of s.items)
    if (n.file) {
      const f = "posts/" + n.file;
      ids[f] = s.ids[f] || randomUUID();
    }
  const value = JSON.stringify(sorted(ids), null, 2) + "\n";
  if (!exists(meta) || read(meta).replaceAll("\r", "") !== value)
    save(meta, value);
}
function storeTypes(s) {
  save(
    structure,
    "# 自动规则：顶层分类，分类下为专题，专题下为章节。这里只列手动指定项。\n" +
      ["分类", "专题", "章节"]
        .map(
          (t) =>
            "[" +
            t +
            "]\n" +
            [...s.types]
              .filter((x) => x[1] === t)
              .map((x) => x[0] + "\n")
              .join(""),
        )
        .join(""),
  );
}
function rewrite(s, k, to) {
  const change = (x) => (inside(x, k) ? to + x.slice(k.length) : x);
  for (const [p, t] of [...s.types])
    if (inside(p, k)) {
      s.types.delete(p);
      if (to) s.types.set(change(p), t);
    }
  for (const [p, id] of Object.entries(s.ids)) {
    const key = p.slice(6).replace(md, "");
    if (inside(key, k)) {
      delete s.ids[p];
      if (to) s.ids["posts/" + change(key) + path.extname(p)] = id;
    }
  }
  s.seq = s.seq.filter((x) => to || !inside(x, k)).map(change);
  save(order, s.seq.join("\n") + "\n");
  storeTypes(s);
  save(meta, JSON.stringify(sorted(s.ids), null, 2) + "\n");
}

function move(s, n, to) {
  const k = n.key;
  safe(to);
  check(
    to &&
      !inside(to.toLowerCase(), k.toLowerCase()) &&
      !exists(disk(to)) &&
      !exists(disk(to + ".md")) &&
      !exists(disk(to + ".mdx")),
    "目标存在或是子目录",
  );
  if (n.folder) {
    walk(disk(k), () => {});
    for (const [file, text] of s.texts)
      for (const { key } of refs(file, text))
        check(
          inside(file, k) === inside(key, k),
          "跨目录资源引用，请先整理 " + file + " → " + key,
        );
  }
  const ext = path.extname(n.file);
  const dst = to + ext;
  if (n.file && dir(k) !== dir(to)) {
    for (const { key, src } of refs(n.file, s.texts.get(n.file))) {
      check(
        src.replace(/^\.\//, "").startsWith("assets/"),
        "相对资源路径需要手动处理 " + src,
      );
      const target = disk(join(dir(to), src));
      if (exists(disk(key))) {
        const b = fs.readFileSync(disk(key));
        if (exists(target))
          check(fs.readFileSync(target).equals(b), "资源重名 " + src);
        else save(target, b);
      }
    }
  }
  if (n.folder) {
    remember(disk(k));
    remember(disk(to));
  }
  if (n.file) {
    remember(disk(n.file));
    remember(disk(dst));
  }
  if (n.folder) fs.renameSync(disk(k), disk(to));
  try {
    if (n.file) fs.renameSync(disk(n.file), disk(dst));
  } catch (e) {
    if (n.folder) fs.renameSync(disk(to), disk(k));
    throw e;
  }
  rewrite(s, k, to);
}
function importFiles(s, q) {
  const plan = new Map();
  const dest = s.nodes.get(q.key);
  const replace = q.replace && dest?.file;
  const parent = replace ? dir(dest.key) : q.key;
  check(!parent || s.nodes.get(parent)?.folder, "目标不是文件夹");
  function queue(file, key) {
    safe(key);
    const data = fs.readFileSync(file);
    const id = key.toLowerCase();
    if (plan.has(id)) {
      check(plan.get(id).data.equals(data), "导入文件重名 " + key);
      return;
    }
    const target = disk(key);
    const old = exists(target) ? fs.readFileSync(target) : null;
    if (old?.equals(data)) return;
    check(!old || !asset.test(key), "资源重名且内容不同，请先改名 " + key);
    plan.set(id, { key, data, old });
  }
  let to = "";
  for (const src of q.files) {
    const st = fs.lstatSync(src);
    check(
      !inside(
        slash(path.resolve(src)).toLowerCase(),
        slash(base).toLowerCase(),
      ),
      "库内请拖动列表中的条目",
    );
    check(!st.isSymbolicLink(), "不能导入链接");
    const name = path.basename(src),
      target = join(parent, name);
    if (st.isDirectory()) {
      check(!replace, "不能用目录替换文档");
      walk(src, (k, isDir) => {
        if (!isDir && (md.test(k) || asset.test(k)))
          queue(path.join(src, k), join(target, k));
      });
    } else {
      check(md.test(name), "请拖入 Markdown 文件或文件夹");
      if (replace) {
        check(
          q.files.length === 1 &&
            path.extname(name) === path.extname(dest.file),
          "替换需要单个同格式文件",
        );
        to = target.replace(md, "");
      }
      queue(src, target);
      for (const { src: rel } of refs(name, read(src))) {
        if (!/^(\.\/)?assets\//.test(rel) || rel.split("/").includes(".."))
          continue;
        const res = path.resolve(
          path.dirname(src),
          safe(rel.replace(/^\.\//, "")),
        );
        if (
          exists(res) &&
          fs.realpathSync(res).toLowerCase() === res.toLowerCase()
        )
          queue(res, join(parent, rel));
      }
    }
  }
  const updates = [...plan.values()];
  const summary = updates.map((x) => [
    x.key,
    hash(x.data),
    x.old ? hash(x.old) : "",
  ]);
  const token = hash(JSON.stringify(summary));
  if (
    (q.files.length > 1 ||
      fs.statSync(q.files[0]).isDirectory() ||
      (!replace && updates.some((x) => x.old))) &&
    updates.length &&
    q.token !== token
  )
    return {
      confirm:
        "增量导入，未列出的文件保留。新增 " +
        updates.filter((x) => !x.old).length +
        "，覆盖 " +
        updates.filter((x) => x.old).length +
        "\n" +
        updates
          .slice(0, 15)
          .map((x) => (x.old ? "覆盖  " : "新增  ") + x.key)
          .join("\n") +
        (updates.length > 15 ? "\n…" : ""),
      token,
    };
  if (to && to !== dest.key) move(s, dest, to);
  for (const x of updates) save(disk(x.key), x.data);
  return {
    movedTo: to && to !== dest.key ? to : undefined,
    message: "导入完成 · 写入 " + updates.length + " 个文件，相同内容已跳过",
  };
}
function recycle(k) {
  const file = disk(k);
  check(k && exists(file), "路径不存在");
  remember(file);
  run(
    "powershell.exe",
    [
      "-NoProfile",
      "-NonInteractive",
      "-Command",
      "$ErrorActionPreference='Stop'; Add-Type -AssemblyName Microsoft.VisualBasic; $p=$env:EASYBLOG_ITEM; if([IO.Directory]::Exists($p)){[Microsoft.VisualBasic.FileIO.FileSystem]::DeleteDirectory($p,'OnlyErrorDialogs','SendToRecycleBin','ThrowException')}else{[Microsoft.VisualBasic.FileIO.FileSystem]::DeleteFile($p,'OnlyErrorDialogs','SendToRecycleBin','ThrowException')}",
    ],
    { env: { ...env, EASYBLOG_ITEM: file } },
  );
}
function validate() {
  const opts = {
    cwd: path.resolve("my-blog"),
    timeout: 300000,
    env: { ...env, BASE_PATH: "/EasyBlog" },
  };
  for (const task of [
    "node_modules\\.bin\\astro.cmd check",
    "node_modules\\.bin\\astro.cmd build",
    "node_modules\\.bin\\pagefind.cmd --site dist",
    "node scripts/verify.mjs",
    "node scripts/legacy-links.mjs",
  ]) {
    try {
      run("cmd.exe", ["/d", "/c", task], opts);
    } catch (e) {
      throw Error((e.stdout + "\n" + e.stderr).slice(-1700));
    }
  }
}
function main(q) {
  if (q.op === "remote") return gitState(true);
  let s = scan(
    ["commit", "publish", "refresh"].includes(q.op),
    ["sort", "type"].includes(q.op),
  );
  const n = s.nodes.get(q.key);
  const state = s.state;
  if (q.op === "undo") {
    check(!state.blocked || state.blocked.includes("笔记以外"), state.info);
    return undo(state.head, q.id);
  }
  return record(q, state?.head ?? git("rev-parse", "HEAD"), () =>
    execute(q, s, n, state),
  );
}
function execute(q, s, n, state) {
  switch (q.op) {
    case "scan":
    case "refresh":
      return {
        state,
        undo: history(state.head),
        items: s.items,
        assets: s.assets,
        words: s.words,
        total: s.total,
      };
    case "search":
      return {
        keys: [...s.texts]
          .filter(([k, v]) =>
            (k + v).toLowerCase().includes(q.text.toLowerCase()),
          )
          .map(([k]) => k.replace(md, "")),
      };
    case "type":
      check(n, "请选择笔记或文件夹");
      if (q.value === "自动") s.types.delete(n.key);
      else {
        check(["分类", "专题", "章节"].includes(q.value), "类型错误");
        s.types.set(n.key, q.value);
      }
      storeTypes(s);
      break;
    case "create": {
      const key = join(q.key, safe(q.name));
      check(
        !q.name.includes("/") &&
          q.name &&
          !/^assets$/i.test(q.name) &&
          (!q.key || n?.folder),
        "请检查名称或目标位置",
      );
      const f = disk(key);
      remember(q.folder || md.test(f) ? f : f + ".md");
      if (q.folder) fs.mkdirSync(f);
      else {
        fs.writeFileSync(md.test(f) ? f : f + ".md", "", { flag: "wx" });
        persist(scan());
      }
      break;
    }
    case "move":
      check(
        n &&
          q.name &&
          !q.name.includes("/") &&
          !/^assets$/i.test(q.name) &&
          (!q.parent || s.nodes.get(q.parent)?.folder),
        "无效目标",
      );
      move(s, n, join(q.parent, safe(q.name)));
      return { message: "已完成", movedTo: join(q.parent, q.name) };
    case "sort": {
      const keys = s.items
        .filter((x) => dir(x.key) === dir(n.key))
        .map((x) => x.key);
      check(keys.includes(q.target) && n.key !== q.target, "仅支持同级排序");
      keys.splice(keys.indexOf(n.key), 1);
      keys.splice(keys.indexOf(q.target) + (q.after ? 1 : 0), 0, n.key);
      save(
        order,
        [...s.seq.filter((x) => !keys.includes(x)), ...keys].join("\n") + "\n",
      );
      break;
    }
    case "import": {
      const result = importFiles(s, q);
      if (!result.confirm) persist(scan());
      return result;
    }
    case "delete":
      check(n, "请选择笔记");
      if (n.folder) {
        const external = s.assets.filter(
          (x) =>
            inside(x.key, n.key) &&
            x.count &&
            x.detail
              .split("\n")
              .slice(1)
              .some((l) => !l.startsWith(n.key + "/")),
        );
        check(!external.length, "有其他笔记正在引用此目录中的资源");
        recycle(n.key);
      }
      if (n.file) recycle(n.file);
      rewrite(s, n.key, "");
      break;
    case "clean":
      for (const k of q.files)
        check(
          s.assets.some((x) => x.key === k && !x.missing && !x.count),
          "只能清理未引用资源",
        );
      for (const k of q.files) recycle(k);
      break;
    case "publish": {
      check(
        state.publish && state.head === q.head,
        "请先同步 main 并刷新，确认没有待提交的笔记",
      );
      const remote = git("remote", "get-url", "origin");
      check(
        /^(?:git@github\.com:|https:\/\/github\.com\/|ssh:\/\/git@github\.com\/)Trite-Jia\/EasyBlog(?:\.git)?$/i.test(
          remote,
        ),
        "远程仓库不是 Trite-Jia/EasyBlog",
      );
      return { sha: state.head };
    }
    case "commit": {
      check(
        state.commit && q.head === state.head,
        "仓库状态已改变，请刷新后重新提交",
      );
      const changed = Object.keys(state.flags).length > 0;
      check(changed === (q.message != null), "待提交状态已变化，请刷新后重试");
      const message = changed ? q.message.trim().replaceAll("\r\n", "\n") : "";
      check(!changed || message, "提交说明不能为空");
      if (changed) persist(s);
      const version = () =>
        hash(
          git("diff", "--raw", "HEAD") +
            Object.keys(state.flags)
              .filter((f) => state.flags[f] === "修改")
              .map((f) => hash(fs.readFileSync(f)))
              .join("") +
            Object.keys(state.flags)
              .filter((f) => state.flags[f] === "新增")
              .map((f) => hash(fs.readFileSync(f)))
              .join(""),
        );
      const checked = version();
      const before = git("status", "--porcelain=v1", "-z", "-uall");
      validate();
      const now = gitState(true);
      check(
        version() === checked &&
          now.head === state.head &&
          now[q.op] &&
          git("status", "--porcelain=v1", "-z", "-uall") === before,
        "仓库状态发生变化，请刷新",
      );
      if (changed) {
        const files = Object.keys(now.flags);
        git("--literal-pathspecs", "add", "-A", "--", ...files);
        try {
          run(
            "git",
            [
              "--literal-pathspecs",
              "commit",
              "--only",
              "-F",
              "-",
              "--",
              ...files,
            ],
            {
              stdio: ["pipe", "pipe", "pipe"],
              input: message,
            },
          );
        } catch (e) {
          git("--literal-pathspecs", "restore", "--staged", "--", ...files);
          throw e;
        }
      }
      clearHistory();
      const head = git("rev-parse", "HEAD");
      try {
        git("push", "origin", head + ":refs/heads/main");
      } catch {
        throw Error(
          "本地提交已保留，但推送失败。请检查网络、SSH 或远程分支，刷新后可点击「提交并推送」重试。",
        );
      }
      return { message: "已推送到 main，尚未发布", sha: head };
    }
    default:
      throw Error("未知操作");
  }
  return { message: "已完成" };
}
try {
  process.stdout.write(
    JSON.stringify(
      main(JSON.parse(fs.readFileSync(0, "utf8").replace(/^\uFEFF/, ""))),
    ),
  );
} catch (e) {
  process.stdout.write(JSON.stringify({ error: e.message.slice(-1900) }));
  process.exitCode = 1;
}
