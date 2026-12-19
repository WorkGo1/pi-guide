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
