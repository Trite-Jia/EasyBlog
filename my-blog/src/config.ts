export const profile = {
  brand: "EasyBlog",
  name: "Trite Jia",
  bio: "记录编程、技术探索与生活中的思考。",
  github: "https://github.com/Trite-Jia",
  nav: [
    ["首页", ""],
    ["文章", "articles/"],
    ["归档", "archive/"],
  ],
  featured: ["python-iterator", "docker-image"],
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
