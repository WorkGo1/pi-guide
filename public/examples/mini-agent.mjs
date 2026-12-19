// 教学示例。只用本地数据模拟模型和工具，可用 Node.js 直接运行。
// node mini-agent.mjs   或在命令结尾添加 missing、repeat
const mode = process.argv[2] ?? "normal";
const executed = [];
const tools = new Map([
  ["echo", async ({ value }) => {
    if (typeof value !== "string") throw Error("value 必须是字符串");
    executed.push(value);
    return "echoed: " + value;
  }],
]);

function model(history, turn) {
  const last = history.at(-1);
  if (last.role === "toolResult" && mode !== "repeat") {
    return { role: "assistant", text: (last.isError ? "工具失败，" : "收到 ") + last.content };
  }
  const name = mode === "missing" ? "unknown" : "echo";
  return { role: "assistant", call: { id: "t" + turn, name, args: { value: "hello" } } };
}

async function run(prompt, maxTurns = 3) {
  const history = [{ role: "user", text: prompt }];
  for (let turn = 1; turn <= maxTurns; turn++) {
    const reply = model(history, turn);
    history.push(reply);
    if (!reply.call) return { reason: "stop", history };
    const { id, name, args } = reply.call;
    const execute = tools.get(name);
    try {
      if (!execute) throw Error("未注册工具 " + name);
      const content = await execute(args);
      history.push({ role: "toolResult", toolCallId: id, content, isError: false });
    } catch (error) {
      history.push({ role: "toolResult", toolCallId: id, content: String(error), isError: true });
    }
  }
  return { reason: "turn_limit", history };
}

const result = await run("请回显 hello");
console.log(JSON.stringify({ ...result, executed }, null, 2));
