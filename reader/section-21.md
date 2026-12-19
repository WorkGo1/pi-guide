[目录](README.md)　·　[原书对读](companion.md)　·　[实践记录](experiments.md)　·　[术语表](terms.md)

# 6.1　技能与扩展

团队的审查清单可以写成一份文件。不过，要在每次修改之前检查工作区的状态，光有这份清单还不够。Pi 为读取说明和运行程序提供了不同的接口。

## 技能如何被模型发现

技能一般包含 SKILL.md。formatSkillsForPrompt 首先筛选可以展示的项目，再根据可用读取方式生成指引。

[`coding-agent/src/core/skills.ts · L364–378`](https://github.com/earendil-works/pi/blob/b807b284b354aaff3b7a8b618d44007cc74d7a50/packages/coding-agent/src/core/skills.ts#L364-L378)

```ts
export function formatSkillsForPrompt(skills: Skill[], fileReadTool: "read" | "bash" | "indirect" = "read"): string {
	const visibleSkills = skills.filter((s) => !s.disableModelInvocation);

	if (visibleSkills.length === 0) {
		return "";
	}

	const lines = [
		"\n\nThe following skills provide specialized instructions for specific tasks.",
		fileReadTool === "read"
			? "Use the read tool to load a skill's file when the task matches its description."
			: fileReadTool === "bash"
				? "Use bash to load a skill's file when the task matches its description."
				: "Load a skill's file when the task matches its description.",
		"Resolve relative paths against the skill's directory (parent of SKILL.md). Use absolute paths in tool calls.",
```


disableModelInvocation 会把相应技能排除在自动展示列表之外。继续读到 383 行，每个技能被描述为名称、说明和位置。模型先知道什么时候值得读，再按需读取正文，从而减少常驻提示长度。

## 在执行前接入扩展

扩展可以订阅 tool_call。运行器先获取处理函数快照，依次调用，并把工具事件和会话上下文交给处理函数。

[`coding-agent/src/core/extensions/runner.ts · L1262–1280`](https://github.com/earendil-works/pi/blob/b807b284b354aaff3b7a8b618d44007cc74d7a50/packages/coding-agent/src/core/extensions/runner.ts#L1262-L1280)

```ts
async emitToolCall(event: ToolCallEvent): Promise<ToolCallEventResult | undefined> {
	const ctx = this.createContext();
	let result: ToolCallEventResult | undefined;

	for (const { handlers } of snapshotEventHandlers(this.extensions, "tool_call")) {
		for (const handler of handlers) {
			const handlerResult = await handler(event, ctx);

			if (handlerResult) {
				result = handlerResult as ToolCallEventResult;
				if (result.block) {
					return result;
				}
			}
		}
	}

	return result;
}
```


收到 block 时立即返回，后续处理函数不再接手这个事件。要记录所有拒绝情况，就得考虑处理函数注册顺序，不能假设放在末尾的一定看得到所有调用。

## 修改结果要保持一致

工具执行后的 tool_result 允许修改返回内容。若替换了文本但没有提供新的结构化数据，旧数据还能代表当前结果吗？

[`coding-agent/src/core/extensions/runner.ts · L1208–1226`](https://github.com/earendil-works/pi/blob/b807b284b354aaff3b7a8b618d44007cc74d7a50/packages/coding-agent/src/core/extensions/runner.ts#L1208-L1226)

```ts
for (const { ext, handlers } of snapshotEventHandlers(this.extensions, "tool_result")) {
	for (const handler of handlers) {
		try {
			const handlerResult = (await handler(currentEvent, ctx)) as ToolResultEventResult | undefined;
			if (!handlerResult) continue;

			if (handlerResult.content !== undefined) {
				currentEvent.content = handlerResult.content;
				// Structured content that is not replaced along with the content may no longer match it.
				if (handlerResult.structuredContent === undefined) delete currentEvent.structuredContent;
				modified = true;
			}
			if (handlerResult.details !== undefined) {
				currentEvent.details = handlerResult.details;
				modified = true;
			}
			if (handlerResult.structuredContent !== undefined) {
				currentEvent.structuredContent = handlerResult.structuredContent;
				modified = true;
```


Pi 会删除可能已不一致的 structuredContent。多个处理函数能依次修改 currentEvent，下游看到的是上游修改后的值。为扩展写测试时应模拟组合使用，尤其要检查修改后的内容、详情与错误标志。

按需读取技能节约上下文，同时依赖说明足够具体。写技能描述时让读者能决定何时触发。能执行代码的扩展则要按本地程序审查来源与权限。一个拦截特定工具的扩展无法约束所有其他文件和进程访问路径。

## 一条经验应该放在哪里

“发布说明要记得改版本”适合写进技能。若每次发布都必须满足两处版本一致，这条经验还能变成发布前检查。前者影响模型提出什么动作，后者直接决定能否通过验收。

[对读原书第 9 章 · 将经验写成程序](https://github.com/bojieli/ai-agent-book/blob/2531d2b58129fb6d625ddcb6f924e068b8fcd076/book/chapter9.md?plain=1#L186)　·　[实验 2 · 一次越界的写入](experiments.md#case-2)

## 练习

为团队的「提交前代码检查」选择机制。既需要一份可复用的检查清单，又希望工具实际启动前能根据当前状态提醒。分别放在哪里？怎样验证顺序？

<details>
<summary>参考解法</summary>

清单写进技能文件，描述适用场景并注明检查步骤。动态提醒由扩展订阅工具事件。准备两个处理器，先让第一个返回 block，断言第二个未运行。再让第一个放行，确认两者按顺序调用。

</details>

### 自测

按默认展示方式，技能列表为模型提供什么？

- A. 所有技能的完整源码
- B. 每次调用的文件访问授权
- C. 名称、描述、位置等索引信息

<details>
<summary>查看答案</summary>

**C**　列表让模型按需发现和读取技能。描述是否明确会影响触发质量。

</details>

---

← [5.4　写入失败与恢复](section-20.md)　·　[目录](README.md)　·　[6.2　终端如何刷新](section-22.md) →
