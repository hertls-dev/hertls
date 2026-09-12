export type Language = 'en' | 'zh';

export const translations = {
  en: {
    language: {
      label: 'Language',
      english: 'EN',
      chinese: '中文'
    },
    sidebar: {
      title: 'Figma Studio',
      description: 'Spec-compliant Variables, separate Styles, and managed Bindings.',
      nav: {
        overview: 'Overview',
        variables: 'Variables',
        styles: 'Styles',
        bindings: 'Bindings',
        importExport: 'Import / Export',
        specGate: 'Spec Gate',
        payloads: 'Payloads'
      }
    },
    overview: {
      eyebrow: 'React frontend · Figma Variables · Right-panel Styles',
      title: 'Create Variables and Styles separately, then connect them through Bindings.',
      description:
        'Variables are the value layer: collections, modes, variables and aliases can be created in one action. This starter follows the uploaded Figma variable spec: numbered collections, semantic aliases, explicit scoping and Web Code Syntax. Styles remain separate right-panel Figma resources.',
      stats: {
        collections: 'collections',
        variables: 'variables',
        styles: 'styles',
        bindings: 'bindings'
      },
      flow: [
        '1. Create Variables',
        '2. Create Styles',
        '3. Bind Styles to Variables',
        '4. Import / Export',
        '5. Spec Gate'
      ]
    },
    variables: {
      title: '1. Variables Manager',
      description:
        'Variables are the value layer, created as Primitives → Semantic → Spacing → Brand → Component.',
      collectionCount: 'collections',
      policy: {
        sourceOfTruth: 'Source of truth',
        primitiveMode: 'Primitive mode',
        semanticModes: 'Semantic modes',
        scopesRequired: 'Scopes required',
        codeSyntaxRequired: 'Web Code Syntax required'
      },
      table: {
        variable: 'Variable',
        type: 'Type',
        scopes: 'Scopes',
        webSyntax: 'Web syntax',
        modeValues: 'Mode values',
        none: 'none',
        hidden: 'hidden from publishing',
        publishable: 'publishable'
      },
      ramp: {
        title: 'UI system color ramp generator',
        description:
          'Start from system-level color decisions, not arbitrary swatches. Core colors are required; conditional colors need their own hue only when the product uses that feedback or brand role heavily.',
        primitiveName: 'Figma variable group',
        baseHex: 'Base Hex',
        semanticTargets: 'Semantic targets',
        priority: {
          core: 'Core',
          conditional: 'Conditional',
          optional: 'Optional'
        },
        copyJson: 'Copy JSON',
        copied: 'Copied',
        invalidHex: 'Use a valid 3 or 6 digit Hex color.',
        baseStep: 'base',
        roles: {
          neutral: 'Neutral',
          primary: 'Primary',
          success: 'Success',
          warning: 'Warning',
          danger: 'Danger',
          info: 'Info',
          accent: 'Accent',
          secondary: 'Secondary brand',
          chart: 'Chart series'
        },
        roleUsage: {
          neutral: 'Foundation for surfaces, text, icons, borders, overlays, disabled states',
          primary: 'Brand-driving action color for main CTAs, links, selected states, focus rings',
          success: 'Use when success states appear often enough to need consistent backgrounds, text, and borders',
          warning: 'Use when attention, pending, or risk states are frequent product language',
          danger: 'Use for destructive actions, errors, validation failures, and critical status',
          info: 'Use for neutral notices, tips, help states, and informational banners',
          accent: 'Use for product moments that should not compete with primary actions',
          secondary: 'Use only when the brand has a true second hue; otherwise map secondary actions to neutral or primary tints',
          chart: 'Use for dashboards and data visualization; expand into multiple chart ramps only when needed'
        }
      },
      primitives: {
        eyebrow: 'Primitive setup',
        title: 'Confirm Primitives before creating variables',
        description:
          'Fill only the base system decisions first. After color ramps and numeric scales are confirmed, the full Primitives collection can be generated cleanly.',
        syncToPrimitives: 'Sync to Primitives',
        syncBlocked: 'Fix the base Hex for {roles} first — an unparseable colour would drop its whole ramp and strand every semantic alias pointing at it.',
        synced: 'Synced',
        colorStep: 'Color system creation',
        valueStep: 'Number, spacing and type scales',
        valuesTitle: 'Primitive value editor',
        valuesDescription:
          'Edit compact presets for spacing, sizes, radius, border width, typography, opacity and elevation. These become single-mode Value variables.',
        groups: {
          space: 'Spacing',
          size: 'Size',
          radius: 'Radius',
          border: 'Border width',
          fontSize: 'Font size',
          lineHeight: 'Line height',
          opacity: 'Opacity',
          blur: 'Blur radius',
          elevation: 'Elevation'
        },
        groupDescriptions: {
          space: 'Base 4px spacing scale for gap and padding aliases.',
          size: 'Reusable control and icon dimensions.',
          radius: 'Corner radius primitives for components and surfaces.',
          border: 'Stroke widths for dividers, default borders, emphasis and focus rings.',
          fontSize: 'Text size primitives still referenced by text styles.',
          lineHeight: 'Line-height values paired with each font-size token.',
          opacity: 'State and overlay alpha values.',
          blur: 'Shadow blur radii, in pixels, that effect styles bind to.',
          elevation: 'Numeric elevation levels for effect mapping.'
        }
      },
      semantic: {
        eyebrow: 'Semantic setup',
        title: 'Create Semantic from existing Primitives',
        description:
          'Semantic variables describe UI roles across surfaces, content, borders, actions, forms, selection and statuses. Every Light and Dark value is an alias to Primitives.',
        syncToSemantic: 'Sync to Semantic',
        synced: 'Synced',
        token: 'Semantic token',
        target: 'Aliased step',
        scopes: 'Scopes',
        coverageTitle: 'Component coverage check',
        coverageDescription:
          'Uses common Ant Design component families as a practical checklist. Missing tokens should be added to Semantic only when shared by multiple components.',
        covered: 'Covered',
        missing: 'missing',
        coverageGroups: {
          general: 'General',
          layout: 'Layout',
          navigation: 'Navigation',
          dataEntry: 'Data Entry',
          dataDisplay: 'Data Display',
          feedback: 'Feedback',
          other: 'Other'
        },
        coverageDimensions: {
          color: 'Color roles',
          state: 'Interaction states',
          layout: 'Spacing & radius (Spacing)'
        },
        unusedTitle: 'Unreferenced tokens',
        unusedDescription:
          'Reverse check: Semantic and Spacing tokens that no component family claims. Either map them to a family or drop them from the collection.',
        allReferenced: 'All referenced',
        unreferenced: 'unreferenced'
      },
      spacing: {
        eyebrow: 'Spacing setup',
        title: 'Create density-aware Spacing and Radius',
        description:
          'Spacing variables map layout roles to primitives. The Default mode aliases Primitives; Compact and Comfortable carry literal overrides so density can be switched per frame.',
        syncToSpacing: 'Sync to Spacing',
        synced: 'Synced',
        token: 'Spacing token',
        modes: {
          default: 'Default (alias)',
          compact: 'Compact',
          comfortable: 'Comfortable'
        }
      },
      brand: {
        eyebrow: 'Brand setup',
        title: 'Create the optional Brand overlay',
        description:
          'Each product is one mode. A product picks the hue ramp its brand tokens resolve against, so adding a product is a name plus a ramp — every value stays an alias to Primitives.',
        syncToBrand: 'Sync to Brand',
        synced: 'Synced',
        token: 'Brand token',
        productName: 'Product name',
        productPlaceholder: 'Product',
        productRamp: 'Brand hue',
        addProduct: 'Add product',
        removeProduct: 'Remove',
        syncBlocked: 'Give every product a distinct name before syncing — the name becomes the Figma mode.'
      },
      component: {
        eyebrow: 'Component setup',
        title: 'Create component-internal tokens',
        description:
          'Component variables are the only layer a component binds to directly. Each one aliases the consumable tier — Semantic, Spacing or Brand — so a component never reaches a primitive.',
        syncToComponent: 'Sync to Component',
        synced: 'Synced',
        token: 'Component token',
        source: 'Source collection',
        target: 'Aliased token'
      }
    },
    styles: {
      title: '2. Styles Manager',
      description: 'Styles are right-panel Figma resources: Paint, Text, Effect and Grid. They are created separately from Variables.',
      count: 'styles',
      paint: 'Paint Styles',
      text: 'Text Styles',
      effect: 'Effect Styles',
      grid: 'Grid Styles'
    },
    bindings: {
      title: '3. Bindings Manager',
      description: 'Bindings are the bridge layer: they connect existing Variables to supported properties of existing Styles.',
      count: 'bindings',
      table: {
        style: 'Style',
        property: 'Property',
        variable: 'Variable',
        note: 'Note'
      }
    },
    importExport: {
      title: '4. Import / Export',
      description: 'Exports are split into Variables, Styles and Bindings payloads so the two Figma concepts do not collapse together.',
      invalidJson: 'Invalid token library JSON. Expected meta, variables, styles and bindings.',
      actions: {
        variables: 'Export Variables payload',
        styles: 'Export Styles payload',
        bindings: 'Export Bindings payload',
        createAll: 'Export Create All payload',
        restDraft: 'Export REST Variables draft',
        portableTokens: 'Export portable tokens',
        figmaDtcg: 'Export Figma import bundle (manifest + variables)',
        importLibrary: 'Import token library'
      }
    },
    payloads: {
      variables: {
        title: 'Variables payload',
        description: 'Creates Figma Variables only. It does not create right-panel Styles.'
      },
      styles: {
        title: 'Styles payload',
        description: 'Creates right-panel Figma Styles only. It does not create Variables.'
      },
      bindings: {
        title: 'Bindings payload',
        description: 'Runs Style → Variable bindings only.'
      },
      createAll: {
        title: 'Create all payload',
        description: 'Creates Variables, creates Styles, then binds them in order.'
      },
      restDraft: {
        title: 'REST Variables draft',
        description: 'Draft payload for a backend route that calls the Figma REST Variables API.'
      }
    },
    validation: {
      title: '5. Spec Gate',
      subtitle: 'Pre-submit Checklist',
      description:
        'A pre-submit checklist based on the uploaded Figma variable spec. Automated checks block creation; manual review items must be confirmed before publishing.',
      summary: {
        errors: 'errors',
        warnings: 'warnings',
        reviews: 'manual reviews',
        passes: 'passes'
      },
      severity: {
        error: 'Blocker',
        warning: 'Warning',
        review: 'Review',
        pass: 'Pass'
      }
    }
  },
  zh: {
    language: {
      label: '语言',
      english: 'EN',
      chinese: '中文'
    },
    sidebar: {
      title: 'Figma Studio',
      description: 'Variables 规范创建、Styles 独立创建、Bindings 分层管理工具。',
      nav: {
        overview: '概览',
        variables: '变量',
        styles: '样式',
        bindings: '绑定关系',
        importExport: '导入 / 导出',
        specGate: '变量规范检查',
        payloads: 'Payload 预览'
      }
    },
    overview: {
      eyebrow: 'React 前端 · Figma Variables · 右侧面板 Styles',
      title: 'Variables 和 Styles 分开创建，再通过 Bindings 连接。',
      description:
        'Variables 是值层，可以一键创建 collection、mode、variable 与 alias。项目按上传的《Figma 变量创建规范》执行：集合必须数字前缀，语义层必须用 alias，变量必须设置 scoping，颜色与间距必须带 Web Code Syntax。Styles 仍是 Figma 右侧面板资源，需要单独创建。',
      stats: {
        collections: 'collections',
        variables: 'variables',
        styles: 'styles',
        bindings: 'bindings'
      },
      flow: [
        '1. 创建 Variables',
        '2. 创建 Styles',
        '3. 绑定 Styles 到 Variables',
        '4. 导入 / 导出',
        '5. 变量规范检查'
      ]
    },
    variables: {
      title: '1. Variables 管理',
      description: 'Variables 是值层：按 Primitives → Semantic → Spacing → Brand → Component 的规范架构创建。',
      collectionCount: 'collections',
      policy: {
        sourceOfTruth: '唯一真源',
        primitiveMode: 'Primitives 模式',
        semanticModes: 'Semantic 模式',
        scopesRequired: '必须设置 Scoping',
        codeSyntaxRequired: '必须填写 Web Code Syntax'
      },
      table: {
        variable: '变量',
        type: '类型',
        scopes: '作用域',
        webSyntax: 'Web 代码名',
        modeValues: 'Mode 取值',
        none: '无',
        hidden: '隐藏发布',
        publishable: '可发布'
      },
      ramp: {
        title: 'UI 系统色阶生成器',
        description: '从系统级颜色决策出发，而不是随意加色块。核心色必需；条件色只有在产品高频使用对应反馈或品牌角色时，才需要独立色相。',
        primitiveName: 'Figma 变量组名称',
        baseHex: '基础 Hex',
        semanticTargets: '语义目标',
        priority: {
          core: '核心',
          conditional: '条件必需',
          optional: '可选'
        },
        copyJson: '复制 JSON',
        copied: '已复制',
        invalidHex: '请输入有效的 3 位或 6 位 Hex 色值。',
        baseStep: '主色',
        roles: {
          neutral: '中性色',
          primary: '主色',
          success: '成功色',
          warning: '警告色',
          danger: '危险色',
          info: '信息色',
          accent: '强调色',
          secondary: '第二品牌色',
          chart: '图表色'
        },
        roleUsage: {
          neutral: '承载表面、文字、图标、边框、遮罩、禁用态，是 UI 系统骨架',
          primary: '承载主 CTA、链接、选中态、焦点环，是品牌与操作的主驱动色',
          success: '当成功状态高频出现，并需要统一背景、前景、边框时启用',
          warning: '当注意、待处理、风险状态是产品高频语言时启用',
          danger: '承载破坏性操作、错误、校验失败、关键状态',
          info: '承载中性通知、提示、帮助状态、信息横幅',
          accent: '承载不应抢主操作的产品高光、推荐、特色状态',
          secondary: '只有品牌确实存在第二色相时启用；否则次要操作应映射到 neutral 或 primary 浅色档',
          chart: '面向仪表盘和数据可视化；只有确实有图表需求时再扩成多组图表色阶'
        }
      },
      primitives: {
        eyebrow: 'Primitives 前置设置',
        title: '先确认 Primitives，再创建变量',
        description: '只先填写系统最基础的原子决策。颜色色阶和数字尺度确认后，后面就可以干净生成完整的 Primitives 集合。',
        syncToPrimitives: '同步到 Primitives',
        syncBlocked: '请先修正 {roles} 的基准 Hex——无法解析的颜色会让整条色阶消失，所有指向它的语义别名都会悬空。',
        synced: '已同步',
        colorStep: '颜色体系创建',
        valueStep: '数字、间距、字号等尺度',
        valuesTitle: 'Primitives 数值编辑',
        valuesDescription: '用紧凑预设编辑间距、尺寸、圆角、描边、字号、行高、透明度、层级。它们都会进入单模式 Value 变量。',
        groups: {
          space: '间距',
          size: '尺寸',
          radius: '圆角',
          border: '描边宽度',
          fontSize: '字号',
          lineHeight: '行高',
          opacity: '透明度',
          blur: '模糊半径',
          elevation: '层级'
        },
        groupDescriptions: {
          space: '以 4px 为基准，供 gap 和 padding 语义变量引用。',
          size: '可复用的控件高度与图标尺寸。',
          radius: '组件和表面的圆角原子值。',
          border: '分隔线、常规描边、强调描边和焦点环线宽。',
          fontSize: '字号原子值，后续供 Text Styles 引用。',
          lineHeight: '与每个 font-size 档位配对的行高值。',
          opacity: '状态和遮罩的透明度值。',
          blur: '阴影模糊半径（像素），供 Effect Style 绑定。',
          elevation: '供 Effect 映射使用的数字层级。'
        }
      },
      semantic: {
        eyebrow: 'Semantic 创建',
        title: '根据已有 Primitives 创建 Semantic',
        description: 'Semantic 变量覆盖表面、内容、边框、操作、表单、选择态和状态反馈。Light 和 Dark 的每个取值都 alias 到 Primitives。',
        syncToSemantic: '同步到 Semantic',
        synced: '已同步',
        token: 'Semantic token',
        target: '引用的档位',
        scopes: '作用域',
        coverageTitle: '组件覆盖检查',
        coverageDescription: '参考 Ant Design 常见组件族作为实用检查清单。只有多个组件共享的缺口，才应补进 Semantic。',
        covered: '已覆盖',
        missing: '缺失',
        coverageGroups: {
          general: '通用',
          layout: '布局',
          navigation: '导航',
          dataEntry: '数据录入',
          dataDisplay: '数据展示',
          feedback: '反馈',
          other: '其他'
        },
        coverageDimensions: {
          color: '颜色角色',
          state: '交互状态',
          layout: '间距与圆角（Spacing）'
        },
        unusedTitle: '未被引用的 token',
        unusedDescription:
          '反向校验：Semantic 与 Spacing 中没有任何组件族认领的 token。要么归入某个组件族，要么从集合中删除。',
        allReferenced: '全部已引用',
        unreferenced: '个未引用'
      },
      spacing: {
        eyebrow: 'Spacing 设置',
        title: '创建密度感知的间距与圆角',
        description:
          'Spacing 变量把布局角色映射到基础值。Default 模式引用 Primitives；Compact 与 Comfortable 写入具体数值，以便按画板切换密度。',
        syncToSpacing: '同步到 Spacing',
        synced: '已同步',
        token: 'Spacing token',
        modes: {
          default: 'Default（别名）',
          compact: 'Compact',
          comfortable: 'Comfortable'
        }
      },
      brand: {
        eyebrow: 'Brand 设置',
        title: '创建可选的 Brand 覆盖层',
        description:
          '一个产品即一个模式。产品选定自己的品牌色阶，brand token 按档位自动解析；新增产品只需填名称并选色阶，取值始终是 Primitives 的别名。',
        syncToBrand: '同步到 Brand',
        synced: '已同步',
        token: 'Brand token',
        productName: '产品名称',
        productPlaceholder: '产品',
        productRamp: '品牌色阶',
        addProduct: '新增产品',
        removeProduct: '删除',
        syncBlocked: '同步前请为每个产品填写不重复的名称——名称会成为 Figma 里的模式名。'
      },
      component: {
        eyebrow: 'Component 设置',
        title: '创建组件内部 token',
        description:
          'Component 是组件唯一直接绑定的层。每个取值都引用可消费层——Semantic、Spacing 或 Brand，因此组件永远不会越层触碰 Primitives。',
        syncToComponent: '同步到 Component',
        synced: '已同步',
        token: 'Component token',
        source: '来源集合',
        target: '引用的 token'
      }
    },
    styles: {
      title: '2. Styles 管理',
      description: 'Styles 是 Figma 右侧面板资源：Paint / Text / Effect / Grid，需要独立于 Variables 创建。',
      count: 'styles',
      paint: 'Paint Styles',
      text: 'Text Styles',
      effect: 'Effect Styles',
      grid: 'Grid Styles'
    },
    bindings: {
      title: '3. Bindings 管理',
      description: 'Bindings 是桥接层：把已经创建的 Variables 绑定到已有 Styles 的具体属性上。',
      count: 'bindings',
      table: {
        style: 'Style',
        property: '属性',
        variable: 'Variable',
        note: '备注'
      }
    },
    importExport: {
      title: '4. 导入 / 导出',
      description: '导出动作拆成 Variables、Styles、Bindings 三种 payload，避免把两个 Figma 概念混在一起。',
      invalidJson: '无效的 token library JSON。需要包含 meta、variables、styles 和 bindings。',
      actions: {
        variables: '导出 Variables payload',
        styles: '导出 Styles payload',
        bindings: '导出 Bindings payload',
        createAll: '导出 Create All payload',
        restDraft: '导出 REST Variables 草案',
        portableTokens: '导出 portable tokens',
        figmaDtcg: '导出 Figma 导入包（manifest + 变量）',
        importLibrary: '导入 token library'
      }
    },
    payloads: {
      variables: {
        title: 'Variables payload',
        description: '只创建 Figma Variables，不创建右侧 Styles。'
      },
      styles: {
        title: 'Styles payload',
        description: '只创建 Figma 右侧面板 Styles，不创建 Variables。'
      },
      bindings: {
        title: 'Bindings payload',
        description: '只执行 Style → Variable 绑定。'
      },
      createAll: {
        title: 'Create all payload',
        description: '依次创建 Variables、Styles，并绑定二者。'
      },
      restDraft: {
        title: 'REST Variables 草案',
        description: '仅用于后端调用 Figma REST Variables API 的草案。'
      }
    },
    validation: {
      title: '5. 变量规范检查',
      subtitle: '提交前检查清单',
      description: '基于上传的《Figma 变量创建规范》生成提交前检查清单。自动检查项用于阻断创建，人工复核项需要发布前确认。',
      summary: {
        errors: '阻断项',
        warnings: '警告项',
        reviews: '人工复核',
        passes: '通过项'
      },
      severity: {
        error: '阻断',
        warning: '警告',
        review: '复核',
        pass: '通过'
      }
    }
  }
};

export type AppCopy = (typeof translations)['en'];

export function getCopy(language: Language): AppCopy {
  return translations[language];
}
