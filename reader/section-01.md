[目录](README.md)　·　[原书对读](companion.md)　·　[实践记录](experiments.md)　·　[术语表](terms.md)

# 1.1　谁在读文件

问 Pi 这个项目叫什么，它很容易答对。再把 README.md 的第一行改成一个临时起的名字，要求它照抄。两次回答放在一起，就能看出模型是凭已有知识作答，还是拿到了文件内容。

## 工具的说明

先查 ai 包里的 Tool。TypeScript 用 interface 描述对象有哪些字段。比如 read 的名字是 read，参数里有文件路径 path，还可以指定从第几行开始、读多少行。

[`ai/src/types.ts · L808–813`](https://github.com/earendil-works/pi/blob/b807b284b354aaff3b7a8b618d44007cc74d7a50/packages/ai/src/types.ts#L808-L813)

```ts
export interface Tool<TParameters extends object = object> {
	name: string;
	description: string;
	parameters: TParameters;
	constrainedSampling?: false | ConstrainedSamplingConfig;
}
```


接口里没有打开文件的代码。工具说明能随请求交给模型，真正操作文件的函数留在本地。模型返回的是一次调用意图，例如 `read({path: "README.md"})`。

## 从声明到执行

同一个工具到了 agent 包，多了一个 execute 函数。它需要等文件读完才能交出结果，所以返回类型写成 Promise。参数名后带问号，表示调用方可以省略这个参数。

[`agent/src/types.ts · L498–507`](https://github.com/earendil-works/pi/blob/b807b284b354aaff3b7a8b618d44007cc74d7a50/packages/agent/src/types.ts#L498-L507)

```ts
/**
 * Execute the tool call. Throw on failure, or return a result with `isError: true`; do not only
 * describe the failure in `content`.
 */
execute: (
	toolCallId: string,
	params: AgentToolParams<TParameters>,
	signal?: AbortSignal,
	onUpdate?: AgentToolUpdateCallback<TDetails>,
) => Promise<AgentToolResult<TDetails>>;
```


toolCallId 用来认领这次调用，params 是校验后的输入，signal 让调用方可以请求中止，onUpdate 用来报告进度。执行失败时也要显式告诉上层失败了。

## 回答为什么会变化

read 已经结束，模型还不知道它读到了什么。下面两行 push 分别把结果交给了谁？

[`agent/src/agent-loop.ts · L279–286`](https://github.com/earendil-works/pi/blob/b807b284b354aaff3b7a8b618d44007cc74d7a50/packages/agent/src/agent-loop.ts#L279-L286)

```ts
		: await executeToolCalls(currentContext, message, config, signal, emit);
toolResults.push(...executedToolBatch.messages);
hasMoreToolCalls = !executedToolBatch.terminate;

for (const result of toolResults) {
	currentContext.messages.push(result);
	newMessages.push(result);
}
```


`currentContext` 供下一轮使用，`newMessages` 只收集这一次运行新增的消息。第二次请求发出时，文件里的“# Pi”已经随上下文送到模型。即便是一个从没听过 Pi 的模型，也能照抄这一行。

给工具取名 read 并不会让模型获得文件系统权限，真正能读到什么取决于工具实现和宿主进程。如果自己做练习，先用返回固定文本的假工具。Pi 的默认运行环境会继承启动它的进程权限，实际试用应选择隔离目录，避免接触敏感内容。

## “读过”要留下什么证据

把 README 改成一个从未出现过的名字，再问一次项目名。若答案仍是 Pi，先查 execute 有没有读到新文件，再查下一次请求里有没有这条结果。两次检查分别落在环境和上下文上。

[对读原书第 1 章 · 模型与环境的边界](https://github.com/bojieli/ai-agent-book/blob/2531d2b58129fb6d625ddcb6f924e068b8fcd076/book/chapter1.md?plain=1#L25)　·　[实验 1 · 读到的版本号](experiments.md#case-1)

## 练习

打开本节的运行演示，停在 tool_execution_end。记下消息条数。再向前走两步，哪一步多了一条消息？下一次模型请求发生在什么时候？

<details>
<summary>参考解法</summary>

工具已完成，但结果还要封装为 toolResult，写入对话，并随下一次请求发送。第 1 轮结束时历史中已经有结果。等到第 2 轮发出请求，模型才有机会看到它。

</details>

### 自测

模型给出 read 调用后，谁来读取磁盘？

- A. 模型服务本身
- B. Pi 的工具执行函数
- C. 消息类型定义

<details>
<summary>查看答案</summary>

**B**　只有 execute 持有实际操作能力。工具说明负责让模型知道该如何提出请求。

</details>

---

← [搭建一个 Harness](harness.md)　·　[目录](README.md)　·　[1.2　四个包的分工](section-02.md) →
