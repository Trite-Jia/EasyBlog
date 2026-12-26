# Maven 常用构建命令表

|**命令**|**描述**|**核心作用**|
| ------| --------------------------------| -------------------------------------------------------------------------------------------|
|**​`mvn compile`​**|编译项目，生成 target 文件|将`src/main/java`​下的源代码编译为字节码（.class），存放在`target/classes`目录下。|
|**​`mvn test-compile`​**|编译测试代码|将`src/test/java`下的源代码编译为字节码|
|**​`mvn package`​**|打包项目，生成 jar 或 war 文件|根据`pom.xml`中的配置，将编译好的代码打包成可发布的压缩包（Java 项目为 .jar，Web 项目为 .war）。|
|**​`mvn clean`​**|清理编译或打包后的项目结构|删除`target`目录，确保下次构建是从零开始，避免旧文件的干扰。|
|**​`mvn install`​**|打包后上传到 maven 本地仓库|包含打包过程，并将生成的包存入本地仓库（通常在`~/.m2/repository`），供本地其他项目引用。|
|**​`mvn deploy`​**|只打包，上传到 maven 私服仓库|通常用于团队协作，将最终生成的包发布到公司内部的远程私服（如 Nexus），供全团队下载。|
|**​`mvn site`​**|生成站点|根据项目信息自动生成文档站点，展示项目报告、依赖说明等。|
|**​`mvn test`​**|执行测试源码|自动运行`src/test/java`目录下的单元测试代码（如 JUnit 或 TestNG 测试用例）。|

　　‍

　　‍

# 命令的使用方式

　　    为运行 maven 的一些命令，在有pom.xml 文件的路径下打开 cmd

![1775121122507](assets/1775121122507-20260402171436-sh1gvo6.png)

　　    输入命令 mvn compile

![1775121166972](assets/1775121166972-20260402171435-gkypeci.png)

　　    发现文件中多了 target

![1775121188806](assets/1775121188806-20260402171435-de1q429.png)

　　    再运行 mvn clean 把 target 文件清除

![1775121202944](assets/1775121202944-20260402171435-jozrcn7.png)

![1775121207716](assets/1775121207716-20260402171435-70omdv7.png)

# 测试命令

　　    在 `maven\java_maven\src\test\java`​ 中编写测试代码，要求里面的 类名以 `Test`​ 结尾，测试方法以 `test`​ 开头，同时使用 `lombok` jar 包。

　　普通的 mvn compile 不能构建测试代码，需使用如下命令

```cmd
D:\code\Java\Idea-code\maven\java_maven>mvn test-compile
```

　　然后用下面的命令来运行测试代码

```cmd
D:\code\Java\Idea-code\maven\java_maven>mvn test
```

　　如果输出中没有如下字样，说明代码有问题，检查命名规范。

```cmd
[INFO] -------------------------------------------------------
[INFO]  T E S T S
[INFO] -------------------------------------------------------
[INFO] Running com.self.maven.test.MyTest
[INFO] Tests run: 1, Failures: 0, Errors: 0, Skipped: 0, Time elapsed: 0.026 s -- in com.self.maven.test.MyTest
[INFO]
[INFO] Results:
[INFO]
[INFO] Tests run: 1, Failures: 0, Errors: 0, Skipped: 0
```

　　‍

　　    多个命令可以写成一个命令：先清理再编译运行

```cmd
D:\code\Java\Idea-code\maven\java_maven>mvn clean test-compile test
```

　　在 `"maven\java_maven\target\surefire-reports\com.self.maven.test.MyTest.txt"` 中会生成测试代码运行的报告。

# 打包命令

```cmd
D:\code\Java\Idea-code\maven\java_maven>mvn package
```

　　这个命令会编译 src 下的核心代码和 test 下的测试代码，运行测试代码，通过之后把编译之后的核心代码放入到 jar 包之中。

　　jar 包的位置： `"maven\java_maven\target\java_maven-1.0-SNAPSHOT.jar"`

　　    如果是 web 工程的话就变成了 war 包：`"maven\java_web\target\java_web-1.0-SNAPSHOT.war"`

　　如果 war 包版本与 jdk 版本不兼容就会报错，不过我没有报错

# 安装命令

```cmd
D:\code\Java\Idea-code\maven\java_maven>mvn install
```

　　    执行这一条指令用来把自己写的 java 代码下载到本地 maven 的仓库之中，这样之后，当自己在写新项目的时候，想依赖自己写的jar 包，就可以在新项目的 pom.xml中添加如下代码，maven 会先从本地仓库中找，再从网络上找。

```xml
<dependencies>
        <dependency>
            <groupId>com.self.maven</groupId>
            <artifactId>java_maven</artifactId>
            <version>1.0-SNAPSHOT</version>
        </dependency>
</dependencies>
```

　　    据我观察，maven 本地仓库的各种 jar 包是混在一起存储的，也就是说 maven 会根据 `groupId`​  `artifactId`​ `version` 创建几级文件夹。

　　例如： `maven-repository\com\self\maven\java_maven\1.0-SNAPSHOT` 下面就会存储自己写的代码

　　如果网络上其他 jar 包中有 com 这个目录，也会和我的项目共用一个 com 目录。

　　‍

## 一、 构建周期的作用

　　**核心价值：**  简化构建过程。

　　通过预定义好的标准流程，开发者只需要执行简单的命令（如 `mvn clean package`），Maven 就会自动完成清理、编译、测试、打包等一系列复杂操作。

---

## 二、 两大核心构建生命周期

　　Maven 拥有三套相互独立的生命周期（图中主要列出了最常用的两套）：

### 1. 清理周期 (Clean Lifecycle)

- **目的：**  清理项目，防止旧的编译文件干扰新的构建。
- **核心命令：**  `clean`​（删除 `target` 目录）。

### 2. 默认周期 (Default Lifecycle)

　　这是 Maven 最核心的部分，定义了从代码编译到部署的完整流程。它具有​**连续性**：执行后面的阶段会自动触发前面的所有阶段。

- **主要阶段（按顺序执行）：**
  - `compile`：编译源代码。
  - `test`：使用单元测试框架运行测试。
  - `package`​：将编译后的代码打包（如 `.jar`​ 或 `.war`）。
  - `install`​：将打好的包安装到​**本地仓库**，供本地其他项目使用。
  - `deploy`​：将最终的包复制到​**远程仓库**，供团队其他成员使用。

---

## 三、 插件、命令与周期的关系

　　这是初学者最容易混淆的地方，图片中给出了一个很好的层级公式：

> **周期 (Lifecycle)**  **$\rightarrow$** **包含若干命令/阶段 (Phase)**  **$\rightarrow$** **包含若干插件目标 (Goal)**

### 知识点解析：

1. **周期是抽象的：**  周期本身不干活，它只是规定了“先做什么，后做什么”。
2. **阶段（Phase）：**  周期中的具体环节（如 `compile`）。
3. **插件（Plugin）才是真正的执行者：**  \* Maven 的本质是一个​**插件执行框架**。
   - 每个阶段都会绑定到一个或多个插件的目标上。
   - **例子：**  当你运行 `mvn compile`​ 时，实际上是调用了 `maven-compiler-plugin` 插件来完成编译任务。

---

## 四、 补充要点（进阶必备）

### 1. 还有一套隐藏的周期：Site

　　图中未提及 ​**Site Lifecycle**​。它主要用于生成项目的文档站点（命令如 `site`​、`site-deploy`），在大型开源项目中比较常见。

### 2. 阶段的“连坐机制”

　　如果你运行 `mvn install`，Maven 会按照以下顺序执行：

　　`clean` (如果手动加了) $\rightarrow$ `resources` $\rightarrow$ `compile` $\rightarrow$ `test-compile` $\rightarrow$ `test` $\rightarrow$ `package` $\rightarrow$ `install`。

> **注意：**  如果 `test`​ 阶段报错，构建会立即停止，不会进行后续的 `package`​ 和 `install`。

### 3. 常用组合命令

- `mvn clean package`：最常用的命令。先清理旧文件，再重新打包。
- `mvn clean install -DskipTests`​：清理并安装到本地仓库，同时​**跳过测试**（在赶时间或确定测试没问题时使用）。
