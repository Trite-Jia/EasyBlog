###  安装说明

- **安装条件：**  必须本机安装 Java 环境，并配置 `JAVA_HOME` 环境变量。
- **软件安装：**  右键解压即可（绿色免安装）。
- **下载地址**：`E:\JavaWeb`

　　‍

```cmd
C:\Users\26970>mvn -v
Apache Maven 3.9.14 (996c630dbc656c76214ce58821dcc58be960875b)
Maven home: E:\JavaWeb\apache-maven-3.9.14-bin\apache-maven-3.9.14
Java version: 25.0.1, vendor: Oracle Corporation, runtime: E:\CANTMOVE\Java\Java25
Default locale: zh_CN, platform encoding: UTF-8
OS name: "windows 11", version: "10.0", arch: "amd64", family: "windows"
```

### Maven 目录结构

![image](assets/image-20260714170318-ohswfya.png)

- **bin:**  含有 Maven 的运行脚本。是针对操作系统的一些脚本文件。
- **boot:**  含有 `plexus-classworlds` 类加载器框架。
- **conf:**  含有 Maven 的​**核心配置文件**​（如 `settings.xml`）。
- **lib:**  含有 Maven 运行时所需的 Java 类库。
- **LICENSE, NOTICE, README.txt:**  针对 Maven 版本、第三方软件等的简要介绍。

---

## 二、 Maven 功能配置 (conf/settings.xml)

　　为了优化使用体验，需要修改 `maven/conf/settings.xml` 配置文件。主要包含以下三个配置：

### 1. 配置本地仓库地址

　　修改本地依赖缓存的位置（默认在用户目录的 ​`.m2/repository`​）。在 ​`setting` 标签之中添加一下标签。

```XML
<localRepository>E:\JavaWeb\maven-repository</localRepository>
```

### 2. 配置国内阿里云镜像

　　加快依赖下载速度。在 `<mirrors>` 节点下添加如下代码：

```XML
<mirror>
    <id>alimaven</id>
    <name>aliyun maven</name>
    <url>https://maven.aliyun.com/repository/public</url>
    <mirrorOf>central</mirrorOf>
</mirror>
```

### 3. 配置 JDK 25 版本项目构建

　　指定 Maven 默认使用的编译版本。 在 `<profiles>` 节点（268 行附近）下添加如下代码：

```XML
<profile>
    <id>jdk-25</id>
    <activation>
        <activeByDefault>true</activeByDefault>
        <jdk>25</jdk>
    </activation>
    <properties>
        <maven.compiler.source>25</maven.compiler.source>
        <maven.compiler.target>25</maven.compiler.target>
        <maven.compiler.compilerVersion>25</maven.compiler.compilerVersion>
    </properties>
</profile>
```

　　‍

　　‍

### IDEA 配置 Maven

　　下面的 idea 自带的 maven 的配置，我们需要进行更改

![image](assets/image-20260401165012-imb9x7s.png)

　　    更改为如下图所示的配置，分别是 maven 家路径 maven 配置文件 以及 maven 的本地仓库

![image](assets/image-20260401165329-puwvgsd.png)

　　另外应该在以后创建的每一个新项目都使用如上配置，因此：

![image](assets/image-20260714170839-fb21qaa.png)
