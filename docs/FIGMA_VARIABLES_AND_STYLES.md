# Figma Variables 与 Styles 工作模型

## 1. Variables 是什么

Variables 用来保存可复用的原子值，例如：颜色、数字、字符串、布尔值。它们可以放在 Collection 中，并通过 Modes 表示不同上下文，例如 Light / Dark、Mobile / Desktop、Brand A / Brand B。

本项目采用如下抽象：

```text
Variable Collection
├── Mode: Light
├── Mode: Dark
└── Variables
    ├── color/bg
    ├── color/text
    ├── radius/card
    └── font/family/base
```

## 2. Styles 是什么

Styles 是 Figma 右侧 Styles 面板中可复用的组合样式：

- Paint Style：颜色、渐变、图片填充等
- Text Style：字体、字号、行高、字重等
- Effect Style：阴影、模糊等
- Grid Style：布局网格

核心区别：

```text
Variable = 单个原子值
Style    = 多个属性组成的可复用样式
```

例如：

```text
Variable: color/brand/primary = #381e72
Paint Style: Brand/Primary = fill: color/brand/primary
Text Style: Heading/H1 = font family + size + weight + line height
```

## 3. 创建与导入导出策略

### Web 前端可以做什么

- 管理变量和样式数据
- 导入 JSON / W3C Design Tokens 风格数据
- 导出 JSON
- 生成 Figma REST API payload
- 生成 Figma Plugin payload

### Web 前端不能直接做什么

- 不能直接调用 `figma.variables.createVariableCollection`
- 不能直接调用 `figma.createPaintStyle`
- 不能直接写入用户当前打开的 Figma 文件

这些能力只存在于 Figma Plugin API 环境，或需要通过后端调用 Figma REST API。

## 4. 推荐同步流程

```text
[React Web UI]
      |
      | export figma-plugin-payload.json
      v
[Figma Plugin Companion]
      |
      | Plugin API
      v
[Figma File]
  ├── Local Variables
  └── Local Styles panel
```

或者：

```text
[React Web UI]
      |
      | send payload to backend
      v
[Backend Proxy]
      |
      | Figma REST Variables API
      v
[Figma File Variables]
```

## 5. 数据命名建议

- Collection 使用业务域：`Primitive`、`Semantic`、`Component`、`Brand`
- Variable 使用斜杠层级：`color/background/page`、`color/text/primary`
- Style 使用 Figma 面板层级：`Color/Brand/Primary`、`Typography/Heading/H1`
- Mode 使用清晰上下文：`Light`、`Dark`、`Mobile`、`Desktop`

## 6. MVP 功能边界

当前项目先实现前端管理和 payload 生成，不直接执行 Figma 写入。真正写入 Figma 的代码放在 `figma-plugin-companion/src/code.ts`，后续可以扩展成完整插件 UI。
