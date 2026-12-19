[目录](README.md)　·　[原书对读](companion.md)　·　[实践记录](experiments.md)　·　[术语表](terms.md)

# 3.4　系统提示与工具声明

会话开始时只允许读取文件，稍后加入编辑工具。回放历史时，第一轮究竟能用哪些工具？Pi 把工具声明的变化写在系统消息里，保留了变化发生的顺序。

## 提示文本分段组装

打开 buildSystemPromptSections。默认提示会结合选中的工具、说明片段和规则构建。自定义提示存在时，前言部分会走另一条分支。

[`coding-agent/src/core/system-prompt.ts · L169–180`](https://github.com/earendil-works/pi/blob/b807b284b354aaff3b7a8b618d44007cc74d7a50/packages/coding-agent/src/core/system-prompt.ts#L169-L180)

```ts
const declaredTools = selectedTools.filter((name) => !hiddenTools.includes(name));
const promptSections: Record<string, string> = {};
if (customPrompt) {
	promptSections.preamble = customPrompt;
} else {
	promptSections.preamble =
		"You are a coding assistant running inside pi, a coding agent harness. Help users inspect files, run commands, and modify code.";
	const visibleTools = declaredTools.filter((name) => !!toolSnippets[name]);
	const tools =
		visibleTools.length > 0 ? visibleTools.map((name) => `- ${name}: ${toolSnippets[name]}`).join("\n") : "(none)";
	promptSections.tools = `${tools}\n\nAdditional tools may be available.`;
	promptSections.rules = buildRules(declaredTools, toolGuidelines, promptGuidelines);
```


此处生成的是自然语言说明。工具出现在描述列表里，需要可见且有对应 snippet。下一步应另查结构化声明和实际执行表，不能从一段提示文字直接断言某个工具一定可用。

## 运行时能力怎样变成声明

declareToolChanges 先回放已有声明，再对比当前可执行工具。参数中的 baseline 是准备追加的消息经过处理后的版本。

[`agent/src/agent-loop.ts · L356–371`](https://github.com/earendil-works/pi/blob/b807b284b354aaff3b7a8b618d44007cc74d7a50/packages/agent/src/agent-loop.ts#L356-L371)

```ts
const changes = getToolStateChanges(
	getCurrentTools([...context.messages, ...baseline]),
	(context.tools ?? []).map(toToolDeclaration),
);
const unchanged = changes.toolsAdded.length === 0 && changes.toolsRemoved.length === 0;

if (pending) {
	// Keep the caller's message object when it already declares no tool changes.
	if (unchanged && !pending.toolsAdded?.length && !pending.toolsRemoved?.length) return pendingMessages;
	return baseline.map((message, index) => (index === systemIndex ? withToolChanges(pending, changes) : message));
}
if (unchanged) return pendingMessages;
const update = withToolChanges({ role: "system", content: "", timestamp: Date.now() }, changes);
const insertIndex = pendingMessages.findIndex((message) => message.role !== "system");
const index = insertIndex === -1 ? pendingMessages.length : insertIndex;
return [...pendingMessages.slice(0, index), update, ...pendingMessages.slice(index)];
```


若已有待提交的系统消息，就把差异合进去。没有时，有变化才新建系统消息，插在第一条非系统消息之前。通过 toToolDeclaration，工具的执行函数留在宿主侧。

## 从差量重建当前工具

Map 以工具名为键。依次扫描系统消息，先移除再添加，就得到此刻的可见定义。

[`ai/src/utils/transcript.ts · L58–66`](https://github.com/earendil-works/pi/blob/b807b284b354aaff3b7a8b618d44007cc74d7a50/packages/ai/src/utils/transcript.ts#L58-L66)

```ts
export function getCurrentTools(messages: TranscriptMessages): Tool[] {
	const tools = new Map<string, Tool>();
	for (const message of messages) {
		if (!isSystemMessage(message)) continue;
		for (const tool of message.toolsRemoved ?? []) tools.delete(tool.name);
		for (const tool of message.toolsAdded ?? []) tools.set(tool.name, tool);
	}
	return [...tools.values()];
}
```


同名工具在一次更新里先被删除，再被添加，最终得到新定义。初始请求的 systemPrompt 和 tools 也可由 normalizeContext 折进开头的系统消息，见同文件第 30 行。

## 原书提到的 Pi 与 MCP

原书第 4 章用 Pi 说明如何推迟加载工具定义。固定到本书使用的版本后，还可以看到四种具体选择。

[`coding-agent/src/extensions/mcp/index.ts · L9–19`](https://github.com/earendil-works/pi/blob/b807b284b354aaff3b7a8b618d44007cc74d7a50/packages/coding-agent/src/extensions/mcp/index.ts#L9-L19)

```ts
* connect ends: a codemode script's call to one of its tools waits for it, and `tool_search` and
* the resource tools wait for every server. Tools are registered as `mcp__<server>__<tool>`. By
* default (`"exposure": "codemode"`) the tools are only callable from codemode scripts, which keeps
* MCP tools out of the model's tool declarations: the prompt lists each server as a namespace in
* the `codemode` section (as connecting until its tools are there), or in the `mcp_servers` section
* while codemode cannot list it (it failed, or needs a sign-in), and scripts look up its tools with
* `api()`. The codemode tool is activated for that unless `autoEnableCodemode` is false.
* `"deferred"` declares the tools to the model once the `tool_search` tool loads them, and
* activates `tool_search` instead of codemode. `"exposure": "direct"` declares them to the model
* right away, and `"hidden"` makes them unreachable. `toolExposure` overrides the exposure of
* single tools. Servers with resources are reached through Codex's `list_mcp_resources`,
```


默认的 codemode 让脚本访问工具。deferred 借助 tool_search 按需声明，direct 从一开始就声明，hidden 则不可达。服务器能连接、脚本能调用、模型直接看见，分别是三个问题。

可见性和执行权要分开审查。提示可以引导模型，但宿主仍需按名字查表、校验参数、限制真实可访问的资源。只改提示文本隐藏一个工具，不能提供可靠的执行隔离。

## 工具已经接入，模型为何还看不见

原书在这里提到了 Pi。这个版本的 MCP 扩展区分 codemode、deferred、direct 和 hidden。以 deferred 为例，接入服务之后还要经 tool_search 加载，声明才进入后续请求。可以在下方的原文旁查到具体模式。

[对读原书第 4 章 · 层次化组织与按需加载](https://github.com/bojieli/ai-agent-book/blob/2531d2b58129fb6d625ddcb6f924e068b8fcd076/book/chapter4.md?plain=1#L169)　·　[实验 1 · 读到的版本号](experiments.md#case-1)

## 练习

按顺序回放三条系统消息。第一条添加 read 和 edit，第二条移除 edit，第三条同时删除旧 read 并添加新版 read 和 search。最终有哪些定义？如果再发一条普通 user 消息会怎样？

<details>
<summary>参考解法</summary>

剩下新版 read 和 search。普通 user 不改变工具表。若在自己实现的回放器里颠倒同一条消息的增删顺序，新版 read 会丢失。把这个例子写成小测试即可覆盖该边界。

</details>

### 自测

同一条系统消息中同名工具同时出现在移除和新增列表，回放结果如何？

- A. 保留新定义
- B. 新旧定义都保留
- C. 两个定义都删除

<details>
<summary>查看答案</summary>

**A**　getCurrentTools 先 delete 再 set，同名键最后保留新增的值。

</details>

---

← [3.3　增量和完整消息](section-11.md)　·　[目录](README.md)　·　[4.1　谁来检查工具参数](section-13.md) →
