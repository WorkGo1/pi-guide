[目录](README.md)　·　[原书对读](companion.md)　·　[实践记录](experiments.md)　·　[术语表](terms.md)

# 1.4　一条消息，两轮请求

在终端里，读文件和报出项目名合起来只有一问一答。查模型请求记录，却会看到两次请求。第一轮的回答包含读文件的指令，第二轮才有条件根据文件内容回答。

## 输入怎样进入历史

从 runAgentLoop 进入。假设旧历史里已经有工具声明，这次只有一条用户消息。initialMessages 是本次新输入，context.messages 是此前的记录。

[`agent/src/agent-loop.ts · L119–131`](https://github.com/earendil-works/pi/blob/b807b284b354aaff3b7a8b618d44007cc74d7a50/packages/agent/src/agent-loop.ts#L119-L131)

```ts
const initialMessages = declareToolChanges(context, prompts);
const newMessages: AgentMessage[] = [...initialMessages];
const currentContext: AgentContext = {
	...context,
	messages: [...context.messages, ...initialMessages],
};

await emit({ type: "agent_start" });
await emit({ type: "turn_start" });
for (const message of initialMessages) {
	await emit({ type: "message_start", message });
	await emit({ type: "message_end", message });
}
```


合并数组创建当前上下文。这段代码先报告 agent_start 和 turn_start，再依次报告输入的开始与结束。若工具发生变化，declareToolChanges 还可能插入系统消息，所以不要把「第一条新消息必然是 user」写死。

## 一次响应里可能有多个动作

助手的 content 是一组内容块。文字可以和工具调用放在同一条消息里。循环先筛出 toolCall，单看助手说了什么会漏掉真正的动作。

[`agent/src/agent-loop.ts · L267–281`](https://github.com/earendil-works/pi/blob/b807b284b354aaff3b7a8b618d44007cc74d7a50/packages/agent/src/agent-loop.ts#L267-L281)

```ts
// Check for tool calls
const toolCalls = message.content.filter((c) => c.type === "toolCall");

const toolResults: ToolResultMessage[] = [];
hasMoreToolCalls = false;
if (toolCalls.length > 0) {
	// A "length" stop means the output was cut off by the token limit, so
	// every tool call in the message may carry truncated arguments. Fail
	// them all instead of executing potentially borked calls.
	const executedToolBatch =
		message.stopReason === "length"
			? await failToolCallsFromTruncatedMessage(toolCalls, emit)
			: await executeToolCalls(currentContext, message, config, signal, emit);
	toolResults.push(...executedToolBatch.messages);
	hasMoreToolCalls = !executedToolBatch.terminate;
```


正常情况下，executeToolCalls 把 read 的结果带回来。假设结果未要求终止，hasMoreToolCalls 变为真，下一轮可以继续。若生成因长度限制被截断，这里会为调用生成错误结果，避免使用残缺参数。

## 用测试确认第二轮

Pi 自己的测试用 echo 代替文件读取。第一次模型调用产出 echo 请求，第二次只返回文本。分支条件是 callIndex 是否为 0。

[`agent/test/agent-loop.test.ts · L413–426`](https://github.com/earendil-works/pi/blob/b807b284b354aaff3b7a8b618d44007cc74d7a50/packages/agent/test/agent-loop.test.ts#L413-L426)

```ts
	if (callIndex === 0) {
		// First call: return tool call
		const message = createAssistantMessage(
			[{ type: "toolCall", id: "tool-1", name: "echo", arguments: { value: "hello" } }],
			"toolUse",
		);
		stream.push({ type: "done", reason: "toolUse", message });
	} else {
		// Second call: return final response
		const message = createAssistantMessage([{ type: "text", text: "done" }]);
		stream.push({ type: "done", reason: "stop", message });
	}
	callIndex++;
});
```


把 echo 换成 read，流程完全可以沿用。第二轮结束后，如果没有额外的排队消息、工具工作或续跑决定，就会发出 agent_end。它标记一次运行结束，会话仍然可以接收下一条问题。

统计指标也需要区分粒度。计费与延迟多按模型请求衡量，用户等待时间覆盖整次运行，调试工具要看每个 toolCallId。对一次含两个并行工具的响应，工具数量为 2，模型响应仍只有 1 次。

## 两次请求之间多了什么

原书用换汇说明多步决策。换成读取版本号，第一次请求最多知道版本写在哪里。第二次请求多了一条能指向文件的观测。把两个请求并排比较，最有价值的差异往往只有一行。

[对读原书第 1 章 · ReAct 循环](https://github.com/bojieli/ai-agent-book/blob/2531d2b58129fb6d625ddcb6f924e068b8fcd076/book/chapter1.md?plain=1#L200)　·　[实验 1 · 读到的版本号](experiments.md#case-1)

## 练习

把第一轮改成同时读取 README.md 和 package.json。假设无需额外重试、无系统变更，第二轮直接回答。分别计算运行数、轮数、工具执行次数和新增消息数。

<details>
<summary>参考解法</summary>

一次运行，两轮，两次工具执行，五条新消息。依次是用户消息、含两个调用的助手消息、两条结果消息、最终助手消息。开始、更新、结束事件不应重复计入消息数。

</details>

### 自测

第一轮发出工具请求，第二轮直接回答，共出现多少次 turn_end？

- A. 1 次
- B. 2 次
- C. 等于工具数量

<details>
<summary>查看答案</summary>

**B**　每一轮都要收尾。工具执行是第一轮的组成部分。

</details>

---

← [1.3　从命令行到会话](section-03.md)　·　[目录](README.md)　·　[2.1　哪条消息算进历史](section-05.md) →
