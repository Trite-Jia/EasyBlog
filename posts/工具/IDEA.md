# **Run/Debug Configurations**

![image](assets/image-20260714172651-41kfugj.png)

　　这个界面叫做 ​**Run/Debug Configurations（运行/调试配置）** 。

　　简单来说，它的核心作用就是：​ **“教 IDEA 怎么把你的代码跑起来”** 。

　　你虽然知道 Tomcat 是干嘛的（一个外部的 Web 服务器），但如果没有这个界面，每次你想测代码，你得自己手动打包成 war 包，自己复制到 Tomcat 的 `webapps`​ 目录，自己去双击运行 Tomcat 的 `startup.bat`，然后再自己去浏览器输入地址……烦都要烦死。

　　这个界面的存在，就是为了让你能够“一键运行”。

## 1. 在这里配置 Tomcat 的真正作用

　　你在第一张图里配置 Tomcat，实际上是建立了一个  **“IDEA ➔ Tomcat ➔ 你的项目”**  的联动通道：

- **一键启动与部署：**  你点一下 IDEA 右上角的 🟢 **Run** 按钮，IDEA 就会自动编译你的代码，顺便帮你把 Tomcat 启动起来，并把项目挂载进去。
- **自动化行为：**  比如图中的 `After launch`​（勾选了 Default 浏览器），意思是 Tomcat 启动成功后，**IDEA 会自动帮你打开浏览器**并访问 `http://localhost:8080/`，不需要你手动去输入。
- **热更新（On 'Update' action）：**  比如代码改了，你不需要重启 Tomcat，IDEA 会根据这里的配置，自动把改动的地方刷新到 Tomcat 里。
- ⚠️ **注意看图一底部的黄色警告：**  `Warning: No artifacts configured`​（未配置伪像/产物）。这意味着你虽然搭好了舞台（Tomcat），但还没告诉它要演什么戏（没把你的项目放进 `Deployment`​ 标签页里）。点击右侧的 **Fix** 就可以把你的项目加进去。

## 2. 为什么这里不止有 Tomcat？（第二张图的作用）

　　因为不同的项目，运行和测试的方式是完全不一样的。第二张图是 **Add New Configuration（添加新配置）**  的列表，它代表了 IDEA 支持的各种​**运行场景**：

　　这里不仅能跑 Web 项目，还能跑各种奇奇怪怪的东西：

- **Application（最常用的）：**  用来跑标准的 Java 项目（带有 `main`​ 方法的普通程序），相当于执行 `java -jar xxx`。
- **JUnit：**  用来跑**单元测试**的。你想测试某一个类或者某一个方法写得对不对，不需要启动整个大项目，选这个就能单独跑测试用例。
- **Docker (Dockerfile / Docker Compose)：**  如果你的项目要用容器化技术运行，它可以直接在这个界面里控制 Docker 容器的启动和停止。
- **Maven / Gradle：**  用来执行构建命令的。比如你想给项目打包，你可以建一个 Maven 配置，里面写上 `clean package`，以后点一下就自动打包。
- **JavaScript Debug / Node.js：**  没想到吧，IDEA 作为 Java 神器，也能用来跑前端的 JavaScript 或者 Node.js 后端项目。

　　‍

　　‍
