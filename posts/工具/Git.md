[gitcheatsheet.pdf](assets/gitcheatsheet-20260728220440-jpj8fu5.pdf)

## 版本控制是什么？

　　记录文件或项目随时间变化的系统，可随时回溯历史版本。

|阶段|特点|代表工具|
| ------| ------------------------------------------------------------------------| ------------------------|
|**本地版本控制**|在本地用简单数据库记录每次修改|RCS（仍有人用）|
|**集中式版本控制**|有中央服务器存放所有版本，客户端从服务器拉取/提交|CSV、Subversion（SVN）|
|**分布式版本控制（Git）**|每个客户端都完整复制整个仓库（含历史），服务器挂了也可从任意客户端恢复|**Git**|

## Git 核心概念（三个区域）

|区域|说明|
| ------| --------------------------------------------|
|**工作区（Working Directory）**|你本地修改文件的目录|
|**暂存区（Staging Area / Index）**|选择性地存放已修改好的文件，准备提交|
|**本地仓库（Local Repository）**|每次 ​`commit` 后生成一个新版本，永久保存在本地|

# 本地操作

### 1. 初始化仓库

　　`git init` —— 在当前文件夹初始化一个空的 Git 仓库

　　执行 ​`git init`​ 后，你只是**创建了一个 Git 仓库**：当前目录下多了一个隐藏的 ​`.git` 目录，Git 开始管理这个目录。此时：

- 已有文件不会被自动跟踪；
- 还没有任何提交；
- 还需要配置提交者身份、添加文件、提交。

　　你可以按这个顺序开始。

## 1. 先确认仓库状态

```bash
git status
```

```TXT
E:\Desktop\gitLearn>git status
On branch master

No commits yet

nothing to commit (create/copy files and use "git add" to track)
```

　　你会看到类似：

- 当前在哪个分支，比如 ​`On branch master`​ 或 ​`main`；
- 哪些文件未跟踪：​`Untracked files`；【也就是是否有新文件】
- 还没有提交：​`No commits yet`。【也就是暂存区状态】

　　`git status` 是你以后最常用的命令之一。

## 2. 配置提交者身份（如果之前没配过）

　　Git 每次提交都要记录作者信息。第一次用 Git 通常要配置：

```bash
git config --global user.name "你的名字"
git config --global user.email "你的邮箱"
```

　　检查配全局置：

```bash
git config --global --list
```

　　如果你只想对当前仓库配置，去掉 ​`--global`：

```bash
git config user.name "你的名字"
git config user.email "你的邮箱"
```

　　‍

　　如果只关心每次 commit 会用哪个账号，可直接看：

```Bash
git config user.name
git config user.email
```

　　若需要按仓库切换身份（例如某几个私有仓库用独立邮箱），在对应仓库目录下执行：

```Bash
git config --local user.name "你的名字"
git config --local user.email "你的邮箱"
```

## 3. 创建或准备文件

　　比如创建一个 ​`README.md`：

```bash
echo "# 我的第一个 Git 仓库" > README.md
```

　　然后再看状态：

```bash
git status
```

　　你会看到 ​`README.md` 是未跟踪文件。

## 4. 把文件加入暂存区

```bash
git add README.md
```

　　或者添加当前目录所有变化：

```bash
git add .
```

　　`git add`​ 的意思是：**把文件变化放入暂存区，准备提交**。  
它不是“保存到 Git 历史”，只是“挑选这次要提交的内容”。

　　再看状态：

```bash
git status
```

　　会看到 ​`Changes to be committed`。

## 5. 做第一次提交

```bash
git commit -m "Initial commit"
```

　　提交后，这次文件快照就进入 Git 历史了。

　　查看提交记录：

```bash
E:\Desktop\gitLearn>git log
commit 9e4a451d32124c74c9b173b66dc2fa59e5469702 (HEAD -> master)
Author: Trite Jia <2697087511@qq.com>
Date:   Mon Nov 23 16:12:40 2026 +0800

    Initial commit

E:\Desktop\gitLearn>git log --oneline
9e4a451 (HEAD -> master) Initial commit
```

## 6. 继续修改并查看差异

　　修改文件后：

```bash
git status
git diff
```

- `git status`：看哪些文件变了；
- `git diff`：看具体改了什么；
- `git add`​ 后再 ​`git diff --staged`：看暂存区里的变化。

　　然后再提交：

```bash
git add README.md
git commit -m "Update README"
```

　　‍

　　修改 README.md 文件，新增 erQiGongShe.txt。

```bash
E:\Desktop\gitLearn>git status
On branch master
Changes not staged for commit:
  (use "git add <file>..." to update what will be committed)
  (use "git restore <file>..." to discard changes in working directory)
        modified:   README.md

Untracked files:
  (use "git add <file>..." to include in what will be committed)
        erQiGongShe.txt

no changes added to commit (use "git add" and/or "git commit -a")
```

　　`git status` 可以看到新文件，有改变的文件，以及暂存区中的准备提交的文件

```bash
E:\Desktop\gitLearn>git add README.md

E:\Desktop\gitLearn>git status
On branch master
Changes to be committed:
  (use "git restore --staged <file>..." to unstage)
        modified:   README.md

Untracked files:
  (use "git add <file>..." to include in what will be committed)
        erQiGongShe.txt
```

　　‍

　　全部放入暂存区准备提交

```bash
E:\Desktop\gitLearn>git add .

E:\Desktop\gitLearn>git status
On branch master
Changes to be committed:
  (use "git restore --staged <file>..." to unstage)
        modified:   README.md
        new file:   erQiGongShe.txt
```

　　全部都放入暂存区之后，​`git diff` 什么都没有

```bash
E:\Desktop\gitLearn>git diff

E:\Desktop\gitLearn>
```

　　‍

　　于是打算撤回暂存区里面的文件。

```bash
E:\Desktop\gitLearn>git restore --staged README.md erQiGongShe.txt

E:\Desktop\gitLearn>git status
On branch master
Changes not staged for commit:
  (use "git add <file>..." to update what will be committed)
  (use "git restore <file>..." to discard changes in working directory)
        modified:   README.md

Untracked files:
  (use "git add <file>..." to include in what will be committed)
        erQiGongShe.txt

no changes added to commit (use "git add" and/or "git commit -a")

E:\Desktop\gitLearn>git diff
diff --git a/README.md b/README.md
index be344d2..455feff 100644
--- a/README.md
+++ b/README.md
@@ -1 +1,4 @@
-"# <CE>ҵĵ<DA>һ<B8><F6> Git <B2>ֿ<E2>"
+˪<B4><F2><C7><E0><CB><C9><CB>ɸ<FC><C7>࣬ѪȾ<BA><EC><C6><EC><C6><EC><B8>□죬<C4>Ͻ<AE><C8><FD><D4><C2><C6><F0><D1><FD><CE>
<U+D8EC>С<BD><AB><BD><F1><B3><AF>ս<B6><F1><B7>硣
+
+<C9><E1><C9><FA><CD><FC><CB><C0>Ϊ<B8><EF><C3>□<AC><C1><D9>Σ<BE><CD><D2><E5><C8>Դ<D3><C8>ݣ<AC>һƬ<B5><A4><D0><C4>Ϊ<C8>
<CB><C3><F1><A3><AC><CA><C4><CB><C0><D6><D2><D3><DA>ë<D4><U+F6AE3><A1>
+
```

　　我发现有乱码，这是因为这个文件的编码是 ANSI，我也不知道为何，于是我设置完文件编码再重新 git diff 之后

```bash
E:\Desktop\gitLearn>git diff
diff --git a/README.md b/README.md
index be344d2..1d2617d 100644
--- a/README.md
+++ b/README.md
@@ -1 +1,4 @@
-"# <CE>ҵĵ<DA>һ<B8><F6> Git <B2>ֿ<E2>"
+霜打青松松更青，血染红旗旗更红，南疆三月起妖雾，小将今朝战恶风。
+
+舍生忘死为革命，临危就义仍从容，一片丹心为人民，誓死忠于毛泽东！
+
```

　　可以看到之前的内容还是乱码，但是当前的内容的编码确实正常了。

　　‍

　　`git diff` 会展示当前尚未进入暂存区的修改，不展示新的文件内容，只展示修改，一旦进入暂存区，就不会看到该文件的修改，因此它看到的是还未被 git 记录的修改

　　`git diff --staged` 展示暂存区相比于上次提交的新内容，也就是这次打算提交的修改或者新文件有哪些

　　‍

　　`git restore --staged 文件名1 文件名2` 取消暂存

　　`git restore --staged src/` 取消暂存一整个文件夹

　　`git restore --staged .` 取消暂存所有文件

　　‍

　　`git show 提交ID`​ 查看某一次提交了什么样的内容，比如新文件或者新修改之类的。与 ​`git diff --staged` 展示的内容一样，只不过前者是查看某次提交，后者是查看当前的暂存区。

　　‍

```bash
E:\Desktop\gitLearn>git status
On branch master
Changes to be committed:
  (use "git restore --staged <file>..." to unstage)
        modified:   erQiGongShe.txt

Changes not staged for commit:
  (use "git add <file>..." to update what will be committed)
  (use "git restore <file>..." to discard changes in working directory)
        modified:   erQiGongShe.txt
```

　　文件的一部分在暂存区，一部分还在工作区修改。

　　此时执行 ​`git restore 文件名` 的话，在工作区的部分的修改就会直接丢失

　　查看所有提交的简洁历史：​`git log --oneline --graph --all`

　　‍

　　‍

```bash
E:\Desktop\gitLearn>git log --oneline
8857566 (HEAD -> master) 民主
609e8ec 换新天
177a553 add a new file
9e4a451 Initial commit
```

　　HEAD 表示当前位置，master 代表该分支的名字，分支的名字代表该分支的最新提交

　　‍

　　‍

　　列出历史提交最常用的是 ​`git log`​。但要注意：​**​`git log`​**​ **列的是“从当前 HEAD 可达的提交历史”** ，而 ​`git reflog`​ 列的是“HEAD 曾经移动过的所有记录”。你之前用了 ​`reflog`，两者差别很大。

## 1. 最基本的列出所有提交

```bash
git log
```

　　从当前 ​`HEAD` 开始，按时间倒序列出所有能追溯到的提交。输出包含提交 ID、作者、日期、提交说明。

## 2. 一行一个提交（最常用）

```bash
git log --oneline
```

　　输出类似：

```text
8857566 (HEAD -> master) 民主
609e8ec 换新天
177a553 add a new file
9e4a451 Initial commit
```

　　简洁、适合日常看历史。

## 3. 显示分支和 HEAD 指向

```bash
git log --oneline --decorate
```

　　`--decorate`​ 显示分支、标签、​`HEAD` 指向。也可以直接：

```bash
git log --oneline --decorate --graph
```

　　加 ​`--graph` 可以看到分支合并的图形结构

## 4. 列出所有分支的提交

　　默认 ​`git log` 只显示当前分支可达的提交。如果其他分支有提交你看不到，用：

```bash
git log --oneline --all
```

　　`--all` 表示列出所有引用（所有分支、标签等）可达的提交，此时不局限于当前所在的提交节点之前的提交，也会显示之后的提交。

　　‍

## 6. 看某几个提交之间的历史

```bash
git log --oneline 177a553..8857566
```

　　表示“从 ​`177a553`​ 之后到 ​`8857566`​ 的提交”，不包含 ​`177a553` 本身。

## 7. 只看某个文件的历史

```bash
git log --oneline -- README.md
```

　　注意 ​`--` 后面是路径，用来区分“分支名”和“文件名”。

　　‍

## 9. ​`git log`​ 和 ​`git reflog` 的区别

　　这是重点：

|命令|列出什么|
| ------| -------------------------------------------------------------------|
|`git log`|从当前 HEAD 或指定引用**可达**的提交历史|
|`git reflog`|`HEAD`​ 曾经指向过的**所有位置**，包括被 reset、切换分支、变基后“看不到”的提交|

　　举例：如果你 ​`git reset --hard`​ 回退，​`git log`​ 里新提交可能消失了，但 ​`git reflog` 还能看到它们，可用于找回。

　　查看所有 reflog：

```bash
git reflog
```

　　查看所有引用的 reflog：

```bash
git reflog show --all
```

　　‍

## 一句话总结

- 看当前分支历史：​`git log --oneline`
- 看带分支/HEAD 标记：​`git log --oneline --decorate`
- 看所有分支：​`git log --oneline --all --decorate --graph`
- 看 HEAD 移动记录、找回“丢失”提交：​`git reflog`
- `git log`​ 看**提交链**，​`git reflog`​ 看**HEAD 移动日志**。

　　‍

　　‍

　　你执行的是：

　　bash

```
git switch --detach 8857566
```

　　`--detach`​ 的含义是：**让 HEAD 直接指向这个提交，不要指向任何分支**。它**让 HEAD 临时指向某个提交，与旧版本的 checkout 作用一样，此时处于游离状态。**

　　所以即使 ​`8857566`​ 恰好是 ​`master` 当前指向的最新提交，结果仍然是：

　　text

```
HEAD -> 8857566        （分离，直接指向提交）
master -> 8857566      （分支仍然指向这个提交）
```

　　两者指向同一个提交，但​**指向方式不同**：

- `HEAD -> master -> 8857566` 是“在 master 分支上”；
- `HEAD -> 8857566` 是“HEAD 分离，不在任何分支上”。

　　`git status`​ 的 ​`HEAD detached at 8857566` 就是在告诉你后者。

## **验证一下**

　　bash

```
git branch --show-current
```

　　在 detached HEAD 下输出为**空**。

　　‍

　　‍

　　‍

　　‍

### 6. 回滚（重置）版本

- `git reset --hard <commit-id>` —— 回滚到指定 commit，并丢弃这个提交之后的所有修改（慎用）
- `git reflog` 是查看提交和回滚记录，也就是头部的移动情况
- 若回滚后想回到未来版本，先用 `git reflog`​ 找到目标 commit id，再 `reset`

### 7. 比较差异（git diff）

- `git diff`​ —— 比较 **工作区** 与 **暂存区** 的差异
- `git diff --staged`​（或 `--cached`​）—— 比较 **暂存区** 与 **最近一次 commit（HEAD）**  的差异
- 也可比较两个 commit 或工作区与指定 commit，用法类似

### 8. 删除文件

- `git rm <文件名>` —— 删除工作区和暂存区中的文件（并记录删除动作，需 commit 生效）

### 9. 撤销工作区的修改

- `git checkout -- <文件名>`​ —— 用 **最近 commit 的版本** 覆盖工作区文件（丢弃未暂存的修改）

### 10. 撤销暂存区的修改（取消 add）

- `git reset HEAD <文件名>` —— 将暂存区内容重置为 HEAD 版本，但工作区修改保留，也就是把暂存区的文件再拿到工作区

### 11. 临时储藏（stash）

- `git stash` —— 将当前工作区/暂存区的修改保存到“储藏区”，使工作区恢复干净（用于处理紧急 bug）
- `git stash pop` —— 将储藏区的内容恢复到工作区，并删除储藏记录

---

## 六、分支操作（Git 的强项）

### 1. 查看分支

- `git branch`​ —— 列出本地所有分支（当前分支前有 `*` 号）

### 2. 创建分支

- `git switch -c <新分支名>`​ —— 创建并切换到新分支（官方推荐，避免与 `checkout` 混淆）
- 传统方式：`git checkout -b <新分支名>`（仍可用）

### 3. 切换分支

- `git switch <分支名>` —— 切换到已有分支

### 4. 合并分支

- 当前在目标分支（如 `master`）上，执行：
  - `git merge <要合并过来的分支>` —— 将指定分支合并到当前分支
- 如果合并时没有分歧，会执行 **Fast-forward**（快速合并）

### 5. 删除分支

- `git branch -d <分支名>` —— 删除已合并的分支
- `git branch -D <分支名>` —— 强制删除未合并的分支（慎用）

### 分支合并原理图解（视频中讲解）

- 合并时找到两个分支的 **共同祖先 commit**，连同两个分支的最新 commit，进行三方合并，生成一个新的合并 commit。

---

# 七、远程操作（与 GitHub / GitLab 等协作）

### 1. 克隆远程仓库

- `git clone <远程仓库URL>` —— 将远程仓库完整复制到本地（含所有历史）

### 2. 添加远程仓库（已有本地仓库时）

- `git remote add origin <URL>`​ —— 关联本地仓库到远程（一般 `origin` 为远程默认别名）

### 3. 推送到远程

- `git push origin <分支名>`​（如 `git push origin master`）—— 将本地分支推送到远程
- 首次推送可能要设置上游：`git push -u origin master`

### 4. 从远程拉取

- `git pull`​ —— 拉取远程分支并与本地当前分支合并（相当于 ​`git fetch`​ + ​`git merge`）
- `git fetch` —— 仅下载远程更新，不自动合并（可检查后再合并）

　　‍

　　‍

　　Git 与远程仓库交互的核心命令围绕​**连接管理**​、​**拉取与合并**​、**推送与清理**以及**分支/标签同步**展开。

## 1. 远程仓库管理（​`git remote`）

|**命令**|**作用**|**示例**|
| ------| --------------------------------------| ------|
|`git remote -v`|查看已配置的远程仓库别名及对应 URL|`origin  https://... (fetch)`|
|`git remote add <name> <url>`|添加远程仓库别名|`git remote add origin git@github.com:user/repo.git`|
|`git remote set-url <name> <url>`|修改远程地址（常用于 HTTPS 切 SSH）|`git remote set-url origin git@github.com:user/repo.git`|
|`git remote rename <old> <new>`|重命名远程仓库别名|`git remote rename origin upstream`|
|`git remote remove <name>`|移除远程配置（不影响远端仓库本身）|`git remote remove upstream`|
|`git remote show <name>`|查看远程分支映射、跟踪状态及推送策略|`git remote show origin`|

## 2. 获取与同步远端变更

- **​`git fetch <remote>`​** ​：只下载远端最新对象和 ​`refs/remotes/<remote>/*`​ 引用，**不修改**当前工作区和本地分支。最适合在合并前审查差异。
- **​`git pull <remote> <branch>`​** ​：等价于 ​`git fetch`​ + ​`git merge`​（加 ​`--rebase`​ 则变为 ​`fetch`​ + ​`rebase`）。
- **​`git clone <url>`​** ​：首次克隆仓库，自动创建 ​`origin` 并建立默认分支跟踪。

```Bash
# 推荐的日常同步方式：先看再合
git fetch origin
git log --oneline HEAD..origin/main
git merge --ff-only origin/main
```

## 3. 推送与跟踪分支（​`git push`）

|**命令**|**作用**|
| ------| ------------------------------------------------------------------|
|`git push -u <remote> <branch>`|推送本地分支并建立上游跟踪关系（之后可直接​`git push`​/​`git pull`）|
|`git push <remote> <local>:<remote>`|推送并指定不同的远端分支名|
|`git push <remote> --delete <branch>`|删除远程分支|
|`git push --force-with-lease`|仅在远端分支仍指向你预期提交时强制推送（比​`--force`​安全，适合​`rebase`后）|
|`git push <remote> --tags`|推送本地所有标签|

## 4. 清理失效引用与查看远程分支

- **​`git fetch --prune`​**​  **/**  ​**​`git remote prune <remote>`​** ​：清理本地已缓存、但远端已被删除的 ​`origin/*` 跟踪分支。
- **​`git branch -r`​**：列出本地已知的远程跟踪分支。
- **​`git ls-remote <remote>`​** ：直接查询远端当前的分支与 tag 指针（无需下载完整对象）。

## 常见多仓库/协作场景

1. **Fork 工作流**​：用 ​`origin`​ 指向自己的 Fork，​`upstream`​ 指向原仓库，通过 ​`git fetch upstream && git rebase upstream/main` 跟进上游。
2. **本地分支与远端分叉**​：若 ​`git pull`​ 提示非快进（non-fast-forward），优先确认是否需要 ​`git pull --rebase`​ 或先 ​`git fetch`​ 检查冲突，避免盲目 ​`--force`。

　　‍

　　‍

---

## 八、视频中的 Cheatsheet 结构（总览）

|区块|包含命令|
| ----------| -------------------------------------------|
|初始化|`init`​, `config`|
|本地操作|`add`​, `commit`​, `status`​, `log`​, `reset`​, `diff`​, `rm`​, `checkout`​, `stash`​ / `pop`|
|分支操作|`branch`​, `switch`​, `merge`​, `branch -d`|
|远程操作|`clone`​, `push`​, `pull`​, `fetch`|

---

## 九、实用小贴士

- 回滚后找不到 commit id 时，用 `git reflog` 找回所有操作记录。
- `git checkout`​ 有“撤销修改”和“切换分支”两种功能，易混淆，**推荐使用** **​`git switch`​**​ **进行分支切换**。
- `git stash` 在紧急修复 bug 时非常有用，可以临时保存未完成的工作。
- 每次提交前用 `git status`​ 和 `git diff` 确认修改内容。
- 远端仓库托管平台：GitHub、GitLab、Gitee（码云）等。

---

> 本笔记覆盖视频中讲解的所有命令和场景。建议下载配套 Cheatsheet（见视频简介/评论）并打印，随时查阅。学习过程中多动手实践，加深记忆。

　　‍

　　‍

　　在 `.git`​ 文件夹中，有个 `objects`​ 文件夹，里面保存了 `git` 运行的所产生的数据。在这个文件夹下，有很多文件，文件名是哈希值，是针对文件内容的哈希值。

　　下面是在工作区新增的 `1.txt`​ 和 `2.txt`​，内容完全一致，都是 `11111`​ 。当它们被添加到暂存区时，git 会根据其文件内容生成哈希值，哈希值作为文件名存储到 `objects`​ 中，`11111`​ 作为其文件内容，就这样在 objects 中新增了一份文件，由于 `1.txt`​ `2.txt` 文件内容一样，把它俩同时加入暂存区只会生成一份文件。

　　加入暂存区提交之后，`objects`​ 中会多出两个文件，同样的，文件名都是内容的哈希值。一个文件存储本次提交记录，会记录上次提交记录是在 `objects` 哪个文件存储的，这样方便回滚记录其双亲文件的文件名，也就是一个哈希值。提交记录文件中还会存储 作者，提交者，提交备注，两次版本之间的差异，以及更主要的一个 tree 文件的文件名，也就是哈希值。tree 相当于一个文件夹，记录本次提交时各个文件的文件名，以及文件内容的指针。

```txt
11111
```

　　‍

　　‍

　　● 可以。你要回到的是 b032bd4 工具调用 —— 也就是那两次 cherry-pick（fa9a165、8fc32c5）之前的那个提交。

　　  好消息：我查过了，你的 AI 工具代码全部在这个提交里（CategoryTool/ShopTool/AddressBookTool/OrderTool/ChatTool/DishTool 以及 ChatMessage 实体、ChatMessageMapper 等都在 b032bd4  
  里），所以 reset 回去不会丢你的工具。

　　  方法

　　  git reset --hard b032bd4

　　  这一步会：

- 把 HEAD 从 8fc32c5 移回 b032bd4，丢掉 fa9a165、8fc32c5 这两个 cherry-pick；
- 同时丢弃我上一轮手动改的那 8 个未提交文件（这些后面会被正确的 merge 重新带回来，所以没关系）。

　　  两个要注意的点

1. 需要 force push

　　  origin/SpringAI 已经推到了 8fc32c5，reset 之后本地和远端历史分叉，要覆盖远端得：

　　  git push --force-with-lease origin SpringAI

　　  （--force-with-lease 比 --force 安全：如果远端被别人动过，它会拒绝覆盖。如果是你一个人维护的仓库，用 --force 也行。）

2. reset 之后要先重新 merge，而不是直接编译

　　  git merge 聊天功能

　　  因为 SpringAI 和 聊天功能 两边都各自新建了 ChatMessage 实体和 ChatMessageMapper，所以这次 merge 会有几个冲突（主要就是这两个文件）。需要你选：

- ChatMessage 实体 → 用 聊天功能 的版本（boolean isFromUser）
- ChatMessageMapper → 用 聊天功能 的完整版（selectByUserId/countUnread/markRead 等），删掉重复的 findByUserId
- ChatTool → 把对 getIsFromUser()/findByUserId 的调用改回 isFromUser()/selectByUserId

　　  建议

　　  我可以把这一整套帮你做完：reset → merge 聊天功能 → 解决冲突 → 修 ChatTool → 编译验证，最后在 force push 之前停下来问你确认再推。

　　  要我现在执行吗？（reset --hard 会丢那 8 个未提交的修复文件，虽然它们会被 merge 重新带回来，但我先跟你确认一下。）
