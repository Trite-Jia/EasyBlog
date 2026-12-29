---
title: Docker 镜像分层与构建缓存
category: Docker
tags: [Docker, 工程实践]
summary: 一次源码修改为何会触发重新安装依赖？用一个小型 Dockerfile 拆解镜像分层和构建缓存。
---

改了一行页面标题，构建日志里却又出现了整段依赖安装过程。想知道时间花在哪里，可以先把 Dockerfile 从头到尾读一次，标记每条指令依赖的输入。

## 先分离变化频率

一个常见的写法是先复制整个项目，再运行 `npm ci`。这样源文件、文档和锁文件都会成为复制步骤的输入。任意一个变化都可能影响后面的安装步骤。

```dockerfile
FROM node:24-alpine AS build
WORKDIR /app
COPY package.json package-lock.json ./
RUN npm ci
COPY . .
RUN npm run build

FROM nginx:alpine
COPY --from=build /app/dist /usr/share/nginx/html
```

这个例子假设项目有锁文件，构建产物放在 dist 目录，安装时也无需访问源码。只改页面标题，前面安装依赖的层就有机会复用。

## 读懂缓存链

```mermaid
flowchart LR
  A[基础镜像] --> B[复制锁文件]
  B --> C[安装依赖]
  C --> D[复制源码]
  D --> E[编译静态文件]
  E --> F[运行镜像]
```

箭头表示这里的输入依赖。多阶段构建只把编译结果带入最终镜像，构建工具可以留在第一阶段。

## 缩小构建上下文

给项目补一个 `.dockerignore`，避免将本地安装的模块覆盖到容器里。

```text
node_modules
dist
.git
*.log
.env*
```

> [!WARNING]
> 如果安装脚本会读取源码，记得在安装前复制相应文件。缓存命中必须以正确的输入为前提。

## 做一次对照实验

1. 执行 `docker build --progress=plain -t blog:test .`。
2. 修改一行页面文案，再执行一次，查看安装步骤是否标记为 CACHED。
3. 更新一项依赖及其锁文件，再次构建。这次应当重新执行安装。

每次只改一个输入，构建日志就成了判断缓存边界的可靠证据。
