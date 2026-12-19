[目录](README.md)　·　[原书对读](companion.md)　·　[实践记录](experiments.md)　·　[术语表](terms.md)

# 6.4　给循环写一个测试

即使工具一次都没执行，事先写好答案的假模型照样能说“完成了”。要测循环有没有做对事情，得在工具里另外留一份记录。Pi 的 echo 测试用一个数组就办到了。

## 让工具行为可观察

打开测试 should handle tool calls and results。echo 接收 value 字符串，并把实际执行过的值放入 executed。这里的数组就是一份简单的观察记录。

[`agent/test/agent-loop.test.ts · L378–391`](https://github.com/earendil-works/pi/blob/b807b284b354aaff3b7a8b618d44007cc74d7a50/packages/agent/test/agent-loop.test.ts#L378-L391)

```ts
const tool: AgentTool<typeof toolSchema, { value: string }> = {
	name: "echo",
	label: "Echo",
	description: "Echo tool",
	parameters: toolSchema,
	async execute(_toolCallId, params) {
		executed.push(params.value);
		return {
			content: [{ type: "text", text: `echoed: ${params.value}` }],
			details: { value: params.value },
			usage: toolUsage,
		};
	},
};
```


仅看最终回答无法证明工具执行过。一个硬编码「已完成」的假模型也能输出相同文字。记录实际输入，就能单独验证调用次数、顺序和参数。

## 用可预测的模型替身

streamFn 不访问外部服务。它用 callIndex 决定本次输出，第一次要求 echo，下一次直接结束。

[`agent/test/agent-loop.test.ts · L409–427`](https://github.com/earendil-works/pi/blob/b807b284b354aaff3b7a8b618d44007cc74d7a50/packages/agent/test/agent-loop.test.ts#L409-L427)

```ts
let callIndex = 0;
const streamFn = () => {
	const stream = createAssistantMessageEventStream();
	queueMicrotask(() => {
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
	return stream;
```


queueMicrotask 让推送稍后发生，调用者先拿到流对象。测试把「模型是否恰好愿意调用工具」从不确定因素变为明确的输入。接下来便能稳定重现分支，甚至构造真实模型很少产生的失败。

## 同时验证过程与结果

观察测试如何消费 agentLoop，并验证工具调用事件。文件后面还会检查汇总结果中的 usage。

[`agent/test/agent-loop.test.ts · L430–451`](https://github.com/earendil-works/pi/blob/b807b284b354aaff3b7a8b618d44007cc74d7a50/packages/agent/test/agent-loop.test.ts#L430-L451)

```ts
const events: AgentEvent[] = [];
const stream = agentLoop([userPrompt], context, config, undefined, streamFn);

for await (const event of stream) {
	events.push(event);
}

// Tool should have been executed
expect(executed).toEqual(["hello"]);

// Should have tool execution events
const toolStart = events.find((e) => e.type === "tool_execution_start");
const toolEnd = events.find((e) => e.type === "tool_execution_end");
expect(toolStart).toBeDefined();
expect(toolEnd).toBeDefined();
if (toolEnd?.type === "tool_execution_end") {
	expect(toolEnd.isError).toBe(false);
}
expect(observedToolUsage).toEqual(toolUsage);
const messages = await stream.result();
const toolResult = messages.find((message) => message.role === "toolResult");
expect(toolResult?.role === "toolResult" ? toolResult.usage : undefined).toEqual(patchedToolUsage);
```


至少要检查最终回答、工具实际收到什么、每次调用是否都有结果。如果注入两次并行执行，还要像同文件第 809 行那样分别检查完成事件顺序与消息顺序。

## 再加一层退出保护

对照 Pi 在收到错误或中止响应时的提前返回。教学实现也加入了额外的轮数上限，避免假模型一直要求调用工具。

[`agent/src/agent-loop.ts · L254–265`](https://github.com/earendil-works/pi/blob/b807b284b354aaff3b7a8b618d44007cc74d7a50/packages/agent/src/agent-loop.ts#L254-L265)

```ts
if (message.stopReason === "error" || message.stopReason === "aborted") {
	lastCompletedTurn = {
		message,
		toolResults: [],
		context: currentContext,
		newMessages,
	};
	await config.finishTurn?.(lastCompletedTurn, signal);
	await emit({ type: "turn_end", message, toolResults: [] });
	await emit({ type: "agent_end", messages: newMessages });
	return;
}
```


下面的示例保留消息分支与调用 ID，省略流式传输、真实文件操作、并发和持久化。下载后使用 Node.js 运行 `node mini-agent.mjs`。然后试试 `node mini-agent.mjs missing` 和 `node mini-agent.mjs repeat`。

评估你自己的 Agent 时，先做确定性协议测试，再引入真实模型评估任务质量。前者关心不能被破坏的规则，例如中止后不启动新调用。后者关心成功率、耗时、费用和回答质量，需要记录模型、工具和测试集版本。

## 给“修好了”找一个反例

把 README 版本写成常量 1.4.1，第一份样本会通过。只改变输入包版本再跑一次，假修复就露了出来。还要检查原来正确的说明有没有被多余改写。实践四把这两条要求放进同一张结果表。

[对读原书第 7 章 · 验证器](https://github.com/bojieli/ai-agent-book/blob/2531d2b58129fb6d625ddcb6f924e068b8fcd076/book/chapter7.md?plain=1#L187)　·　[实验 4 · 给修复做回归测试](experiments.md#case-4)

## 练习

阅读示例中 run 函数。预测正常、工具缺失、重复请求三种场景各会执行几次 echo。再把 maxTurns 改成 1，解释正常场景为什么也无法得到最终文本。

<details>
<summary>参考解法</summary>

正常执行一次，缺失场景为零，重复场景在默认三轮预算下执行三次并停止。限制为一轮后，第一轮只完成工具调用，缺少把结果送回模型的第二轮。可继续挑战，为每个工具调用加一份事件日志，并测试每条结果都关联正确的 ID。

</details>

### 自测

怎样确认工具真的被执行了一次？

- A. 只看回答是否写着成功
- B. 看模型有没有提到工具名字
- C. 记录 execute 的输入并断言次数和参数

<details>
<summary>查看答案</summary>

**C**　输出相同不代表经过相同过程。通过模型替身和独立的执行记录，可以验证循环协议本身。

</details>

---

← [6.3　SDK 与 RPC](section-23.md)　·　[目录](README.md)　·　[实践记录](experiments.md) →
