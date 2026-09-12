# Figma 变量（Variables）创建规范

**版本** v2.0 ｜ **适用范围** 设计系统库文件、业务消费文件、前端 token 产物
**读者** UI 设计师、设计系统维护者、前端开发

---

## 0. 规范用语

| 词 | 含义 |
|---|---|
| **必须** / **禁止** | 强制项，违反则评审不通过 |
| **应当** | 强烈建议，偏离需在 PR 中说明理由 |
| **可以** | 可选项，按项目情况决定 |

本文档的核心立场：**Figma 变量不是"给设计师用的颜色收纳盒"，而是设计系统与代码共享的 token 源。** 所有命名与结构决策，必须同时对设计侧和开发侧成立。

---

## 1. 目的

1. 设计师不查文档也能猜到该用哪个变量
2. 主题（明暗 / 品牌 / 密度）切换是系统级开关，而非逐帧修改
3. 变量名与代码中的 CSS 自定义属性一一对应，交付零翻译成本
4. 对比度等无障碍约束内建在色阶结构里，而不依赖每次人工检查

**适用**：会随主题变化、或被复用三次以上的值。
**不适用**：一次性装饰值（插画配色、营销页渐变）、单文件内的临时探索、字体族/字重/字间距（仍由 Text Styles 承载）。

---

## 2. 核心概念与约束

| 概念 | 定义 | 约束 |
|---|---|---|
| **Variable** | 可复用的值：Color / Number / String / Boolean | 类型一经确定不可更改，建错必须删除重建 |
| **Collection** | 变量的顶层容器 | 模式挂在集合上，集合内所有变量共享同一套模式 |
| **Mode** | 集合内的平行值组 | 模式命名跨集合必须一致 |
| **Alias** | 变量的值指向另一个变量 | 语义层与组件层**必须**全部使用别名 |
| **Scoping** | 限定变量可绑定的属性范围 | 所有变量**必须**设置，禁止留默认全开 |
| **Code Syntax** | 变量对应的代码名（Web / iOS / Android） | 颜色与间距变量**必须**填写 Web 字段 |

**关键认知：** Figma 的 Collection + Mode 与 CSS 的 `:root` + 属性选择器作用域是**同构**的（详见第 8 节）。因此"集合怎么拆、模式怎么设"实质上是在决定前端的 CSS 结构，该决策**必须**由设计与开发共同确认，不得由设计单方面拍板。

---

## 3. 集合架构

### 3.1 层级定义

| 集合 | 职责 | 模式 | 取值方式 | 消费者 |
|---|---|---|---|---|
| `1. Primitives` | 系统全部原始值：完整色阶、间距梯度、圆角、字号 | 单模式，命名为 `Value` | 写死的具体值 | 仅被上层别名引用，**禁止**直接绑定到图层 |
| `2. Semantic` | 描述"用在哪里"的角色 | `Light` / `Dark`（可扩展 `HighContrast`） | 全部引用 Primitives | 设计师日常唯一接触的层 |
| `3. Spacing` | 间距、尺寸、圆角的语义映射 | `Default` / `Compact` / `Comfortable` | 引用 Primitives | 绑定到自动布局 |
| `4. Brand`（可选） | 品牌差异化覆盖 | 每品牌一个模式 | 引用 Primitives | 仅覆盖 primary / accent / on-brand 少数几项 |
| `5. Component`（可选） | 复杂组件的专属变量 | 跟随 Semantic | 引用 Semantic | 组件内部 |

集合名**必须**加数字前缀，保证面板排列顺序稳定。

### 3.2 依赖方向

```
Primitives  ←  Semantic  ←  Component
     ↑             ↑
  Spacing       Brand
```

依赖只能单向向左。**禁止**语义层引用语义层、**禁止**原始层引用任何变量。

### 3.3 多维度的处理

Figma 不支持嵌套模式，"品牌 × 明暗"这类二维需求有两种解法：

- **推荐**：`2. Semantic` 保留 Light/Dark，另建 `4. Brand` 集合只覆盖少量品牌色，在页面级同时挂两个模式。对应代码侧 `[data-brand][data-theme]` 的嵌套选择器。
- **备选**：按品牌拆成多个 Semantic 集合，各带 Light/Dark。维护成本高，仅在品牌间语义差异极大时采用。

---

## 4. 色板构建规范

### 4.1 色阶生成：必须使用感知均匀色彩空间

**禁止**用 HSL 的 lighten/darken 生成色阶。HSL 的 L 不符合人眼感知——同样 L=50%，黄色比蓝色亮得多，导致色阶在不同色相上深浅不一致，语义层做别名互换时会翻车。

**必须**在 **OKLCH**（或 LCH / HSLuv）中生成色阶。固定 L 值切换色相，视觉亮度才一致。CSS 已原生支持 `oklch(0.55 0.20 255)`。

判定标准：`blue/500` 与 `red/500` 并排时，应当是同一个"视觉重量"。

### 4.2 色阶档位必须有明确职责

**禁止**建了 11 级却只用 3 级。每一档必须在下表中有定义：

| 档位（12 级方案） | 职责 |
|---|---|
| 1–2 | 页面底色、subtle 背景 |
| 3–5 | 组件背景：default / hover / pressed |
| 6–8 | 边框：subtle / default / hover |
| 9–10 | 实心填充：default / hover（品牌主色位于 9） |
| 11 | 低对比前景：次要文字、图标 |
| 12 | 高对比前景：正文 |

这套结构的价值在于**对比度被内建进档位关系**：step 11 对 step 2 恒 ≥4.5:1，step 9 对白色恒 ≥3:1。配色时不必每次查对比度检查器。

若采用 50–950 的 11 级方案，**必须**在本节自行补齐等价职责表，不得留空。

### 4.3 对比度约束

| 场景 | 最低比值 |
|---|---|
| 正文 | 4.5:1 |
| 18px+ 或 14px bold | 3:1 |
| 图标、按钮边界、输入框描边等非文本 UI | 3:1 |
| 焦点环 | 对相邻两色均 ≥3:1（浅底深底都要可见） |

**禁用态是最常见的翻车点。** 应当降低不透明度但保持约 3:1 可读，**禁止**一味变浅至 2:1 以下。

### 4.4 深色模式规则

深色模式**不是**明色模式的反转。三条强制规则：

1. **降饱和**：同一品牌色在深底上必须降低 chroma，否则产生光晕与视觉振动
2. **禁用纯黑纯白**：底色用 `neutral/950`（#0A0A0A~#121212），文字用 `neutral/50`。纯黑白对比过高导致阅读疲劳
3. **层级表达方式反转**：Light 靠阴影表达"浮起"，Dark 靠**提亮**表达——越靠近用户的表面越亮。因此 `surface/raised` 在 Light 下比 `surface/default` 更白，在 Dark 下必须比它更亮

推论：语义变量的 Dark 值**禁止**机械取"色阶的镜像档位"，必须逐项判断。

### 4.5 on-color 配对

每个实心背景**必须**配一组前景变量，保证组合后对比度达标：

```
color/action/primary/bg
color/action/primary/fg     ← 放在上面的 bg 上一定达标
color/status/danger/bg
color/status/danger/fg
```

设计师选定背景即自动确定前景，从机制上杜绝"蓝底配深蓝字"。

---

## 5. 命名规范

### 5.1 通用规则

- 使用 `/` 分组，Figma 自动折叠为树状结构
- 全小写，单词间用连字符 `-`；**禁止**空格、驼峰、下划线
- 三段式 `类别/角色/变体`，最多不超过四段
- 语义名优先于描述名：用 `primary` 不用 `blue`，用 `danger` 不用 `red`
- **禁止**名称中携带具体值：不允许 `text-14`、`gray-e5e5e5`
- 交互状态统一用 `default / hover / pressed / disabled / selected` 五词，**禁止** `active` / `normal` / `click` 等同义词
- 尺寸档位统一用 `xs / sm / md / lg / xl / 2xl`，**禁止** `tiny` / `huge` / `normal`

### 5.2 颜色

**Primitives 层**（描述性，允许色相名）：

```
color/blue/1 … color/blue/12
color/neutral/1 … color/neutral/12
color/neutral/pure-white
color/neutral/pure-black
```

**Semantic 层**（角色性，按五个维度铺开）：

```
color/surface/default        页面底色
color/surface/raised         卡片、浮层
color/surface/sunken         凹陷区域
color/surface/overlay        遮罩

color/content/primary        正文与主图标
color/content/secondary      次要文字与图标
color/content/disabled       禁用态
color/content/inverse        反色前景
color/content/link           链接

color/border/subtle          弱分隔线
color/border/default         常规描边
color/border/strong          强调描边
color/border/focus           焦点环

color/action/primary/bg      + /fg /hover /pressed /disabled
color/action/secondary/bg    + 同上
color/action/ghost/bg        + 同上
color/action/danger/bg       + 同上

color/status/success/bg      + /fg /border
color/status/warning/bg      + 同上
color/status/danger/bg       + 同上
color/status/info/bg         + 同上
```

**使用 `content/` 而非 `text/`**，因为该层同时管辖文字与图标。

### 5.3 间距与尺寸

Primitives（以 4 为基数）：

```
space/0 = 0     space/1 = 4     space/2 = 8     space/3 = 12
space/4 = 16    space/5 = 20    space/6 = 24    space/8 = 32
space/10 = 40   space/12 = 48   space/16 = 64
```

Spacing 集合（语义映射）：

```
space/component/padding-sm | -md | -lg
space/component/gap-xs | -sm | -md
space/layout/section
space/layout/page-margin
```

### 5.4 圆角、层级、字号

```
radius/none = 0   radius/sm = 4   radius/md = 8
radius/lg = 12    radius/full = 9999

elevation/0 … elevation/4

font-size/xs = 12   /sm = 14   /md = 16
font-size/lg = 20   /xl = 24   /2xl = 32

line-height/tight = 1.2   /normal = 1.5   /loose = 1.75
```

### 5.5 布尔与字符串

```
flag/show-beta-badge
flag/is-compact
content-text/cta-label
content-text/product-name
```

字符串变量使用 `content-text/` 前缀，避免与颜色的 `content/` 命名空间冲突。

---

## 6. 模式规范

### 6.1 命名

模式名跨集合必须一致，首字母大写：

- 主题：`Light` / `Dark` / `HighContrast`
- 密度：`Default` / `Compact` / `Comfortable`
- 品牌：品牌代号本身，如 `Acme` / `Nova`

**禁止**保留 Figma 默认的 `Mode 1`。

### 6.2 完整性

新增模式后，该集合内**每一个**变量必须在新模式下有明确取值。Figma 会静默继承第一个模式的值，必须逐项确认——遗漏项在切换主题时才会暴露，是最难排查的缺陷类型。

### 6.3 挂载位置

- 页面级或顶层 Frame 挂主题模式
- 密度模式挂在需要切换的容器 Frame 上
- **禁止**在组件内部硬编码模式，组件必须保持继承，以便在任何主题下自适应

---

## 7. 作用域与可见性

每个变量创建后**必须**设置 Scoping：

| 变量 | 允许的作用域 |
|---|---|
| `color/content/*` | Text |
| `color/surface/*` | Frame fill、Shape fill |
| `color/border/*` | Stroke |
| `color/action/*/bg` | Frame fill、Shape fill |
| `color/action/*/fg` | Text |
| `space/*` | Gap、Padding |
| `radius/*` | Corner radius |
| `font-size/*` | Font size |
| Primitives 全部 | **无** |

`1. Primitives` 集合**必须**整体设为 hidden from publishing，从机制上杜绝越层使用——这是比"写规范让大家遵守"更可靠的约束。

---

## 8. 与代码的映射

### 8.1 结构同构

Figma 侧的每个结构在 CSS 中都有精确对应物：

| Figma | CSS |
|---|---|
| `1. Primitives` 集合 | `:root` 中的原始值 |
| `2. Semantic` 的 Light 模式 | `:root` 中的语义变量 |
| `2. Semantic` 的 Dark 模式 | `[data-theme="dark"]` 覆盖块 |
| 在某个 Frame 上切换模式 | 在某个 DOM 元素上设置 `data-theme` |
| 变量别名引用 | `var(--xxx)` |
| Brand × Theme 双集合 | `[data-brand="acme"][data-theme="dark"]` |

产物示例：

```css
:root {
  /* Primitives */
  --blue-9:  oklch(0.55 0.20 255);
  --blue-10: oklch(0.50 0.20 255);
  --neutral-1:  oklch(0.99 0 0);
  --neutral-12: oklch(0.15 0 0);

  /* Semantic — Light */
  --color-surface-default:    var(--neutral-1);
  --color-content-primary:    var(--neutral-12);
  --color-action-primary-bg:  var(--blue-9);
  --color-action-primary-fg:  var(--neutral-1);
}

[data-theme="dark"] {
  --color-surface-default:    var(--neutral-12);
  --color-content-primary:    var(--neutral-1);
  --color-action-primary-bg:  var(--blue-10);
}
```

### 8.2 导出链路

```
Figma Variables
   ↓  Tokens Studio 插件 / Figma Variables REST API
tokens.json（W3C Design Tokens 格式：$value / $type / {alias}）
   ↓  Style Dictionary
CSS 变量 · TS 常量 · iOS/Android 资源
```

**Figma 是唯一真源。** token 文件由导出生成，**禁止**在代码中手动修改 token——任何手改都会在下次导出时被覆盖。

### 8.3 Code Syntax

颜色与间距变量**必须**在创建时填写 Web 的 Code Syntax（如 `var(--color-action-primary-bg)`）。开发在 Dev Mode 点选图层即可读到代码名，而非 `color/action/primary/bg`。此字段**禁止**留到交接阶段才补。

### 8.4 Tailwind v4

若项目使用 Tailwind v4，在 `@theme` 中直接消费 CSS 变量，不再需要配置文件翻译：

```css
@theme {
  --color-action-primary: var(--blue-9);
}
```

生成 `bg-action-primary` / `text-action-primary` 等工具类。

---

## 9. 与组件的绑定

### 9.1 铁律：组件只消费语义层

```tsx
/* ✅ */ className="bg-surface-raised border-border-default text-content-primary"
/* ❌ */ className="bg-white border-gray-200 text-gray-900"
```

这条与第 7 节"设计师只绑语义层"是**同一条规则的两个表达**。两侧都守住，主题切换才是零成本；任何一侧破例，都会在深色模式或换肤时暴露。

### 9.2 Figma 变体与代码 props 必须同名同值

| Figma | 代码 |
|---|---|
| Variant 属性 `Variant = Primary` | `variant="primary"` |
| Variant 属性 `Size = Medium` | `size="md"` |
| Boolean 属性 `Show Icon` | `showIcon` |
| Instance swap `Icon` | `icon` prop |
| Text 属性 `Label` | `children` |

命名对齐是零成本的。若 Figma 叫 `Type = Fill` 而代码叫 `variant="primary"`，每次交接都要人肉翻译，长期必然漂移。**组件命名必须在建组件时定，评审卡点。**

### 9.3 状态不做成 Variant

Figma 的 variant 是枚举的笛卡尔积（3 variant × 3 size × 5 state = 45 个实例），代码是组合式的。`hover` / `pressed` 通常由 CSS 伪类处理，**禁止**塞进主组件的 variant 维度；应当放在独立的 states 展示页供设计评审。

---

## 10. 日常使用规则

1. 绑定图层时只从 `2. Semantic` 与 `3. Spacing` 中选取
2. 找不到合适的语义变量时，**禁止**退回绑原始值，走第 11 节新增流程
3. 组件内部不锁定模式，保证放到任何主题下自适应
4. 自动布局的 padding 与 gap **必须**绑变量，**禁止**手填数字
5. 一次性装饰值写死即可，不入库

---

## 11. 新增、变更与废弃流程

### 新增

1. **判断是否需要**：会随主题变化吗？会被复用三次以上吗？两者皆否 → 不建变量
2. **确定层级**：是新的原始值，还是已有原始值的新角色？多数情况是后者，只需在 Semantic 层新增别名
3. **检查近义重名**：搜索已有变量，避免 `border/light` 与 `border/subtle` 并存
4. **补齐所有模式**
5. **设置 Scoping 与 Code Syntax**
6. **评审**：由设计系统 owner 确认命名，同步开发确认代码侧命名一致
7. **发布并写变更说明**

### 变更

重命名、删除、改变引用关系属于破坏性变更，**必须**提前通知所有消费方，并与前端的 token 发版对齐节奏。

### 废弃

**禁止**直接删除。先重命名加前缀 `deprecated/`，发布并通知，观察一个迭代周期后再删除。

---

## 12. 发布与版本

- Publish **必须**填写变更说明，格式：`新增 X 项 / 修改 Y 项 / 废弃 Z 项 + 一句话原因`
- 代码侧 token 包使用 Changesets 管理版本，按 semver 升版；破坏性变更升 major
- 业务文件通过 `Assets > Variables` 启用库，应当统一升级节奏

---

## 13. 质量防护

规范靠人遵守会失效，必须有机制拦截：

| 断裂点 | 防护手段 |
|---|---|
| 设计师加了变量，代码里没有 | CI 对比 `tokens.json` diff，缺失则阻断合并 |
| 图层 detach 了变量，写死色值 | 交付前用插件（Design Lint 等）全量扫描 |
| 代码中 hardcode hex | ESLint / Stylelint 规则禁止裸色值 |
| 变量名与 token 名不一致 | 以导出脚本为唯一来源，禁止手写 token |
| 组件变体名与 props 不一致 | 建组件时定名，评审卡点 |
| 越层使用原始值 | Primitives 集合不发布 |
| 组件视觉意外变更 | Storybook + 视觉回归测试（Chromatic / Playwright） |

---

## 14. 提交前检查清单

- [ ] 变量位于正确的集合层级
- [ ] 全小写 + 连字符 + `/` 分组，三段式
- [ ] 名称不含具体数值或色相名（Primitives 除外）
- [ ] 语义层/组件层全部使用别名，无写死色值
- [ ] 色阶在 OKLCH 中生成，同档位跨色相视觉重量一致
- [ ] 每个档位在职责表中有定义
- [ ] 正文 ≥4.5:1，非文本 UI ≥3:1，禁用态 ≥3:1
- [ ] 实心背景均有配对的 `/fg` 变量
- [ ] Dark 值逐项确认，非镜像档位；已降饱和；未用纯黑白
- [ ] 该集合的每个模式下都有明确取值
- [ ] Scoping 已设置，非默认全开
- [ ] Code Syntax（Web）已填写
- [ ] 无与现有变量语义重叠的近义名
- [ ] 依赖方向单向，无跨层或反向引用
- [ ] 组件变体名与代码 props 一致
- [ ] Publish 变更说明已填写

---

## 附录 A：新库搭建顺序

1. 与前端共同确认集合与模式架构（这一步等价于确定 CSS 结构）
2. 清点"会一起变化的东西"：表面、前景、描边、焦点环、间距、圆角
3. 在 OKLCH 中生成色阶，建 `1. Primitives`，单模式
4. 建 `2. Semantic`，先加 Light/Dark 模式，再逐个用别名填值
5. 建 `3. Spacing`，配置密度模式
6. 按需建 `4. Brand` / `5. Component`
7. 全量设置 Scoping 与 Code Syntax，隐藏 Primitives
8. 配置导出链路（Tokens Studio → Style Dictionary → CSS）
9. Publish，在一个真实页面上完整验证明暗切换与密度切换
10. 接入第 13 节的自动化防护

## 附录 B：正反例对照

| 反例 | 问题 | 正例 |
|---|---|---|
| `Blue Primary` | 大写、空格、描述性命名 | `color/action/primary/bg` |
| `text-14` | 名称携带具体值 | `font-size/sm` |
| 按钮背景绑 `color/blue/9` | 越层使用原始值 | 绑 `color/action/primary/bg` |
| `padding-normal` | 档位词不在约定表内 | `space/component/padding-md` |
| Dark 值取 Light 的镜像档位 | 未降饱和，产生光晕 | 逐项判断并降 chroma |
| Dark 底色用 `#000000` | 对比过高，阅读疲劳 | `neutral/12`（#0A0A0A~#121212） |
| Dark 下 `surface/raised` 比 default 更深 | 层级表达未反转 | Dark 下必须更亮 |
| 部分变量在 Dark 模式未填值 | 静默继承 Light 值 | 逐项确认全部模式 |
| `Mode 1` / `Mode 2` | 未命名模式 | `Light` / `Dark` |
| 组件内锁定 Light 模式 | 无法响应父级主题切换 | 保持继承 |
| Figma `Type = Fill` vs 代码 `variant="primary"` | 命名不对齐，交接需翻译 | 两侧同名同值 |
| hover/pressed 做成 Figma variant | 变体爆炸，与代码模型不符 | 交由 CSS 伪类，另设 states 展示页 |
