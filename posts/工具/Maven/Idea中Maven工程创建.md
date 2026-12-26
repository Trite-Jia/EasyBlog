**Maven 项目的“身份证”制度**，专业术语叫 **GAVP**。之所以叫这个名字，是因为每个 Maven 项目都必须由这四个参数来唯一确定

　　在 Maven 中，通过这四个坐标，你可以精准地从成千上万个 Jar 包中找到你需要的那个。

```XML
<groupId>org.springframework</groupId>
<artifactId>maven</artifactId>
<version>1.0-SNAPSHOT</version>
<packaging>jar</packaging>
```

　　1. GroupID (G)：项目所属的组织或公司。

　　2. ArtifactID (A)：项目的名称或模块名。

　　3. Version (V)：项目版本

- **​`1.0.0-SNAPSHOT`​**​  **(快照版)：**  表示还在开发中，代码不稳定，允许频繁更新。
- **​`1.0.0-RELEASE`​**​  **(发行版)：**  表示已经稳定，一旦发布到服务器，就不允许再修改了。

　　4. Packaging (P)：打成什么包？

- **含义：**  项目最终以什么形式存在。
- **常用值：**
  - **​`jar`​**​  **(默认)：**  会打包成一个普通 Java 项目，可以作为依赖复制给其它项目使用其中的类。

    ![image](assets/image-20261013164056-c2q2jby.png)

  - **​`war`​**​ **：**  Java Web 项目，需要部署到 Tomcat 中去才可以运行，说白了，就是作为 Tomcat 的依赖，来运行 Tomcat。

    这个 webapp 等文件需要手动创建，刷新 maven 之后，会自动出现蓝色小圆点

    ![image](assets/image-20261013164653-08dfy1x.png)

  - **​`pom`​**​ **：**  逻辑工程，不含代码，仅用于管理子项目。统一管理依赖，可以进行聚合

```XML
<groupId>com.yourname.study</groupId>
<artifactId>my-first-maven-project</artifactId>
<version>1.0-SNAPSHOT</version>
<packaging>jar</packaging>
```

　　‍

　　‍

# JAR 和 WAR

　　Maven 的打包结构一般都如下所示

![image](assets/image-20261013193345-2330y2t.png)

　　简单来说，**JAR** 和 **WAR** 都是 Java 项目打包后的压缩包文件（本质上都是 `.zip`​ 格式），但它们的设计定位、内部结构以及**运行方式**有着本质的区别。

|特性|**JAR 项目** (`.jar`)|**WAR 项目** (`.war`)|
| ------| --------------------------------------------| ----------------------------------------------|
|**英文全称**|**J**ava **Ar**chive (Java 归档)|**W**eb **A**pplication **Ar**chive (Web 应用程序归档)|
|**主要用途**|普通 Java 程序、类库（工具包）、**Spring Boot 独立运行的 Web 项目**|传统的 Java Web 项目（依赖 Servlet、JSP 等）|
|**运行方式**|**直接运行**：使用 `java -jar xxx.jar` 即可启动|**间接运行**：必须放入外部 Web 服务器（如 **Tomcat**）中运行|
|**是否内置服务器**|**通常内置**（如 Spring Boot 项目会内置 Tomcat/Jetty）|**不内置**（必须依赖宿主 Tomcat 提供运行环境）|
|**文件结构**|相对简单，主要包含 `.class` 字节码文件和配置文件|结构严格，必须包含 `WEB-INF`​、`web.xml` 等 Web 规范目录|

---

## 2. 深入理解：它们到底有什么不同？

　　JAR 文件是 Java 最基础的打包方式。

1. **作为“工具包/依赖”** ：比如你 Maven 依赖里引入的 `mysql-connector-java`​、`fastjson` 等，它们都是 JAR 包，单纯用来提供类库，给别的项目调用。
2. **作为“可执行程序（Spring Boot）”** ：现代的 Spring Boot 开发中，最常用的就是打包成 JAR。

- **为什么 Spring Boot 能把 Web 项目打成 JAR 直接跑？**   
  因为 Spring Boot 玩了个“套路”——它把 **Tomcat 服务器直接塞进了这个 JAR 包里**（内置 Servlet 容器）。你不需要在电脑上装 Tomcat，只需要一条 `java -jar app.jar` 命令，它自己就会在后台默默启动内置的 Tomcat 并把项目跑起来。

---

　　WAR 文件是专门为 **Java Web（Servlet/JSP 规范）**  设计的打包格式。

- **用途**：传统的 Java Web 项目。比如你刚才在 IDEA 里配置外部 Tomcat 运行的项目，最后打包出来的就是 WAR 包。
- **它是怎么运行的？**   
  WAR 包自身是**无法直接运行**的（你双击它或者用 `java -jar`​ 跑它，它会一脸懵逼）。  
  它必须要有一个“宿主”——也就是你之前配置的 **Tomcat**、Jetty 或 JBoss 等 Web 服务器。你需要把这个 `xxx.war`​ 文件复制到 Tomcat 的 `webapps` 目录下，Tomcat 启动时会自动把这个 WAR 包解压、读取里面的配置、并把网站跑起来。
- **它的严格结构：**   
  WAR 包内部有一套 Sun 公司当年定死的高考标准目录，缺少了就无法运行：

```text
my-app.war
├── META-INF/          # 元数据
├── WEB-INF/           # 核心安全目录（浏览器无法直接访问）
│   ├── classes/       # 你写的 Java 编译后的 .class 文件
│   ├── lib/           # 项目依赖的其他 JAR 包
│   └── web.xml        # Web 核心配置文件（老项目必备）
└── index.jsp          # 网页文件（HTML/JSP 放在根目录）

```

---

## 3. 总结：我该怎么选？

- **如果你在开发 Spring Boot 项目：**   
  **果断选择 JAR**。这是现代 Java 开发的主流，部署极其方便，一台装了 Java 环境的服务器，一行命令就能跑起来。
- **如果你在维护老项目，或者学校在教 Servlet/JSP、SSM 传统配置：**   
  **必须选择 WAR**。因为这些项目需要依赖外部的 Tomcat 才能提供 Servlet 容器环境。你刚才在 IDEA 里的那一步，就是为了把编译好的 WAR 项目塞进你配置好的那个 Tomcat 10 里面去运行。

　　‍

　　‍

# JAR工程

　　首先创建一个空项目，注意左侧选择 Empty Project 而不是 Java

![1775113249752](assets/1775113249752-20260402150059-adjq9j2.png)

　　在空项目下，创建一个 java-maven 的模块，如果选择 IntelliJ 就会发现模块中只有一个 src 文件夹，其余的什么也没有。

![1775112991820](assets/1775112991820-20260402145940-satv0qf.png)

　　创建成功之后，右侧有报错，这是因为 IDEA 正在下载 maven 依赖的 jar 包，所以会报错，下载完成之后吗，就不会报错了。

![1775113090454](assets/1775113090454-20260402145953-hcr1tgr.png)

　　在 maven 仓库中复制 junit 包的 maven 坐标

![1775114214969](assets/1775114214969-20260402151712-3ax8r8n.png)

　　把坐标复制到 <dependencies> 中，点击右侧 Maven 的刷新按钮之后，IDEA就会下载该依赖包，之后就不报错了，在右侧多出来一个 dependencies 的文件夹

![1775114219715](assets/1775114219715-20260402151716-g0qiseb.png)

```XML
<?xml version="1.0" encoding="UTF-8"?>
<project xmlns="http://maven.apache.org/POM/4.0.0"
         xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"
         xsi:schemaLocation="http://maven.apache.org/POM/4.0.0 http://maven.apache.org/xsd/maven-4.0.0.xsd">
    <!-- POM 版本为  4.0.0，而非 Maven 版本 -->
    <modelVersion>4.0.0</modelVersion>
    <!-- Maven 工程的坐标 -->
    <groupId>com.self.maven</groupId>
    <artifactId>java_maven</artifactId>
    <version>1.0-SNAPSHOT</version>

    <!-- Maven 工程的打包方式，默认就是 jar 包 -->
    <packaging>jar</packaging>

    <properties>
        <!-- JDK 版本为 25 -->
        <maven.compiler.source>25</maven.compiler.source>
        <maven.compiler.target>25</maven.compiler.target>
        <!-- 编码格式为 UTF-8 -->
        <project.build.sourceEncoding>UTF-8</project.build.sourceEncoding>
    </properties>

    <dependencies>
        <!-- Source: https://mvnrepository.com/artifact/org.junit.jupiter/junit-jupiter-api -->
        <dependency>
            <groupId>org.junit.jupiter</groupId>
            <artifactId>junit-jupiter-api</artifactId>
            <version>5.13.4</version>
            <scope>test</scope>
        </dependency>
    </dependencies>

</project>
```

　　‍

　　在左侧的maven模块的项目结构是不能发生更改的（这个截图没有包含之前创建的空项目，这个模块在空项目之下）

![image](assets/image-20260402152019-dd8qq8f.png)

　　‍

　　‍

　　‍

# WAR工程

　　方式一

　　为了创建一个 web 工程，我们首先需要创建一个普通的 java 工程

![image](assets/image-20260402154334-7lpj22h.png)

　　我们观察web 工程与 java 工程的差别，发现 web 工程只是多了一个 web 的文件夹罢了。其中Deployment Description 是指明 web.xml的位置，下面是指明web文件的位置

![image](assets/image-20260402154558-nijplac.png)

　　不过我们这里通过 maven 的配置文件来添加此文件

```XML
<!-- 略 -->
    <groupId>com.self.maven</groupId>
    <artifactId>java_web</artifactId>
    <version>1.0-SNAPSHOT</version>
    <!-- 添加如下配置，表明是 web 工程 -->
    <packaging>war</packaging>
<!-- 略 -->
```

　　刷新 maven 页面之后，会弹出下面的项目结构页面，web 文件夹为红色是因为找不到此文件夹，不用管它，它会自动创建

![1775117839987](assets/1775117839987-20260402162040-te2h6s6.png)

　　在上方添加 web.xml 文件的路径，注意应当和下方的 web 路径保持一致

![1775117926404](assets/1775117926404-20260402162040-drthfvi.png)

　　Apply 之后，在模块的响应位置出现 web 文件夹

![1775117997506](assets/1775117997506-20260402162040-frw5fe9.png)

## 方式二

　　我们还可以通过插件快速创建 web 工程，下载 JBLJavaToWeb

![1775118397980](assets/1775118397980-20260402163309-c7ex9xq.png)

　　    创建一个普通的 java 工程

![1775118540359](assets/1775118540359-20260402163309-0qbcxba.png)

　　    右键选择 JBLJavaToWeb 即可

![1775118604249](assets/1775118604249-20260402163309-yqm2gan.png)

　　‍

　　‍

## TomCat 部署

　　将搞好的web项目塞入到Tomcat中，点击 Edit Configurations

![1775119198348](assets/1775119198348-20260402164206-yxrnefi.png)

![1775119217721](assets/1775119217721-20260402164206-oiv8fnk.png)

　　Deployment 中选择 带有 war exploded 的项目

![1775119238868](assets/1775119238868-20260402164206-nxtolkc.png)

　　更改 On 'Update' action 和 On frame deactivations 这俩选项

![1775119273926](assets/1775119273926-20260402164206-lm1zcng.png)
