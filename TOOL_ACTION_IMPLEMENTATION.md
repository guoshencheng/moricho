# 工具执行按钮交互实现说明

## 概述

本次重构将工具调用从"AI 自动执行"改为"用户点击按钮触发执行"的交互模式。

## 实现的功能

### 1. 核心交互流程

1. **用户发送消息** → AI 回复对话
2. **AI 判断时机** → 在合适时输出 tool-action JSON 标记
3. **前端检测并渲染** → 显示执行按钮
4. **用户点击按钮** → 生成参数 → 执行工具 → 更新状态
5. **状态持久化** → 保存到消息记录中

### 2. 新增文件

- `lib/ai/tool-schemas.ts` - 工具参数的 Zod Schema 定义
- `lib/ai/chat-utils.ts` - 聊天工具函数（对话历史解析等）
- `app/api/story/execute-tool/route.ts` - 执行工具 API（整合参数生成和执行，含重试机制）
- `app/api/story/chats/[messageId]/tool-action/[partIndex]/route.ts` - 更新工具状态 API
- `components/tool-action-button.tsx` - 工具执行按钮组件

### 3. 修改的文件

- `lib/types.ts` - 添加 `ToolActionPart` 类型定义
- `lib/db/queries.ts` - 添加 `updateMessageToolActionPart` 函数
- `app/api/story/chat/route.ts` - 移除自动工具调用，引导 AI 输出 tool-action
- `components/chat-box.tsx` - 集成工具执行按钮渲染逻辑

## 技术细节

### AI 输出格式

AI 在合适时会输出如下 JSON 标记：

\`\`\`json
{
  "type": "tool-action",
  "toolName": "updateStorySummary",
  "description": "根据以上对话，我准备更新故事概要（标题、简述、详细概要）"
}
\`\`\`

### 按钮状态

- `pending` - 待执行
- `executing` - 执行中
- `success` - 执行成功
- `failed` - 执行失败（可重试）

### 重试机制

工具执行失败后会自动重试最多 2 次，每次重试间隔递增（1秒、2秒）。

## 数据流

1. **执行工具**：`POST /api/story/execute-tool`
   - 输入：storyId, stepType, toolName, conversationContext
   - 内部流程：
     1. 自动生成工具参数（使用 generateObject + JSON Schema）
     2. 执行工具逻辑（最多重试 2 次）
   - 输出：执行结果 + 使用的参数 + 重试次数

2. **更新状态**：`PATCH /api/story/chats/:messageId/tool-action/:partIndex`
   - 输入：status, params, result, error, retryCount
   - 输出：成功/失败

## 代码优化

1. **提取公共逻辑**：
   - `parseMessagesHistory` 函数提取到 `lib/ai/chat-utils.ts`
   - 在 chat API 和 execute-tool API 中复用

2. **简化流程**：
   - 移除独立的 generate-tool-params API
   - execute-tool API 整合参数生成和执行
   - 前端只需调用一个 API

3. **修复 400 错误**：
   - 在 prompt 中明确包含 "JSON" 关键字
   - 满足阿里云 API 的 response_format 要求

## 测试步骤

### 步骤 1：测试 summary 步骤

1. 创建新故事
2. 进入编辑页面（步骤 1：故事概要）
3. 与 AI 对话描述故事
4. AI 应该会输出 tool-action 按钮
5. 点击按钮，观察状态变化
6. 检查数据面板是否更新

### 步骤 2：测试 elements 步骤

1. 进入步骤 2（初步拆解）
2. 与 AI 讨论角色、物品、场景
3. AI 输出 tool-action 按钮
4. 点击执行
5. 验证元素和分镜是否创建

### 步骤 3：测试 details 步骤

1. 进入步骤 3（分镜详情）
2. 与 AI 完善分镜描述
3. AI 输出 tool-action 按钮
4. 点击执行
5. 验证分镜详情是否更新

### 步骤 4：测试错误重试

1. 可以通过断网或修改 API 返回来模拟错误
2. 观察按钮状态变为 failed
3. 点击重试按钮
4. 验证重试机制

## 注意事项

1. **AI 判断时机**：AI 会根据对话内容判断何时输出 tool-action，不是每次都输出
2. **状态持久化**：按钮状态保存在消息的 parts 中，刷新页面后状态保持
3. **成功回调**：执行成功后会触发 `onFinish` 回调，自动刷新页面数据
4. **错误处理**：失败后可以重试，错误信息会显示在按钮下方

## 后续优化建议

1. 添加参数预览和编辑功能
2. 添加执行进度条
3. 优化 AI 判断输出 tool-action 的时机
4. 添加撤销功能
5. 支持批量执行多个工具

