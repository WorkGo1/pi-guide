[目录](README.md)　·　[原书对读](companion.md)　·　[实践记录](experiments.md)　·　[术语表](terms.md)

# 5.2　从日志重建上下文

在第一次回答生成之前关闭终端，再打开会话，刚才的问题还在吗？一次会话里有三种值得分开数的东西。磁盘上的记录、当前分支的条目、下一次送给模型的消息，数量往往不同。

## 保存时按角色分流

先从 AgentSession 的事件处理处读。这里把普通消息交给 appendMessage，前面的分支另行保存自定义消息。

[`coding-agent/src/core/agent-session.ts · L1278–1288`](https://github.com/earendil-works/pi/blob/b807b284b354aaff3b7a8b618d44007cc74d7a50/packages/coding-agent/src/core/agent-session.ts#L1278-L1288)

```ts
} else if (
	event.message.role === "system" ||
	event.message.role === "user" ||
	event.message.role === "assistant" ||
	event.message.role === "toolResult"
) {
	// Regular LLM message - persist as SessionMessageEntry
	entryId = this.sessionManager.appendMessage(event.message);
}
if (entryId) this._entryIdsByMessage.set(event.message, entryId);
// Other message types (bashExecution, compactionSummary, branchSummary) are persisted elsewhere
```


记录成功后保留消息和条目 ID 的对应关系。像分支摘要这样的专用记录会通过其他路径写入。假如你只订阅文本增量然后保存，就会丢掉工具结果、模型变化与会话结构。

## 什么时候创建文件

_persist 会检查是否启用持久化以及是否有目标文件。这里写入的 JSONL 可以按行理解，每一行是一个独立 JSON 对象。

[`coding-agent/src/core/session-manager.ts · L1202–1219`](https://github.com/earendil-works/pi/blob/b807b284b354aaff3b7a8b618d44007cc74d7a50/packages/coding-agent/src/core/session-manager.ts#L1202-L1219)

```ts
_persist(entry: SessionEntry): void {
	if (!this.persist || !this.sessionFile) return;

	if (!this.flushed) {
		if (!this._hasConversation()) return;
		mkdirSync(dirname(this.sessionFile), { recursive: true });
		const fd = openSync(this.sessionFile, "wx");
		try {
			for (const e of this.fileEntries) {
				writeFileSync(fd, `${JSON.stringify(e)}\n`);
			}
		} finally {
			closeSync(fd);
		}
		this.flushed = true;
	} else {
		appendFileSync(this.sessionFile, `${JSON.stringify(entry)}\n`);
	}
```


首次写入前，_hasConversation 要找到 user 或 assistant 消息，光有配置会留在内存。首次落盘会把之前积累的记录一起写入，后续只追加新条目。这样还没等到第一次助手回复，用户的问题就有机会被保存。

## 构建可见的消息序列

buildSessionProjection 先确定路径和当前设置，再收集受压缩影响的条目。接着按 targetId 索引上下文编辑。

[`coding-agent/src/core/session-manager.ts · L551–568`](https://github.com/earendil-works/pi/blob/b807b284b354aaff3b7a8b618d44007cc74d7a50/packages/coding-agent/src/core/session-manager.ts#L551-L568)

```ts
const path = buildSessionPath(entries, leafId, byId);
const { thinkingLevel, model } = getSessionContextSettings(path);
const contextEntries = buildContextEntries(entries, leafId, byId);
const edits = new Map<string, ContextEditEntry>();
for (const entry of contextEntries) {
	if (entry.type === "context_edit") edits.set(entry.targetId, entry);
}
const projectedEntries = contextEntries.map(
	(sourceEntry, index): ProjectedSessionEntry => ({
		sourceEntry,
		// buildContextEntries() may retain an older compaction entry because its
		// raw ID lies inside the newest retained range. Only the newest compaction
		// at index zero contributes a checkpoint and summary.
		messages:
			sourceEntry.type === "compaction" && index > 0
				? []
				: projectContextEntry(sourceEntry, edits.get(sourceEntry.id)),
	}),
```


同一目标多次编辑时，后一次 set 覆盖之前的值。每个条目既保留 sourceEntry，又产出零条或多条 messages。旧压缩条目可能仍在范围内，但只有最前面的当前压缩条目贡献摘要。最后 flatMap 拼出消息序列。

保存原始记录和给模型看的内容是两种职责。projectContextEntry 看到 replacement 为 null 时会返回空数组，原始条目仍在历史里。隐藏某条消息并不代表存储中的原文已删除。处理隐私数据时要同时检查日志与请求。

## 能恢复会话，能记住用户吗

SessionManager 可以重建某个分支。另起会话仍要记住用户偏好的版本格式，还需要独立的写入条件、作用范围、检索和更新机制。直接把所有旧消息拼起来，会把临时偏好带进无关任务。

[对读原书第 3 章 · 记忆的层次结构](https://github.com/bojieli/ai-agent-book/blob/2531d2b58129fb6d625ddcb6f924e068b8fcd076/book/chapter3.md?plain=1#L82)　·　[实验 5 · 图书馆的借阅规则](experiments.md#case-5)

## 练习

在 session-manager.ts 找到 _appendEntry 的 catch 分支。假设新增 B 的写入失败，原有叶节点是 A。为什么回滚时既要 pop，又要删除 byId，还要恢复 leafId？

<details>
<summary>参考解法</summary>

数组负责保存记录顺序，Map 负责按 ID 读取，叶指针决定下一条记录的父节点。三个位置必须一致。否则下一次追加可能指向从未写入的 B，恢复时就会断链。这个回滚针对内存状态，不能推断为任意故障下的磁盘原子写入。

</details>

### 自测

会话日志里有 60 个条目，模型必然收到 60 条消息吗？

- A. 不一定，还要选择路径并应用投影规则
- B. 一定，每行 JSON 都是一条对话
- C. 只要没有工具就一定如此

<details>
<summary>查看答案</summary>

**A**　配置、旁支、编辑和压缩都能改变最终可见的消息序列。

</details>

---

← [5.1　会话树与分支](section-17.md)　·　[目录](README.md)　·　[5.3　压缩从哪里切开](section-19.md) →
