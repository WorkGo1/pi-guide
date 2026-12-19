[目录](README.md)　·　[原书对读](companion.md)　·　[实践记录](experiments.md)　·　[术语表](terms.md)

# 6.3　SDK 与 RPC

编辑器把问题交给 Pi，几毫秒后就收到成功响应。此时界面该显示“已收到”还是“已完成”？比较进程内的 SDK 和进程之间的 RPC，便能看出两种通知的区别。

## SDK 的组装边界

createAgentSession 允许调用方提供工作目录、模型运行时、设置管理器和会话管理器。没有提供的部分会按默认规则准备。

[`coding-agent/src/core/sdk.ts · L192–207`](https://github.com/earendil-works/pi/blob/b807b284b354aaff3b7a8b618d44007cc74d7a50/packages/coding-agent/src/core/sdk.ts#L192-L207)

```ts
export async function createAgentSession(options: CreateAgentSessionOptions = {}): Promise<CreateAgentSessionResult> {
	const cwd = resolvePath(options.cwd ?? options.sessionManager?.getCwd() ?? process.cwd());
	const agentDir = options.agentDir ? resolvePath(options.agentDir) : getDefaultAgentDir();
	let resourceLoader = options.resourceLoader;

	const authPath = options.agentDir ? join(agentDir, "auth.json") : undefined;
	const modelsPath = options.agentDir ? join(agentDir, "models.json") : undefined;
	const modelRuntime = options.modelRuntime ?? (await ModelRuntime.create({ authPath, modelsPath }));

	const settingsManager = options.settingsManager ?? SettingsManager.create(cwd, agentDir);
	const sessionManager = options.sessionManager ?? SessionManager.create(cwd, getDefaultSessionDir(cwd, agentDir));

	if (!resourceLoader) {
		resourceLoader = new DefaultResourceLoader({ cwd, agentDir, settingsManager });
		await resourceLoader.reload();
		time("resourceLoader.reload");
```


双问号表示只有左边为空值时才采用后备方案。一个最小宿主用 await createAgentSession() 得到 session，先 session.subscribe，再 await session.prompt，最后取消订阅并在 finally 中调用 session.dispose()。真实模型需要你自己的配置。

## RPC 的成功响应表示什么

看 rpc-mode.ts 处理 prompt 命令的分支。它开启异步处理，通过 preflightResult 回送与命令 ID 对应的确认。

[`coding-agent/src/modes/rpc/rpc-mode.ts · L409–429`](https://github.com/earendil-works/pi/blob/b807b284b354aaff3b7a8b618d44007cc74d7a50/packages/coding-agent/src/modes/rpc/rpc-mode.ts#L409-L429)

```ts
case "prompt": {
	// Start prompt handling immediately, but emit the authoritative response only after
	// prompt preflight succeeds. Queued and immediately handled prompts also count as success.
	let preflightSucceeded = false;
	// Extension commands run inside prompt(); defer shutdown requests until it settles.
	activeCommands++;
	void session
		.prompt(command.message, {
			images: command.images,
			streamingBehavior: command.streamingBehavior,
			source: "rpc",
			preflightResult: (disposition) => {
				preflightSucceeded = true;
				output(success(id, "prompt", { disposition }));
			},
		})
		.catch((e) => {
			if (!preflightSucceeded) {
				output(error(id, "prompt", e.message));
			}
		})
```


预检成功可能表示已启动、已入队，或被命令处理器接手。收到成功响应就把 UI 切成「回答完成」会过早。客户端还要继续消费会话事件，处理最终消息、出错和可能的重试。

## 控制运行中的任务

沿相邻的 RPC 分支看 steer、follow_up、abort。它们会映射到会话方法，并携带独立的命令响应。

[`coding-agent/src/modes/rpc/rpc-mode.ts · L437–450`](https://github.com/earendil-works/pi/blob/b807b284b354aaff3b7a8b618d44007cc74d7a50/packages/coding-agent/src/modes/rpc/rpc-mode.ts#L437-L450)

```ts
case "steer": {
	const disposition = await session.steer(command.message, command.images, { source: "rpc" });
	return success(id, "steer", { disposition });
}

case "follow_up": {
	const disposition = await session.followUp(command.message, command.images, { source: "rpc" });
	return success(id, "follow_up", { disposition });
}

case "abort": {
	await session.abort();
	return success(id, "abort");
}
```


命令的 id 用于匹配请求和确认，工具调用的 toolCallId 用于匹配执行结果。二者属于不同层。若自己编写客户端，可以把命令等待表与运行状态分开，避免一个迟来的响应覆盖新状态。

RPC 客户端要考虑进程退出、半条 JSON、输入取消、输出背压和错误恢复。SDK 接入则要格外重视资源释放与扩展代码共享进程的影响。对照 packages/coding-agent/docs/sdk.md 与 rpc.md 可以找到完整调用示例。

## 消息送达之后

把 RPC 客户端换成另一个任务调度器。命令被接受后，调度器需要一个能查询最终产物的位置，还得决定超时由谁取消。进程间能通信，只解决了交接中的第一步。

[对读原书第 10 章 · Agent 间的通信与控制](https://github.com/bojieli/ai-agent-book/blob/2531d2b58129fb6d625ddcb6f924e068b8fcd076/book/chapter10.md?plain=1#L188)　·　[实验 3 · 写完以后再验收](experiments.md#case-3)

## 练习

为一个 RPC 界面画出最小状态变化。用户发出 prompt，收到 queued 确认，随后有消息开始、增量更新、最终消息和运行结束。何时移除命令等待项，何时关闭生成指示？

<details>
<summary>参考解法</summary>

匹配到确认就可以移除命令等待项，但 queued 只表示排队。按实际运行事件更新生成状态，message_end 只完成这一条消息。看到运行收尾还应检查 willRetry 等高层状态。进程异常退出要让未完成的等待项明确失败。

</details>

### 自测

RPC 返回 prompt 成功就代表最终回答已生成吗？

- A. 只有纯文本任务是这样
- B. 不能，成功也可能只表示已排队
- C. 是，成功响应总包含完整回答

<details>
<summary>查看答案</summary>

**B**　预检回调与后续事件分开发送，两者回答的是不同问题。

</details>

---

← [6.2　终端如何刷新](section-22.md)　·　[目录](README.md)　·　[6.4　给循环写一个测试](section-24.md) →
