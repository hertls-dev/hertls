# Hertls PRD

## 1. 产品一句话

Hertls 把 Figma 设计系统，从手工维护变成可校验、可导入、可持续更新的 Token 生产流程。

## 2. 产品背景

设计系统在 Figma 中通常同时依赖 Variables、Styles、组件内部 Token、图标组件和导入插件。手工创建这些资源容易出现命名不一致、明暗主题断链、语义层引用错误、样式未绑定变量、对比度不达标、重复导入产生脏数据等问题。

Hertls 的目标是提供一个浏览器端设计系统工作台，让团队先在 Studio 中生成、编辑、校验 Token Library，再通过本地 Figma 插件写入目标 Figma 文件。

## 3. 目标用户

- 设计系统负责人：需要统一管理主题、密度、品牌和组件 Token。
- 产品设计师：需要在 Figma 中使用清晰、可切换、可绑定的设计变量。
- 前端工程师：需要从设计系统中获得稳定的 Web Code Syntax 和可消费的 Token JSON。
- 多品牌产品团队：需要在同一套架构中支持不同品牌色、明暗主题和组件规范。

## 4. 核心价值

- 降低设计系统维护成本：把重复的变量、样式和绑定创建流程自动化。
- 减少上线前错误：通过 Spec Gate 在导入 Figma 前发现结构、引用、scope、对比度和绑定问题。
- 提升设计与工程一致性：导出的 DTCG Token、Figma Variables、Styles 和 Web Code Syntax 使用同一套数据源。
- 支持长期演进：导入插件按名称更新既有集合、模式和变量，支持反复迭代而不是重复创建。

## 5. 产品范围

### 5.1 当前范围

- 浏览器端 React Studio。
- Figma Variables 架构生成与编辑。
- 色阶、数值、字体、图标、语义、品牌和组件 Token 配置。
- Figma Styles 展示与导出。
- Style 到 Variable 的绑定关系管理。
- Spec Gate 自动校验。
- DTCG、插件 payload、REST draft、portable tokens 导出。
- 本地 Figma 导入插件，支持变量、样式、组件和图标库写入。

### 5.2 暂不覆盖

- 直接从网页写入打开中的 Figma 文件。
- Figma Web 版开发插件安装流程。
- REST API 创建 Styles。
- Grid Style 的变量绑定。
- Figma Starter 计划下超过模式数量限制的自动绕过。

## 6. 首页首屏定位

### 主标题

把 Figma 设计系统，从手工维护变成可校验、可导入、可持续更新的生产流程。

### 副标题

Hertls 帮团队生成 Figma Variables、Styles、组件 Token 和图标库，并在导入前自动检查主题、语义层、绑定关系与可访问性，减少设计系统落地时的重复劳动和隐性错误。

### 主 CTA

生成我的 Figma Token 库

### 次 CTA

查看导入流程

## 7. 核心用户流程

1. 用户打开 Studio。
2. 用户配置基础色、数值尺度、字体和图标集。
3. 用户同步 Theme 与 Scale。
4. 用户生成 Semantic、Brand、Component Token。
5. 用户检查 Styles 与 Bindings。
6. 用户打开 Spec Gate，修复错误或风险项。
7. 用户导出 Figma import bundle。
8. 用户在 Figma 桌面端运行 Hertls Design Import 插件。
9. 用户拖入导出文件并导入。
10. 用户在 Figma 中发布设计系统库。

## 8. 功能需求

### 8.1 Variables Manager

用户可以管理设计系统变量层，包括 Theme、Scale、Semantic、Brand 和 Component。

需求：
- 支持从基础色生成 Light / Dark 色阶。
- 支持配置 spacing、size、radius、border、font size、line height、opacity、blur、elevation。
- 支持全局字体变量。
- 支持选择 Lucide、Phosphor 等图标集。
- 支持语义 Token 生成，让设计师绑定语义角色而不是原始值。
- 支持密度模式 Default、Compact、Comfortable。
- 支持品牌层，以产品名称和品牌 hue 管理品牌差异。
- 支持组件内部 Token，避免组件直接引用 raw value。

验收标准：
- Theme 包含 Light / Dark 模式。
- Scale 为单模式集合。
- Semantic 包含 Default / Compact / Comfortable。
- Component Token 只 alias 到 Semantic 或 Brand。
- 无效基础色不能生成会断链的色阶。

### 8.2 Color Ramp Generator

用户输入每个色彩角色的 base hex 后，系统生成完整色阶。

需求：
- 使用 OKLCH 生成色阶。
- Step 9 保持 base hex。
- 自动计算 solid fill 上应使用浅色还是深色文字。
- Step 11 和 Step 12 满足文本对比度下限。
- 支持 neutral、primary、success、warning、danger、info、accent、secondary、chart 等角色。

验收标准：
- 每个有效色彩角色生成 12 阶色阶。
- 明暗主题使用一致的 step 语义。
- 文本色满足 WCAG 对比度规则。

### 8.3 Styles Manager

用户可以查看设计系统中的 Figma 右侧面板 Styles。

需求：
- 支持 Paint Styles。
- 支持 Text Styles。
- 支持 Effect Styles。
- 支持 Grid Styles。
- Styles 与 Variables 分开管理。

验收标准：
- 样式资源可独立导出。
- Text Style 至少能表达 font family、font size、line height、letter spacing。
- Effect Style 至少能表达 shadow color、radius、offset、spread。

### 8.4 Bindings Manager

用户可以查看和管理 Style 属性到 Variable 的绑定关系。

需求：
- 支持 Paint Style 颜色绑定。
- 支持 Text Style 字号和行高绑定。
- 支持 Effect Style 阴影颜色和模糊半径绑定。
- 拒绝 Grid Style 绑定，因为 Figma 不提供对应 API。

验收标准：
- 每条绑定必须指向存在的 Style 和 Variable。
- 绑定属性类型必须匹配变量类型。
- 不生成 Figma 会静默失败的 Grid Binding。

### 8.5 Import / Export

用户可以导出可被 Figma 插件或其他系统消费的文件。

需求：
- 导出 Figma import bundle。
- 导出 icons only 文件。
- 导出 Variables payload。
- 导出 Styles payload。
- 导出 Bindings payload。
- 导出 Create All payload。
- 导出 REST Variables draft。
- 导出 portable tokens JSON。

验收标准：
- Figma import bundle 包含 manifest、各 collection/mode 文件、styles、components、icons。
- manifest 能声明集合、模式和文件映射。
- icons only 可以独立构建 Icons Library 页面。

### 8.6 Spec Gate

用户可以在导出前检查设计系统是否符合规范。

需求：
- 检查集合架构、命名、模式、alias、scope、Code Syntax。
- 检查颜色对比度。
- 检查每个 solid background 是否有 paired foreground。
- 检查 Styles 与 Bindings 是否真实可解析。
- 按 error、warning、review、pass 分类展示。

验收标准：
- Error 项会阻止用户误以为当前库可安全导入。
- 校验基于 resolved graph，而不是只检查表面引用。
- 通过项可折叠查看。

### 8.7 Figma Import Plugin

用户可以在 Figma 桌面端通过本地插件导入 Studio 导出的文件。

需求：
- 支持创建和更新 Variables。
- 支持创建和更新 Paint、Text、Effect、Grid Styles。
- 支持创建组件和图标库页面。
- 支持样式绑定到变量。
- 支持重复导入时按名称更新而不是重复创建。
- 插件不进行网络请求。

验收标准：
- 变量集合按 manifest 顺序创建。
- Alias 可以跨集合解析。
- 字体在写入前尽可能加载，避免文本样式导入失败。
- 缺失字体只警告，不阻塞整体导入。

## 9. 非功能需求

- 可用性：设计师无需理解底层 Figma API 即可完成配置与导出。
- 可维护性：Token 分层清晰，避免跨层随意引用。
- 可访问性：颜色与文本对比度必须可测量、可追踪。
- 国际化：界面支持英文和中文。
- 离线安全：Figma 插件不访问网络。
- 可测试性：核心导入逻辑和变量规则需要有自动化测试覆盖。

## 10. 成功指标

- 用户能在一次流程中生成并导入完整 Figma Token Library。
- 导入前 Spec Gate 无 error。
- 重复导入不会产生重复集合、重复变量或重复样式。
- 明暗主题切换后主要背景、文字、边框和图标仍保持可读。
- 工程侧可消费导出的 Token JSON 和 Web Code Syntax。

## 11. 风险与限制

- Figma Starter 计划模式数量有限，可能无法承载 Theme 和 Semantic 的完整模式。
- Figma 网页版不支持开发插件安装。
- REST Variables 写接口存在权限限制，不适合替代本地插件。
- Grid Style 无绑定 API，只能通过 Spec Gate 保持与数值 Token 的一致。
- 字体依赖目标 Figma 文件环境，缺失字体需要提示用户处理。

## 12. 里程碑建议

### MVP

- 完成 Variables、Styles、Bindings、Spec Gate、Import / Export 主流程。
- Figma 插件支持变量、样式和绑定导入。

### V1

- 强化品牌、多密度、组件 Token 配置体验。
- 完善图标库导入和 icons only 工作流。
- 提供更友好的错误修复指引。

### V2

- 增加团队级模板、变更记录、差异对比和多项目配置。
- 增加更完整的设计系统质量报告。
