# 标准化数据格式说明

## 概述

本文档描述了moricho项目中使用的标准化数据格式，用于统一存储和管理故事的所有数据。

## 数据库结构变更

### 字段说明

```sql
-- Story表字段
title       TEXT      -- 故事标题（独立字段）
brief       TEXT      -- 故事简述（独立字段）
storyData   TEXT      -- 标准化JSON数据（包含所有三步的结构化数据）
```

所有故事数据统一存储在标准化格式中，不再使用旧的分散字段。

## 标准化数据类型

### 基础类型定义

```typescript
type StandardDataItem = 
  | StandardDataItem[]
  | {
      key?: string;           // 可选的键值，用于数据检索
      label: string;          // 显示标题
      data: StandardDataItem | string | StandardDataItem[];
    };
```

### 完整数据结构

```typescript
interface StoryDataStructure {
  summary?: StandardDataItem;   // 第一步：故事摘要数据
  elements?: StandardDataItem;  // 第二步：核心元素数据
  details?: StandardDataItem;   // 第三步：分镜详情数据
}
```

## 数据存储示例

### 第一步：故事摘要

**独立字段**:
```json
{
  "title": "小兔子的森林冒险",
  "brief": "一只勇敢的小兔子在森林中探险的故事"
}
```

**storyData字段** (标准化格式):
```json
{
  "summary": {
    "key": "summary",
    "label": "故事概要",
    "data": "在一个阳光明媚的早晨，小兔子贝贝决定独自去森林探险。它带着妈妈做的胡萝卜三明治，踏上了充满未知的旅程..."
  }
}
```

### 第二步：核心元素

**storyData字段** (标准化格式):
```json
{
  "elements": {
    "key": "elements",
    "label": "核心元素",
    "data": [
      {
        "key": "characters",
        "label": "关键人物",
        "data": [
          {
            "key": "char-001",
            "label": "贝贝",
            "data": [
              { "label": "外貌", "data": "一只小白兔，有着红宝石般的眼睛" },
              { "label": "衣物", "data": "蓝色小背心，红色围巾" },
              { "label": "性格", "data": "勇敢、好奇、善良" }
            ]
          }
        ]
      },
      {
        "key": "keyItems",
        "label": "关键物品",
        "data": [
          {
            "key": "item-001",
            "label": "魔法胡萝卜",
            "data": [
              { "label": "描述", "data": "一根闪着金光的胡萝卜" },
              { "label": "特征", "data": "可以在黑暗中发光" }
            ]
          }
        ]
      },
      {
        "key": "sceneFeatures",
        "label": "场景特征",
        "data": [
          {
            "key": "scene-001",
            "label": "神秘森林",
            "data": [
              { "label": "环境", "data": "茂密的树林，阳光透过树叶" },
              { "label": "时间", "data": "清晨" },
              { "label": "氛围", "data": "神秘而充满希望" }
            ]
          }
        ]
      },
      {
        "key": "storyboardSummaries",
        "label": "分镜概要",
        "data": [
          {
            "key": "board-001",
            "label": "分镜 1",
            "data": [
              { "label": "场景描述", "data": "贝贝站在森林入口，抬头仰望高大的树木" },
              { "label": "对话", "data": "好大的森林啊！" }
            ]
          }
        ]
      }
    ]
  }
}
```

### 第三步：分镜详情

**storyData字段** (标准化格式):
```json
{
  "details": {
    "key": "details",
    "label": "分镜详情",
    "data": [
      {
        "key": "detail-001",
        "label": "分镜详情 (关联: board-001)",
        "data": [
          { "label": "详细描述", "data": "清晨的第一缕阳光洒在森林边缘..." },
          { "label": "镜头角度", "data": "中景，略微仰视" },
          { "label": "人物动作", "data": "贝贝双手叉腰，头部微微上扬" },
          { "label": "视觉元素", "data": "暖色调为主，金色阳光" }
        ]
      }
    ]
  }
}
```

## 数据转换函数

### 转换为标准格式

```typescript
// 故事摘要
const standardSummary = convertSummaryToStandard(summary);

// 核心元素
const standardElements = convertElementsToStandard({
  characters,
  keyItems,
  sceneFeatures,
  storyboardSummaries
});

// 分镜详情
const standardDetails = convertDetailsToStandard(details);
```

### 从标准格式提取

```typescript
const extracted = extractFromStandard(storyData);
// 返回原始的summary, elements, details
```

### 合并数据

```typescript
const mergedData = mergeStoryData(existingData, {
  summary: newSummaryData
});
```

## 数据访问方式

### 通过key访问

标准化数据的每一层都可以有一个`key`字段，用于快速检索：

```typescript
// 访问角色列表
storyData.elements.data[0]  // key: "characters"

// 访问特定角色
storyData.elements.data[0].data[0]  // key: "char-001"
```

### 遍历显示

前端可以递归遍历`StandardDataItem`结构来展示数据：

```typescript
function renderDataItem(item: StandardDataItem) {
  if (typeof item === 'string') {
    return <div>{item}</div>;
  }
  
  if (Array.isArray(item)) {
    return item.map(renderDataItem);
  }
  
  return (
    <div>
      <h3>{item.label}</h3>
      {renderDataItem(item.data)}
    </div>
  );
}
```

## 优势

1. **统一格式**: 所有数据使用相同的结构，便于处理和展示
2. **灵活性**: 支持嵌套和递归结构，可以表达复杂的数据关系
3. **可扩展**: 通过key字段可以快速定位和更新特定数据
4. **易于展示**: label字段提供了人类可读的标题，便于UI渲染
5. **简洁高效**: 单一数据源，避免数据分散和不一致

## 数据迁移

如果需要从旧格式迁移到新格式：

```typescript
// 读取旧数据
const oldSummary = JSON.parse(story.storySummary);
const oldElements = JSON.parse(story.elementsJson);
const oldDetails = JSON.parse(story.detailsJson);

// 转换为标准格式
const storyData = {
  summary: convertSummaryToStandard(oldSummary.summary),
  elements: convertElementsToStandard(oldElements),
  details: convertDetailsToStandard(oldDetails.details)
};

// 保存
await updateStory(storyId, {
  title: oldSummary.title,
  brief: oldSummary.brief,
  storyData: JSON.stringify(storyData)
});
```

## 工具调用变化

### 工具1: updateStorySummary

- 标题和简述存储到独立字段：`title`、`brief`
- 概要内容转换为标准格式后存储到`storyData`

### 工具2: updateStoryElements

- 核心元素转换为标准格式后存储到`storyData`
- 自动更新步骤为2

### 工具3: updateStoryboardDetails

- 分镜详情转换为标准格式后存储到`storyData`
- 自动更新步骤为3，标记为已完成

## 注意事项

1. **数据一致性**: 每次工具调用会合并更新对应部分的数据
2. **JSON解析**: 前端需要JSON.parse storyData字段才能使用
3. **类型安全**: 使用TypeScript类型定义确保数据结构正确
4. **性能考虑**: 大型JSON可能影响数据库查询性能，建议适当优化

## 示例：完整的storyData

```json
{
  "summary": {
    "key": "summary",
    "label": "故事概要",
    "data": "完整的故事概要文本..."
  },
  "elements": {
    "key": "elements",
    "label": "核心元素",
    "data": [
      { "key": "characters", "label": "关键人物", "data": [...] },
      { "key": "keyItems", "label": "关键物品", "data": [...] },
      { "key": "sceneFeatures", "label": "场景特征", "data": [...] },
      { "key": "storyboardSummaries", "label": "分镜概要", "data": [...] }
    ]
  },
  "details": {
    "key": "details",
    "label": "分镜详情",
    "data": [...]
  }
}
```
