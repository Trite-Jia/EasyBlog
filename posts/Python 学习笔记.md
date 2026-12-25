# Python 学习笔记

从一个简单的例子开始，用 Python 把零散的阅读记录整理成清单。

## 用列表保存书名

把最近读过的书放到列表里，再用 `enumerate` 给每一本书编号。设置 `start=1`，编号就从 1 开始。

```python
books = ["小王子", "边城", "飞鸟集"]

for number, book in enumerate(books, start=1):
    print(f"{number}. 《{book}》")
```

## 记录阅读进度

| 书名 | 已读页数 | 状态 |
| :--- | ---: | :--- |
| 小王子 | 96 | 读完 |
| 边城 | 52 | 在读 |
| 飞鸟集 | 0 | 待读 |

> 试一试：用 `books.append("朝花夕拾")` 添加一本书，再运行一次循环。

更多例子可以参考 [Python 官方教程](https://docs.python.org/zh-cn/3/tutorial/)。
