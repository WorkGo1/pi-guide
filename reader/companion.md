# 原书对读

[目录](README.md)　·　[搭建一个 Harness](harness.md)

## 1　AI Agent 入门

**环境中究竟发生了什么**。原书从一次外部操作讲起。读 Pi 时，把目光放在两次模型请求之间。先找到真正执行动作的代码，再查结果怎么回到下一次输入。

[原书第 1 章](https://github.com/bojieli/ai-agent-book/blob/2531d2b58129fb6d625ddcb6f924e068b8fcd076/book/chapter1.md?plain=1#L322)　·　[1.1　谁在读文件](section-01.md)　·　[1.4　一条消息，两轮请求](section-04.md)　·　[2.2　循环何时结束](section-06.md)

## 2　上下文工程

**哪些输入会在下一轮重复出现**。用一条工具返回值做标记，沿消息转换、系统指令、压缩边界追踪。留意当前窗口和累计请求用量的差别，尤其是实验 2-10。

[原书第 2 章](https://github.com/bojieli/ai-agent-book/blob/2531d2b58129fb6d625ddcb6f924e068b8fcd076/book/chapter2.md?plain=1#L592)　·　[3.1　消息的类型与转换](section-09.md)　·　[3.4　系统提示与工具声明](section-12.md)　·　[5.3　压缩从哪里切开](section-19.md)　·　[6.1　技能与扩展](section-21.md)

## 3　用户记忆和知识库

**会话历史能否代替用户记忆**。原书区分了记忆的写入、组织和使用。Pi 这条路径演示的是分支重建。若让偏好跨项目生效，需要另外设计检索边界。

[原书第 3 章](https://github.com/bojieli/ai-agent-book/blob/2531d2b58129fb6d625ddcb6f924e068b8fcd076/book/chapter3.md?plain=1#L47)　·　[5.1　会话树与分支](section-17.md)　·　[5.2　从日志重建上下文](section-18.md)

## 4　工具

**声明、发现和使用工具**。原书第 4 章直接谈到 Pi 的按需发现。把工具名从系统消息中移除，然后分开检查运行时的执行表和模型收到的声明。

[原书第 4 章](https://github.com/bojieli/ai-agent-book/blob/2531d2b58129fb6d625ddcb6f924e068b8fcd076/book/chapter4.md?plain=1#L163)　·　[3.4　系统提示与工具声明](section-12.md)　·　[4.1　谁来检查工具参数](section-13.md)　·　[4.2　read 怎样返回一页](section-14.md)

## 5　Coding Agent 与通用 Agent

**修改之后怎样验收**。把书中的排序修复换成发布版本更新。只改一个版本字符串也会遇到误改、漏改和过早结束。为每种情况留一条可以复查的记录。

[原书第 5 章](https://github.com/bojieli/ai-agent-book/blob/2531d2b58129fb6d625ddcb6f924e068b8fcd076/book/chapter5.md?plain=1#L115)　·　[2.2　循环何时结束](section-06.md)　·　[4.3　工具的两种顺序](section-15.md)　·　[4.4　失败之后能否重试](section-16.md)　·　[6.4　给循环写一个测试](section-24.md)

## 6　交互：观测与动作空间的扩展

**一条消息到达时谁还在工作**。用实验 6-2 的中途插话问题区分已在执行的动作、下一轮输入和终端上显示的草稿。Pi 的插话队列有明确的生效时机。

[原书第 6 章](https://github.com/bojieli/ai-agent-book/blob/2531d2b58129fb6d625ddcb6f924e068b8fcd076/book/chapter6.md?plain=1#L325)　·　[2.3　事件和状态的先后](section-07.md)　·　[2.4　插话、追问与中止](section-08.md)　·　[3.3　增量和完整消息](section-11.md)　·　[6.2　终端如何刷新](section-22.md)

## 7　Agent 的评估

**答案正确与任务完成**。先写检查函数，再比较两份运行记录。只按最后一段文本评分，很难发现工具从未执行或旁边的文件被改动。

[原书第 7 章](https://github.com/bojieli/ai-agent-book/blob/2531d2b58129fb6d625ddcb6f924e068b8fcd076/book/chapter7.md?plain=1#L187)　·　[2.3　事件和状态的先后](section-07.md)　·　[3.2　接入另一种模型](section-10.md)　·　[6.4　给循环写一个测试](section-24.md)

## 8　模型后训练

**模型为什么过早结束**。原书讨论如何改变模型的行为。这里固定模型，仅在轮末加验收与反馈。两种办法改变的对象不同，Pi 的轮末钩子不会更新模型参数。

[原书第 8 章](https://github.com/bojieli/ai-agent-book/blob/2531d2b58129fb6d625ddcb6f924e068b8fcd076/book/chapter8.md?plain=1#L814)　·　[2.2　循环何时结束](section-06.md)　·　[4.4　失败之后能否重试](section-16.md)　·　[6.4　给循环写一个测试](section-24.md)

## 9　Agent 的持续进化

**一次失败能留下什么**。先保存漏改的最小实例。把经验写进技能可以提醒模型，写成检查程序可以阻止错误通过。用旧任务回归，看修复有没有带来新问题。

[原书第 9 章](https://github.com/bojieli/ai-agent-book/blob/2531d2b58129fb6d625ddcb6f924e068b8fcd076/book/chapter9.md?plain=1#L186)　·　[4.4　失败之后能否重试](section-16.md)　·　[6.1　技能与扩展](section-21.md)　·　[6.4　给循环写一个测试](section-24.md)

## 10　多 Agent 协作

**两个执行者如何交接**。让一个程序负责改说明，另一个负责验收。双方共享哪些文件、以谁的版本为准、失败后谁能重试，都要在交接之前定下来。Pi 的会话分支可以对照阅读，单独分支不会自动启动第二个 Agent。

[原书第 10 章](https://github.com/bojieli/ai-agent-book/blob/2531d2b58129fb6d625ddcb6f924e068b8fcd076/book/chapter10.md?plain=1#L87)　·　[5.1　会话树与分支](section-17.md)　·　[5.4　写入失败与恢复](section-20.md)　·　[6.3　SDK 与 RPC](section-23.md)
