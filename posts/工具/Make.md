![image](assets/image-20261209222737-1yg0638.png)

# **C语言 Make 工具及其基本使用**

　　在学习 C 语言、Linux 系统编程以及 xv6 操作系统源码时，你会经常遇到一个工具：**Make**。

　　Make 是一个自动化构建工具，主要用于管理程序的编译过程。它可以根据源文件之间的依赖关系，自动决定哪些文件需要重新编译，以及应该执行什么编译命令。

　　先明确一个概念：

- **GCC**：编译器，负责将 C 语言源代码编译成目标文件或可执行文件。
- **Make**：构建工具，负责组织和自动执行 GCC 等工具的编译命令。
- **Makefile**：Make 工具读取的配置文件，描述文件之间的依赖关系以及如何构建目标。

## **一、为什么需要 Make？**

　　假设我们有一个简单的 C 语言项目：

```
project/
├── main.c
├── add.c
└── add.h
```

　　其中：

　　`main.c`：

```
#include <stdio.h>
#include "add.h"

int main()
{
    printf("%d\n", add(10, 20));
    return 0;
}
```

　　`add.h`：

```
int add(int a, int b);
```

　　`add.c`：

```
#include "add.h"

int add(int a, int b)
{
    return a + b;
}
```

　　如果不使用 Make，我们需要手动执行：

```
gcc -c main.c -o main.o
gcc -c add.c -o add.o
gcc main.o add.o -o app
```

　　这里涉及三个步骤：

1. 将 ​`main.c`​ 编译成 ​`main.o`。
2. 将 ​`add.c`​ 编译成 ​`add.o`。
3. 将两个目标文件链接成最终的可执行文件 ​`app`。

　　如果项目只有三个文件，手动执行还可以接受。

　　但如果项目有几百个 ​`.c` 文件呢？

　　假设我们只修改了 ​`add.c`​，实际上只需要重新编译 ​`add.c`，然后重新链接程序。

　　如果每次都重新编译所有文件，就会浪费大量时间。

　　**Make 就是为了解决这个问题而出现的。**

　　它能够分析文件之间的依赖关系，根据文件的修改时间判断哪些文件需要重新构建。

## **二、Makefile 的基本结构**

　　Make 使用一个名为 ​`Makefile` 的文件描述构建规则。

　　先看一个最简单的例子：

```
app: main.o add.o
	gcc main.o add.o -o app

main.o: main.c add.h
	gcc -c main.c -o main.o

add.o: add.c add.h
	gcc -c add.c -o add.o
```

　　这就是一个 Makefile。

　　它的基本语法是：

```
目标文件: 依赖文件
	执行命令
```

　　例如：

```
app: main.o add.o
	gcc main.o add.o -o app
```

　　可以拆解成：

|<p class="indent--2">部分</p>&#10;|<p class="indent--2">含义</p>&#10;|
| ------| ----------------------|
|<p class="indent--2"><span data-type="code">app</span></p>&#10;|<p class="indent--2">目标文件</p>&#10;|
|<p class="indent--2"><span data-type="code">main.o add.o</span></p>&#10;|<p class="indent--2">依赖文件</p>&#10;|
|<p class="indent--2"><span data-type="code">gcc main.o add.o -o app</span></p>&#10;|<p class="indent--2">构建目标时执行的命令</p>&#10;|

　　这条规则表达的意思是：

> 要生成 app，需要先确保 main.o 和 add.o 已经生成，然后执行 GCC 链接命令。

　　注意：命令行前面必须使用 **Tab 字符**，不能简单地使用空格代替。

### **1. Make 如何判断是否需要重新编译？**

　　假设当前目录下有：

```
main.c
main.o
add.c
add.o
add.h
app
```

　　当你执行：

```
make
```

　　Make 会从 Makefile 中寻找默认目标。

　　在上面的例子中，第一个目标是 ​`app`​，因此它会尝试构建 ​`app`。

　　判断逻辑大致如下：

1. 检查 ​`app` 是否存在。
2. 检查 ​`app`​ 的依赖文件 ​`main.o`​、​`add.o` 是否存在。
3. 检查依赖文件是否比 ​`app` 更新。
4. 如果某个依赖文件不存在，或者比 ​`app`​ 更新，就需要重新构建 ​`app`。

　　继续检查 ​`.o` 文件的依赖关系。

　　例如：

```
main.o: main.c add.h
	gcc -c main.c -o main.o
```

　　如果 ​`main.c`​ 或 ​`add.h`​ 比 ​`main.o` 更新，那么就重新执行编译命令。

　　最终形成这样的依赖关系：

　　**app（最终可执行文件）**

　　**main.o**

　　main.c

　　add.h

　　**add.o**

　　add.c

　　add.h

　　示意图：Makefile 中的文件依赖关系。箭头表示构建目标时需要检查的依赖。

　　例如：

- 修改 ​`main.c`​：重新编译 ​`main.o`​，然后重新链接 ​`app`。
- 修改 ​`add.c`​：重新编译 ​`add.o`​，然后重新链接 ​`app`。
- 修改 ​`add.h`​：重新编译 ​`main.o`​ 和 ​`add.o`​，然后重新链接 ​`app`。
- 什么都没修改：不需要重新编译。

　　这就是 Make 最重要的功能：**增量构建（Incremental Build）** 。

## **三、Make 的基本命令**

　　掌握 Makefile 之后，需要了解几个常用命令。

### **1. make**

```
make
```

　　执行当前目录下的 Makefile，默认构建第一个目标。

　　例如：

```
app: main.o add.o
	gcc main.o add.o -o app
```

　　执行 ​`make`​ 就相当于执行构建 ​`app`。

### **2. make 指定目标**

```
make app
```

　　指定构建 ​`app` 目标。

　　如果 Makefile 中存在多个目标：

```
app: main.o add.o
	gcc main.o add.o -o app

main.o: main.c
	gcc -c main.c -o main.o

clean:
	rm -f *.o app
```

　　那么：

```
make clean
```

　　就会执行：

```
rm -f *.o app
```

### **3. make clean**

　　这是 C 语言项目中非常常见的命令。

　　通常会在 Makefile 中定义：

```
clean:
	rm -f *.o app
```

　　执行：

```
make clean
```

　　删除编译生成的中间文件和可执行文件。

　　这里需要注意：​`clean` 并不是 Make 的内置命令，而是 Makefile 中定义的一个目标。

### **4. make -j**

```
make -j4
```

　　表示允许 Make 最多并行执行 4 个构建任务。

　　例如，​`main.o`​ 和 ​`add.o` 没有相互依赖关系，它们可以同时编译。

　　也可以使用：

```
make -j
```

　　让 Make 尽可能使用可用的并行能力。

## **四、Makefile 中的变量**

　　当项目逐渐变大时，如果每条规则都重复编写 GCC 命令，就会显得很繁琐。

　　因此 Makefile 支持变量。

　　例如：

```
CC = gcc
CFLAGS = -Wall -g

app: main.o add.o
	$(CC) main.o add.o -o app

main.o: main.c add.h
	$(CC) $(CFLAGS) -c main.c -o main.o

add.o: add.c add.h
	$(CC) $(CFLAGS) -c add.c -o add.o

clean:
	rm -f *.o app
```

　　这里定义了两个变量：

|<p class="indent--2">变量</p>&#10;|<p class="indent--2">含义</p>&#10;|
| ------| -----------------|
|<p class="indent--2"><span data-type="code">CC</span></p>&#10;|<p class="indent--2">指定 C 编译器</p>&#10;|
|<p class="indent--2"><span data-type="code">CFLAGS</span></p>&#10;|<p class="indent--2">指定 C 编译选项</p>&#10;|

　　`$(CC)` 就是引用变量的语法。

　　例如：

```
CC = gcc
```

　　那么：

```
$(CC) -c main.c -o main.o
```

　　就相当于：

```
gcc -c main.c -o main.o
```

　　常见 GCC 编译选项：

|<p class="indent--2">参数</p>&#10;|<p class="indent--2">作用</p>&#10;|
| ------| --------------------------|
|<p class="indent--2"><span data-type="code">-Wall</span></p>&#10;|<p class="indent--2">开启常见警告</p>&#10;|
|<p class="indent--2"><span data-type="code">-Wextra</span></p>&#10;|<p class="indent--2">开启更多警告</p>&#10;|
|<p class="indent--2"><span data-type="code">-g</span></p>&#10;|<p class="indent--2">生成调试信息</p>&#10;|
|<p class="indent--2"><span data-type="code">-O0</span></p>&#10;|<p class="indent--2">不进行优化</p>&#10;|
|<p class="indent--2"><span data-type="code">-O2</span></p>&#10;|<p class="indent--2">开启较高级别优化</p>&#10;|
|<p class="indent--2"><span data-type="code">-c</span></p>&#10;|<p class="indent--2">只编译和汇编，不进行链接</p>&#10;|
|<p class="indent--2"><span data-type="code">-o</span></p>&#10;|<p class="indent--2">指定输出文件名称</p>&#10;|
|<p class="indent--2"><span data-type="code">-I</span></p>&#10;|<p class="indent--2">指定头文件搜索目录</p>&#10;|

## **五、Makefile 的伪目标（Phony Target）**

　　前面我们定义过：

```
clean:
	rm -f *.o app
```

　　这里存在一个问题。

　　假设当前目录下恰好有一个名为 ​`clean` 的文件。

　　当你执行：

```
make clean
```

　　Make 发现 ​`clean` 文件已经存在，而且没有依赖文件需要更新，就可能认为目标已经是最新状态，从而不执行删除命令。

　　但实际上，我们希望 ​`clean` 永远执行。

　　因此需要使用：

```
.PHONY: clean

clean:
	rm -f *.o app
```

　　`.PHONY` 表示声明伪目标。

　　伪目标不是实际需要生成的文件，而是一个用于执行某些操作的逻辑目标。

　　常见的伪目标：

```
.PHONY: all clean run

all: app

clean:
	rm -f *.o app

run: app
	./app
```

　　这里：

- `all`：构建整个项目。
- `clean`：清理编译文件。
- `run`：运行程序。

## **六、一个相对完整的 Makefile 示例**

　　把前面的知识结合起来：

　　项目结构：

```
project/
├── Makefile
├── main.c
├── add.c
└── add.h
```

　　Makefile：

```
# 编译器
CC = gcc

# 编译选项
CFLAGS = -Wall -Wextra -g

# 最终生成的可执行文件
TARGET = app

# 目标文件
OBJS = main.o add.o

# 默认目标
.PHONY: all clean run

all: $(TARGET)

# 链接
$(TARGET): $(OBJS)
	$(CC) $(OBJS) -o $(TARGET)

# 编译 main.c
main.o: main.c add.h
	$(CC) $(CFLAGS) -c main.c -o main.o

# 编译 add.c
add.o: add.c add.h
	$(CC) $(CFLAGS) -c add.c -o add.o

# 清理
clean:
	rm -f $(OBJS) $(TARGET)

# 运行
run: $(TARGET)
	./$(TARGET)
```

　　使用方法：

```
# 编译项目
make

# 运行程序
make run

# 清理编译结果
make clean

# 并行编译
make -j4
```

## **七、进一步了解：Make 的自动变量**

　　Makefile 还有一些特殊变量，称为自动变量。

　　例如：

```
app: main.o add.o
	gcc $^ -o $@
```

　　这里：

|<p class="indent--2">自动变量</p>&#10;|<p class="indent--2">含义</p>&#10;|<p class="indent--2">示例</p>&#10;|
| ----------| --------------------------| ------|
|<p class="indent--2"><span data-type="code">$@</span></p>&#10;|<p class="indent--2">当前规则的目标文件</p>&#10;|<p class="indent--2"><span data-type="code">app</span></p>&#10;|
|<p class="indent--2"><span data-type="code">$^</span></p>&#10;|<p class="indent--2">当前规则的所有依赖文件</p>&#10;|<p class="indent--2"><span data-type="code">main.o add.o</span></p>&#10;|
|<p class="indent--2"><span data-type="code">$&lt;</span></p>&#10;|<p class="indent--2">当前规则的第一个依赖文件</p>&#10;|<p class="indent--2"><span data-type="code">main.o</span></p>&#10;|

　　所以：

```
app: main.o add.o
	gcc $^ -o $@
```

　　等价于：

```
app: main.o add.o
	gcc main.o add.o -o app
```

　　再看一个例子：

```
main.o: main.c add.h
	gcc -c $< -o $@
```

　　等价于：

```
gcc -c main.c -o main.o
```

　　自动变量在大型项目中非常常见。

## **八、Make 与 C 语言编译过程的关系**

　　最后，把 Make 放到整个 C 语言编译体系中理解。

## **C 语言项目构建流程**

　　**C 源代码**

　　main.c、add.c

　　Make 调度 GCC

　　**main.o**

　　**add.o**

　　链接（Linking）

　　**app（可执行文件）**

　　Make 负责组织整个构建过程，GCC 负责实际编译和链接。

　　这里再补充一个重要知识点：

　　GCC 本身的编译过程通常可以分为四个阶段：

1. **预处理（Preprocessing）** ：处理 ​`#include`​、​`#define` 等预处理指令。
2. **编译（Compilation）** ：将预处理后的 C 代码转换成汇编代码。
3. **汇编（Assembly）** ：将汇编代码转换成目标文件 ​`.o`。
4. **链接（Linking）** ：将多个目标文件以及所需库组合起来，生成可执行文件。

　　Make 不负责完成这四个阶段，而是根据 Makefile 中的规则，决定什么时候调用 GCC 执行这些工作。

## **九、学习 xv6 时为什么需要掌握 Make？**

　　你最近开始学习 xv6-riscv，这也是学习 Make 的一个很好的实际场景。

　　xv6 是一个包含大量 C 源文件、汇编文件以及其他资源的操作系统项目。

　　它的 Makefile 不仅需要编译 C 文件，还需要：

- 编译 RISC-V 汇编代码。
- 将多个目标文件链接成内核。
- 构建用户态程序。
- 生成文件系统镜像。
- 使用 QEMU 启动模拟的 RISC-V 计算机。

　　因此，xv6 的 Makefile 会比我们上面的示例复杂得多。

　　建议你接下来重点掌握以下内容：

1. Makefile 的目标、依赖和命令。
2. Make 的文件修改时间检查机制。
3. 变量、自动变量和伪目标。
4. 模式规则，例如 ​`%.o: %.c`。
5. GCC 的编译、汇编和链接过程。
6. xv6 Makefile 中的交叉编译器和 QEMU 命令。

　　**尤其建议你学习模式规则。**  例如：

```
%.o: %.c
	$(CC) $(CFLAGS) -c $< -o $@
```

　　它表示：任何 ​`.o`​ 文件都可以通过对应的 ​`.c` 文件编译生成，不需要为每一个 C 文件单独写一条规则。

　　这是从简单 Makefile 走向 Linux 内核、xv6 等大型 C 项目的重要一步。
