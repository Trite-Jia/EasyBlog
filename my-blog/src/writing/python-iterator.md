---
title: Python 迭代器与生成器
category: Python
tags: [Python, 数据处理]
summary: 从逐行读取日志出发，理解迭代协议、惰性求值，以及生成器被耗尽之后会发生什么。
---

一台服务每天写出一个日志文件。要找到前十条超时记录，你会先把整个文件读进列表吗？只要读到第十条就能停止，这正是生成器擅长的工作。

## 从一次循环开始

`for` 会先向对象请求一个迭代器，再反复调用 `next()`。当迭代器抛出 `StopIteration` 时，循环自然结束。可以把这件事拆开看。

```python
lines = ["200 /", "504 /api", "200 /help"]
cursor = iter(lines)
print(next(cursor))        # 200 /
print(list(cursor))        # ['504 /api', '200 /help']
print(list(cursor))        # []
```

第三行取走第一条记录。第四行继续向后读，最后一次转换时，游标已经停在末尾。列表仍然完好，重新调用 `iter(lines)` 会得到新的游标。

## 用 yield 串起处理步骤

下面给出一段可以在本地执行的示例。约定每行只有状态码和路径，两者用空格分开。路径中的空格要保留，所以只切一次。

```python
from itertools import islice

def timeouts(lines):
    for line in lines:
        status, _, path = line.strip().partition(" ")
        if status == "504" and path:
            yield path

with open("access.log", encoding="utf-8") as stream:
    for path in islice(timeouts(stream), 10):
        print(path)
```

每次执行到 `yield`，函数会暂停，保留当前局部变量。外层索取下一项，内层才会继续读取。即使没有超时记录，额外内存也只与当前行长度有关。

> [!NOTE]
> 文件必须在消费生成器时保持打开。把最后的循环移到 `with` 语句外面，第一次读取就可能遇到文件已关闭的异常。

## 什么时候值得保留列表

| 需求 | 选择 | 代价 |
| --- | --- | --- |
| 取前几条匹配记录 | 生成器 | 只能顺序读取 |
| 重复遍历小结果集 | 列表 | 保存全部结果 |
| 随机访问第 k 项 | 列表 | 需要提前构造 |

有时先过滤再保存最划算。先用生成器去掉大量无关日志，再对很小的结果集调用 `list()`，就能兼顾重复读取和内存开销。

## 检查惰性求值

给生成器的循环加一行打印，准备十二条超时记录，用 `islice` 取两条。再把 `timeouts(stream)` 改成 `list(timeouts(stream))`。观察终端里打印了几次，就能知道到底是哪一步触发了读取。
