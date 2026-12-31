export function parseTypes(text) {
  const types = new Map();
  let type;
  for (const raw of text.split(/\r?\n/)) {
    const line = raw.trim();
    if (!line || line.startsWith("# ")) continue;
    if (/^\[(分类|专题|章节)\]$/.test(line)) type = line.slice(1, -1);
    else if (!type || types.has(line)) throw Error("结构配置错误 " + line);
    else types.set(line, type);
  }
  return types;
}
export function kind(key, types) {
  if (types.has(key)) return types.get(key);
  const i = key.lastIndexOf("/");
  if (i < 0) return "分类";
  return kind(key.slice(0, i), types) === "分类" ? "专题" : "章节";
}
