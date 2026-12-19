[目录](README.md)　·　[原书对读](companion.md)　·　[实践记录](experiments.md)　·　[术语表](terms.md)

# 3.1　消息的类型与转换

助手说“我来查”，同一条消息里还可以有两次工具调用。把这条响应当成字符串存起来，界面看着没有异常，下一轮却无法说明两份结果各自从哪儿来。

## 用角色判断内容形状

在 ai/src/types.ts 搜索 Message，能找到 system、user、assistant、toolResult 四种消息组成的联合类型。先对比最常见的两种。

[`ai/src/types.ts · L611–622`](https://github.com/earendil-works/pi/blob/b807b284b354aaff3b7a8b618d44007cc74d7a50/packages/ai/src/types.ts#L611-L622)

```ts
export interface UserMessage {
	role: "user";
	content: string | (TextContent | ImageContent)[];
	timestamp: number; // Unix timestamp in milliseconds
}

export interface AssistantMessage {
	role: "assistant";
	content: (TextContent | ThinkingContent | ToolCall)[];
	api: Api;
	provider: ProviderId;
	model: string;
```


user.content 可以是字符串，也可以是含文字或图像的数组。assistant.content 则是文字、思考、工具调用等内容块组成的数组。若只取 content[0].text，既可能漏掉第二个块，也可能正好遇到工具调用。

## 同名工具如何认领结果

如果模型连续调用两次 read，一次读 README，另一次读 package.json，只靠名字无法知道哪个结果属于哪个请求。

[`agent/src/agent-loop.ts · L933–945`](https://github.com/earendil-works/pi/blob/b807b284b354aaff3b7a8b618d44007cc74d7a50/packages/agent/src/agent-loop.ts#L933-L945)

```ts
function createToolResultMessage(finalized: FinalizedToolCallOutcome): ToolResultMessage {
	return {
		role: "toolResult",
		toolCallId: finalized.toolCall.id,
		toolName: finalized.toolCall.name,
		// Untyped tools (JS extensions) can return results without content; normalize
		// so the null never enters session history or provider payloads.
		content: finalized.result.content ?? [],
		details: finalized.result.details,
		usage: finalized.result.usage,
		isError: finalized.isError,
		...(finalized.durationMs === undefined ? {} : { durationMs: finalized.durationMs }),
		timestamp: Date.now(),
```


调用的 id 被写进 toolCallId。工具名方便人阅读，ID 才能稳定配对。content 缺失时规范为空数组，isError 记录失败语义，durationMs 是可选的耗时字段。

## 进入模型之前的三道处理

运行时可以有应用专用的消息。例如，某条记录只为界面显示。发送给模型前，宿主有机会筛选、转换这些消息。

[`agent/src/agent-loop.ts · L397–406`](https://github.com/earendil-works/pi/blob/b807b284b354aaff3b7a8b618d44007cc74d7a50/packages/agent/src/agent-loop.ts#L397-L406)

```ts
// Apply context transform if configured (AgentMessage[] → AgentMessage[])
let messages = context.messages;
if (config.transformContext) {
	messages = await config.transformContext(messages, signal);
}

// Convert to LLM-compatible messages (AgentMessage[] → Message[])
const llmMessages = await config.convertToLlm(messages);

const llmContext = normalizeContext({ messages: llmMessages });
```


先在应用消息层执行可选 transformContext，再由 convertToLlm 产出模型层的 Message 数组，最后把请求整理成统一的 TranscriptContext。观察哪个阶段丢掉了消息，是排查「界面看得到但模型不知道」的好办法。

工具结果和调用应当成对保留。粗暴地截取最近五条消息，可能从一条孤立的 toolResult 开始。做上下文筛选要考虑语义边界，还要确认系统指令和工具声明是否仍然完整。

## 记录中的三个角色

对照原书的请求、调用和返回，把工具名遮住，只留下 ID。即使两次都在读文件，也还能认出每笔结果属于哪次调用。这是过滤、重排历史时值得保留的一条关系。

[对读原书第 2 章 · 带工具调用的多轮交互](https://github.com/bojieli/ai-agent-book/blob/2531d2b58129fb6d625ddcb6f924e068b8fcd076/book/chapter2.md?plain=1#L99)　·　[实验 1 · 读到的版本号](experiments.md#case-1)

## 练习

有一条助手消息，依次包含文字「我来检查」、调用 r1 和调用 r2。设计一个提取所有调用 ID 的步骤。再思考如果过滤掉 r1 的结果，应一起检查什么。

<details>
<summary>参考解法</summary>

遍历所有 content 块，按 type 等于 toolCall 筛选，再取 id。结果为 r1、r2。过滤掉 r1 的结果时要复查对应调用、保留的助手文本及后续依赖结果的消息。不要让转换器制造悬空引用。

</details>

### 自测

一个应用自定义消息需要转换为模型能接受的类型，首选哪个接口？

- A. convertToLlm
- B. AbortController
- C. requestRender

<details>
<summary>查看答案</summary>

**A**　convertToLlm 负责 AgentMessage[] 到 Message[] 的边界。

</details>

---

← [2.4　插话、追问与中止](section-08.md)　·　[目录](README.md)　·　[3.2　接入另一种模型](section-10.md) →
