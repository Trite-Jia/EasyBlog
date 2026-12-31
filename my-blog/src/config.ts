export const profile = {
  brand: "EasyBlog",
  headline: "技术手记",
  bio: "记录编程、技术探索与生活中的思考。",
  github: "https://github.com/Trite-Jia",
  nav: [
    ["首页", ""],
    ["文章", "articles/"],
    ["分类", "categories/"],
    ["归档", "archive/"],
  ],
  featured: ["notes/Python/包与模块", "notes/工具/Docker"],
  giscus: {
    repo: "Trite-Jia/EasyBlog",
    repoId: "",
    category: "Announcements",
    categoryId: "",
  },
};
export const base = import.meta.env.BASE_URL.replace(/\/?$/, "/");
export const url = (path = "") => base + path;
export const absolute = (path = "") =>
  new URL(url(path), import.meta.env.SITE).href;
