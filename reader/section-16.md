[目录](README.md)　·　[原书对读](companion.md)　·　[实践记录](experiments.md)　·　[术语表](terms.md)

# 4.4　失败之后能否重试

“文件不存在”是一条有用的观测，模型还能换个路径。写入超时则更麻烦。若文件已经改过，照原样再执行一次可能造成第二次修改。

## 生成截断的危险

如果模型输出到一半碰到长度上限，解析出来的参数可能看似合法，却并不完整。Pi 对这条助手消息里的所有调用采取保守处理。

[`agent/src/agent-loop.ts · L500–513`](https://github.com/earendil-works/pi/blob/b807b284b354aaff3b7a8b618d44007cc74d7a50/packages/agent/src/agent-loop.ts#L500-L513)

```ts
		const finalized: FinalizedToolCallOutcome = {
			toolCall,
			result: createErrorToolResult(
				`Tool call "${toolCall.name}" was not executed: the response hit the output token limit, so its arguments may be truncated. Re-issue the tool call with complete arguments.`,
			),
			isError: true,
		};
		await emitToolExecutionEnd(finalized, emit);
		const toolResultMessage = createToolResultMessage(finalized);
		await emitToolResultMessage(toolResultMessage, emit);
		messages.push(toolResultMessage);
	}
	return { messages, terminate: false };
}
```


每个调用都会产生错误结果，请求模型重新给出完整参数。这里会有工具生命周期事件，实际的工具函数却没有运行。因此统计真实执行次数不能只数 tool_execution_start。

## 工具抛异常之后

工具成功返回时可以带 isError。抛异常时，执行包装器也会把异常变成明确的失败结果。

[`agent/src/agent-loop.ts · L844–856`](https://github.com/earendil-works/pi/blob/b807b284b354aaff3b7a8b618d44007cc74d7a50/packages/agent/src/agent-loop.ts#L844-L856)

```ts
	const durationMs = elapsed();
	acceptingUpdates = false;
	await Promise.all(updateEvents);
	return { result, isError: result.isError === true, durationMs };
} catch (error) {
	const durationMs = elapsed();
	acceptingUpdates = false;
	await Promise.all(updateEvents);
	return {
		result: createErrorToolResult(error instanceof Error ? error.message : String(error)),
		isError: true,
		durationMs,
	};
```


工具耗时在等待进度回调之前取值。若发生异常，记录错误描述、失败标志和耗时。模型可以根据例如路径不存在的反馈更正下一次输入。自动重试前先识别操作有没有产生外部副作用。

## 失败与停止是两种信号

阅读 AgentToolResult 的最后两个字段，然后对照 agent-loop.ts 第 690 行的 shouldTerminateToolBatch。

[`agent/src/types.ts · L443–453`](https://github.com/earendil-works/pi/blob/b807b284b354aaff3b7a8b618d44007cc74d7a50/packages/agent/src/types.ts#L443-L453)

```ts
	/**
	 * Report a failure without throwing. The model sees `content` as an error result, like a thrown
	 * error, but `details` and `structuredContent` are kept for the UI and programmatic callers.
	 */
	isError?: boolean;
	/**
	 * Hint that the agent should stop after the current tool batch.
	 * Early termination only happens when every finalized tool result in the batch sets this to true.
	 */
	terminate?: boolean;
}
```


isError 表示这一次调用失败。terminate 表示希望批次完成后不再因工具结果自动请求模型。只有非空批次里每个结果都要求终止才满足条件。即便如此，还要检查插话、追问和轮末决定。

「执行失败」和「没有执行」往往不能画等号。例如提交外部写入后等待响应超时，远端可能已成功。自己设计工具时可用唯一操作标识、状态查询和重复提交保护。对不可重复的操作，先确认结果，再决定是否重试。

## 重试前先问写入有没有发生

一个更新接口超时，两种状态都有可能。请求没发出去时可以补发，已经提交时再发可能重复。先按操作编号查询状态。若结果不可查且操作不可重复，保留证据交给人决定。

[对读原书第 5 章 · 故障与错误恢复](https://github.com/bojieli/ai-agent-book/blob/2531d2b58129fb6d625ddcb6f924e068b8fcd076/book/chapter5.md?plain=1#L165)　·　[实验 3 · 写完以后再验收](experiments.md#case-3)

## 练习

同一批有两个结果。A 返回 isError=true、terminate=true，B 成功且没填 terminate。假设没有其他队列消息或强制停止。推断下一步，再把 B 改成 terminate=true。

<details>
<summary>参考解法</summary>

最初批次存在未要求终止的结果，因而还会请求模型。改动后每个结果都为 true，自动续轮条件消失。若助手响应本身的 stopReason 是 error 或 aborted，会更早离开，根本不会进入这里。

</details>

### 自测

停止原因是 length，且工具参数看起来可解析，Pi 怎样处理？

- A. 立即执行全部调用
- B. 为每个调用记录错误，避免执行
- C. 悄悄丢弃调用，不留消息

<details>
<summary>查看答案</summary>

**B**　解析成功无法证明语义完整。失败结果保留配对关系，也给模型重新发起请求的机会。

</details>

---

← [4.3　工具的两种顺序](section-15.md)　·　[目录](README.md)　·　[5.1　会话树与分支](section-17.md) →
