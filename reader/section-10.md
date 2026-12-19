[目录](README.md)　·　[原书对读](companion.md)　·　[实践记录](experiments.md)　·　[术语表](terms.md)

# 3.2　接入另一种模型

给同一段循环换个模型，要变动多少代码？从模型描述里的 id、provider 和 api 三个字段开始，可以分别找到模型名、服务方和请求协议。

## 模型名称以外的信息

阅读 BaseModel 的开头。id 标识具体模型，provider 标识服务提供者，api 描述调用协议。这些字段在切换网关时可能并不一起变化。

[`ai/src/types.ts · L879–889`](https://github.com/earendil-works/pi/blob/b807b284b354aaff3b7a8b618d44007cc74d7a50/packages/ai/src/types.ts#L879-L889)

```ts
export interface BaseModel<TApi extends string> {
	id: string;
	name: string;
	api: TApi;
	provider: ProviderId;
	baseUrl: string;
	input: ModelInputModality[];
	/** Provider input limits and cache-safe preprocessing metadata. */
	inputLimits?: ModelInputLimits;
	cost: ModelCost;
	headers?: Record<string, string>;
```


两个服务可以支持相同协议，却使用不同地址和认证。两个名字相似的模型也可能接受不同的输入模态。在放入图像前，先检查 input 声明，再看服务商对图像大小与格式的约束。

## 把请求交给实现

这里选取 pi-ai 的 ModelsImpl 作为适配层样本。streamSimple 的外层立即返回一个事件流，把需要等待的工作交给 lazyStream 内的函数。

[`ai/src/models.ts · L990–1002`](https://github.com/earendil-works/pi/blob/b807b284b354aaff3b7a8b618d44007cc74d7a50/packages/ai/src/models.ts#L990-L1002)

```ts
streamSimple(model: Model<Api>, context: Context, options?: ModelsSimpleStreamOptions): AssistantMessageEventStream {
	const transcript = normalizeContext(context);
	return lazyStream(
		model,
		async () => {
			const provider = this.requireChatProvider(model);
			const { requestModel, requestOptions } = await this.applyAuth(model, options);
			return provider.streamSimple(requestModel, transcript, requestOptions as SimpleStreamOptions);
		},
		observeModelRequest(model, options, false),
		options?.signal,
	);
}
```


先统一上下文，再定位聊天实现并异步应用认证，最后进入 provider.streamSimple。认证可能同时调整请求模型和选项。排障时分别确认选中了哪个模型、解析到了哪个实现、请求是否进入了服务商。

## 流式与一次性结果

只想拿完整回答的程序可以调用 completeSimple。这里可以直接读到它与流接口的关系。

[`ai/src/models.ts · L1004–1010`](https://github.com/earendil-works/pi/blob/b807b284b354aaff3b7a8b618d44007cc74d7a50/packages/ai/src/models.ts#L1004-L1010)

```ts
async completeSimple(
	model: Model<Api>,
	context: Context,
	options?: ModelsSimpleStreamOptions,
): Promise<AssistantMessage> {
	return this.streamSimple(model, context, options).result();
}
```


一次性结果复用了同一条流的 result()。这样能共享认证、适配和结束语义。回到 coding-agent/src/core/sdk.ts 第 425 行，实际 CLI 还通过 modelRuntime 组织调用，读代码时要区分宿主封装和这里的模型库接口。

统一接口无法消除服务商的全部差异。工具参数格式、推理等级、缓存和错误原因仍可能不同。合适的抽象让循环依赖少量稳定字段，诊断时又能回到 provider、api、model 和原始停止原因定位细节。记录日志时避免输出认证头和用户全文。

## 切换模型时固定什么

对比两个模型，若其中一个拿到全量工具说明，另一个只看到检索入口，第一次是否行动就不能单从模型解释。保存实际发出去的声明、预算和输入快照，再谈差异。

[对读原书第 7 章 · 实验 7-9 · 固定 Harness 比较模型](https://github.com/bojieli/ai-agent-book/blob/2531d2b58129fb6d625ddcb6f924e068b8fcd076/book/chapter7.md?plain=1#L569)　·　[实验 4 · 给修复做回归测试](experiments.md#case-4)

## 练习

为一个会话中的模型切换列出最小验证清单。原模型支持图片，新模型只接受文本，历史里有一张工具返回的图片。哪些地方需要检查？

<details>
<summary>参考解法</summary>

先查模型 input，再看 convertToLlm 或宿主的图像处理策略。明确是阻止请求、转换为说明还是改用兼容模型。最后确认 streamSimple 实际接收到的是预期模型，并保留一条含图片的回归用例。

</details>

### 自测

两个服务商使用相同的 api 字段，能推断什么？

- A. 它们必然使用相同密钥
- B. 它们使用同一种调用协议
- C. 它们支持相同的模型和价格

<details>
<summary>查看答案</summary>

**B**　api 描述协议。服务提供者、地址、模型能力和认证还有各自的配置。

</details>

---

← [3.1　消息的类型与转换](section-09.md)　·　[目录](README.md)　·　[3.3　增量和完整消息](section-11.md) →
