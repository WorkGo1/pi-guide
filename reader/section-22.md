[目录](README.md)　·　[原书对读](companion.md)　·　[实践记录](experiments.md)　·　[术语表](terms.md)

# 6.2　终端如何刷新

一句话可以分几十次送到终端。假如每次都从头重画，光是重复输出相同的行就要花不少时间。Pi 在申请画面和实际写出画面时，各省去了一部分工作。

## 内容变化时做什么

TUI 的 requestRender 接受可选的 force。普通路径先标记内容已变，再申请一帧。

[`tui/src/tui.ts · L1404–1412`](https://github.com/earendil-works/pi/blob/b807b284b354aaff3b7a8b618d44007cc74d7a50/packages/tui/src/tui.ts#L1404-L1412)

```ts
requestRender(force = false): void {
	if (force) {
		this.resetRenderState();
		this.requestImmediateRender();
		return;
	}
	this.contentChanged = true;
	this.requestFrame();
}
```


强制路径会重置渲染状态并请求立即刷新。普通变化则不必每次从头建立所有信息。把渲染请求和实际输出拆开，才有机会合并相邻变化。

## 去重一批请求

requestFrame 是一段很短却关键的代码。重点在标志位被置为 true 的时机。

[`tui/src/tui.ts · L1429–1433`](https://github.com/earendil-works/pi/blob/b807b284b354aaff3b7a8b618d44007cc74d7a50/packages/tui/src/tui.ts#L1429-L1433)

```ts
private requestFrame(): void {
	if (this.renderRequested) return;
	this.renderRequested = true;
	process.nextTick(() => this.scheduleRender());
}
```


第一次调用先占用一个待处理名额，再用 process.nextTick 安排调度。调度前更多调用发现标志已设置，会直接返回。这里只说明合并调度请求，具体绘制还由时间间隔和渲染状态决定。

## 找到变化的行区间

进入主屏幕实现。比较上一帧和新一帧，扫描范围取两者长度的较大值。

[`tui/src/tui-main-screen.ts · L456–471`](https://github.com/earendil-works/pi/blob/b807b284b354aaff3b7a8b618d44007cc74d7a50/packages/tui/src/tui-main-screen.ts#L456-L471)

```ts
// Find first and last changed lines
let firstChanged = -1;
let lastChanged = -1;
const maxLines = Math.max(newLines.length, this.previousLines.length);
for (let i = 0; i < maxLines; i++) {
	// A missing row differs from every line, also from an empty one, so added and removed rows count as changed.
	const oldLine = i < this.previousLines.length ? this.previousLines[i] : undefined;
	const newLine = i < newLines.length ? newLines[i] : undefined;

	if (oldLine !== newLine) {
		if (firstChanged === -1) {
			firstChanged = i;
		}
		lastChanged = i;
	}
}
```


某一行不存在时用 undefined 表示。这样新增的空行也算变化。firstChanged 只在首次不同处写入，lastChanged 每次不同都会更新。后续逻辑还能为图片、视口和尺寸变化修正重绘范围。

假设一屏有 n 行，扫描差异的最坏比较次数仍与 n 成正比。收益主要来自减少写到终端的数据和不必要的工作。行内容生成、字符串比较、终端控制序列和实际输出都可能产生开销，测量时应分开记录。

## 事件频率与屏幕频率

一个工具一秒送来几百个进度事件，用户只关心最新值。显示层可以合并刷新，任务记录仍应保留终止、取消等关键事件。把两种需求放进同一个去重器里，会丢掉排查故障需要的证据。

[对读原书第 6 章 · 事件处理机制](https://github.com/bojieli/ai-agent-book/blob/2531d2b58129fb6d625ddcb6f924e068b8fcd076/book/chapter6.md?plain=1#L219)　·　[实验 4 · 给修复做回归测试](experiments.md#case-4)

## 练习

旧帧是 ["Pi","读取中",""]，新帧是 ["Pi","完成"]。按代码从下标 0 开始，求 firstChanged 和 lastChanged。若下一帧不再变化呢？

<details>
<summary>参考解法</summary>

第 1 行文字不同，第 2 行从空字符串变为不存在，所以变化区间为下标 1 至 2。下一帧与当前帧相同时，两个初始值都保留为 -1。可顺读第 486 行之后的无变化分支。

</details>

### 自测

为什么扫描长度取新旧行数的最大值？

- A. 确保删除的尾行也被检查
- B. 强制刷新所有行
- C. 使得每帧只需要比较一次

<details>
<summary>查看答案</summary>

**A**　若只遍历新行，旧帧多出来的尾行将无人处理。

</details>

---

← [6.1　技能与扩展](section-21.md)　·　[目录](README.md)　·　[6.3　SDK 与 RPC](section-23.md) →
