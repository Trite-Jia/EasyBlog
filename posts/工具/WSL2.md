```plaintext
C:\Users\26970>wsl
无法启动服务，原因可能是已被禁用或与其相关联的设备没有启动。
错误代码: Wsl/0x80070422
```

　　这是因为 WSL Service 没有启动，或者说是禁用状态。

　　`win + r`​ => `services.msc`​ => 双击 `WSL Service` 更改状态。

　　‍

　　查看有几台虚拟机

```plaintext
PS C:\Users\26970> wsl --list --verbose
  NAME              STATE           VERSION
* Ubuntu            Running         2
  docker-desktop    Stopped         2
```

　　‍

　　将备份文件导入到 WSL 成为新的虚拟机

　　`wsl --import 虚拟机名 设置虚拟机所在目录 备份文件路径 --version 2`

```plaintext
PS C:\Users\26970> wsl --import Ubuntu24 D:\WSL\Ubuntu24 D:\WSL\bak\ubuntu24.tar --version 2
```

　　‍

　　进入指定的虚拟机

```plaintext
PS C:\Users\26970> wsl --list --verbose
  NAME              STATE           VERSION
* Ubuntu            Running         2
  Ubuntu24          Stopped         2
  docker-desktop    Stopped         2
PS C:\Users\26970> wsl -d Ubuntu24
```

　　‍

　　退出 `linux` 系统

```plaintext
tritejia@localhost:~$ exit
logout
```

　　‍

　　查看 `linux` 版本

```plaintext
tritejia@localhost:/mnt/c/Users/26970$ cat /etc/os-release
PRETTY_NAME="Ubuntu 24.04.4 LTS"
NAME="Ubuntu"
VERSION_ID="24.04"
VERSION="24.04.4 LTS (Noble Numbat)"
VERSION_CODENAME=noble
ID=ubuntu
ID_LIKE=debian
HOME_URL="https://www.ubuntu.com/"
SUPPORT_URL="https://help.ubuntu.com/"
BUG_REPORT_URL="https://bugs.launchpad.net/ubuntu/"
PRIVACY_POLICY_URL="https://www.ubuntu.com/legal/terms-and-policies/privacy-policy"
UBUNTU_CODENAME=noble
LOGO=ubuntu-logo
```

　　‍

　　修改默认运行的虚拟机，也就是 * 号所在的虚拟机会在输入 `wsl` 指令之后直接运行。

```plaintext
PS C:\Users\26970> wsl --list --verbose
  NAME              STATE           VERSION
* Ubuntu            Stopped         2
  Ubuntu24          Running         2
  docker-desktop    Stopped         2
PS C:\Users\26970> wsl --set-default Ubuntu24
操作成功完成。
PS C:\Users\26970> wsl --list --verbose
  NAME              STATE           VERSION
* Ubuntu24          Running         2
  Ubuntu            Stopped         2
  docker-desktop    Stopped         2
PS C:\Users\26970>
```

　　‍

　　删除虚拟机以及所占的存储空间。

```plaintext
PS C:\Users\26970> wsl --unregister Ubuntu
正在注销。
操作成功完成。
```
