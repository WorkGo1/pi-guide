[目录](README.md)　·　[原书对读](companion.md)　·　[实践记录](experiments.md)　·　[术语表](terms.md)

# 4.2　read 怎样返回一页

一本五十行的说明文件，用户只要第十一行到第三十行。read 需要同时处理两种编号，还得在输出末尾说明下一次从哪里接着读。

## 把环境操作抽出来

从 createReadToolDefinition 往下读，内部通过 ops 对象做文件访问。重点看当前工作目录和访问检查来自哪里。

[`coding-agent/src/core/tools/read.ts · L270–282`](https://github.com/earendil-works/pi/blob/b807b284b354aaff3b7a8b618d44007cc74d7a50/packages/coding-agent/src/core/tools/read.ts#L270-L282)

```ts
// Find the file and check it exists and is readable.
const lookup = await findFile(
	readCandidates(path, ctx?.cwd || cwd),
	(candidate) => ops.access(candidate),
	options?.operations ? "custom" : "local",
	signal,
);
if (aborted) return;
if (lookup.kind === "failed") throw lookup.error;
const absolutePath = lookup.candidate.absolutePath;
const mimeType = ops.detectImageMimeType ? await ops.detectImageMimeType(absolutePath) : undefined;
let content: (TextContent | ImageContent)[];
let details: ReadToolDetails | undefined;
```


候选路径依据上下文工作目录或默认 cwd 生成。findFile 负责挑选能访问的文件。失败会抛出错误，成功就拿到绝对路径。随后根据 MIME 类型决定走图片还是文本逻辑。用假的 ops 可以测试边界而不必依赖真实磁盘。

## 人类行号与数组下标

用户说「从第 11 行读」，内部要从下标 10 开始。代码同时保留显示用的行号。

[`coding-agent/src/core/tools/read.ts · L307–322`](https://github.com/earendil-works/pi/blob/b807b284b354aaff3b7a8b618d44007cc74d7a50/packages/coding-agent/src/core/tools/read.ts#L307-L322)

```ts
// Read text content. Convert offset from 1-indexed input to 0-indexed line access.
const startLine = offset ? Math.max(0, offset - 1) : 0;
const startLineDisplay = startLine + 1;
const { totalFileLines, truncation, firstLineBytes } =
	ops.createReadStream && isStreamableRange(offset, limit)
		? await selectLinesFromStream(
				ops.createReadStream(absolutePath, { signal }),
				startLine,
				limit,
				signal,
			)
		: selectLinesFromBuffer(await ops.readFile(absolutePath), startLine, limit);
if (aborted) return;
// Check if offset is out of bounds.
if (startLine >= totalFileLines) {
	throw new Error(`Offset ${offset} is beyond end of file (${totalFileLines} lines total)`);
```


具备流式读取能力且范围合适时走 selectLinesFromStream，否则读取缓冲区再选行。offset 越界会明确报错。可以跳到第 125 行检查可流式处理的具体条件。

## 下次从哪里继续

输出可能因为字节数或行数被截断。注意 endLineDisplay 是已经展示的最后一行。

[`coding-agent/src/core/tools/read.ts · L333–348`](https://github.com/earendil-works/pi/blob/b807b284b354aaff3b7a8b618d44007cc74d7a50/packages/coding-agent/src/core/tools/read.ts#L333-L348)

```ts
} else if (truncation.truncated) {
	// Truncation occurred. Build an actionable continuation notice.
	const endLineDisplay = startLineDisplay + truncation.outputLines - 1;
	const nextOffset = endLineDisplay + 1;
	outputText = truncation.content;
	if (truncation.truncatedBy === "lines") {
		outputText += `\n\n[Showing lines ${startLineDisplay}-${endLineDisplay} of ${totalFileLines}. Use offset=${nextOffset} to continue.]`;
	} else {
		outputText += `\n\n[Showing lines ${startLineDisplay}-${endLineDisplay} of ${totalFileLines} (${formatSize(DEFAULT_MAX_BYTES)} limit). Use offset=${nextOffset} to continue.]`;
	}
	details = { truncation };
} else if (userLimitedLines !== undefined && startLine + userLimitedLines < totalFileLines) {
	// User-specified limit stopped early, but the file still has more content.
	const remaining = totalFileLines - (startLine + userLimitedLines);
	const nextOffset = startLine + userLimitedLines + 1;
	outputText = `${truncation.content}\n\n[${remaining} more lines in file. Use offset=${nextOffset} to continue.]`;
```


若显示 11 到 30 行，下一次 offset 就是 31。调用者指定 limit 提前停下时，也会报告还剩多少行。如果单独一行就超出上限，上面的独立分支会给出另一种诊断。

工具输出也是下一次模型请求的输入。直接发送整个大文件会消耗上下文，返回没有后续指引的截断片段又会诱发重复读取。这里把本次有效范围和下一次输入一起设计，减少了模型需要猜测的内容。

## 一次读取要带回多少

如果目标只是核对版本，几十行构建日志可能恰好挤掉目标字段。返回首尾行号与下一页位置，让调用方知道还缺哪一段，比笼统地说“结果太长”更容易接着找。

[对读原书第 4 章 · 感知工具](https://github.com/bojieli/ai-agent-book/blob/2531d2b58129fb6d625ddcb6f924e068b8fcd076/book/chapter4.md?plain=1#L253)　·　[实验 1 · 读到的版本号](experiments.md#case-1)

## 练习

假设一个文件有 50 行，设置 offset=11、limit=20，未触发字节上限。计算 startLine、最终显示行号、剩余行数及下一次 offset。若 offset 改成 51 呢？

<details>
<summary>参考解法</summary>

内部下标从 10 开始，显示第 11 至 30 行，还剩 20 行，续读 offset=31。若 offset=51，则下标等于总行数，命中越界判断。可尝试分别为流式和缓冲区路径写同一组输入输出断言。

</details>

### 自测

已成功显示第 6 到 12 行，续读参数应该是多少？

- A. 12
- B. 7
- C. 13

<details>
<summary>查看答案</summary>

**C**　显示行号从 1 开始，下一次应传最后一行的编号加一。

</details>

---

← [4.1　谁来检查工具参数](section-13.md)　·　[目录](README.md)　·　[4.3　工具的两种顺序](section-15.md) →
