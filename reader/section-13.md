[目录](README.md)　·　[原书对读](companion.md)　·　[实践记录](experiments.md)　·　[术语表](terms.md)

# 4.1　谁来检查工具参数

一条 read 请求到达时，文件名可能漏填，参数可能缺半截，工具也可能已经撤下。Pi 在调用工具之前便能回答这三种请求。

## 先验证工具还在不在

工具调用带来的是名字和数据。运行时先检查中止信号，再从当前工具表找到对应对象。

[`agent/src/agent-loop.ts · L725–737`](https://github.com/earendil-works/pi/blob/b807b284b354aaff3b7a8b618d44007cc74d7a50/packages/agent/src/agent-loop.ts#L725-L737)

```ts
const tool = tools.find((t) => t.name === toolCall.name);
if (!tool) {
	return {
		kind: "immediate",
		result: createErrorToolResult(config.missingToolError?.(toolCall) ?? `Tool ${toolCall.name} not found`),
		isError: true,
	};
}

try {
	const preparedToolCall = prepareToolCallArguments(tool, toolCall);
	const validatedArgs = validateToolArguments(tool, preparedToolCall);
	if (config.beforeToolCall) {
```


查不到工具就立刻构造一个错误结果。查到后可以经过 prepareArguments 做输入兼容，再进入 validateToolArguments。这里的 immediate 表示结果已确定，调用方没有必要再执行工具。

## 为什么要先复制参数

进入 ai 包检查验证器。模型协议层有时已经标记了参数解析错误，校验器应当尊重这个标记。

[`ai/src/utils/validation.ts · L54–64`](https://github.com/earendil-works/pi/blob/b807b284b354aaff3b7a8b618d44007cc74d7a50/packages/ai/src/utils/validation.ts#L54-L64)

```ts
export function validateToolArguments(tool: Tool, toolCall: ToolCall): any {
	if (toolCall.argumentsError) {
		throw new Error(`Invalid arguments for tool "${toolCall.name}": ${toolCall.argumentsError}`);
	}
	// A copy, so tools that modify their arguments never modify the tool call in the transcript.
	const result = getValidator(tool.parameters).parse(structuredClone(toolCall.arguments));
	if (result.ok) {
		return result.value;
	}

	const errors = result.errors.map((error) => `  - ${formatValidationPath(error.path)}: ${error.message}`).join("\n");
```


structuredClone 复制输入，避免后面的处理改写历史中的原始参数。若校验器成功，交给下游的是解析后的 value。失败路径还会整理错误字段，便于定位不符合约束的参数。

## 把校验和策略分开

参数形状合法，只能说明它能被工具理解。宿主仍可通过 beforeToolCall 决定这一次是否允许执行。

[`agent/src/agent-loop.ts · L747–771`](https://github.com/earendil-works/pi/blob/b807b284b354aaff3b7a8b618d44007cc74d7a50/packages/agent/src/agent-loop.ts#L747-L771)

```ts
	if (signal?.aborted) {
		return {
			kind: "immediate",
			result: createErrorToolResult("Operation aborted"),
			isError: true,
		};
	}
	if (beforeResult?.block) {
		const result = createErrorToolResult(beforeResult.reason || "Tool execution was blocked");
		if (beforeResult.terminate === true) {
			result.terminate = true;
		}
		return {
			kind: "immediate",
			result,
			isError: true,
		};
	}
}
return {
	kind: "prepared",
	toolCall,
	tool,
	args: validatedArgs,
};
```


异步钩子返回后再次检查中止。被拦截时，工具不会执行，原因可以成为错误结果。放行则把 validatedArgs 装进 prepared。钩子如果修改了参数对象，当前路径不会自动进行第二次相同校验。

假如一个写入工具要求 path 为字符串，合法字符串仍可能指向不该修改的地方。Schema 负责数据格式，访问范围应由执行环境和工具实现限制。扩展钩子也属于可信代码，需要审查它会改动哪些参数。

## 合理的参数也可能越界

在版本更新例子里，文件名是字符串。README.md 和 package.json 都符合这个要求，但用户只让改前者。参数检查能确定调用格式，哪份文件允许改还要由工具或策略决定。

[对读原书第 4 章 · 工具描述与参数](https://github.com/bojieli/ai-agent-book/blob/2531d2b58129fb6d625ddcb6f924e068b8fcd076/book/chapter4.md?plain=1#L84)　·　[实验 2 · 一次越界的写入](experiments.md#case-2)

## 练习

拟定三条测试。工具不存在、参数被标记为解析错误、调用前钩子主动拦截。为每一条写出 execute 和 beforeToolCall 各应该运行几次。

<details>
<summary>参考解法</summary>

前两条都不进入 beforeToolCall，execute 也为零次。第三条钩子执行一次，execute 为零次。所有路径都应给出可以关联原调用 ID 的错误结果。可以对照测试文件第 2290 行起的 runToolCall 用例。

</details>

### 自测

为什么验证器使用 structuredClone？

- A. 降低输入的 token 数
- B. 防止处理参数时改写历史里的原始调用
- C. 让校验总是通过

<details>
<summary>查看答案</summary>

**B**　复制隔开了原始输入与后续可能发生的转换或修改。

</details>

---

← [3.4　系统提示与工具声明](section-12.md)　·　[目录](README.md)　·　[4.2　read 怎样返回一页](section-14.md) →
