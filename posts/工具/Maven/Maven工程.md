Maven 工程中两个核心关系：**继承 (Inheritance)**  与 **聚合 (Aggregation)** 。

---

## Maven 工程继承关系 (Inheritance)

### 继承的语法实现

- **父工程配置**：

  ```XML
  <groupId>com.itranswarp.learnjava</groupId>
  <artifactId>parent</artifactId>
  <version>1.0</version>
  <packaging>pom</packaging>

  <name>parent</name>
  ```

- 打包方式必须设为 ​**​`pom`​**​：​`<packaging>pom</packaging>`，也就是不编译代码，只用于管理子项目。

- **子工程配置**：

  ```XML
  <parent>
      <groupId>com.itranswarp.learnjava</groupId>
      <artifactId>parent</artifactId>
      <version>1.0</version>
      <relativePath>../parent/pom.xml</relativePath>
  </parent>
  ```

  使用 ​ **​`<parent>`​** ​ 标签指向父工程坐标。​`<relativePath>` 说明父项目的位置

  如果子工程的 ​`groupId`​ 和 ​`version` 与父工程相同，则可以省略不写。

　　‍

### 继承的作用

　　如果父项目（`../parent/pom.xml`）定义了以下内容，子项目会有不同的继承表现：

1. 如果父项目的 `pom.xml`​ 中，把依赖直接写在 `<dependencies>`​ 标签里，**子项目会无条件地、全部继承过来**。

2. 如果父项目把依赖写在了 `<dependencyManagement>`​（依赖管理）标签里，**子项目默认一个都不会拿到！** 如果子项目想用里面的某个依赖（比如 `mysql-connector-java`​），只需要在自己的 `pom.xml`​ 里写上 `groupId`​ 和 `artifactId`​，**完全不用写**  **​`<version>`​** ​ **版本号**！Maven 会自动去父亲的“清单”里抄来正确的版本号。

> 💡 **这就是为什么你在写 Spring Boot 项目时，引入很多依赖都不需要写版本号的原因！**  因为 `spring-boot-starter-parent`​ 在它的 `<dependencyManagement>` 里帮把几百个常用依赖的版本号都定好了，防止你和同事用了不同的版本导致冲突。

　　除了上面聊的依赖，`<parent>` 配置还能帮子项目继承很多公共的“家产”：

1. **公共属性（**​ **​`<properties>`​** ​ **）** ​：比如父项目定义了 `<java.version>17</java.version>`，子项目会自动用 JDK 17 进行编译。
2. **公共插件（**​ **​`<build><plugins>`​** ​ **）** ：比如父项目配置了 `maven-compiler-plugin` 编译插件和 UTF-8 编码，子项目直接继承这套编译规则，不需要重复编写。

　　‍

　　一个项目中的不同模块可以相互依赖，比如模块 a 依赖模块 b 。

```xml
<dependencies>
    <dependency>
        <groupId>com.itranswarp.learnjava</groupId>
        <artifactId>module-b</artifactId>
        <version>1.0</version>
    </dependency>
</dependencies>
```

　　‍

### 继承的项目结构

　　将子项目共同的特点都写入到 parent 父项目的 pom.xml 文件中，形成以下结构，注意还包含一个在根目录的 pom.xml

```plaintext
multiple-project
├── pom.xml （聚合）
├── parent
│   └── pom.xml （继承）
├── module-a
│   ├── pom.xml
│   └── src
├── module-b
│   ├── pom.xml
│   └── src
└── module-c
    ├── pom.xml
    └── src
```

　　在大型或者多模块项目中，通常会把代码拆分成多个模块（比如 `module-a`​ 负责核心业务，`module-b`​ 负责基础工具等）。如果每一个模块都需要你单独去执行 `mvn compile`，那会让人抓狂。此时根目录的 pom.xml 就派上用场了。这就是 聚合。

　　‍

## Maven 工程聚合关系 (Aggregation)

　　聚合的主要目的是\*\*“一键构建”\*\*，即通过一个入口管理多个模块的生命周期。将多个项目组织到一个父级项目中，以便一起构建和管理。也就是说对父工程的操作都会作用到 ​`<modules>` 所指示的子工程中。

```xml
<project xmlns="http://maven.apache.org/POM/4.0.0"
    xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"
    xsi:schemaLocation="http://maven.apache.org/POM/4.0.0 http://maven.apache.org/maven-v4_0_0.xsd">

    <modelVersion>4.0.0</modelVersion>
    <groupId>com.itranswarp.learnjava</groupId>
    <artifactId>build</artifactId>
    <version>1.0</version>
    <packaging>pom</packaging>
    <name>build</name>
    <!-- 这里列出了由它统一管理的所有子模块（对应的文件夹名称）。
    通过这个名单，总指挥官把这四个分散的模块牢牢捆绑在了一起。 -->
    <modules>
        <module>parent</module>
        <module>module-a</module>
        <module>module-b</module>
        <module>module-c</module>
    </modules>
</project>
```

　　当你把这个 `pom.xml`​ 放在项目的**最外层根目录**时，你只需要在根目录下打开终端，敲下一行命令：`mvn clean compile`​，或者在 IDEA 的 Maven 面板中，直接双击运行这个 `build`​ 项目的 `package` 阶段，Maven 幕后发生的奇妙变化：

1. **自动分析依赖顺序**：  
   Maven 不会死板地按照你在 `<modules>`​ 里写的顺序去编译。它非常聪明，会先扫描这四个模块的 `pom.xml`。
   > 比如它发现：`module-a`​ 偷偷依赖了 `parent`​，而 `module-b`​ 又依赖了 `module-a`。
   >
   > Maven 会自动排好队：先编译 `parent` $\rightarrow$ 再编译 `module-a` $\rightarrow$ 接着编译 `module-b` $\rightarrow$ 最后编译 `module-c`​。这个排队机制在 Maven 里叫 ​**Reactor Build Order**。
   >
2. **一键流水线作业**：  
   你只需下达一次指令，Maven 依次对 ​`parent`​、​`module-a`​、​`module-b`​、​`module-c` 执行编译、测试或打包。
3. **统一的结果汇报**​：  
   编译完成后，控制台会打印出一个漂亮的表格，告诉你每个模块编译用了多少秒，是 `SUCCESS`​ 还是 `FAILURE`。

---

## 总结与对比：继承 vs 聚合

　　虽然它们通常配置在同一个父 POM 中，但逻辑方向不同：

|**特性**|**继承 (Inheritance)**|**聚合 (Aggregation)**|
| --| --------------------------------| --------------------------------|
|**逻辑方向**|**自下而上**：子工程感知父工程的存在。|**自上而下**：父工程感知子模块的存在。|
|**主要标签**|`<parent>`(在子 POM 中)|`<modules>`(在父 POM 中)|
|**核心目的**|减少配置冗余，​**统一依赖版本**。|方便​**批量操作**，管理构建顺序。|
|**打包方式**|父工程必须是`pom`。|聚合工程必须是`pom`。|

---

　　‍

　　‍

　　为了让你看清**继承**与**聚合**在代码层面是如何配合工作的，我们直接看一个典型的“父子工程”配置示例。

---

## 1. 父工程 (Parent & Aggregator)

　　父工程主要负责两件事：**聚合子模块**和​**管理依赖版本**​。它的 `packaging`​ 必须是 `pom`。

　　**文件路径：**​**​`maven-parent/pom.xml`​**

```XML
<project xmlns="http://maven.apache.org/POM/4.0.0" 
         xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"
         xsi:schemaLocation="http://maven.apache.org/POM/4.0.0 http://maven.apache.org/xsd/maven-4.0.0.xsd">
    <modelVersion>4.0.0</modelVersion>

    <groupId>com.atguigu.maven</groupId>
    <artifactId>pro03-maven-parent</artifactId>
    <version>1.0-SNAPSHOT</version>
    <!-- 父工程不写java代码，pom打包 -->
    <packaging>pom</packaging>
    <!-- 一键构建 -->
    <modules>
        <module>pro04-maven-module</module>
    </modules>
    
    <properties>
        <spring.version>6.0.6</spring.version>
        <druid.version>1.2.15</druid.version>
    </properties>
    <!-- 对子模块的依赖管理 -->
    <dependencyManagement>
        <dependencies>
            <dependency>
                <groupId>com.alibaba</groupId>
                <artifactId>druid</artifactId>
                <version>${druid.version}</version>
            </dependency>
            <dependency>
                <groupId>org.springframework</groupId>
                <artifactId>spring-context</artifactId>
                <version>${spring.version}</version>
            </dependency>
        </dependencies>
    </dependencyManagement>
</project>
```

---

## 2. 子工程 (Child Module)

　　子工程通过 `parent` 标签继承父工程，并按需引入依赖。

　　**文件路径：**​**​`maven-parent/pro04-maven-module/pom.xml`​**

```XML
<project xmlns="http://maven.apache.org/POM/4.0.0">
    <modelVersion>4.0.0</modelVersion>
    <!-- 声明父依赖 -->
    <parent>
        <groupId>com.atguigu.maven</groupId>
        <artifactId>pro03-maven-parent</artifactId>
        <version>1.0-SNAPSHOT</version>
    </parent>
    <!-- 子工程的 groupId version 与父工程一致，可以不写 -->
    <artifactId>pro04-maven-module</artifactId>
    <dependencies>
        <!-- 继承父类的依赖，不需要指明版本version -->
        <dependency>
            <groupId>com.alibaba</groupId>
            <artifactId>druid</artifactId>
        </dependency>

        <dependency>
            <groupId>jakarta.servlet</groupId>
            <artifactId>jakarta.servlet-api</artifactId>
            <version>6.0.0</version>
            <scope>provided</scope>
        </dependency>
    </dependencies>
</project>
```

---

## 3. 核心机制总结（避坑指南）

### 1. 依赖管理的“潜规则”

-  **​`<dependencies>`​** ​ 在父 POM 中：所有子工程​**被迫直接拥有**。
-  **​`<dependencyManagement>`​** ​ 在父 POM 中：子工程​**按需引用**，引用时不写版本号则遵从父工程，写了版本号则以子工程为准（就近原则）。

### 2. 属性引用的好处

　　使用 `${druid.version}`​ 这种形式，当项目规模变大（有几十个模块）时，升级版本只需修改父 POM 的一处 `<properties>`，所有子模块都会同步更新，极大降低了版本冲突风险。

### 3. 聚合的运行逻辑

　　当你站在 `maven-parent`​ 目录下运行 `mvn install` 时：

1. Maven 会读取 `<modules>`。
2. 计算所有模块的依赖顺序（反应堆 Reactor 排序）。
3. 按顺序依次构建，确保 `pro04-maven-module` 在构建时能找到它的父 POM。

　　‍

　　‍

　　‍

　　‍

　　‍

　　‍

　　‍

　　一句话判断：**看这个模块是不是“最终部署单元”** 。要独立部署到 Servlet 容器、对外提供 HTTP 服务的，才是 war（或 Spring Boot 可执行 jar）；只是被其他模块依赖、提供类/资源的，都是 jar；只做聚合和版本管理的父模块，用 pom。

　　下面展开说。

## 一、按模块职责判断打包方式

|模块角色|典型内容|打包方式|
| -------------------| --------------------------------------------------| ----------------------------|
|父/聚合模块|只放 pom、dependencyManagement、pluginManagement|`pom`|
|公共工具/常量|工具类、枚举、异常、通用配置|`jar`|
|领域模型/实体|Entity、DTO、VO|`jar`|
|DAO/Repository|Mapper、Repository 接口与实现|`jar`|
|Service/业务逻辑|Service 接口与实现|`jar`|
|API/接口定义|Feign 接口、RPC 接口、公共 API|`jar`|
|Web/Controller 层|Controller、web.xml、页面、静态资源、启动类|`war`​ 或可执行 ​`jar`|
|独立微服务|启动类 + Controller + 配置|可执行 ​`jar`（Spring Boot）|

　　核心原则：

- **jar 是库**：被别的模块 ​`dependency` 引用，不单独启动。
- **war 是 Web 应用**：部署到 Tomcat/Jetty 等 Servlet 容器，或作为传统 Web 项目发布。
- **pom 是聚合器/父模块**：不产生构件，只管理构建。

　　‍

## 二、什么时候必须用 war

　　满足以下任一情况，通常要打成 war：

1. **部署到外置 Servlet 容器**（Tomcat、WebLogic、JBoss 等），由容器加载。
2. **使用传统 JSP**，页面放在 ​`src/main/webapp/WEB-INF` 下，依赖容器解析 JSP。
3. **依赖** ​**​`WEB-INF/web.xml`​** 或容器特有的部署描述符。
4. **需要 war 的目录结构**：​`WEB-INF/classes`​、​`WEB-INF/lib`​、静态资源直接放 ​`webapp` 下。
5. **老项目迁移**，运维体系只认 war 包。

　　war 模块的 pom：

```xml
<packaging>war</packaging>
```

　　并通常需要：

```xml
<dependency>
  <groupId>org.springframework.boot</groupId>
  <artifactId>spring-boot-starter-tomcat</artifactId>
  <scope>provided</scope> <!-- 外置容器时排除内嵌 Tomcat -->
</dependency>
```

　　以及启动类继承 ​`SpringBootServletInitializer`。

　　‍

## 三、Spring Boot 时代的变体：可执行 jar 也能跑 Web

　　Spring Boot 内嵌 Tomcat/Jetty/Undertow 后，**Web 应用不一定非要 war**。只要：

```xml
<packaging>jar</packaging>
```

　　再用 ​`spring-boot-maven-plugin`​ 的 ​`repackage`​ 打成可执行 jar，​`java -jar` 就能启动，自带容器。

　　所以现代项目常见两种选择：

- **传统部署**：war + 外置 Tomcat。
- **现代部署**：可执行 jar + 内嵌容器（Docker/K8s 里最常见）。
- **微服务**：每个服务都是独立可执行 jar，几乎不用 war。

　　如果团队用 K8s、Docker、Spring Cloud，**优先可执行 jar**，war 只在必须对接外置容器时才用。

　　‍

## 四、多模块拆分的典型结构

　　一个传统 Web 项目拆成多模块，通常长这样：

```
parent (pom)
├── common        (jar)   工具、常量、通用异常
├── domain        (jar)   实体、DTO
├── dao           (jar)   数据访问
├── service       (jar)   业务逻辑
├── api           (jar)   对外接口定义
└── web           (war)   Controller、页面、web.xml、启动类
```

　　依赖方向：

```
web → service → dao → domain/common
web → api
```

　　规则：

- **web 是叶子模块**，依赖其他 jar，**不被其他模块依赖**。
- **war 不应该被当作依赖**引入其他模块（Maven 虽然能引，但语义不对，容易出问题）。
- 其他模块都是 jar，只提供类与资源。
- 如果拆成微服务，则每个服务是一个独立可执行 jar，而不是一个 war 里塞所有 Controller。

## 五、容易踩的坑

1. **一个模块只能有一种 packaging**。不能既是 jar 又是 war。要同时提供库和 Web 应用，就拆成两个模块。
2. **war 模块里不要放可复用业务代码**。业务代码应下沉到 jar 模块，war 只留 Controller、页面、配置、启动类。
3. **jar 模块放** ​**​`src/main/webapp`​**​ **不会按 Web 应用部署**。传统容器只认 war 的 ​`webapp`​；Spring Boot 可执行 jar 则通过 ​`classpath:/static`​、​`classpath:/templates` 提供资源。
4. **多 war 模块 = 多个独立 Web 应用**。如果它们共享业务逻辑，共享部分必须抽成 jar。
5. **父模块必须用** ​**​`pom`​**​ **packaging**。否则它也会尝试打包，导致构建异常。
6. **Spring Boot war 要处理内嵌容器 scope**。外置容器部署时，内嵌 Tomcat 要设为 ​`provided`，否则冲突。

## 六、快速决策清单

　　拆模块时，对每个模块问自己：

1. 它会被独立部署、独立启动吗？
   - 是 → war 或可执行 jar。
   - 否 → jar。
2. 它只被其他模块依赖、提供类/资源吗？
   - 是 → jar。
3. 它只做聚合和版本管理吗？
   - 是 → pom。
4. 部署环境是外置 Tomcat 吗？
   - 是 → war。
   - 否（Docker/K8s/内嵌容器）→ 可执行 jar。
5. 它包含 JSP、web.xml、传统 webapp 目录吗？
   - 是 → war。
   - 否 → jar（Spring Boot 可执行 jar 也能跑 Web）。

　　**总结**：多模块拆分中，绝大多数模块是 jar，只有最终的 Web 部署单元才考虑 war。现代 Spring Boot 项目更倾向把部署单元打成可执行 jar，war 留给必须使用外置 Servlet 容器的场景。
