[目录](README.md)　·　[原书对读](companion.md)　·　[实践记录](experiments.md)　·　[术语表](terms.md)

# 2.4　插话、追问与中止

两次读取已经开始。用户说“先看第二个”，也可能说“读完再写个摘要”，还可能只按一下 Esc。Pi 把前两条消息放进不同的队列，第三个动作则沿着另一条路径传递。

## 两种排队方式

先看公开方法。它们看起来几乎一样，因为真正的差别发生在循环取出消息的时候。

[`agent/src/agent.ts · L312–320`](https://github.com/earendil-works/pi/blob/b807b284b354aaff3b7a8b618d44007cc74d7a50/packages/agent/src/agent.ts#L312-L320)

```ts
/** Queue a message to be injected after the current assistant turn finishes. */
steer(message: AgentMessage): void {
	this.steeringQueue.enqueue(message);
}

/** Queue a message to run only after the agent would otherwise stop. */
followUp(message: AgentMessage): void {
	this.followUpQueue.enqueue(message);
}
```


steer 会在当前轮完成后影响下一次思考，正常路径要等这一批工具完成。followUp 则等到循环原本准备停下时才进入。两者都不会逆转刚才的文件操作。

## 一条一条还是全部取出

PendingMessageQueue 把「看一眼」和「消费」分成 peek 与 drain。这里用 slice 返回一个新数组。

[`agent/src/agent.ts · L167–177`](https://github.com/earendil-works/pi/blob/b807b284b354aaff3b7a8b618d44007cc74d7a50/packages/agent/src/agent.ts#L167-L177)

```ts
peek(): AgentMessage[] {
	if (this.mode === "all") return this.messages.slice();
	const first = this.messages[0];
	return first ? [first] : [];
}

drain(): AgentMessage[] {
	const drained = this.peek();
	this.messages = this.messages.slice(drained.length);
	return drained;
}
```


all 会复制全部消息，其他情况下只返回队首。drain 再按取出的数量裁掉前缀。如果一次准备耗时很久，runLoop 第 213 行还会在先前没取到消息时补查插话，避免单条模式意外投递两条。

## 请求停止的边界

abort 用的是当前运行的 AbortController。同一信号会沿调用链传到模型请求和工具。

[`agent/src/agent.ts · L349–366`](https://github.com/earendil-works/pi/blob/b807b284b354aaff3b7a8b618d44007cc74d7a50/packages/agent/src/agent.ts#L349-L366)

```ts
/** Active abort signal for the current run, if any. */
get signal(): AbortSignal | undefined {
	return this.activeRun?.abortController.signal;
}

/** Abort the current run, if one is active. */
abort(): void {
	this.activeRun?.abortController.abort();
}

/**
 * Resolve when the current run and all awaited event listeners have finished.
 *
 * This resolves after `agent_end` listeners settle.
 */
waitForIdle(): Promise<void> {
	return this.activeRun?.promise ?? Promise.resolve();
}
```


signal 表示「有人要求停下」。如果工具没有监听它，已经开始的工作仍有可能完成。需要释放资源时要让工具自己清理，并在调用端等待收尾。

从已有历史恢复执行还要看最后一条消息。底层 runAgentLoopContinue 拒绝从 assistant 直接继续。高层 Agent.continue 会先检查排队的 steer 和 followUp，能取到消息时改走新输入路径。相同动词在不同层有不同前置条件。

## 一条迟到的指令

两个工具都已经启动，此时用户说“不要改第二个文件”。将这句话插到下一轮只能影响后续决策。若业务要求立即停止写入，需要把取消信号传到执行处，并查明已完成的操作。

[对读原书第 6 章 · 实验 6-2 · 并行执行与打断](https://github.com/bojieli/ai-agent-book/blob/2531d2b58129fb6d625ddcb6f924e068b8fcd076/book/chapter6.md?plain=1#L325)　·　[实验 2 · 一次越界的写入](experiments.md#case-2)

## 练习

打开 agent.ts 第 408 行，假设历史以 assistant 结尾，两个队列各有一条消息。调用 continue，哪一条先进入？再看 skipInitialSteeringPoll 为什么存在。

<details>
<summary>参考解法</summary>

先 drain 插话，取到就走 runPromptMessages 并返回。跳过起始插话轮询，可避免刚取完一条又在同一轮立即取第二条。追问留到合适的停止点再处理。

</details>

### 自测

想让当前任务正常完成，然后再让 Pi 写总结，应使用哪个接口？

- A. abort
- B. steer
- C. followUp

<details>
<summary>查看答案</summary>

**C**　followUp 只在循环原本将停止时被检查。

</details>

---

← [2.3　事件和状态的先后](section-07.md)　·　[目录](README.md)　·　[3.1　消息的类型与转换](section-09.md) →
