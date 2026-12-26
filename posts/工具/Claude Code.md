　　Claude code 是一个壳子，它分析用户给它的任务，再把任务交给大模型完成，因此它需要调用大模型的方法来与大模型通信，这些方法也叫做API，方法的调用方式就是API格式，deepseek 采用大模型行业标准API格式，因此可以正常接入到Claude之中（Claude调用的时候就是遵循这样的格式，只需把调用的值更换一下就行而不需要修改代码）。

　　使用记录："C:\Users\26970\\\.claude.json"

　　对话记录："C:\Users\26970\\\.claude\history.jsonl"

　　API key配置："C:\Users\26970\\\.claude\settings.json"，cc switch 软件通过修改这个配置让 claude 接入到 deepseek，而不需要用户操作。

　　‍
