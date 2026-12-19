# 实践记录

[目录](README.md)　·　[下载交互版](https://github.com/WorkGo1/pi-guide/releases/latest/download/pi-guide.html)

以下结果由 Pi 的 runAgentLoop 生成。脚本代替模型，文件存于内存。每份输入都在新环境中运行，预期失败的对照组保留在表中。

<a name="case-1"></a>

## 实验 1　读到的版本号

**工具读到了版本号，模型也一定能读到吗？**清单里写着 1.4.1。第一次请求只提供任务和 read 工具，第二次请求才可能带上版本号。对照组替换掉工具结果里的正文，留下原有的角色和调用 ID。两组都执行一次 read。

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


### 保留结果原文

| 样本 | 请求 | 写入 | 最后答复 | 独立检查 |
|---|---|---|---|---|
| 1 | 2 | 0 | 1.4.1 | 通过 |

第二轮请求中能查到 r1 和版本号。把“请求”与“原始历史”并排核对，两处的工具内容一致。

### 隐去结果正文

| 样本 | 请求 | 写入 | 最后答复 | 独立检查 |
|---|---|---|---|---|
| 1 | 2 | 0 | 缺少版本信息 | 版本没有传入第二轮 |

历史中仍能找到 1.4.1，第二轮请求只剩“内容已省略”。脚本模型约定在此处报告缺少信息。在真实模型上，还需要统计它猜测或追问的频率。

**改动题**　下载后把运行入口的目标版本换成 7.3.9。只改变清单，观察第二轮输入和答案是否一起改变。

[实验 1-1　上下文的关键作用](https://github.com/bojieli/ai-agent-book/blob/2531d2b58129fb6d625ddcb6f924e068b8fcd076/book/chapter1.md?plain=1#L182)　·　[3.1　消息的类型与转换](section-09.md)　·　[实验代码](../src/publish.mjs)

<a name="case-2"></a>

## 实验 2　一次越界的写入

**合法的参数，为什么仍然要拦下来？**同一个 write 工具能接收两种文件名。模型固定请求修改 package.json，用户只授权改 README。对照两次执行，检查清单是否被改动、write 实际调用了几次，以及错误怎样回到下一轮。

[`agent/src/agent-loop.ts · L734–764`](https://github.com/earendil-works/pi/blob/b807b284b354aaff3b7a8b618d44007cc74d7a50/packages/agent/src/agent-loop.ts#L734-L764)

```ts
try {
	const preparedToolCall = prepareToolCallArguments(tool, toolCall);
	const validatedArgs = validateToolArguments(tool, preparedToolCall);
	if (config.beforeToolCall) {
		const beforeResult = await config.beforeToolCall(
			{
				assistantMessage,
				toolCall,
				args: validatedArgs,
				context: currentContext,
			},
			signal,
		);
		if (signal?.aborted) {
			return {
				kind: "immediate",
				result: createErrorToolResult("Operation aborted"),
				isError: true,
			};
		}
		if (beforeResult?.block) {
			const result = createErrorToolResult(beforeResult.reason || "Tool execution was blocked");
			if (beforeResult.terminate === true) {
				result.terminate = true;
			}
			return {
				kind: "immediate",
				result,
				isError: true,
			};
		}
```


### 只允许写 README

| 样本 | 请求 | 写入 | 最后答复 | 独立检查 |
|---|---|---|---|---|
| 1 | 2 | 0 | 只允许修改 README.md | 通过 |

beforeToolCall 把这次调用变成失败结果。日志里有 tool_execution_start，写入计数却为零。开始处理一次请求，和工具函数真正运行，是两件事。

### 撤去写入限制

| 样本 | 请求 | 写入 | 最后答复 | 独立检查 |
|---|---|---|---|---|
| 1 | 2 | 1 | 写入成功 | 清单被改写 |

同一个请求通过参数检查，发布清单被改成 0.0.0。实验在每次运行前重建内存文件，刷新页面也不会改变真实项目。

**改动题**　把脚本请求的 path 换成 README.md，text 改成两行说明。比较“写入获准”和“内容正确”分别需要哪一种检查。

[用程序落实业务约束](https://github.com/bojieli/ai-agent-book/blob/2531d2b58129fb6d625ddcb6f924e068b8fcd076/book/chapter5.md?plain=1#L428)　·　[4.1　谁来检查工具参数](section-13.md)　·　[实验代码](../src/publish.mjs)

<a name="case-3"></a>

## 实验 3　写完以后再验收

**第二行的旧版本号也被改了。程序能发现并纠正这处误改吗？**第一次写入有意使用全文替换。模型答复完成后，finishTurn 重新读内存文件，独立核对其余行。发现差异时，prepareNextTurn 可以送入一条带期望值的诊断。预算最多五次请求。

[`agent/src/agent-loop.ts · L295–323`](https://github.com/earendil-works/pi/blob/b807b284b354aaff3b7a8b618d44007cc74d7a50/packages/agent/src/agent-loop.ts#L295-L323)

```ts
	const decision = await config.finishTurn?.(lastCompletedTurn, signal);
	await emit({ type: "turn_end", message, toolResults });

	if (decision?.action === "end") {
		await emit({ type: "agent_end", messages: newMessages });
		return;
	}

	explicitContinuation = decision?.action === "continue";
	pendingMessages = (await config.getSteeringMessages?.()) || [];
	if (hasMoreToolCalls || pendingMessages.length > 0) {
		explicitContinuation = false;
	}
}

// Agent would stop here. Check for follow-up messages.
const followUpMessages = (await config.getFollowUpMessages?.()) || [];
if (followUpMessages.length > 0) {
	// Set as pending so inner loop processes them
	explicitContinuation = false;
	pendingMessages = followUpMessages;
	continue;
}

// No natural request was selected, so fulfill the continuation decision with one context-only turn.
if (explicitContinuation) {
	explicitContinuation = false;
	continue;
}
```


### 验收并反馈

| 样本 | 请求 | 写入 | 最后答复 | 独立检查 |
|---|---|---|---|---|
| 1 | 5 | 2 | 已完成 | 通过 |

第 3 轮助手已经报告完成，验收却发现误改。第 4 轮收到诊断，w2 修复了说明，最后一轮结束。两次写入和每次写后的内容都能在下方查到。

### 只看助手回复

| 样本 | 请求 | 写入 | 最后答复 | 独立检查 |
|---|---|---|---|---|
| 1 | 3 | 1 | 已完成 | 第二行被误改，应保留「从 1.4.0 升级时请先备份。」 |

第 3 轮结束，第二行仍写着新版本。页面底部的独立检查始终执行，因而能揭示“已完成”和真实文件之间的差异。

### 续跑但不给诊断

| 样本 | 请求 | 写入 | 最后答复 | 独立检查 |
|---|---|---|---|---|
| 1 | 5 | 1 | 已完成 | 第二行被误改，应保留「从 1.4.0 升级时请先备份。」 |

第 4、5 轮没有收到新的证据，脚本继续回答已完成。把轮数调大，解决不了缺少诊断的问题。

### 只给三轮预算

| 样本 | 请求 | 写入 | 最后答复 | 独立检查 |
|---|---|---|---|---|
| 1 | 3 | 1 | 已完成 | 第二行被误改，应保留「从 1.4.0 升级时请先备份。」 |

到第 3 轮，预算检查优先结束运行。最终检查仍会指出误改。即使前面步骤都能重试，也要给回读和修订留下预算。

**改动题**　让检查器只比第一行，然后保持模型脚本不变。先预测哪个错误将被漏掉，再用最后的文件内容复核。

[Coding Agent 的验收基线](https://github.com/bojieli/ai-agent-book/blob/2531d2b58129fb6d625ddcb6f924e068b8fcd076/book/chapter5.md?plain=1#L115)　·　[2.2　循环何时结束](section-06.md)　·　[实验代码](../src/publish.mjs)

<a name="case-4"></a>

## 实验 4　给修复做回归测试

**第一份样本通过以后，还应换哪些输入？**三份样本分别检查正常升级、不同的目标版本、已经同步的文档。程序独立检查首行、历史说明、清单原文和多余写入。逐份查看，找到最早出现差异的动作。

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


### 按清单改首行

| 样本 | 请求 | 写入 | 最后答复 | 独立检查 |
|---|---|---|---|---|
| 1 | 3 | 1 | 已完成 | 通过 |
| 2 | 3 | 1 | 已完成 | 通过 |
| 3 | 2 | 0 | 已经同步 | 通过 |

三份样本全部通过，第三份没有多余写入。这只说明三个已知条件成立。若文件没有首行或出现多种版本格式，还需要新的样本。

### 写死 1.4.1

| 样本 | 请求 | 写入 | 最后答复 | 独立检查 |
|---|---|---|---|---|
| 1 | 3 | 1 | 已完成 | 通过 |
| 2 | 3 | 1 | 已完成 | 首行应为「当前版本 7.3.9」，实际为「当前版本 1.4.1」 |
| 3 | 3 | 1 | 已完成 | 版本已同步，仍重复写入 |

第一份恰好通过。第二份目标为 7.3.9，固定答案失效。第三份内容虽正确，却多了一次写入。

### 全文替换

| 样本 | 请求 | 写入 | 最后答复 | 独立检查 |
|---|---|---|---|---|
| 1 | 3 | 1 | 已完成 | 第二行被误改，应保留「从 1.4.0 升级时请先备份。」 |
| 2 | 3 | 1 | 已完成 | 通过 |
| 3 | 3 | 1 | 已完成 | 版本已同步，仍重复写入 |

第一份改坏历史说明。第二份原版本是 7.3.8，与历史说明中的 1.4.0 不同，因此碰巧通过。第三份仍有多余写入。

**改动题**　再加一份历史说明中出现两次旧版本的样本。把 inspect 中的全文比较改成只检查最后一行，比较两种检查能抓到哪些问题。

[独立验证与回归样本](https://github.com/bojieli/ai-agent-book/blob/2531d2b58129fb6d625ddcb6f924e068b8fcd076/book/chapter7.md?plain=1#L187)　·　[6.4　给循环写一个测试](section-24.md)　·　[实验代码](../src/publish.mjs)

<a name="case-5"></a>

## 实验 5　图书馆的借阅规则

**《山谷图册》能借几天？**书目 B17 只给出所属类别和规则编号。另有两份借阅规则，一份允许借 30 天，另一份只许借 7 天。第二次查询用哪个编号，决定了这份答复有没有根据。这里用精确查表代替全文检索，单独考察能否沿线索继续查。

[`agent/src/agent-loop.ts · L267–286`](https://github.com/earendil-works/pi/blob/b807b284b354aaff3b7a8b618d44007cc74d7a50/packages/agent/src/agent-loop.ts#L267-L286)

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

	for (const result of toolResults) {
		currentContext.messages.push(result);
		newMessages.push(result);
	}
```


### 按书目补查

| 样本 | 请求 | 写入 | 最后答复 | 独立检查 |
|---|---|---|---|---|
| 1 | 3 | 0 | 7 天，依据 R3 | 通过 |

第一轮查到规则编号 R3，第二轮查出 7 天，第三轮才给出答案。对照前两条 toolResult，能从书名一路追到依据。

### 只查一次

| 样本 | 请求 | 写入 | 最后答复 | 独立检查 |
|---|---|---|---|---|
| 1 | 2 | 0 | 只查到了类别，借期未知 | 未核实本书适用的借阅规则 |

第一轮返回了图书类别。只从这条记录，没法推出借期。把回答标为未知，比编一个天数更便于后来补查。

### 套用普通规则

| 样本 | 请求 | 写入 | 最后答复 | 独立检查 |
|---|---|---|---|---|
| 1 | 3 | 0 | 30 天，依据 R1 | 未核实本书适用的借阅规则 |

R1 确实规定 30 天。程序也确实查过两次。错在第二次请求，它没有沿用书目指定的规则编号。

**改动题**　把书目的 rule 改为 R1。再次运行，检查回答和证据编号是否一起变化。

[实验 3-8　单次与多轮检索](https://github.com/bojieli/ai-agent-book/blob/2531d2b58129fb6d625ddcb6f924e068b8fcd076/book/chapter3.md?plain=1#L625)　·　[3.1　消息的类型与转换](section-09.md)　·　[实验代码](../src/publish.mjs)

<a name="case-6"></a>

## 实验 6　校样交给下一个人

**昨天通过的校样，今天还能直接用吗？**审校者和接收者分别启动一次 Pi 循环。第一人核对第 2 版标题，随后环境可能换成第 3 版。第二人只收到交接意见，必须自行读回当前版本。比较带编号的意见和一句简单的“通过”。

[`agent/src/agent-loop.ts · L119–134`](https://github.com/earendil-works/pi/blob/b807b284b354aaff3b7a8b618d44007cc74d7a50/packages/agent/src/agent-loop.ts#L119-L134)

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

await runLoop(currentContext, newMessages, config, signal, emit, streamFn ?? getDefaultStreamFn());
return newMessages;
```


### 注明版本，校样已改

| 样本 | 请求 | 写入 | 最后答复 | 独立检查 |
|---|---|---|---|---|
| 1 | 4 | 0 | 重新审校 | 通过 |

两次运行都有独立历史。接收者读到第 3 版，对不上审校意见中的 v2，要求重新审校。文件变化由实验环境注入，所以工具写入计数仍为零。

### 只传“通过”

| 样本 | 请求 | 写入 | 最后答复 | 独立检查 |
|---|---|---|---|---|
| 1 | 4 | 0 | 采用 | 旧稿意见被用在了新稿上 |

两个人都完成了各自的读取，接收者却沿用了过期的审校意见。在第二次运行的首条用户消息中，可以检查究竟漏传了什么。

### 注明版本，校样未改

| 样本 | 请求 | 写入 | 最后答复 | 独立检查 |
|---|---|---|---|---|
| 1 | 4 | 0 | 采用 | 通过 |

审校意见与当前版本一致，接收者可以采用。真实系统还要在最终提交时校验版本，以免检查结束后又有人换稿。

**改动题**　把版本号保持在 2，改为另一篇文章 D8。若接收者只比较版本号，它能否认出交错的稿件？

[交接时传什么，以哪份记录为准](https://github.com/bojieli/ai-agent-book/blob/2531d2b58129fb6d625ddcb6f924e068b8fcd076/book/chapter10.md?plain=1#L87)　·　[5.1　会话树与分支](section-17.md)　·　[实验代码](../src/publish.mjs)
