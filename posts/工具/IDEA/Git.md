　　我对git可以说完全不懂，我在学习如何在IDEA使用git，首先我在github上创建一个仓库，只有一个readme文件。之后，创建一个新的IDEA项目，并且点击 Create Git Repository，将本地项目当为仓库管理，然后Manage Remotes 添加了我在github上新建的仓库的URL git@github.com:Trite-Jia/IDEAGit.git，这几步都在干嘛

![image](assets/image-20260726202620-3u392w5.png)

![image](assets/image-20260726202959-rjrf4z7.png)

　　‍

![image](assets/image-20260726202943-kkueu0e.png)

　　‍

![image](assets/image-20260726204438-yik5i57.png)

　　‍

　　‍

|**颜色**|**状态名称**|**含义**|**你应该怎么做？**|
| --| -------------| --------------------------| --------------------------------------------------------|
|**红色**|**Unversioned**/ Untracked|Git **完全未记录** 的新文件|如果是你的代码，勾选它准备提交；如果是垃圾文件，放进`.gitignore`|
|**绿色**|**Added**/ Staged|已添加到暂存区的新文件|可以直接 Commit 提交|
|**蓝色**|**Modified**|之前就有的文件，你进行了**修改**|确认改动没问题后直接提交|
|**橙色**|**Ignored**|被`.gitignore`​ **忽略**的文件|不用理会，不会被提交|

　　‍

![image](assets/image-20260726205204-13m38hc.png)

　　‍

　　‍

　　操作：

　　checkout revision

　　chekcout

　　‍

　　如果你点击 **Checkout**，核心效果就是：**把你的工作目录从当前** ​**​`main`​**​ **分支切换到 Spring Framework** ​**​`v5.3.30`​**​ **这个 Tag 所对应的代码版本。**

![image](assets/image-20260926234057-wmwc6pr.png)

　　点击之后，等待一会儿，就会

![image](assets/image-20260926234330-kp6806r.png)

　　所以你现在看到这个黄色三角，实际上是在告诉你“你现在正在一个固定版本上看源码，而不是某个分支上”。

　　固定版本（Tag/Commit）是“站在某一个具体历史时刻”；分支（Branch）是“站在一条会继续向前移动的开发线上”。也就是说 分支会随着开发者提交代码而移动到最新的提交点上。

　　‍

　　如果想在这个版本上进行添加注释，或者做些修改并提交的话，应该先从 ​`v5.3.30`​ 创建 ​`spring-5.3.30-study` 分支，再开始加注释和 commit。

![image](assets/image-20260926235057-yzz92w7.png)

　　之后给新分支命名，搞完之后，黄色三角感叹号就会消失，本地就会有第二个分支，它不同于 main 分支。

![image](assets/image-20260926235139-jpau96k.png)

　　‍

　　‍

　　‍

　　‍

　　‍

　　‍

　　‍

　　在 Settings 中可以更改 Git 的根路径，在使用 agent 操作 git 时，很容易更改 Git 的根路径，但是IDEA的设置又没有更改，导致IDEA的Git设置是旧的，是无效根路径。

![image](assets/image-20261105121114-n4mvp8x.png)
