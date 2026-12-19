[目录](README.md)　·　[原书对读](companion.md)　·　[实践记录](experiments.md)　·　[术语表](terms.md)

# 2.3　事件和状态的先后

同时读两个文件，先完成的是第二个。状态栏应当从“两项进行中”变成“一项进行中”。光靠工具名称，界面分不清还在读哪一个文件。

## 从事件类型读协议

竖线在这里表示联合类型。每个分支都有 type 字段，检查它就能知道还能安全读取哪些属性。

[`agent/src/types.ts · L528–543`](https://github.com/earendil-works/pi/blob/b807b284b354aaff3b7a8b618d44007cc74d7a50/packages/agent/src/types.ts#L528-L543)

```ts
/**
 * Events emitted by the Agent for UI updates.
 *
 * `agent_end` is the last event emitted for a run, but awaited `Agent.subscribe()`
 * listeners for that event are still part of run settlement. The agent becomes
 * idle only after those listeners finish.
 */
export type AgentEvent =
	// Agent lifecycle
	| { type: "agent_start" }
	| { type: "agent_end"; messages: AgentMessage[] }
	// Turn lifecycle - a turn is one assistant response + any tool calls/results
	| { type: "turn_start" }
	| { type: "turn_end"; message: AgentMessage; toolResults: ToolResultMessage[] }
	// Message lifecycle - emitted for system, user, assistant, and toolResult messages
	| { type: "message_start"; message: AgentMessage }
```


agent_start 只报告开始。agent_end 携带运行期间累积的消息。turn_end 还带着本轮工具结果。最上面的注释很重要，最后一个事件出现时，订阅者可能还在做异步工作。

## 重建正在进行的工具集合

同名的两个 read 可以同时执行。用名字做键，先结束的那一个就会把另一个从 UI 抹掉。看看 Pi 选择的键。

[`agent/src/agent.ts · L596–608`](https://github.com/earendil-works/pi/blob/b807b284b354aaff3b7a8b618d44007cc74d7a50/packages/agent/src/agent.ts#L596-L608)

```ts
case "tool_execution_start": {
	const pendingToolCalls = new Set(this._state.pendingToolCalls);
	pendingToolCalls.add(event.toolCallId);
	this._state.pendingToolCalls = pendingToolCalls;
	break;
}

case "tool_execution_end": {
	const pendingToolCalls = new Set(this._state.pendingToolCalls);
	pendingToolCalls.delete(event.toolCallId);
	this._state.pendingToolCalls = pendingToolCalls;
	break;
}
```


开始时增加 toolCallId，结束时删除它。每次先从旧集合构造新 Set，再替换引用。保留旧引用的观察者不会看到原集合被就地修改。

## 最后一个事件和真正空闲

processEvents 在更新内部状态之后才调用订阅者。每次循环都会等待一个 listener 返回。这意味着慢订阅者会影响谁？

[`agent/src/agent.ts · L621–627`](https://github.com/earendil-works/pi/blob/b807b284b354aaff3b7a8b618d44007cc74d7a50/packages/agent/src/agent.ts#L621-L627)

```ts
const signal = this.activeRun?.abortController.signal;
if (!signal) {
	throw new Error("Agent listener invoked outside active run");
}
for (const listener of this.listeners) {
	await listener(event, signal);
}
```


排在它后面的订阅者需要等待，发出事件的代码也在等待。源码第 364 行的 waitForIdle 通过 activeRun.promise 等待整次工作收尾。应用想开始下一次运行时可以使用这条边界。

低层 agentLoop 也提供异步迭代器。它把事件推入流，消费者按自己的速度读取。上面 Agent.subscribe 的逐个等待发生在另一条调用路径。两种接口都能观察事件，但不能假定慢消费者对生产者的影响相同。

## 把日志按问题分开

用户关心等了多久，维护者关心慢在哪里。一次运行可能有两轮，每轮又有多个事件。若只留下运行总时长，就无法区分等待模型、执行工具和等待订阅者。

[对读原书第 7 章 · Agent 的可观测性](https://github.com/bojieli/ai-agent-book/blob/2531d2b58129fb6d625ddcb6f924e068b8fcd076/book/chapter7.md?plain=1#L687)　·　[实验 4 · 给修复做回归测试](experiments.md#case-4)

## 练习

写下一个小计数器的规则。输入依次为开始 a、开始 b、结束 b、结束 a。两次调用都叫 read。再假设有一条重复的结束 b 事件，比较集合和整数计数器。

<details>
<summary>参考解法</summary>

Set 的大小依次为 1、2、1、0。重复删除不存在的 b 不会改变大小。简单加减的整数可能变成负数。真实界面还应对新运行重置本地快照，在组件卸载后取消订阅。

</details>

### 自测

收到 agent_end 后，能否据此断言所有异步监听器都已结束？

- A. 可以，末事件就是空闲
- B. 不能，还需要等待运行收尾
- C. 只有使用并行工具时不能

<details>
<summary>查看答案</summary>

**B**　agent_end 的监听器本身也可能返回 Promise，waitForIdle 覆盖这段等待。

</details>

---

← [2.2　循环何时结束](section-06.md)　·　[目录](README.md)　·　[2.4　插话、追问与中止](section-08.md) →
