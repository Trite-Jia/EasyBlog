Java 为了只用一套方法去操作不同的数据库，规定了一些接口，各个数据库厂商为了可以适配Java，就去实现Java所规定的接口，具体的实现类在不同的厂商肯定不同，但是 Java 使用者可以不用关心。这些 由数据库厂商开发的实现类组成了一个 jar 包，也就是数据库在 Java 的驱动，想要在Java中使用数据库，就要下载相应的驱动。

# 注册驱动

　　注册驱动目标：让 `DriverManager`​ 里的 `registeredDrivers` 列表里有一个 MySQL 驱动对象。

　　通过执行下面代码完成注册：

```Java
DriverManager.registerDriver(new Driver());
```

　　后来，MySQL 开发人员决定把这句话写在 `Driver`​ 类的 **​`static`​**​ **块**里，只要使用MySQL的Driver类就可以自动注册，因此又加了一条注册方法：

```Java
Class.forName("com.mysql.cj.jdbc.Driver"); // com.mysql.jdbc.Driver 是旧版本的MySQL
```

　　再后来 `DriverManager`​ 也变了，它在加载时，会去你的 Jar 包里翻找 `META-INF/services/java.sql.Driver`​ 文件，依据这个文件的内容，自动执行了类似 `Class.forName(...)`​ 的动作，内容里面有 `com.mysql.cj.jdbc.Driver`​ 时，执行 `Class.forName("com.mysql.cj.jdbc.Driver");`。

　　总之，在 `DriverManager` 被加载的时候，他就会去查找有哪些驱动程序，然后就加载这些驱动程序，并注册驱动程序。

　　因此，当我们连接数据库而使用 `DriverManager` 的时候，就会自动注册。

```Java
String url = "jdbc:mysql://localhost:3306/learn"; // "jdbc:mysql:///learn" 就是 "jdbc:mysql://localhost:3306/learn" 默认是主机端口号为3306
String username = "root";
String password = "123456";
Connection connection = DriverManager.getConnection(url, username, password);
```

　　‍

```Java
package java.sql;

public class DriverManager {
    // List of registered JDBC drivers
    private static final CopyOnWriteArrayList<DriverInfo> registeredDrivers = new CopyOnWriteArrayList<>();
```

　　‍

　　当你写下这行代码时，整个过程被触发：

```Java
Connection conn = DriverManager.getConnection("jdbc:mysql://localhost:3306/db", "root", "123456");
```

　　进入重载的私有 `getConnection` 方法（源码第 338 行起）：

```Java
// 各种 getConnection 都走这里
private static Connection getConnection(String url, java.util.Properties info, Class<?> caller) throws SQLException {
    ...
    // 关键点 1：在这里检查并初始化驱动！
    ensureDriversInitialized(); 
    ...
}
```

　　此时，`DriverManager`​ 并没有一开始就加载驱动，而是在**第一次连接数据库时才延迟（Lazy）初始化**。

　　如果扫描过一次依赖包了，就不扫了，如果没有就扫一次。

```Java
if (driversInitialized) {
    return; // 如果已经初始化过了，直接返回
}

synchronized (lockForInitDrivers) {
    if (driversInitialized) {
        return;
    }
    ...
```

　　下面是扫包的代码，扫完之后，就会对扫描后的每一个结果调用 `next()` 。

```Java
// 使用 ServiceLoader 查找 classpath 下所有 META-INF/services/java.sql.Driver 文件
ServiceLoader<Driver> loadedDrivers = ServiceLoader.load(Driver.class);
Iterator<Driver> driversIterator = loadedDrivers.iterator();

try {
    // 遍历迭代器
    while (driversIterator.hasNext()) {
        driversIterator.next(); // 核心：调用 next() 会触发驱动类的 ClassLoader 加载！
    }
} catch (Throwable t) {
    // 忽略加载过程中的部分异常
}
```

　　**​`driversIterator.next()`​** ​ **内部到底发生了什么？**

1. `ServiceLoader`​ 读取了 MySQL jar 包中的 `META-INF/services/java.sql.Driver`​ 文件，里面写着：`com.mysql.cj.jdbc.Driver`。
2. `next()`​ 方法内部会使用 `Class.forName("com.mysql.cj.jdbc.Driver")`​ **加载并初始化**这个类。
3. 当 `com.mysql.cj.jdbc.Driver`​ 类被 JVM 加载并初始化时，会执行该类里的 ​**​`static`​**​ **静态代码块**！

　　我们可以看看 MySQL 驱动源码（`com.mysql.cj.jdbc.Driver`）中的定义：

```Java
public class Driver extends NonRegisteringDriver implements java.sql.Driver {
    // 驱动类的静态代码块！
    static {
        try {
            // 驱动类在被加载时，自己主动调用了 DriverManager.registerDriver(...)！
            java.sql.DriverManager.registerDriver(new Driver()); 
        } catch (SQLException E) {
            throw new RuntimeException("Can't register driver!");
        }
    }
}
```

　　除了自动注册，还有一些注册方式比较老，如下：

```Java
drivers = System.getProperty(JDBC_DRIVERS_PROPERTY); // 读取 -Djdbc.drivers=...
if (drivers != null && !drivers.isEmpty()) {
    String[] driversList = drivers.split(":");
    for (String aDriver : driversList) {
        try {
            // 通过 Class.forName 手动加载，同样会触发该驱动类的 static 代码块完成注册
            Class.forName(aDriver, true, ClassLoader.getSystemClassLoader());
        } catch (Exception ex) { ... }
    }
}

driversInitialized = true; // 标记初始化完成
```

　　不管是 SPI 触发的，还是手动调用 ​`Class.forName`​ 的，最终都会通过驱动类的 ​`static`​ 代码块走到 ​`DriverManager` 的注册入口：

```Java
public static void registerDriver(java.sql.Driver driver, DriverAction da) throws SQLException {

    /* 如果该驱动对象还没在 registeredDrivers 列表中，则添加进去 */
    if (driver != null) {
        // 核心：把 Driver 包装成 DriverInfo 放到 CopyOnWriteArrayList 中！
        registeredDrivers.addIfAbsent(new DriverInfo(driver, da));
    } else {
        throw new NullPointerException();
    }

    println("registerDriver: " + driver);
}
```

　　到这里，MySQL 驱动对象（​`com.mysql.cj.jdbc.Driver`​ 的实例）就已经正式成功保存在 ​`registeredDrivers` 线程安全列表中了！

　　驱动注册完成后，回到 `getConnection` 方法的后半段：

```Java
// 遍历刚刚填充好的 registeredDrivers 列表
for (DriverInfo aDriver : registeredDrivers) {
    
    // 检查调用者是否有权限加载该驱动
    if (isDriverAllowed(aDriver.driver, callerCL)) {
        try {
            println("    trying " + aDriver.driver.getClass().getName());
            
            // 核心：调用具体驱动（如 MySQL 驱动）的 connect 方法尝试建立 Socket 连接
            Connection con = aDriver.driver.connect(url, info);
            
            if (con != null) {
                // MySQL 驱动识别了 url（比如 jdbc:mysql://...），建立连接成功，直接返回！
                println("getConnection returning " + aDriver.driver.getClass().getName());
                return (con);
            }
        } catch (SQLException ex) {
            if (reason == null) {
                reason = ex;
            }
        }
    }
}

// 如果遍历完整个列表，没有一个驱动能处理这个 URL，抛出经典异常
throw new SQLException("No suitable driver found for "+ url, "08001");
```

### 总结全过程的流程图解

```Plaintext
调用 DriverManager.getConnection(url, user, pass)
   │
   ▼
进入 ensureDriversInitialized() [保证只执行一次]
   │
   ├─► ServiceLoader 扫描 "META-INF/services/java.sql.Driver"
   │     │
   │     ▼
   │   加载类 com.mysql.cj.jdbc.Driver
   │     │
   │     ▼
   │   触发 MySQL Driver 的 static 静态代码块执行：
   │   DriverManager.registerDriver(new Driver())
   │     │
   │     ▼
   │   将 new Driver() 写入 registeredDrivers 列表 (CopyOnWriteArrayList)
   │
   ▼
遍历 registeredDrivers 列表，依次调用 aDriver.driver.connect(url, info)
   │
   ├─► 如果 URL 符合 (jdbc:mysql://...) ──► 建立网络连接并返回 Connection 对象
   └─► 如果都不匹配 ─────────────────────────► 抛出 "No suitable driver found" 异常
```

　　所以当获得一个 ​`Connection` 对象的时候，整个对象实际上就会是 MySQL 所实现的对象，之后所调用的一系列方法就会使用 MySQL 所实现的方法，并获取 MySQL 所实现的其它的类。

　　‍

# JDBC 标准组成

　　JDBC 的标准 API 主要分布在 ​`java.sql`​ 和 ​`javax.sql` 两个包中，其核心设计思想是“接口由 Java 官方定义，实现由数据库厂商（或第三方）提供”。

## 1. JDBC 的核心标准 API

### ① 驱动与连接管理标准

- **​`java.sql.Driver`​**​：所有 JDBC 驱动类的核心接口。厂商的驱动主类（如 `com.mysql.cj.jdbc.Driver`）必须实现此接口。
- **​`java.sql.DriverManager`​**：驱动管理器（类，非接口），负责管理已注册的驱动，并根据 URL 创建连接。
- **​`javax.sql.DataSource`​**​：​**JDBC 2.0+ 推荐的连接获取标准**​。相比 `DriverManager`，它支持连接池、分布式事务，是企业级应用（如 Spring、HikariCP）的标准入口。

### ② 会话与 SQL 执行标准

- **​`java.sql.Connection`​**​：表示与数据库的会话连接，控制事务（`setAutoCommit`​、`commit`​、`rollback`）和事务隔离级别。
- **​`java.sql.Statement`​**：用于执行静态 SQL 语句。
- **​`java.sql.PreparedStatement`​**​：继承自 `Statement`，支持预编译 SQL 与参数化查询（防 SQL 注入，提升性能）。
- **​`java.sql.CallableStatement`​**​：继承自 `PreparedStatement`，用于调用数据库存储过程。

### ③ 数据结果与元数据标准

- **​`java.sql.ResultSet`​**​：SQL 查询结果集，提供游标遍历和数据类型转换（`getInt`​、`getString` 等）。
- **​`java.sql.DatabaseMetaData`​**：获取数据库的元数据信息（如数据库版本、支持的 SQL 语法、表结构等）。
- **​`java.sql.ResultSetMetaData`​**：获取结果集的元数据（如列名、列类型、列数）。

### ④ 高级与扩展类型标准

- **​`java.sql.Blob`​**​  **/**  **​`Clob`​**：大对象（二进制/文本）标准接口。
- **​`java.sql.Array`​**​  **/**  **​`Struct`​**：SQL 复合数据类型标准。
- **​`javax.sql.XAConnection`​**​  **/**  **​`XADataSource`​**：支持分布式事务（JTA/XA 规范）的高级接口。

## 2. 数据库驱动厂商一般实现哪些标准？

　　厂商（如 Oracle、MySQL、PostgreSQL、SQL Server）在编写 JDBC 驱动 jar 包时，通常会针对上述标准提供自己的实现类：

|**标准规范接口**|**厂商必须实现的对应类**|**作用与特点**|
| ------| --------------| ------------------------------------------------|
|**​`java.sql.Driver`​**|**必须实现**​（如`com.mysql.cj.jdbc.Driver`）|驱动入口，静态代码块向`DriverManager`注册|
|**​`java.sql.Connection`​**|**必须实现**​（如`ConnectionImpl`）|实现真正的底层 Socket 通信、协议解析与事务控制|
|**​`java.sql.PreparedStatement`​**|**必须实现**​（如`ClientPreparedStatement`）|实现参数绑定、SQL 预编译和协议发送|
|**​`java.sql.ResultSet`​**|**必须实现**​（如`ResultSetImpl`）|将网络数据包解析为 Java 数据类型|
|**​`javax.sql.DataSource`​**|**基本都会实现**​（如`MysqlDataSource`）|提供厂商自带的基础 DataSource 实现|
|**​`javax.sql.XADataSource`​**|**可选/企业级实现**​（如`MysqlXADataSource`）|用于两阶段提交（2PC）分布式事务|

## 3. 补充：连接池与 DataSource 的分工

　　在实际开发中，大家常接触到的连接池（如 ​**HikariCP、Druid、DBCP**）并不是数据库厂商编写的，它们与厂商驱动的关系如下：

1. **数据库厂商**​：实现基础的 `javax.sql.DataSource`​（如 `MysqlDataSource`​），其 `getConnection()` 每次调用都是向数据库建立一个新的物理连接。
2. **连接池框架**​：实现扩展的 `javax.sql.DataSource`​（如 `HikariDataSource`​），内部包装了厂商的 `Connection`​。当调用 `getConnection()`​ 时，它并不创建物理连接，而是从内存池中借出一个已建立好的连接；当调用 `connection.close()` 时，连接池拦截该动作，将连接归还池中而非真正断开 Socket。

　　‍

　　**对上（对开发者）** ​：连接池自身实现了 ​`javax.sql.DataSource` 接口，向开发者暴露标准的 JDBC 接口。

　　**对下（对底层驱动）** ：连接池是一个“高阶 JDBC 客户端”，它通过调用驱动的 ​`Driver`​ / ​`Connection`​ 等 JDBC API 来管理底层的物理连接，并通过**代理技术**改变了 ​`connection.close()` 的行为，从而实现了连接的复用。

> [!CAUTION]
> 连接池基于 JDBC ，它在获得连接资源的时候也是调用 Connection 的 API，进而使用驱动的具体实现。然而，Connection 中有一个 `close()` 方法，驱动的实现一般是关闭，而连接池则需要它回归连接池的管理，因此从 DriverManage 获得的连接 与 从连接池获得的连接不是同一个类，后者应该包装了前者，同时实现 Connection 接口。

### 3. 连接归还时，连接池还悄悄做了哪些事？

1. **事务状态重置**​：如果用户在这个连接上开启了事务（`setAutoCommit(false)`​）但忘记 `commit()`​ 或 `rollback()`​ 就直接 `close()`​ 了，包装类的 `close()`​ 会强制执行 `rollback()`，防止锁死数据库资源。
2. **重置 AutoCommit**​：将 `autoCommit`​ 恢复为默认状态（通常是 `true`）。
3. **清理 Warning 和 Statement**​：关闭该连接上尚未关闭的 `Statement`​ / `ResultSet` 游标，清理警告信息。
4. **状态标记**​：将连接在连接池内部的状态从 `IN_USE`​（使用中）修改为 `NOT_IN_USE`（空闲）。
