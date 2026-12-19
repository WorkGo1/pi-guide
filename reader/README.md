# 从 Pi 读懂 Agent Harness

![山谷与松林](../public/valley.png)

项目刚发了 1.4.1 版，README 里写的还是 1.4.0。请 Pi 更新版本号，它读了两份文件，改了其中一份，回答说已经改好了。

打开文件，第一行果然写着 1.4.1。再往下读，才发现它多改了一处。原来的“从 1.4.0 升级时请先备份”也跟着变了。怎样让程序自己发现这次误改？

**[搭建一个 Harness](harness.md)**　·　[原书对读](companion.md)　·　[实践记录](experiments.md)　·　[术语表](terms.md)

这份读本可以直接在 GitHub 逐节翻阅。要切换实验条件、查找源码或做笔记，可[下载交互版](https://github.com/WorkGo1/pi-guide/releases/latest/download/pi-guide.html)，用浏览器打开。

## 正文

### 第一章　Agent 与环境

一次模型请求和一次任务之间的距离

- [1.1　谁在读文件](section-01.md)
- [1.2　四个包的分工](section-02.md)
- [1.3　从命令行到会话](section-03.md)
- [1.4　一条消息，两轮请求](section-04.md)

### 第二章　运行循环

状态、事件和轮末决策

- [2.1　哪条消息算进历史](section-05.md)
- [2.2　循环何时结束](section-06.md)
- [2.3　事件和状态的先后](section-07.md)
- [2.4　插话、追问与中止](section-08.md)

### 第三章　模型与上下文

模型实际看到了什么

- [3.1　消息的类型与转换](section-09.md)
- [3.2　接入另一种模型](section-10.md)
- [3.3　增量和完整消息](section-11.md)
- [3.4　系统提示与工具声明](section-12.md)

### 第四章　工具与约束

从参数校验到工具返回

- [4.1　谁来检查工具参数](section-13.md)
- [4.2　read 怎样返回一页](section-14.md)
- [4.3　工具的两种顺序](section-15.md)
- [4.4　失败之后能否重试](section-16.md)

### 第五章　会话与记忆

哪些记录可以跨轮、跨会话恢复

- [5.1　会话树与分支](section-17.md)
- [5.2　从日志重建上下文](section-18.md)
- [5.3　压缩从哪里切开](section-19.md)
- [5.4　写入失败与恢复](section-20.md)

### 第六章　扩展与验证

在循环外检查任务结果

- [6.1　技能与扩展](section-21.md)
- [6.2　终端如何刷新](section-22.md)
- [6.3　SDK 与 RPC](section-23.md)
- [6.4　给循环写一个测试](section-24.md)

## 选读

**零基础入门**　[1.1](section-01.md) → [1.2](section-02.md) → [1.4](section-04.md) → [3.1](section-09.md) → [2.2](section-06.md) → [4.2](section-14.md) → [5.1](section-17.md) → [6.4](section-24.md)

**架构进阶**　[2.1](section-05.md) → [2.2](section-06.md) → [2.4](section-08.md) → [3.2](section-10.md) → [3.4](section-12.md) → [4.3](section-15.md) → [4.4](section-16.md) → [5.2](section-18.md) → [5.3](section-19.md) → [5.4](section-20.md) → [6.3](section-23.md) → [6.4](section-24.md)

对读采用李博杰[《深入理解 AI Agent：设计原理与工程实践》中文 3.0 版](https://github.com/bojieli/ai-agent-book/tree/2531d2b58129fb6d625ddcb6f924e068b8fcd076)。Pi 源码固定于 [b807b284](https://github.com/earendil-works/pi/tree/b807b284b354aaff3b7a8b618d44007cc74d7a50)。[MIT 许可](../public/source/LICENSE.txt)
