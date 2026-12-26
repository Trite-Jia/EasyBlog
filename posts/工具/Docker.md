　　虚拟机 虚拟的是硬件电脑，在这个虚拟电脑上安装操作系统。

　　docker 虚拟的是操作系统。

　　docker 比 虚拟机 更快。

　　docker 里面有镜像文件，是静态的，运行之后就变为了容器，是动态的。一个镜像是可以运行很多次，有很多个容器的。仓库是存储镜像的地方。

　　‍

　　‍

```Java
docker run hello-world
```

　　检查本地是否有 `hellio-world` 镜像，如果存在，就运行为新容器，否则下载之后再运行。

　　`-it` 容器运行之后，此终端用于给容器输入命令，即交互界面

```Java
docker run -it ubuntu bash
```

　　一个容器最好只运行一个虚拟程序，或者说是单一程序，想要在 ubuntu 再上运行个 mysq，需要重新运行 docker run

　　`bash` 是ubuntu 里面的程序，如果不写 bash，会运行ubuntu里面的一个默认程序

　　‍

　　查看所有镜像

```Java
docker images
```

　　‍

```Java
docker run 镜像名字:版本 （默认最新版本）
-it -->交互使用
-d 后台运行
-e 指定环境参数
-p [真实端口]:[容器里面的程序端口]
--name=[容器名字] 不能重复
--rm 容器一旦停止，立即删除
```

　　‍

```Java
docker pull 镜像名字:版本
```

　　‍

　　查看正在运行的容器，port 那一列显示的是容器里面的端口号，并不是真实机器的端口号

```Java
docker ps
    -a 查看所有容器，包含停止的
```

　　‍

　　停止容器的运行，也可以在容器所执行的程序中执行关闭命令（如在bash中执行exit），此时容器也会停止（因为唯一运行的程序停止了）

```Java
docker stop [hashID]
```

　　启动停止的容器

```Java
docker start [ID]
    -it 搞个交互式界面，-i -t 具体作用我不知道
```

　　重启

```Java
docker restart [ID]
```

　　‍

　　彻底删除容器

```Java
docker rm [ID]
    -f 删除运行中的容器
```

　　‍

　　删除镜像，这个镜像应该不被任何容器（包括停止的）依赖使用。先删容器再删镜像

```Java
docker rmi [镜像ID]
```

　　‍

　　搜索线上仓库里面的镜像

```Java
docker search [搜索的内容]
```

　　‍

　　在一个运行中的容器执行一个新的程序，这个容器里面就会运行都多个程序。

```Java
docker exec [容器ID] [程序]
```

　　‍

　　‍

　　使用案例

```Java
docker run -d --name my-mysql-test -e MYSQL_ROOT_PASSWORD=your_password -p 3306:3306 dhi.io/mysql:8.4
```

　　注意，镜像一定要放在最后，选项要放在前面。一定要指定密码，不然程序不能正常执行的话，它会立刻暂停

　　指定镜像的时候，必须指定名字，不能指定哈希值，但是容器可以。

　　‍

　　‍

```Java
docker cp 真实机器上的文件 [容器ID]:[容器内的文件]
```

　　‍

　　把正在运行的容器搞成一个镜像

```Java
docker commit -m "注释" [容器ID] [镜像名]:[版本]
```

　　‍

　　把自己的镜像推到网上仓库

```Java
docker tag [本地镜像名]:[版本] [docker账户名]/[线上镜像名]:[版本]
docker push [docker账户名]/[线上镜像名]:[版本]
```

　　‍

　　第二种镜像制作方式【推荐】

　　 所有镜像都有一部分linux的程序（或者说是文件系统），比如大部分都有bash（应该吧），所以都可以执行bash并输入一些命令。

```Java
docker run --rm -p 8002:80 nginx bash    启动bash，往文件里面输入一些文字
[bash]:/#: echo '<h1>Hello Docker</h1>' > /usr/share/nginx/html/index.html
[bash]:/#: nginx    运行ngix服务器端，在真实机器下访问端口8002，发现有Hello Docker的内容
```

　　‍

　　同样，可以把以上操作写入到DockerFile文件中，Docker引擎接收DockerFile里面的命令，自己把容器搞为镜像

　　创建一个空的文件夹，在里面创建一个文本文件DockerFile，写下如下文字：

```Java
FROM nginx    # 意思是docker run nginx，从运行镜像ngix，没有就从网上下载
RUN echo '<h1>Hello Docker</h1>' > /usr/share/nginx/html/index.html    # 在容器中的bash中输入命令
```

　　然后，在这个文件夹下运行docker命令：

```Java
docker build -t [新镜像名]:[版本] . # . 代表本路径
    -f 指定命令文件，默认名字是 DockerFile
```

　　这个命令会让docker读取路径下的所有文件，并运行。

　　‍

　　检查镜像，会输出一些配置信息，会发现在Cmd这个键里面，写好了镜像运行之后，运行的命令，这个命令就可以搞一个默认程序来执行。比如运行mysql镜像的时候，在容器启动之后，就自动执行了mysql命令

```Java
docker inspect [镜像名]:[版本]
```

　　‍

　　‍

　　‍

　　‍

　　‍

　　每一个命令都是一个层。

```Java
FROM ubuntu:16.04    # 运行镜像
COPY sources.list /etc/apt/sources.list    # 在docker build 所指定的路径（还记得之前的 . 吗）下找 sources.list ，复制到 容器里面的 /etc/apt/sources.list
RUN apt-get update && apt-get install vim -y    # 前面的命令运行成功，则运行后面的命令，俩命令写在一个 RUN 以节省打包次数

WORKDIR /home    # 指定后续命令在容器中的执行目录
COPY main.py .    # 此时这个.就代表/home路径

EXPOSE 8899    # 把容器中的端口8899给容器中运行的程序
CMD ["python3", "main.py", "hello.py"]    #  运行程序（也就是默认程序）

MAINTAINER xxxxx    # 维护者的信息

ENV PATH /usr/local/...    # 设置环境变量
```

　　‍

　　‍

　　‍

　　Docker 镜像是一个特殊的文件系统。同时也是个分层结构，在新的一层中是不能改变或者删除下一层的东西的，名义上是删除，实则只是这一层不能使用而已，但是文件会一直跟着镜像走。因此如果在构建一层内容的时候有垃圾，就需要把垃圾删除，不然会影响后续的版本。

　　一次 RUN 就会创建一层，把镜像 push 到网络上时，是分层上传的

　　‍

　　DockerFile 每一行命令都是搞个上一行命令的临时镜像，运行临时容器，运行命令，生成新的临时镜像，删除临时容器。

　　Docker 会把**上一层的哈希值** + **当前这一行命令的文本字符串**（`"RUN apt-get update"`）混合在一起计算一个哈希值。也会计算一行命令所涉及的文件内容的哈希值。

　　因此，一个镜像会有好几层临时镜像构成，每一层都有哈希值。以后再运行相同的 DockerFile 时，走到某一步，就会根据当前命令的哈希值，判断要不要使用之前所生成镜像的一层临时镜像。

　　‍

　　你把镜像 `push`​ 到网上（或者从网上 `pull` 下载）时，Docker 同样会通过哈希值来极速复用这些临时镜像层。

　　‍

　　我在使用DockerFile修改下层的文件内容的时候，会触发写时复制，docker会创建新的文件覆盖掉旧文件，但旧文件依旧存在，这样就保证了临时镜像是不会发生改变的

```Java
FROM ubuntu:22.04

# 第一步：下载一个 1GB 的大数据包
RUN wget http://example.com/big-data.tar.gz  

# 第二步：解压这个数据包
RUN tar -xvf big-data.tar.gz                  

# 第三步：把原本的 1GB 压缩包删掉，以为能省空间
RUN rm big-data.tar.gz
```

　　1 GB 的数据会存储在下层的镜像层之中，只不过看不见，采用一个 RUN 可以解决这个问题。

```Java
FROM ubuntu:22.04

# 连成一行，用 && 拼接
RUN wget http://example.com/big-data.tar.gz && \
    tar -xvf big-data.tar.gz && \
    rm big-data.tar.gz
```

　　‍

　　‍

　　‍

# Compose

　　对多个容器的管理

　　docker-compose.yml 配置文件

　　docker-compose 指令

　　‍

　　在一个文件夹中创建 docker-compose.yml 文件，在文件中写下指令。

```Java
version: '3'    # 文件版本
services:        # 服务，也叫容器
    flask:        # 容器名字（可以任意起名字）
        build: .    # DockerFile 文件路径，falsk 根据此文件构建一个镜像
        ports:        # 该容器的端口映射
         - "6000:5000"    # 容器是5000 实机6000
        volumes:
         - ./flask/project:/home/project     # 映射（挂载）文件夹，实机:虚拟机，这样容器没了但文件还在
        depends_on:    # 本容器所依赖的容器（先让下面俩容器运行）
            - mysql
            - redis
    redis:
        image: "redis"    # 直接使用镜像 redis 找不到则下载
    mysql:
        image: mysql:5.5
        environment:
            MYSQL_ROOT_PASSWORD: 123456
            MYSQL_USER: root
        volumes:
            - ./xx/xx:/var/lib/mysql     # 把实机里面的数据库文件映射到虚拟机
```

　　‍

　　之后在此文件夹下运行命令

```Java
docker-compose 
    build 仅仅是构建镜像
    up 构建或者下载镜像，创建容器并运行（如果发现容器已存在，就直接运行已存在的容器）
    stop 停止容器运行
    down 停止且删除容器
    start 再次运行已经停止的容器
```

　　‍

　　在 flask 容器中编写代码时，就可以把 redis 当成主机名作为 host 进行主机之间的通信（或者是容器之间的通信）。

　　‍

```Java
docker-compose
    ps 查看容器
    images 容器所用到的镜像
```

　　‍

　　每一个容器都有IP地址，可以通过 inspect 子命令看到容器的 JSON 配置，使用 bridge 桥接网络。各自运行的容器（非compose运行起来的容器）可以通过对方的 IP 地址实现通信。

```Java
docker network
    ls 
```

　　‍

　　‍

　　桥接网络：多个虚拟网卡直接共用一个物理网卡

　　‍

　　‍

```Java
docker network ls      # 查看网络列表
docker netwoek inspect [网络ID]    # 查看一个虚拟的网络配置（里面列举使用这个网络的容器及其IP地址）
```

　　‍

```Java
docker network create -d bridge my-net    # 新建一个虚拟网络
```

　　compose 就是使用的一个默认的虚拟网络，这样就可以在不同的网络下同时运行不同的项目（多个容器组成一个项目）

　　‍

```Java
docker
    --network [网络名字]    # 指定所使用的虚拟网络
```

　　一个容器可以绑定多个端口，以搞多个程序，但是不推荐

　　‍

　　‍

　　‍

　　‍
