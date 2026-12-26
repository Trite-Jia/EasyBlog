## 一、 Maven 构建的核心概念与过程

- **构建的定义**：将源代码、依赖库、资源文件等转换成可执行或可部署的应用程序的过程。
- **主要步骤**：包括编译源码、链接依赖库、打包和部署等。
- **构建工具的价值**：
  - **自动化**：提高开发效率，降低人工出错风险。
  - **协作化**：方便多名开发人员的代码汇总。
  - **专注化**：让开发人员专注于代码编写，而非复杂的构建细节。
- **常见的构建工具**：Maven、Gradle、Ant。
- **标准构建流程**：
  > **清理 (Clean)**  $\rightarrow$ **编译 (Compile)**  $\rightarrow$ **测试 (Test)**  $\rightarrow$ **报告 (Report)**  $\rightarrow$ **打包 (Package)**  $\rightarrow$ **部署 (Deploy)**
  >

---

## 二、 Maven Web 项目的标准结构说明

### 1. 核心管理文件

- **​`pom.xml`​**：Maven 项目的核心配置文件（Project Object Model），用于管理项目依赖、插件和构建配置。

### 2. 源代码目录 (`src/main`)

- **​`java`​**​ **目录**：存放 Java 源代码。通常按功能分层，如：
  - `controller`: 控制层
  - `service`: 业务逻辑层
  - `dao`: 数据访问层
  - `model`: 数据模型/实体类
- **​`resources`​**​ **目录**​：存放配置文件（如 `log4j`​、`spring-mybatis.xml`）和静态资源。
- **​`webapp`​**​ **目录**​：Web 应用特有目录，包含 `WEB-INF`​（存放 `web.xml`​）、编译后的 `classes`​ 以及入口页面 `index.html`。

### 3. 测试代码目录 (`src/test`)

- **​`java`​**​ **目录**：专门用于存放单元测试（Unit Test）代码，与主代码结构对应。
