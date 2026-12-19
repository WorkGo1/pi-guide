# 搭建一个 Harness

[目录](README.md)　·　[原书对读](companion.md)　·　[实践记录](experiments.md)　·　[术语表](terms.md)

当前版本必须与发布清单相同，旧版本的升级说明必须保留，清单本身不能改动。有了这三条要求，即使还没有接入模型，也能先写一条验收测试。

## 模型、程序与环境

模型根据当前输入选择行动。Harness 组织模型能看到的消息，决定哪些调用可以执行，再把观测带回下一轮。文件留在环境里，任务完成与否可以通过独立读取文件来验证。

原书[第 1 章](https://github.com/bojieli/ai-agent-book/blob/2531d2b58129fb6d625ddcb6f924e068b8fcd076/book/chapter1.md?plain=1#L322)归纳了五项职责。下表列出它们在 Pi 循环里的接入点。具体的读写权限和验收规则由应用提供。

| 职责 | 本例要解决的问题 | 源码 |
|---|---|---|
| 上下文管理 | 第二轮能否看到清单里的版本？ | [L397–406](https://github.com/earendil-works/pi/blob/b807b284b354aaff3b7a8b618d44007cc74d7a50/packages/agent/src/agent-loop.ts#L397-L406) |
| 工具接口 | 谁在宿主里执行读写？ | [L834–843](https://github.com/earendil-works/pi/blob/b807b284b354aaff3b7a8b618d44007cc74d7a50/packages/agent/src/agent-loop.ts#L834-L843) |
| 约束 | 能否在写入前拒绝错误路径？ | [L734–764](https://github.com/earendil-works/pi/blob/b807b284b354aaff3b7a8b618d44007cc74d7a50/packages/agent/src/agent-loop.ts#L734-L764) |
| 验证 | 助手说已完成，何时可以独立读回文件？ | [L289–301](https://github.com/earendil-works/pi/blob/b807b284b354aaff3b7a8b618d44007cc74d7a50/packages/agent/src/agent-loop.ts#L289-L301) |
| 纠正 | 检查失败后，怎样安排下一轮？ | [L303–323](https://github.com/earendil-works/pi/blob/b807b284b354aaff3b7a8b618d44007cc74d7a50/packages/agent/src/agent-loop.ts#L303-L323) |

## 从内到外的实现顺序

- [3.2　接入另一种模型](section-10.md)　适配模型，先让脚本返回一段文本。

- [2.2　循环何时结束](section-06.md)　接通循环，观察工具结果触发的下一轮请求。

- [4.1　谁来检查工具参数](section-13.md)　限制可写路径，统计真正运行的写入次数。

- [4.4　失败之后能否重试](section-16.md)　独立验收，把实际值和预期值送回下一轮。

- [5.2　从日志重建上下文](section-18.md)　恢复会话后重新核对外部文件。

- [6.4　给循环写一个测试](section-24.md)　用多份输入回归测试，查出漏改与误改。

## 四步最小实现

下面是完整的教学程序。前两步只提出和执行动作，第三步验收，第四步送回诊断。保存为 harness.mjs 后运行 node harness.mjs 4。将 4 改成 2，比较两次助手的答复和写入的结果。


```js
// 最小教学实现。node harness.mjs 1 或 2、3、4
const initial = '当前版本 1.4.0\n从 1.4.0 升级时请先备份。'
const target = '1.4.1'

// 第一段。用固定的决策函数代替远程模型。
function decide(messages) {
  const last = messages.at(-1)
  if (last.role === 'user') return {tool:'read'}
  if (last.role === 'feedback') {
    const lines = last.actual.split('\n')
    lines[1] = last.expectedLine
    return {tool:'write', text:lines.join('\n')}
  }
  if (last.name === 'read') {
    // 故意犯一次错误，观察谁能发现它。
    return {tool:'write', text:last.value.replaceAll('1.4.0', target)}
  }
  return {answer:'已完成'}
}

// 第二段。操作的范围仅限内存中的一份说明文件。
function environment() {
  let text = initial
  return {
    read: () => text,
    write: value => {
      if (typeof value !== 'string') throw Error('缺少正文')
      text = value
      return '已写入'
    }
  }
}

// 第三段。只检查这个两行样例的规则。
function verify(actual) {
  const expectedLine = initial.split('\n')[1]
  const expected = '当前版本 ' + target + '\n' + expectedLine
  if (actual === expected) return null
  return {role:'feedback', actual, expectedLine}
}

// 第四段。stage 决定运行到哪一步。
export function run(stage = 4) {
  const file = environment()
  const history = [{role:'user', text:'更新说明的首行版本'}]
  for (let step = 1; step <= 5; step++) {
    const action = decide(history)
    history.push({role:'assistant', ...action})
    if (stage === 1) break
    if (action.tool) {
      const value = file[action.tool](action.text)
      history.push({role:'toolResult', name:action.tool, value})
      continue
    }
    if (stage === 2) break
    const problem = verify(file.read())
    if (!problem) break
    history.push(problem)
    if (stage === 3) break
  }
  const actual = file.read()
  return {history, actual, passed:verify(actual) === null}
}

console.log(run(Number(process.argv[2] || 4)))
```


| 步骤 | 末条记录 | 验收 |
|---|---|---|
| 1 | assistant | 未通过 |
| 2 | assistant | 未通过 |
| 3 | feedback | 未通过 |
| 4 | assistant | 通过 |

两次都回答“已完成”，只有最后一次保住了升级说明。把模型换成 streamFn，把工具装进 AgentTool，把验收接到 finishTurn 上，就得到[实验三](experiments.md#case-3)的结构。

[`coding-agent/src/core/agent-session.ts · L1002–1012`](https://github.com/earendil-works/pi/blob/b807b284b354aaff3b7a8b618d44007cc74d7a50/packages/coding-agent/src/core/agent-session.ts#L1002-L1012)

```ts
private _installAgentBoundaryHooks(): void {
	const previousFinishTurn = this.agent.finishTurn;
	this.agent.finishTurn = async (turn, signal) => {
		this._boundaryDispatchedMessages.add(turn.message);
		const extensionContinue = await this._dispatchTurnEndBoundary(turn.message, turn.toolResults);
		const previousDecision = await previousFinishTurn?.(turn, signal);
		if (previousDecision?.action === "end") return previousDecision;
		if (extensionContinue || previousDecision?.action === "continue") return { action: "continue" };
		return undefined;
	};
}
```


下一节　[1.1　谁在读文件](section-01.md)
