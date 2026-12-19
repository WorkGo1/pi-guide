[目录](README.md)　·　[原书对读](companion.md)　·　[实践记录](experiments.md)　·　[术语表](terms.md)

# 5.1　会话树与分支

同一个问题试过两种改法，最后决定从第一种接着做。对话窗口只显示一条路径，另一条路径去哪儿了？会话文件中的父指针保留了分歧出现的位置。

## 每条消息都保存来源

进入 SessionManager.appendMessage。外面的 SessionMessageEntry 是存储记录，里面的 message 是对话内容。它们各有自己的字段。

[`coding-agent/src/core/session-manager.ts · L1247–1257`](https://github.com/earendil-works/pi/blob/b807b284b354aaff3b7a8b618d44007cc74d7a50/packages/coding-agent/src/core/session-manager.ts#L1247-L1257)

```ts
appendMessage(message: Message | CustomMessage | BashExecutionMessage): string {
	const entry: SessionMessageEntry = {
		type: "message",
		id: generateId(this.byId),
		parentId: this.leafId,
		timestamp: new Date().toISOString(),
		message,
	};
	this._appendEntry(entry);
	return entry.id;
}
```


新条目获得唯一 id，parentId 指向追加之前的 leafId。_appendEntry 会更新索引和当前叶节点。记录还可能是模型变更或压缩，所以文件条目数通常与聊天气泡数不同。

## 切换路径只需改指针

在 A、B、C 连成的路径上，想从 B 再试一次。branch 只接收目标条目的 ID。

[`coding-agent/src/core/session-manager.ts · L1629–1634`](https://github.com/earendil-works/pi/blob/b807b284b354aaff3b7a8b618d44007cc74d7a50/packages/coding-agent/src/core/session-manager.ts#L1629-L1634)

```ts
branch(branchFromId: string): void {
	if (!this.byId.has(branchFromId)) {
		throw new Error(`Entry ${branchFromId} not found`);
	}
	this.leafId = branchFromId;
}
```


先检查目标是否存在，然后把 leafId 改成 B。现在追加 D，D 的父节点就是 B。旧 C 仍留在索引中，新的路径变成 A、B、D。这里说的叶节点是当前写入位置，它也能指向已有子节点的条目。

## 怎样得到当前分支

getBranch 从指定起点或默认叶节点开始，逐个查找 parentId 指向的记录。树看着复杂，取一条路径只需一次向上遍历。

[`coding-agent/src/core/session-manager.ts · L1519–1529`](https://github.com/earendil-works/pi/blob/b807b284b354aaff3b7a8b618d44007cc74d7a50/packages/coding-agent/src/core/session-manager.ts#L1519-L1529)

```ts
getBranch(fromId?: string): SessionEntry[] {
	const path: SessionEntry[] = [];
	const startId = fromId ?? this.leafId;
	let current = startId ? this.byId.get(startId) : undefined;
	while (current) {
		path.push(current);
		current = current.parentId ? this.byId.get(current.parentId) : undefined;
	}
	path.reverse();
	return path;
}
```


回溯得到 D、B、A。reverse 还原为对话顺序。若按 ID 查找近似为常数开销，遍历和反转总工作量与路径深度成正比。旁支 C 不会出现在这个数组里。

切换对话分支并不等于回滚外部世界。假设 C 已经通过工具改过磁盘文件，切到 B 只改变当前对话路径。工作区仍然可能保留 C 的修改。做分支实验时应单独管理文件版本和外部状态。

## 两条路径共享了什么

方案甲和方案乙各自保留了一段对话，但可能仍在修改同一份说明文件。交接时记录所依据的版本、目标文件和检查方法。接手者重新核对工作区，才能知道先前的结论是否仍然成立。

[对读原书第 10 章 · 交接时传什么](https://github.com/bojieli/ai-agent-book/blob/2531d2b58129fb6d625ddcb6f924e068b8fcd076/book/chapter10.md?plain=1#L87)　·　[实验 6 · 校样交给下一个人](experiments.md#case-6)

## 练习

在分支实验中依次选择实现甲、读文件、实现乙。观察三个时刻路径长度。再假设给方案甲节点追加一个新解释，它的 parentId 应当是什么？

<details>
<summary>参考解法</summary>

路径长度依次为 4、2、4。先 branch 到方案甲再追加，新解释的 parentId 是方案甲的 ID。实现甲仍是另一个孩子，不会自动进入新解释的历史。

</details>

### 自测

对一个已存在的条目调用 branch，旧分支会怎样？

- A. 立即从文件删除
- B. 自动合并到新分支
- C. 仍可通过 ID 找到

<details>
<summary>查看答案</summary>

**C**　branch 只验证目标并移动当前叶指针。

</details>

---

← [4.4　失败之后能否重试](section-16.md)　·　[目录](README.md)　·　[5.2　从日志重建上下文](section-18.md) →
