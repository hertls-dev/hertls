# Hertls 项目介绍

## 1. 项目概述

Hertls 是一个面向 Figma 设计系统的 Token Studio。它帮助团队在浏览器中生成和维护 Figma Variables、右侧面板 Styles、组件 Token、图标组件和绑定关系，并通过本地 Figma 插件导入到真实设计文件。

项目当前由三部分组成：

- React Web App：设计系统 Token 的配置、预览、校验和导出工作台。
- Figma Import Plugin：在 Figma 桌面端读取导出文件，并写入变量、样式、组件和图标。
- Figma Plugin Companion：面向 payload 消费的插件运行时脚手架。

## 2. 产品价值

Hertls 的价值不是单点生成颜色，而是把设计系统资产生产流程标准化：

- 从基础色和数值尺度自动生成设计系统 Token。
- 通过 Theme、Scale、Semantic、Brand、Component 五层架构管理复杂度。
- 在导入 Figma 前检查规范、引用、对比度和绑定关系。
- 导出 Figma 可导入文件和工程可消费 Token。
- 支持重复导入更新，适合设计系统长期迭代。

## 3. 首页首屏文案

主标题：

> 把 Figma 设计系统，从手工维护变成可校验、可导入、可持续更新的生产流程。

副标题：

> Hertls 帮团队生成 Figma Variables、Styles、组件 Token 和图标库，并在导入前自动检查主题、语义层、绑定关系与可访问性，减少设计系统落地时的重复劳动和隐性错误。

CTA：

- 生成我的 Figma Token 库
- 查看导入流程

## 4. 技术栈

- 前端框架：React
- 构建工具：Vite
- 开发语言：TypeScript
- 测试框架：Vitest
- 插件目标：Figma Plugin API
- Token 导出：DTCG 风格 JSON、插件 payload、REST draft、portable tokens

## 5. 目录结构

```text
hertls/
├── README.md
├── package.json
├── vite.config.ts
├── index.html
├── src/
│   ├── App.tsx
│   ├── main.tsx
│   ├── i18n.ts
│   ├── index.css
│   ├── components/
│   ├── domain/
│   ├── features/
│   ├── lib/
│   └── shared/
├── figma-plugin/
├── figma-plugin-companion/
├── docs/
├── scripts/
└── dist/
```

## 6. 关键目录说明

### `src/`

React Web App 源码，是用户主要操作的 Studio。

- `App.tsx`：主页面编排，包含 overview、variables、styles、bindings、import/export、spec gate、payload preview。
- `main.tsx`：React 应用入口。
- `i18n.ts`：中英文文案。
- `index.css`：全局样式。

### `src/domain/`

领域模型和初始数据。

- `types.ts`：TokenLibrary、Variables、Styles、Bindings、Figma 类型定义。
- `sampleLibrary.ts`：示例设计系统库。
- `icons/`：Lucide、Phosphor 等图标目录数据。

### `src/features/variables/`

变量配置功能。

- `VariablesManager.tsx`：变量模块总入口。
- `ColorRampGenerator.tsx`：色阶生成。
- `PrimitiveSetupPanel.tsx`：Theme 和 Scale 基础配置。
- `PrimitiveValueEditor.tsx`：spacing、size、radius、typography 等数值编辑。
- `FontFamilyEditor.tsx`：全局字体设置。
- `IconLibraryEditor.tsx`：图标集选择。
- `SemanticSetupPanel.tsx`：语义 Token 配置。
- `SpacingSetupPanel.tsx`：密度相关数值角色配置。
- `BrandSetupPanel.tsx`：品牌层配置。
- `ComponentSetupPanel.tsx`：组件内部 Token 配置。
- `SemanticComponentCoverage.tsx`：组件覆盖检查。

### `src/features/styles/`

Figma Styles 展示与管理。

- `StylesManager.tsx`：Paint、Text、Effect、Grid Styles 的统一展示入口。

### `src/features/bindings/`

Style 到 Variable 的绑定关系。

- `BindingsManager.tsx`：展示样式属性如何绑定到变量。

### `src/features/import-export/`

导出入口。

- `ImportExportPanel.tsx`：下载 Figma import bundle 和 icons only 文件。

### `src/features/spec-validation/`

规范校验入口。

- `SpecValidationPanel.tsx`：展示 Spec Gate 检查结果。

### `src/features/preview/`

Payload 预览。

- `PayloadPreview.tsx`：预览 Variables、Styles、Bindings、Create All、REST Draft 等 payload。
- `CodePreview.tsx`：代码展示组件。

### `src/lib/`

核心业务逻辑。

- `colorRamp.ts`：色阶和对比度相关逻辑。
- `color.ts`：颜色工具。
- `derive.ts`：从配置推导 Token。
- `syncedLibrary.ts`：构建同步后的示例库。
- `figmaDtcg.ts`：生成 Figma DTCG 导出文件。
- `figmaStyles.ts`：生成 styles 导出。
- `figmaComponents.ts`：生成 components 导出。
- `figmaIcons.ts`：生成 icons 导出。
- `variableSpecRules.ts`：Spec Gate 校验规则。
- `payloads.ts`：插件和 REST payload 生成。
- `download.ts`：浏览器下载工具。
- `*.test.ts`：核心逻辑测试。

### `src/shared/ui/`

共享 UI 组件。

- `SectionCard.tsx`：页面区块容器。
- `Disclosure.tsx`：可折叠内容。

### `figma-plugin/`

本地 Figma 导入插件。

- `manifest.json`：Figma 插件声明。
- `ui.html`：插件导入界面。
- `code.js`：插件主线程逻辑。
- `code.test.ts`：插件导入逻辑测试。
- `README.md`：插件安装、导入、限制说明。

### `figma-plugin-companion/`

Figma companion 插件脚手架，用于消费 Studio 生成的 payload。

- `src/code.ts`：插件运行时 scaffold。
- `manifest.json`：插件声明。
- `README.md`：payload 消费说明。

### `docs/`

项目设计、Figma 变量规范、API 限制、架构说明等文档。

### `scripts/`

辅助脚本。

- `build-icon-catalog.mjs`：生成图标目录数据。

## 7. 产品功能总览

### 7.1 Token 分层架构

Hertls 将设计系统变量分成五层：

| 层级 | 作用 |
| --- | --- |
| Theme | 明暗主题色阶，包含 Light / Dark |
| Scale | 无主题差异的基础数值，如 spacing、size、radius、type |
| Semantic | 设计师真正绑定的语义角色 |
| Brand | 多产品、多品牌 hue overlay |
| Component | 组件内部使用的 Token |

这种结构让主题、密度和品牌各自独立，避免把 Light、Dark、Compact、Comfortable、不同品牌组合成难以维护的模式列表。

### 7.2 色彩生成

用户输入基础色后，系统生成完整 Light / Dark 色阶。色阶使用统一 step 语义，Step 9 保持基础色，Step 11 和 Step 12 用于满足正文与高对比文本要求。

### 7.3 数值系统

系统支持 spacing、size、radius、border width、font size、line height、opacity、blur、elevation 等基础数值。Scale 层保持单模式，Semantic 层承载 Default、Compact、Comfortable 密度变化。

### 7.4 字体与图标

用户可以配置全局字体变量，并选择图标集。图标既可作为 Token 信息导出，也可以通过插件构建 Figma Icons Library 页面。

### 7.5 Styles 与 Bindings

项目区分 Variables 和 Styles：

- Variables 是值层。
- Styles 是 Figma 右侧面板资源。
- Bindings 描述 Style 属性如何引用 Variable。

这种拆分符合 Figma 的真实资源模型，避免把样式和变量混成同一种对象。

### 7.6 Spec Gate

Spec Gate 是导入前质量门禁，检查内容包括：

- 集合名称与创建顺序。
- 模式配置。
- Alias 依赖方向和目标存在性。
- Scope 和 Web Code Syntax。
- 明暗主题下的颜色对比度。
- Style 与 Variable 绑定是否可解析。
- Figma 已知限制，如 Grid Style 不支持绑定。

### 7.7 导出与导入

Web App 支持导出：

- Figma import bundle。
- Icons only。
- Variables payload。
- Styles payload。
- Bindings payload。
- Create All payload。
- REST Variables draft。
- Portable tokens JSON。

Figma 插件支持导入：

- Variables collections、modes、variables、aliases。
- Paint、Text、Effect、Grid Styles。
- Style 到 Variable 的绑定。
- Components 和 Icons Library。

重复导入时，插件按集合名、模式名和变量名更新已有资源，而不是重复创建。

## 8. 应用页面结构

当前 Web App 是单页应用，主要区块包括：

1. Overview：产品概览和统计。
2. Variables：变量生成与配置。
3. Styles：Figma Styles 管理。
4. Bindings：样式绑定关系。
5. Import / Export：导入导出。
6. Spec Gate：规范校验。
7. Payloads：导出 payload 预览。

## 9. 使用流程

### 开发运行

```bash
npm install
npm run dev
```

### 构建

```bash
npm run build
```

### 测试

```bash
npm test
```

### Figma 插件安装

1. 打开 Figma 桌面端。
2. 进入 `Plugins` → `Development` → `Import plugin from manifest...`。
3. 选择 `figma-plugin/manifest.json`。
4. 在目标 Figma 文件中运行 `Hertls Design Import`。
5. 拖入 Studio 导出的 bundle 文件并导入。

## 10. 项目特点

- 产品层面：面向设计系统落地，而不是单纯视觉生成。
- 架构层面：Variables、Styles、Bindings 分离，贴近 Figma 真实模型。
- 质量层面：导入前有 Spec Gate，降低设计文件污染风险。
- 工程层面：核心逻辑有 TypeScript 类型和 Vitest 测试。
- 交付层面：同时面向设计师的 Figma 文件和工程侧的 Token JSON。

## 11. 后续优化方向

- 增加官网首页和产品说明页。
- 增加导入前后的差异对比。
- 增加设计系统版本记录。
- 增加团队模板和多项目管理。
- 增加更清晰的错误修复建议。
- 增加真实 Figma 文件导入后的可视化报告。
