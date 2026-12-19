[目录](README.md)　·　[原书对读](companion.md)　·　[实践记录](experiments.md)　·　[术语表](terms.md)

# 1.3　从命令行到会话

同一句“读一下 README”，既可以在终端里敲进去，也可以由编辑器发给 Pi。两个入口从哪里开始共用代码？打印模式少了按键和重绘，最容易看清输入的去向。

## 先分清入口

在 main.ts 的 main 函数里，参数解析和运行时创建都发生在这段分流之前。RPC 用于程序间通信，交互模式负责终端操作，普通打印模式在后面的分支。

[`coding-agent/src/main.ts · L1042–1049`](https://github.com/earendil-works/pi/blob/b807b284b354aaff3b7a8b618d44007cc74d7a50/packages/coding-agent/src/main.ts#L1042-L1049)

```ts
if (appMode === "rpc") {
	printTimings();
	await runRpcMode(runtime);
} else if (appMode === "interactive") {
	announcePackageInstalls = false;
	const interactiveMode = new InteractiveMode(runtime, {
		migratedProviders,
		startupDiagnostics,
```


继续跳到 1082 行，能看到 interactiveMode.run 和 runPrintMode。它们收到同一层的 runtime。排查回车键行为要往交互模式找，排查每种模式都出现的消息问题则可以先查会话。

## 打印模式怎样提交问题

沿 runPrintMode 进入 print-mode.ts。先看 initialMessage，再看 messages 数组里余下的输入。

[`coding-agent/src/modes/print-mode.ts · L135–143`](https://github.com/earendil-works/pi/blob/b807b284b354aaff3b7a8b618d44007cc74d7a50/packages/coding-agent/src/modes/print-mode.ts#L135-L143)

```ts
await rebindSession();

if (initialMessage) {
	await session.prompt(initialMessage, { images: initialImages });
}

for (const message of messages) {
	await session.prompt(message);
}
```


这里每次 prompt 前都有 `await`。上一条处理完，循环才提交下一条。同样写一个 for 循环，若把它改成并发提交，就要面对运行中输入如何排队的问题。

## 会话会决定要不要发请求

AgentSession.prompt 先处理扩展命令，随后准备输入。下面的路径展示了正在运行时的分流。

[`coding-agent/src/core/agent-session.ts · L2285–2296`](https://github.com/earendil-works/pi/blob/b807b284b354aaff3b7a8b618d44007cc74d7a50/packages/coding-agent/src/core/agent-session.ts#L2285-L2296)

```ts
try {
	prepared = await this._preparePrompt(text, options);
	if (!prepared) return;
	// A prompt sent while a run streams is queued into it, without requiring a model and auth.
	if (this.isStreaming) {
		await this._queuePrompt(prepared.text, prepared.images, options);
		return;
	}
	await this._validateModelAndAuth();
} finally {
	this._promptPreflightCount--;
}
```


准备结果为空就提前返回。若已经在生成，则交给 _queuePrompt 按策略处理。空闲时还会验证模型和认证。读到 2301 行可以看到第二次检查，最后才调用 _startRun。

为什么检查两遍 isStreaming？await 期间执行权会交还事件循环。假设 A 正等认证，B 先完成并启动了运行。A 恢复后如果沿用旧判断，就会试图再开一次运行。第二次检查把决定推迟到离状态改变更近的位置。

## 一条输入什么时候算受理

把同一句话分别从终端和编辑器发进来。入口知道是谁按了回车，会话知道这句话要排队还是立即启动。若编辑器想显示“排队中”，它需要会话作出的决定，单靠进程写入成功还不够。

[对读原书第 6 章 · 多种来源，一种事件](https://github.com/bojieli/ai-agent-book/blob/2531d2b58129fb6d625ddcb6f924e068b8fcd076/book/chapter6.md?plain=1#L133)　·　[实验 3 · 写完以后再验收](experiments.md#case-3)

## 练习

打开 agent-session.ts 第 2264 行。假设输入是扩展注册的斜杠命令，且处理函数返回 handled。标出该输入会跳过哪些步骤。再查找 this.agent.prompt，找到普通消息最终交给 Agent 的位置。

<details>
<summary>参考解法</summary>

处理成功后会通知 preflightResult 并直接返回。此次 prompt 不再走后面的 _preparePrompt、模型验证和启动分支。扩展本身仍可以另行发送消息。普通路径可追到约 2063 行的 this.agent.prompt(messages)。

</details>

### 自测

两次检查 isStreaming 主要防止什么？

- A. 等待异步操作时另一个输入已启动运行
- B. 输入文本超过上下文窗口
- C. 用户重复安装命令行工具

<details>
<summary>查看答案</summary>

**A**　异步函数暂停时，其他调用也能推进会话状态。

</details>

---

← [1.2　四个包的分工](section-02.md)　·　[目录](README.md)　·　[1.4　一条消息，两轮请求](section-04.md) →
