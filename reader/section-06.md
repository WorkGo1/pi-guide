[目录](README.md)　·　[原书对读](companion.md)　·　[实践记录](experiments.md)　·　[术语表](terms.md)

# 2.2　循环何时结束

模型不再请求工具，程序仍可能继续运行。用户在等待期间补了一句，或宿主要求再检查一次，都能使下一轮开始。runLoop 把这些条件分在了两层循环里。

## 为什么首轮必定能进入

阅读两个 while 的条件。外层每次进入都把 hasMoreToolCalls 初始化为真，这个名字容易让人误以为必须先有工具。

[`agent/src/agent-loop.ts · L183–195`](https://github.com/earendil-works/pi/blob/b807b284b354aaff3b7a8b618d44007cc74d7a50/packages/agent/src/agent-loop.ts#L183-L195)

```ts
let explicitContinuation = false;
// Check for steering messages at start (user may have typed while waiting)
let pendingMessages: AgentMessage[] = (await config.getSteeringMessages?.()) || [];

// Outer loop: continues when queued follow-up messages arrive after agent would stop
while (true) {
	let hasMoreToolCalls = true;

	// Inner loop: process tool calls and steering messages
	while (hasMoreToolCalls || pendingMessages.length > 0) {
		let preparedMessages: AgentMessage[] = [];
		if (lastCompletedTurn) {
			const nextTurnSnapshot = await config.prepareNextTurn?.(lastCompletedTurn);
```


第一轮靠这个起始值放行。之后每轮会根据工具处理结果重算它。内层只要还有工具结果需要模型处理，或有待送入的新消息，就会再跑一次。lastCompletedTurn 存在时才有上一轮可供准备。

## 先看轮末的强制决定

完成正常工具批次后，循环把本轮信息交给可选钩子 finishTurn。问号点表示「存在这个函数才调用」。

[`agent/src/agent-loop.ts · L295–307`](https://github.com/earendil-works/pi/blob/b807b284b354aaff3b7a8b618d44007cc74d7a50/packages/agent/src/agent-loop.ts#L295-L307)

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
```


如果决定为 end，发出 agent_end 并直接返回，连队列都不再查。若为 continue，先保留这份意图。工具结果或插话自然引发下一轮时，这份意图就被消费，避免多做一次重复请求。

## 外层最后再看追问

内层条件为假时，用户可能已经准备好了下一件任务。外层把 followUp 消息交给下一轮，优先于单独补一次请求。

[`agent/src/agent-loop.ts · L310–329`](https://github.com/earendil-works/pi/blob/b807b284b354aaff3b7a8b618d44007cc74d7a50/packages/agent/src/agent-loop.ts#L310-L329)

```ts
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

	// No more messages, exit
	break;
}

await emit({ type: "agent_end", messages: newMessages });
```


这里的 continue 跳回外层，因此即使没有待处理消息，显式继续也能靠重新初始化的布尔值进入内层。没有任何理由继续时，break 退出外层，统一发出 agent_end。

## 单独处理异常出口

回看响应刚完成的分支。模型错误和中止不进入常规的工具处理。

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


此处调用 finishTurn 做收尾，却没有拿它的返回值再作决定。接下来发出 turn_end、agent_end 并退出。读控制流时应优先标出这些提前返回。

一轮结束的决策和一次运行结束的决策并不相同。把停止条件设计成单个「没有工具」会遗漏队列和钩子。自己的实现还可加最大轮数、费用上限和超时，避免工具不断返回相同失败造成空转。这些是额外的工程建议。

## 停下与完成

对“把版本改成 1.4.1”这个任务，助手决定停止时，磁盘上可能仍是 1.4.0。Pi 把轮末决定留给 finishTurn。调用者可以在这里读回版本，决定是否值得再给一次机会。

[对读原书第 1 章 · 带验证的运行循环](https://github.com/bojieli/ai-agent-book/blob/2531d2b58129fb6d625ddcb6f924e068b8fcd076/book/chapter1.md?plain=1#L354)　·　[实验 3 · 写完以后再验收](experiments.md#case-3)

## 练习

构造三个小例子。第一轮均已返回普通文本，finishTurn 要求 continue。分别让队列为空、只有一条 followUp、只有一条 steer。假设第二轮没有新任务，三种情况下各请求几次？

<details>
<summary>参考解法</summary>

三种都是两次。第一种补一次仅依赖现有上下文的请求。第二种追问填入 pendingMessages。第三种在内层继续。后两种都已满足继续要求，不会再凭同一决定多发一次请求。可查测试文件第 1396 行附近。

</details>

### 自测

finishTurn 明确返回 end，同时有追问排队，会发生什么？

- A. 本次运行直接结束
- B. 执行追问再结束
- C. 空跑一轮再结束

<details>
<summary>查看答案</summary>

**A**　end 分支先于轮询队列执行。这里没有清空队列的操作。

</details>

---

← [2.1　哪条消息算进历史](section-05.md)　·　[目录](README.md)　·　[2.3　事件和状态的先后](section-07.md) →
