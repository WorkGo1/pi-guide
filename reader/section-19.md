[目录](README.md)　·　[原书对读](companion.md)　·　[实践记录](experiments.md)　·　[术语表](terms.md)

# 5.3　压缩从哪里切开

早先的决定值得留下，刚才的报错又最好逐字保留。当历史快占满模型的窗口时，这两类材料分别去了哪里？从一次压缩的触发条件开始，沿着条目编号可以找到摘要和原文的接缝。

## 先算触发阈值

contextWindow 是窗口容量，reserveTokens 是预留空间。先只关注 shouldCompact 的返回值。

[`coding-agent/src/core/compaction/compaction.ts · L267–270`](https://github.com/earendil-works/pi/blob/b807b284b354aaff3b7a8b618d44007cc74d7a50/packages/coding-agent/src/core/compaction/compaction.ts#L267-L270)

```ts
export function shouldCompact(contextTokens: number, contextWindow: number, settings: CompactionSettings): boolean {
	if (!settings.enabled) return false;
	return contextTokens > contextWindow - settings.reserveTokens;
}
```


设窗口 8000，预留 2000，触发边界是 6000。等于 6000 仍返回 false，到 6001 才返回 true。关闭 enabled 后，无论占用多少，这个判断都为假。它只表示应该尝试压缩，尚未生成任何摘要。

## 选择能解释得通的切分点

真正准备压缩时使用 findProjectedCutPoint。先收集候选位置，再从靠近尾部的方向累加预算。独立的 findCutPoint 也有相似逻辑，调试当前路径时应看调用方。

[`coding-agent/src/core/compaction/compaction.ts · L797–818`](https://github.com/earendil-works/pi/blob/b807b284b354aaff3b7a8b618d44007cc74d7a50/packages/coding-agent/src/core/compaction/compaction.ts#L797-L818)

```ts
const cutPoints: number[] = [];
for (let i = startIndex; i < endIndex; i++) {
	const entry = entries[i];
	if (entry.sourceEntry.type !== "compaction" && entry.messages.some(isCutPointMessage)) cutPoints.push(i);
}
if (cutPoints.length === 0) {
	return { firstKeptEntryIndex: startIndex, turnStartIndex: -1, isSplitTurn: false };
}

let accumulatedTokens = 0;
let exceededBudget = false;
let cutIndex = cutPoints[0];
for (let i = endIndex - 1; i >= startIndex; i--) {
	const messageTokens = entries[i].messages.reduce((sum, message) => sum + estimateTokens(message), 0);
	if (messageTokens === 0) continue;
	accumulatedTokens += messageTokens;
	if (accumulatedTokens >= keepRecentTokens) {
		exceededBudget = true;
		cutIndex = cutPoints.find((candidate) => candidate >= i) ?? cutPoints[cutPoints.length - 1];
		break;
	}
}
```


最近要留下多少内容由 keepRecentTokens 影响。它与 reserveTokens 用途不同。只按字符位置裁切会破坏消息边界，甚至留下失去工具调用的结果。选择有效条目也意味着实际保留量只是近似值。

## 一次请求被从中间切开

prepareCompaction 从选择结果中取出第一条要保留的源记录 ID。如果切分点落在一轮内部，前半轮需要单独处理。

[`coding-agent/src/core/compaction/compaction.ts · L886–903`](https://github.com/earendil-works/pi/blob/b807b284b354aaff3b7a8b618d44007cc74d7a50/packages/coding-agent/src/core/compaction/compaction.ts#L886-L903)

```ts
const tokensBefore = estimateProjectedContextTokens(projection, pathEntries).tokens;
const cutPoint = findProjectedCutPoint(projectedEntries, boundaryStart, boundaryEnd, settings.keepRecentTokens);

const firstKeptEntry = projectedEntries[cutPoint.firstKeptEntryIndex]?.sourceEntry;
if (!firstKeptEntry?.id) return undefined;
const firstKeptEntryId = firstKeptEntry.id;
const historyEnd = cutPoint.isSplitTurn ? cutPoint.turnStartIndex : cutPoint.firstKeptEntryIndex;

const messagesToSummarize = projectedEntries
	.slice(boundaryStart, historyEnd)
	.flatMap(getMessagesFromProjectedEntryForCompaction);
const turnPrefixMessages = cutPoint.isSplitTurn
	? projectedEntries
			.slice(cutPoint.turnStartIndex, cutPoint.firstKeptEntryIndex)
			.flatMap(getMessagesFromProjectedEntryForCompaction)
	: [];

if (messagesToSummarize.length === 0 && turnPrefixMessages.length === 0) return undefined;
```


messagesToSummarize 收集完整历史段，turnPrefixMessages 单独保存被切开那轮的前缀。两者都为空时就放弃本次压缩。这个细节解释了为什么阈值满足也不一定产生新摘要。

## 压缩后的回放

回到会话管理器。读取上下文时把当前压缩条目放到前面，再按 firstKeptEntryId 接回保留范围。

[`coding-agent/src/core/session-manager.ts · L499–513`](https://github.com/earendil-works/pi/blob/b807b284b354aaff3b7a8b618d44007cc74d7a50/packages/coding-agent/src/core/session-manager.ts#L499-L513)

```ts
const contextEntries: SessionEntry[] = [compaction];
let foundFirstKept = false;
for (let i = 0; i < compactionIdx; i++) {
	const entry = path[i];
	if (entry.id === compaction.firstKeptEntryId) {
		foundFirstKept = true;
	}
	if (foundFirstKept && !(entry.type === "message" && entry.message.role === "system")) {
		contextEntries.push(entry);
	}
}
for (let i = compactionIdx + 1; i < path.length; i++) {
	contextEntries.push(path[i]);
}
return contextEntries;
```


旧范围中的系统消息有专门处理，当前压缩后的新条目继续追加。历史文件中的旧内容仍可保留。压缩改变未来请求看到什么，也会引入摘要可能遗漏细节的风险。

评估摘要质量时，别只看节省的 tokens。准备一组带关键约束、文件位置、未解决问题和失败尝试的长会话。压缩前后分别询问下一步该做什么，对比关键事实是否保留、是否重复已失败的操作。

## 衡量压缩用哪一个数

把同一段材料从一万字压成一千字，随后在十二轮里反复发送。摘要长度、单次窗口占用、累计输入量是三个量。判断是否越窗只看当前请求，比较总成本还得把每轮用量加起来。

[对读原书第 2 章 · 实验 2-10 · 上下文压缩策略对比](https://github.com/bojieli/ai-agent-book/blob/2531d2b58129fb6d625ddcb6f924e068b8fcd076/book/chapter2.md?plain=1#L1044)　·　[实验 1 · 读到的版本号](experiments.md#case-1)

## 练习

在实验里把窗口设定保持在 8000，预留改成 1500。先点击临界值，再点击超出 1 token，然后关闭自动压缩。预测三次返回值。若只想保留更多近期内容，优先调整哪个字段？

<details>
<summary>参考解法</summary>

此时临界值 6500，三次返回依次为 false、true、false。保留近期内容应看 keepRecentTokens。调大预留空间会让触发边界提前，两者不能当成同一个旋钮。

</details>

### 自测

窗口 8000、预留 2000、启用压缩、已用恰好 6000，判断结果是什么？

- A. 立即压缩
- B. 返回 false
- C. 必然清空全部消息

<details>
<summary>查看答案</summary>

**B**　这里使用严格大于。等于边界时返回 false。

</details>

---

← [5.2　从日志重建上下文](section-18.md)　·　[目录](README.md)　·　[5.4　写入失败与恢复](section-20.md) →
