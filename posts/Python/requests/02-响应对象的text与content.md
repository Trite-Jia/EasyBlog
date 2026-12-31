# 字节与字符串

　　网络传输的是字节，因此我们通过 ​`requests`​ 库接收到的相应也必然是字节流。Python 的 ​`bytes`​ 保存字节序列，​`str` 保存文字。把文字变成字节叫编码，把字节还原为文字叫解码。

~~~python
word = "中文"
raw = word.encode("utf-8")
print(raw)
print(raw.decode("utf-8"))
~~~

　　输出

~~~text
b'\xe4\xb8\xad\xe6\x96\x87'
中文
~~~

　　同一段字节需要用匹配的编码解码。`b'...'` 表示 bytes 的显示形式，其中的 `\x` 后面是十六进制字节值。

# content 和 text 分别是什么

~~~python
print(type(response.content))
print(response.content[:100])
print(type(response.text))
print(response.encoding)
~~~

　　示例输出

```text
<class 'bytes'>
b'<!DOCTYPE html>\r\n<!--STATUS OK--><html> <head><meta http-equiv=content-type content=text/html;charse'
<class 'str'>

```

　　`response.content` 存储的是来自网络的响应体字节。Requests 通常已处理过 HTTP 传输中的压缩，拿到的是可供读取的正文内容。

　　`response.text`​ 返回的是字符串，它与 ​`response.content.decode()`​ 的效果一样，也就是对 ​`response.content`​ 这个字节流进行了解码后的字符串。Requests 使用 ​`response.encoding`​ 指定的编码（默认 ISO-8859-1）来对 ​`response.content` 进行解码；未指定时也可能根据内容推测。

　　编码设置通常参考响应头中的 Content-Type 等信息，例如响应头可能是

~~~text
Content-Type: text/html; charset=UTF-8
~~~

　　分号后的 ​`charset=UTF-8`​ 表示服务端声明网页使用 UTF-8，也就是说响应体的字节流采用 ​`UTF-8`​ 编码。HTML 内也可能出现 ​`<meta charset="utf-8">`，但 Requests 不会像浏览器那样完整处理 HTML 编码声明。若响应头缺少 charset 或声明不准确，就可能出现乱码。

　　‍

# 设置编码的方法

## 方法一 修改 encoding

　　由于之前使用默认编码去解码字节流之后，发现有乱码，因此肯定不能使用 ​`ISO-8859-1` 了，我们猜测百度的响应体使用 UTF-8 ，因此设置相应的编码，再读取 text。

```python
import requests

url = "https://www.baidu.com/"

response = requests.get(url, timeout=15)
response.encoding = "utf-8"    # utf8 UTF-8 都可以
print(response.headers.get("Content-Type"))
print(response.text)
```

　　示例输出

```html
text/html
<!DOCTYPE html>
<!--STATUS OK--><html> <head><meta http-equiv=content-type content=text/html;charset=utf-8><meta http-equiv=X-UA-Compatible content=IE=Edge><meta content=always name=referrer><link rel=stylesheet type=text/css href=https://ss1.bdstatic.com/5eN1bjq8AAUYm2zgoY3K/r/www/cache/bdorz/baidu.min.css><title>百度一下，你就知道</title></head> <body link=#0000cc> <div id=wrapper> <div id=head> <div class=head_wrapper> <div class=s_form> <div class=s_form_wrapper> <div id=lg> <img hidefocus=true src=//www.baidu.com/img/bd_logo1.png width=270 height=129> </div> <form id=form name=f action=//www.baidu.com/s class=fm> <input type=hidden name=bdorz_come value=1> <input type=hidden name=ie value=utf-8> <input type=hidden name=f value=8> <input type=hidden name=rsv_bp value=1> <input type=hidden name=rsv_idx value=1> <input type=hidden name=tn value=baidu><span class="bg s_ipt_wr"><input id=kw name=wd class=s_ipt value maxlength=255 autocomplete=off autofocus=autofocus></span><span class="bg s_btn_wr"><input type=submit id=su value=百度一下 class="bg s_btn" autofocus></span> </form> </div> </div> <div id=u1> <a href=http://news.baidu.com name=tj_trnews class=mnav>新闻</a> <a href=https://www.hao123.com name=tj_trhao123 class=mnav>hao123</a> <a href=http://map.baidu.com name=tj_trmap class=mnav>地图</a> <a href=http://v.baidu.com name=tj_trvideo class=mnav>视频</a> <a href=http://tieba.baidu.com name=tj_trtieba class=mnav>贴吧</a> <noscript> <a href=http://www.baidu.com/bdorz/login.gif?login&amp;tpl=mn&amp;u=http%3A%2F%2Fwww.baidu.com%2f%3fbdorz_come%3d1 name=tj_login class=lb>登录</a> </noscript> <script>document.write('<a href="http://www.baidu.com/bdorz/login.gif?login&tpl=mn&u='+ encodeURIComponent(window.location.href+ (window.location.search === "" ? "?" : "&")+ "bdorz_come=1")+ '" name="tj_login" class="lb">登录</a>');
                </script> <a href=//www.baidu.com/more/ name=tj_briicon class=bri style="display: block;">更多产品</a> </div> </div> </div> <div id=ftCon> <div id=ftConw> <p id=lh> <a href=http://home.baidu.com>关于百度</a> <a href=http://ir.baidu.com>About Baidu</a> </p> <p id=cp>&copy;2017&nbsp;Baidu&nbsp;<a href=http://www.baidu.com/duty/>使用百度前必读</a>&nbsp; <a href=http://jianyi.baidu.com/ class=cp-feedback>意见反馈</a>&nbsp;京ICP证030173号&nbsp; <img src=//www.baidu.com/img/gs.gif> </p> </div> </div> </div> </body> </html>
```

　　设置编码会改变之后读取 ​`text` 时的解码方式。我们可以发现没有乱码了。

　　可以看到 ​`Content-Type`​ 没有指定编码格式，但是 HTML 中指定 ​`content=text/html;charset=utf-8`​ ，但似乎 requests 并没有根据这个调整编码为 ​`UTF-8`​，而是直接选择了 ​`ISO-8859-1`。

## 方法二 自己调用 decode

```python
import requests # 让程序可以使用库里的函数

url = "https://www.baidu.com/"

response = requests.get(url, timeout=15)
# 获得字节流
raw = response.content
# 对字节流解码得到字符串
text = raw.decode("UTF-8")
# 打印字符串
print(text[-200:])
```

　　示例输出

```html
PS D:\code\python> & 'E:\CANTMOVE\python3.13\python.exe' 'd:\code\python\requests_learn\quick_start.py'
w.baidu.com/duty/>使用百度前必读</a>&nbsp; <a href=http://jianyi.baidu.com/ class=cp-feedback>意见反馈</a>&nbsp;京ICP证030173号&nbsp; <img src=//www.baidu.com/img/gs.gif> </p> </div> </div> </div> </body> </html>
```

　　`decode()` 默认使用 UTF-8，所以也可以写 `response.content.decode()`。这种写法得到一个新的字符串，不会修改 `response.encoding`。

　　如果网页实际使用 GBK 或 GB2312，可以在确认编码后使用相应名称。

~~~python
text = response.content.decode("gbk")
~~~

　　编码选错时可能抛出 UnicodeDecodeError，也可能产生乱码。可以查看响应头和 HTML 的 charset 声明，再选择正确编码。字幕中的乱码示例说明的是这一类问题，实际网站当前返回的编码可能不同。

# 保存原始字节

　　图片、压缩包等内容不适合按文本解码。保存时使用二进制模式。

~~~python
with open("page.html", "wb") as f:
    f.write(response.content)
~~~

　　`wb` 表示以二进制方式写入。保存 HTML 后可以用浏览器或编辑器打开。若保存图片，则将文件名换成合适的图片名，并确保响应确实是图片。

　　‍
