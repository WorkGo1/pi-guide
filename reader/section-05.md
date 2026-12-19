[目录](README.md)　·　[原书对读](companion.md)　·　[实践记录](experiments.md)　·　[术语表](terms.md)

# 2.1　哪条消息算进历史

屏幕上已经出现半句话，此刻导出会话，这半句话会在里面吗？答案取决于读的是循环内部的上下文，还是 Agent 对外提供的消息历史。

## 把不同输入变成消息

prompt 允许传文本、一条消息或一组消息。连续几行同名声明叫重载，用来描述调用方式，真正执行的是最后一个带函数体的实现。

[`agent/src/agent.ts · L385–395`](https://github.com/earendil-works/pi/blob/b807b284b354aaff3b7a8b618d44007cc74d7a50/packages/agent/src/agent.ts#L385-L395)

```ts
async prompt(message: AgentMessage | AgentMessage[]): Promise<void>;
async prompt(input: string, images?: ImageContent[]): Promise<void>;
async prompt(input: string | AgentMessage | AgentMessage[], images?: ImageContent[]): Promise<void> {
	if (this.activeRun) {
		throw new Error(
			"Agent is already processing a prompt. Use steer() or followUp() to queue messages, or wait for completion.",
		);
	}
	const messages = this.normalizePromptInput(input, images);
	await this.runPromptMessages(messages);
}
```


入口先查看 activeRun。已有运行时直接拒绝新 prompt，提醒使用两个队列。高层 AgentSession 会根据选项处理运行中的输入，所以看到界面能排队，不代表底层允许两个 prompt 同时跑。

## 运行要有清晰的边界

观察 runWithLifecycle 如何登记一次运行。闭包里的 resolve 被保存下来，其他调用就能等待这次运行真正结束。

[`agent/src/agent.ts · L528–545`](https://github.com/earendil-works/pi/blob/b807b284b354aaff3b7a8b618d44007cc74d7a50/packages/agent/src/agent.ts#L528-L545)

```ts
const abortController = new AbortController();
let resolvePromise = () => {};
const promise = new Promise<void>((resolve) => {
	resolvePromise = resolve;
});
this.activeRun = { promise, resolve: resolvePromise, abortController };

this._state.isStreaming = true;
this._state.streamingMessage = undefined;
this._state.errorMessage = undefined;

try {
	await executor(abortController.signal);
} catch (error) {
	await this.handleRunFailure(error, abortController.signal.aborted);
} finally {
	this.finishRun();
}
```


先创建 AbortController，再写 activeRun，随后设置 isStreaming、清除临时状态。无论正常返回还是异常，finally 都会执行 finishRun。这类结构适合管理必须配对的开始与收尾。

## 已完成和正在生成的消息

processEvents 负责把事件投影到可查询的状态。一个文本片段到达时，历史数组会增长吗？

[`agent/src/agent.ts · L581–594`](https://github.com/earendil-works/pi/blob/b807b284b354aaff3b7a8b618d44007cc74d7a50/packages/agent/src/agent.ts#L581-L594)

```ts
private async processEvents(event: AgentEvent): Promise<void> {
	switch (event.type) {
		case "message_start":
			this._state.streamingMessage = event.message;
			break;

		case "message_update":
			this._state.streamingMessage = event.message;
			break;

		case "message_end":
			this._state.streamingMessage = undefined;
			this._state.messages.push(event.message);
			break;
```


开始和更新只替换 streamingMessage，直到 message_end 才清空临时值并提交历史。UI 可以用「历史 + 当前草稿」渲染，避免把每个字都当成新消息。

注意这里至少有两份状态。runLoop 持有这次推理所需的上下文，Agent 对外维护可观察的状态。前者在流式阶段可以暂存 partial，后者只把结束的消息放进历史。调试时先确认断点里看到的是哪一份。

## 能否从历史里还原进度

两次调用都没结束时，仅凭已完成消息，无法判断哪一次还在等待。维护 pendingToolCalls 解决界面查询问题。若模型下一轮也需要这条信息，宿主还得把它写入模型能读到的消息。

[对读原书第 2 章 · 从原始记录到显式状态](https://github.com/bojieli/ai-agent-book/blob/2531d2b58129fb6d625ddcb6f924e068b8fcd076/book/chapter2.md?plain=1#L882)　·　[实验 1 · 读到的版本号](experiments.md#case-1)

## 练习

假设当前已有 10 条历史。只考虑一条助手消息，它先触发 start，再来 20 个 update，最后 end。分别写出三个时刻 state.messages.length。若中途又调用 prompt 会怎样？

<details>
<summary>参考解法</summary>

start 之后仍是 10，20 次更新后也是 10，end 之后是 11。运行期间直接再次 prompt 会拒绝。调用者可以先等待 waitForIdle，再发新请求，或明确指定排队策略。

</details>

### 自测

哪一个事件把消息加入 Agent 的已完成历史？

- A. message_update
- B. turn_start
- C. message_end

<details>
<summary>查看答案</summary>

**C**　message_end 会先清除 streamingMessage，再把最终消息追加到 messages。

</details>

---

← [1.4　一条消息，两轮请求](section-04.md)　·　[目录](README.md)　·　[2.2　循环何时结束](section-06.md) →
