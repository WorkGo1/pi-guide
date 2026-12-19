[目录](README.md)　·　[原书对读](companion.md)　·　[实践记录](experiments.md)　·　[术语表](terms.md)

# 1.2　四个包的分工

要弄清 Pi 怎样发出一次模型请求，可以先略过屏幕上的输入框。直接搜 new Agent，谁创建这个对象、给它传了哪些函数，决定了哪些部件能够替换。

## 从构造函数找依赖

Pi 的命令行应用在 coding-agent 包，循环在 agent 包，应答的协议在 ai 包，画终端界面用的是 tui 包。前三者在 sdk.ts 中接上了线。

[`coding-agent/src/core/sdk.ts · L406–416`](https://github.com/earendil-works/pi/blob/b807b284b354aaff3b7a8b618d44007cc74d7a50/packages/coding-agent/src/core/sdk.ts#L406-L416)

```ts
const agent = new Agent({
	initialState: {
		systemPrompt: "",
		model,
		thinkingLevel,
		tools: [],
		messages: existingSession.messages,
	},
	convertToLlm: convertToLlmWithBlockImages,
	streamFn: async (model, context, options) => {
		const requestOptions = buildRequestOptions(options);
```


`initialState` 是启动时的快照。`messages` 来自已有会话。`tools` 在这个位置还是空数组，因此只读构造函数无法推断实际可用的工具。

## 在包之间追踪参数

现在跟进 Agent 类里的 runPromptMessages。函数名说的是「运行提示消息」，循环由 runAgentLoop 负责。逐个对应参数比从文件头通读更快。

[`agent/src/agent.ts · L446–459`](https://github.com/earendil-works/pi/blob/b807b284b354aaff3b7a8b618d44007cc74d7a50/packages/agent/src/agent.ts#L446-L459)

```ts
private async runPromptMessages(
	messages: AgentMessage[],
	options: { skipInitialSteeringPoll?: boolean } = {},
): Promise<void> {
	await this.runWithLifecycle(async (signal) => {
		await runAgentLoop(
			messages,
			this.createContextSnapshot(),
			this.createLoopConfig(options),
			(event) => this.processEvents(event),
			signal,
			this.streamFunction,
		);
	});
```


从上到下能读出消息、状态快照、配置、事件回调、中止信号、模型函数。最后两个参数让同一套循环既能连接真实模型，也能接入测试替身。每当循环产生事件，第四个参数里的 processEvents 就有机会更新状态，界面也能收到通知。

## 找到最小的实验场

打开 agent/test/agent-loop.test.ts。测试组合一个工具、上下文和假的模型流，无须把整个终端应用跑起来。

[`agent/test/agent-loop.test.ts · L393–402`](https://github.com/earendil-works/pi/blob/b807b284b354aaff3b7a8b618d44007cc74d7a50/packages/agent/test/agent-loop.test.ts#L393-L402)

```ts
const context: AgentContext = {
	messages: [],
	tools: [tool],
};

const userPrompt: AgentMessage = createUserMessage("echo something");

const config: AgentLoopConfig = {
	model: createModel(),
	convertToLlm: identityConverter,
```


测试里的 messages 初始为空，tools 只有一个。先在这种小环境建立预期，再看真实会话里怎样叠加历史、技能和扩展。阅读本站不需要下载模型或配置 API Key。

区分源码文件夹和发布包名。packages/agent 对应 @earendil-works/pi-agent-core，packages/ai 对应 @earendil-works/pi-ai。仓库还有 durable、chord 和 telemetry 等独立模块。遇到某个接口先查调用点，别只凭目录名推断 CLI 一定使用它。

## 需求改变时，哪一层要动

把“解释仓库”改成“每周重新检查一次仓库”。提示可以不变。新增的代码要保存上次检查位置、安排下一次启动、处理两次执行重叠。翻遍 runLoop 也找不到这张周历，它属于调用方。

[对读原书第 1 章 · 从提示工程到 Graph 工程](https://github.com/bojieli/ai-agent-book/blob/2531d2b58129fb6d625ddcb6f924e068b8fcd076/book/chapter1.md?plain=1#L397)　·　[实验 3 · 写完以后再验收](experiments.md#case-3)

## 练习

在“源码索引”中打开 agent.ts，查找 runPromptMessages。记下调用它的方法名和它继续调用的底层函数。再在源码树的 packages/agent/package.json 里核对包名。

<details>
<summary>参考解法</summary>

prompt 会规范化输入后调用 runPromptMessages。continue 消费到排队消息时也可能走这条路。它通过 runWithLifecycle 把工作交给 runAgentLoop。要查看本教程的准确版本，可在 pi 目录运行 git rev-parse HEAD，比较首页底部的提交前缀。

</details>

### 自测

想替换模型返回的数据，又保留循环行为，先看哪一处？

- A. TUI 的行宽计算
- B. SessionManager 的目录设置
- C. 传给 runAgentLoop 的流函数

<details>
<summary>查看答案</summary>

**C**　模型调用通过函数参数注入。替换这个参数，就可以模拟文本、工具调用和错误。

</details>

---

← [1.1　谁在读文件](section-01.md)　·　[目录](README.md)　·　[1.3　从命令行到会话](section-03.md) →
