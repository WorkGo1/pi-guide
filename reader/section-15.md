[目录](README.md)　·　[原书对读](companion.md)　·　[实践记录](experiments.md)　·　[术语表](terms.md)

# 4.3　工具的两种顺序

A 要读 700 毫秒，B 只需 200 毫秒。Pi 可以先告诉界面“B 已完成”，却让模型依次收到 A、B。区别出在执行结束和发送结果之间的几行代码。

## 谁决定整批的执行模式

同一条助手消息里的多个调用组成一个批次。看看 some 的含义，只要有一个调用满足条件，结果就是真。

[`agent/src/agent-loop.ts · L525–533`](https://github.com/earendil-works/pi/blob/b807b284b354aaff3b7a8b618d44007cc74d7a50/packages/agent/src/agent-loop.ts#L525-L533)

```ts
	const toolCalls = assistantMessage.content.filter((c) => c.type === "toolCall");
	const hasSequentialToolCall = toolCalls.some(
		(tc) => currentContext.tools?.find((t) => t.name === tc.name)?.executionMode === "sequential",
	);
	if (config.toolExecution === "sequential" || hasSequentialToolCall) {
		return executeToolCallsSequential(currentContext, assistantMessage, toolCalls, config, signal, emit);
	}
	return executeToolCallsParallel(currentContext, assistantMessage, toolCalls, config, signal, emit);
}
```


全局设为 sequential，或者其中任意一个工具要求串行，整个批次都走串行路径。其他情况下走并行路径。即便默认并行，准备环节仍会逐个 await，先完成检查再并发启动已准备好的调用。

## 完成顺序和提交顺序

在并行实现里，可立即返回的结果与延迟执行的函数被保存在同一数组。执行结束事件可以各自发出，结果消息则在集合就绪后统一生成。

[`agent/src/agent-loop.ts · L641–655`](https://github.com/earendil-works/pi/blob/b807b284b354aaff3b7a8b618d44007cc74d7a50/packages/agent/src/agent-loop.ts#L641-L655)

```ts
		await emitToolExecutionEnd(finalized, emit);
		return finalized;
	});
}

const orderedFinalizedCalls = await Promise.all(
	finalizedCalls.map((entry) => (typeof entry === "function" ? entry() : Promise.resolve(entry))),
);
const messages: ToolResultMessage[] = [];
for (const finalized of orderedFinalizedCalls) {
	const toolResultMessage = createToolResultMessage(finalized);
	await emitToolResultMessage(toolResultMessage, emit);
	messages.push(toolResultMessage);
}
```


`Promise.all` 的结果数组按传入顺序排列。即使 B 先完成，后面的 for 循环仍先处理 A。实测断言在 agent-loop.test.ts 第 809 行附近，分别检查了执行结束、结果消息和轮末列表。

## 资源级别还需要排队

再看 coding-agent 的文件修改队列。不同批次也可能碰到同一文件。登记完成后，修改操作先等当前队列，再运行 fn。

[`coding-agent/src/core/tools/file-mutation-queue.ts · L77–88`](https://github.com/earendil-works/pi/blob/b807b284b354aaff3b7a8b618d44007cc74d7a50/packages/coding-agent/src/core/tools/file-mutation-queue.ts#L77-L88)

```ts
const { keys, currentQueue, chainedQueue, releaseNext } = await registration;
await currentQueue;
try {
	return await fn();
} finally {
	releaseNext();
	for (const key of keys) {
		if (fileMutationQueues.get(key) === chainedQueue) {
			fileMutationQueues.delete(key);
		}
	}
}
```


finally 确保出错时也能放行后继者。只有 Map 仍然指向本次登记的 chainedQueue 时才能删除该项，否则会误删后续请求的排队关系。这个队列属于当前运行的程序，不能替代跨进程文件锁。

并行能缩短等待时间，却不保证副作用按调用顺序发生。两个只读请求通常可并行。若第二个任务依赖第一个任务的输出，最好把依赖明确写入调度规则，或者分轮发出。仅靠有序结果无法修复读写竞争。

## 并发之前先画依赖

读版本和读说明可以同时发出。修改说明需要两份结果，写后验收又依赖修改。在同一批里并发启动这四个动作，结果消息即便有序，读回操作也可能发生得太早。

[对读原书第 5 章 · 按依赖关系处理故障](https://github.com/bojieli/ai-agent-book/blob/2531d2b58129fb6d625ddcb6f924e068b8fcd076/book/chapter5.md?plain=1#L163)　·　[实验 3 · 写完以后再验收](experiments.md#case-3)

## 练习

在实验里让 A 和 B 分别耗时 700 和 200 毫秒。比较两种模式的总时长、执行结束顺序、结果消息顺序。再把 B 调到 900 毫秒。

<details>
<summary>参考解法</summary>

第一组并行约 700 毫秒，B 先结束，消息仍为 A、B。串行约 900 毫秒，两个顺序都为 A、B。第二组并行约 900 毫秒，串行约 1600 毫秒。这里只按工具用时计算，真实运行还包含准备与回调。

</details>

### 自测

并行批次中 B 先完成，最终工具结果消息怎样排列？

- A. 仍按源调用顺序
- B. 按耗时从短到长
- C. 随机排列

<details>
<summary>查看答案</summary>

**A**　Promise.all 保留输入顺序，结果消息按照这个数组逐条发出。

</details>

---

← [4.2　read 怎样返回一页](section-14.md)　·　[目录](README.md)　·　[4.4　失败之后能否重试](section-16.md) →
