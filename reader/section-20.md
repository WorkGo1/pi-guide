[目录](README.md)　·　[原书对读](companion.md)　·　[实践记录](experiments.md)　·　[术语表](terms.md)

# 5.4　写入失败与恢复

程序正在保存消息，磁盘写入失败。下一条消息还能认它做父节点吗？CLI 和 durable 包各有一段处理提交失败的代码，适合并排阅读。它们属于两条独立的调用路径。

## CLI 如何恢复内存一致性

上节看到文件写入的正常路径。现在把断点放在 _appendEntry。注意先修改了哪些状态，失败时又逆向恢复了哪些。

[`coding-agent/src/core/session-manager.ts · L1222–1239`](https://github.com/earendil-works/pi/blob/b807b284b354aaff3b7a8b618d44007cc74d7a50/packages/coding-agent/src/core/session-manager.ts#L1222-L1239)

```ts
private _appendEntry(entry: SessionEntry): void {
	const previousLeafId = this.leafId;
	this.fileEntries.push(entry);
	this.byId.set(entry.id, entry);
	this.leafId = entry.id;
	try {
		this._persist(entry);
	} catch (error) {
		// Keep memory in line with the file: an entry that was not written must not become the
		// parent of later entries, or the file would hold entries pointing to a missing parent.
		this.fileEntries.pop();
		// A later append at the same length would otherwise look covered by the cached session name.
		this.sessionNameCache = undefined;
		this.byId.delete(entry.id);
		this.leafId = previousLeafId;
		throw error;
	}
}
```


在尝试写入前，记录已经进入数组、索引和当前叶指针。失败时逐项撤回并把异常重新抛给调用者。更高层仍需要决定如何提示、重试或停止。

## 对照 durable 的提交接口

换到 durable/src/session/session.ts。这里选取包装存储调用的 commit 方法。它接收一系列写入批次，以及一个用于确认批次序号的回调。

[`durable/src/session/session.ts · L1961–1975`](https://github.com/earendil-works/pi/blob/b807b284b354aaff3b7a8b618d44007cc74d7a50/packages/durable/src/session/session.ts#L1961-L1975)

```ts
async commit(
	batches: readonly (readonly StorageWrite[])[],
	receive: (index: number, seq: Seq) => void,
	context: Context,
): Promise<CommitResult> {
	this.#assertHealthy();
	if (this.#closing) throw new Error("Session is closed");
	const call = (async () => this.#storage.commit(batches, receive, context))();
	this.#underway.add(call);
	try {
		return await call;
	} finally {
		this.#underway.delete(call);
	}
}
```


提交前检查健康与关闭状态。进行中的 Promise 被加入集合，结束时无论成功失败都移除。跟踪正在发生的操作，有助于在关闭期间等待它们完成。

## 批量提交可能只成功一部分

继续进入内存存储实现。它逐批准备并应用写入。观察某次 prepareCommit 失败时，先前成功的批次会怎样。

[`durable/src/storage/memory.ts · L279–295`](https://github.com/earendil-works/pi/blob/b807b284b354aaff3b7a8b618d44007cc74d7a50/packages/durable/src/storage/memory.ts#L279-L295)

```ts
	for (const writes of batches) {
		let prepared: PreparedMemoryCommit;
		try {
			prepared = this.prepareCommit(writes);
		} catch (error) {
			refused = { error };
			break;
		}
		seqs.push(prepared.apply());
	}
} finally {
	// Also when a batch's apply throws: the batches applied before it are stored, and their receipts stand.
	for (const [index, seq] of seqs.entries()) receive(index, seq);
}
return refused === undefined
	? { kind: "stored", stored: seqs.length }
	: { kind: "refused", stored: seqs.length, refused: refused.error };
```


遇到拒绝时退出循环。finally 仍按顺序报告已成功的 seq，返回值也带上 stored 数量。调用方可以分辨已应用的前缀。这里用内存后端展示协议，本身无法跨进程重启保存数据。

存储确认与外部副作用仍是两件事。写完文件以后进程突然退出，可能还没来得及记录结果。重启后只有操作意图却没有结果，此时应先核实外部状态。把重放策略设计成每个工具都能解释的契约，比统一重试更稳妥。

## 两份确认记录

交接表里写着“已改版本”，存储回执也表明写入一条任务记录。这两件事仍不能证明 README 真的改了。恢复时要分开核对任务记录和目标文件，并辨认哪些步骤能安全重做。

[对读原书第 10 章 · 验收、取消与恢复](https://github.com/bojieli/ai-agent-book/blob/2531d2b58129fb6d625ddcb6f924e068b8fcd076/book/chapter10.md?plain=1#L460)　·　[实验 3 · 写完以后再验收](experiments.md#case-3)

## 练习

内存后端接收批次 P、Q、R。P 已应用，Q 在准备阶段抛错，R 尚未处理。写出 receive 的调用次数、返回类型和 stored 的值。若 Q 在 apply 阶段抛错，控制流会有何变化？

<details>
<summary>参考解法</summary>

第一种只对 P 调用一次 receive，返回 kind 为 refused 且 stored 为 1。第二种异常不在内层 prepare 的 catch 范围内，外层 finally 仍会交付先前已记录的确认，但方法会以异常结束。不能把异常等同于零写入。

</details>

### 自测

面对一次结果未知的外部写入，优先做什么？

- A. 永远立即重试
- B. 把会话切换到父节点
- C. 先核实是否写入，再决定恢复动作

<details>
<summary>查看答案</summary>

**C**　缺失结果也可能是确认丢失。重复操作前需要检查状态或确保操作可重复。

</details>

---

← [5.3　压缩从哪里切开](section-19.md)　·　[目录](README.md)　·　[6.1　技能与扩展](section-21.md) →
