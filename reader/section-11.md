[目录](README.md)　·　[原书对读](companion.md)　·　[实践记录](experiments.md)　·　[术语表](terms.md)

# 3.3　增量和完整消息

终端收到几个字就能刷新一次，工具执行器却要等到参数完整。要满足这两种读法，EventStream 同时提供异步迭代和最终结果。

## 生产者和消费者如何相遇

想象模型刚发来一个 text_delta。此时消费者可能已经在等待，也可能还忙着绘制上一帧。push 用两个队列衔接这两种时序。

[`ai/src/utils/event-stream.ts · L43–58`](https://github.com/earendil-works/pi/blob/b807b284b354aaff3b7a8b618d44007cc74d7a50/packages/ai/src/utils/event-stream.ts#L43-L58)

```ts
push(event: T): void {
	if (this.done) return;

	if (this.isComplete(event)) {
		this.done = true;
		this.resolveFinalResult(this.extractResult(event));
	}

	// Deliver to waiting consumer or queue it
	const waiter = this.waiting.dequeue();
	if (waiter) {
		waiter({ value: event, done: false });
	} else {
		this.queue.enqueue(event);
	}
}
```


有等待者就直接交付，否则事件入队。完成事件还会设置 done，兑现最终结果的 Promise。注意它没有在第 49 行提前返回，所以迭代者也会收到这个终止事件。

## 理解异步迭代

async * 声明异步生成器，yield 每次交出一个值。for await 会等待下一项，直到生成器返回。

[`ai/src/utils/event-stream.ts · L72–88`](https://github.com/earendil-works/pi/blob/b807b284b354aaff3b7a8b618d44007cc74d7a50/packages/ai/src/utils/event-stream.ts#L72-L88)

```ts
async *[Symbol.asyncIterator](): AsyncIterator<T> {
	while (true) {
		if (this.queue.length > 0) {
			yield this.queue.dequeue()!;
		} else if (this.done) {
			return;
		} else {
			const result = await new Promise<IteratorResult<T>>((resolve) => this.waiting.enqueue(resolve));
			if (result.done) return;
			yield result.value;
		}
	}
}

result(): Promise<R> {
	return this.finalResultPromise;
}
```


先排空已有事件，队列为空后才检查 done。没有数据且尚未完成时，生成器把唤醒函数排进 waiting。result() 返回独立的 Promise，无须先消费完迭代器才能获取最终消息。

## 避免一个增量一条历史

模型层事件到了 agent 层，会映射为统一的 message_update。观察 partialMessage 被写到哪里。

[`agent/src/agent-loop.ts · L439–451`](https://github.com/earendil-works/pi/blob/b807b284b354aaff3b7a8b618d44007cc74d7a50/packages/agent/src/agent-loop.ts#L439-L451)

```ts
case "toolcall_start":
case "toolcall_delta":
case "toolcall_end":
	if (partialMessage) {
		partialMessage = event.partial;
		context.messages[context.messages.length - 1] = partialMessage;
		await emit({
			type: "message_update",
			assistantMessageEvent: event,
			message: { ...partialMessage },
		});
	}
	break;
```


start 时末尾已经放入一条临时消息。后续增量只是替换那个槽位。接着在 453 至 465 行，done 或 error 会取出最终结果并发出 message_end。文字增量可以展示，工具参数则要等完整性与校验都满足再执行。

两个界面组件各自迭代同一个 EventStream，可能会分走彼此的事件。push 只唤醒一位等待者。如果每个观察者都要收到完整副本，应由一个消费者统一读取，再分发给多个订阅者。还要考虑生产速度长期超过消费速度时队列增长的问题。

## 把半句话和半条命令分开

一段文本可以先显示，半个工具参数一旦送去执行，错误就可能写到环境里。Pi 可以用 partial 保持屏幕更新，动作仍需等整条响应结束。第 4.4 节追踪截断分支。

[对读原书第 5 章 · 实验 5-2 · 输出中断后的接续](https://github.com/bojieli/ai-agent-book/blob/2531d2b58129fb6d625ddcb6f924e068b8fcd076/book/chapter5.md?plain=1#L216)　·　[实验 2 · 一次越界的写入](experiments.md#case-2)

## 练习

假设消费者尚未启动，生产者依次推送 start、两个 text_delta、done。此时调用 result() 能否完成？随后启动 for await，能取到几项？

<details>
<summary>参考解法</summary>

在有效 done 已触发完成判定的前提下，result() 已可兑现。迭代器优先排空缓冲区，因此同一个消费者仍能依次获取四项。再调用 next 才会结束。可把实验的每个字符块换成多字片段来检验同一原则。

</details>

### 自测

把增量显示在界面时，怎样防止历史重复？

- A. 每个 delta 都追加一条 assistant 消息
- B. 忽略所有中间事件
- C. 维护一个当前槽位并在结束时提交

<details>
<summary>查看答案</summary>

**C**　临时状态适合高频更新，结束时只提交一条完整消息。

</details>

---

← [3.2　接入另一种模型](section-10.md)　·　[目录](README.md)　·　[3.4　系统提示与工具声明](section-12.md) →
