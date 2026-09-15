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
        brand: 'Brand',
        system: 'System',
        check: 'Check',
        export: 'Export'
      }
    },
    overview: {
      eyebrow: 'React frontend · Figma Variables · Right-panel Styles',
      title: 'Create Variables and Styles separately, then connect them through Bindings.',
      description: 'One brand colour becomes a full, spec-compliant Figma variable system — collections, aliases, scopes and Web Code Syntax included.',
      health: {
        ready: 'Ready to export',
        blocked: '{count} blocking problems — export disabled',
        warnings: '{count} warnings',
        unsynced: '{count} unsynced changes'
      },
      restored: 'Restored your library from {when}. Every change is saved in this browser.',
      reset: 'Reset to demo library',
      status: {
        demo: 'This is the demo library — explore freely.',
        customized: 'This library has been customized.'
      },
      confirmReset: 'Reset to the demo library? Your current changes will be lost.',
      justReset: 'Reset. Start exploring from the brand colour above.'
    },
    stepBar: {
      label: 'Progress',
      status: {
        notStarted: 'Not started',
        inProgress: 'In progress',
        visited: 'Visited',
        done: 'Done'
      }
    },
    healthBar: {
      label: 'Library health',
      errors: '{count} errors',
      warnings: '{count} warnings',
      unsynced: '{count} unsynced',
      exportReady: 'Ready to export',
      exportBlocked: 'Fix {count} problems to export'
    },
    disclosure: {
      roles: 'roles',
      tokens: 'tokens',
      products: 'products',
      variables: 'variables',
      styles: 'styles',
      bindings: 'bindings',
      passing: 'passing',
      showPassing: 'Passing checks',
      colourScales: 'Numeric scales',
      roleTable: 'Role table',
      coverage: 'Component coverage',
      collections: 'Collections in this library',
      needsAttention: 'need attention',
      clear: 'all clear'
    },
    variables: {
      fontFamily: {
        title: 'Global typeface',
        label: 'Font',
        nameLabel: 'Family name',
        custom: 'Other — type a name',
        groups: {
          ui: 'Interface sans — Latin',
          cjk: 'Chinese, Japanese, Korean'
        },
        description:
          'One typeface for the system. The name becomes a Figma STRING variable scoped to FONT_FAMILY, and every text style binds its font family to it — so changing the font is one edit, not six.',
        preview: 'The quick brown fox jumps over the lazy dog. 0123456789',
        note: 'Every listed family is a Google Font, so Figma has it without an upload, and every one is OFL or Apache 2.0 — free to ship commercially. For anything else, type the family name exactly as Figma spells it: a near miss resolves to nothing and the import says so only as a warning.'
      },
      iconLibrary: {
        title: 'Icon sets',
        weightLabel: 'Weight',
        defaultBadge: 'default',
        description:
          'Tick as many icon sets as the system uses, or none at all. Both ship as icon fonts, so each choice is a font family — a Figma STRING variable scoped to FONT_FAMILY. The first set ticked is what icon-family/default resolves to.',
        previewLabel: 'sample icons',
        countLabel: 'icons',
        note: 'Phosphor registers a separate family per weight, so the weight is part of the family name. Ticking a set here creates its token; whether Figma also gets a page of icon components is a switch in the import dialog. The page draws vectors, so no font install is needed.',
        emptyNote: 'No icon set chosen, so the library carries no icon token. Both sets still travel in every export, so you can build the "Icons Library" page from the import dialog anyway, and adopt a set here later.'
      },
      title: '1. Variables Manager',
      description: 'Theme → Scale → Semantic → Brand → Component. One mode axis per layer.',
      collectionCount: 'collections',
      policy: {
        sourceOfTruth: 'Source of truth',
        scopesRequired: 'Scopes required',
        codeSyntaxRequired: 'Web Code Syntax required'
      },
      diagram: {
        ariaLabel: 'Variable layer architecture: Theme, Scale, Semantic, Brand, Component',
        notCreated: 'Not created yet',
        aliasHint: 'Semantic, Brand and Component each alias back to an earlier layer — never forward.'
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
          'Start from system-level color decisions, not arbitrary swatches. Core colors are required; conditional colors need their own hue only when the product uses that feedback or brand role heavily. Every scale is built in OKLCH, so one lightness curve serves all nine hues and a step reads as the same step whichever role it belongs to.',
        primitiveName: 'Figma variable group',
        baseColor: 'Base colour — Hex or OKLCH',
        asOklch: 'Show as OKLCH',
        asHex: 'Show as Hex',
        outOfGamut: 'chroma reduced to fit sRGB',
        themes: 'Light row above, Dark row below — the two scales share every step meaning',
        showDetail: 'Show the full 12-step ramps',
        generate: {
          title: 'Generate the system from one brand colour',
          description:
            'Most teams decide one colour and pick the other eight by eye. Give the primary and the rest are derived from it: a neutral tinted by the brand, status colours that stay red, green, amber and blue but carry a trace of it, and eight chart hues spaced by the golden angle. Every generated value stays editable below.',
          modes: {
            generated: 'Generate from primary',
            manual: 'Advanced manual setup'
          },
          primaryLabel: 'Primary brand colour — Hex or OKLCH',
          strategyLabel: 'Strategy',
          strategyHint:
            'Strategy changes only the derived colours — never the primary. Conservative pulls chroma, accent distance and neutral tint down; expressive pushes them up.',
          strategies: {
            conservative: 'Conservative',
            balanced: 'Balanced',
            expressive: 'Expressive'
          },
          action: 'Generate system',
          generated: 'Generated',
          preview: 'Generated seed preview',
          collision:
            'These roles came out the same colour: {pairs}. A status hue is its meaning and cannot be moved to dodge the brand, and the brand is not this tool\'s to change — so set one of them by hand below.',
          chartNote:
            'Eight hues are distinguishable to most readers, not to all — no eight-hue palette survives colour vision deficiency intact. A chart must carry a second channel: direct labels, distinct shapes or stroke patterns, or annotation.',
          overwriteNote:
            'Generating overwrites every role below. Nothing changes until you press it, so a hand-tuned palette survives editing the primary.',
          achromatic:
            'This brand colour has no usable hue — at that chroma the angle is rounding noise. The primary is kept exactly as typed; everything derived from it falls back to a violet.'
        },
        onColor: 'Measured on-colour',
        alphaRamp: 'Neutral alpha — shadows and scrims',
        against: {
          white: 'white text',
          ink: 'ink text'
        },
        semanticTargets: 'Semantic targets',
        priority: {
          core: 'Core',
          conditional: 'Conditional',
          optional: 'Optional'
        },
        copyJson: 'Copy JSON',
        copied: 'Copied',
        invalidBase: 'Use a 3 or 6 digit Hex colour, or CSS oklch() — for example oklch(72% 0.15 232).',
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
        chartSeries: 'Chart series {n}',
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
        title: 'Theme and Scale: the values everything else aliases',
        description: 'Colour scales become Theme (with the Light/Dark switch); numeric scales become Scale (no modes).',
        syncToPrimitives: 'Sync Theme and Scale',
        syncBlocked: 'Fix the base Hex for {roles} first — an unparseable colour would drop its whole ramp and strand every semantic alias pointing at it.',
        synced: 'Synced',
        colourLivesInBrand: 'The {count} colour ramps generated on the Brand step are included in this sync — edit them there.',
        valueStep: 'Number, spacing and type scales',
        fontStep: 'Typeface',
        iconStep: 'Icon set',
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
          opacity: 'Ten-step alpha ramp. States and scrims pick a step in Semantic.',
          blur: 'Shadow blur radii, in pixels, that effect styles bind to.',
          elevation: 'Numeric elevation levels for effect mapping.'
        }
      },
      semantic: {
        eyebrow: 'Semantic setup',
        title: 'Semantic: the roles a designer binds to',
        description: 'Each role aliases one step name; the Light/Dark switch on Theme resolves it.',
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
          layout: 'Spacing, size and type (Scale)'
        },
        unusedTitle: 'Unreferenced tokens',
        unusedDescription:
          'Reverse check: roles that no component family claims. Either map one to a family or drop it from the collection.',
        allReferenced: 'All referenced',
        unreferenced: 'unreferenced'
      },
      spacing: {
        eyebrow: 'Numeric roles',
        title: 'Density-aware spacing, size and type',
        description: 'Default aliases Scale; Compact and Comfortable override it — that is what the density switch moves between.',
        syncToSpacing: 'Sync numeric roles',
        synced: 'Synced',
        token: 'Numeric role',
        modes: {
          default: 'Default (alias)',
          compact: 'Compact',
          comfortable: 'Comfortable'
        }
      },
      brand: {
        eyebrow: 'Brand setup',
        title: 'Create the optional Brand overlay',
        description: 'Each product is one mode, picking the hue ramp its brand tokens resolve against.',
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
        description: 'The only layer components bind to. Every token aliases Semantic or Brand.',
        syncToComponent: 'Sync to Component',
        synced: 'Synced',
        token: 'Component token',
        source: 'Source collection',
        target: 'Aliased token'
      }
    },
    styles: {
      title: '2. Styles Manager',
      description: 'Right-panel Figma resources — Paint, Text, Effect, Grid — created separately from Variables.',
      count: 'styles',
      show: 'Show all styles',
      paint: 'Paint Styles',
      text: 'Text Styles',
      effect: 'Effect Styles',
      grid: 'Grid Styles',
      setup: {
        eyebrow: 'Styles setup',
        title: 'Styles are derived from the roles, not listed by hand',
        description: 'Paint, Text and Effect styles are generated from the roles, so the picker never drifts from them.',
        sync: 'Sync Styles and Bindings',
        synced: 'Synced',
        counts: '{paint} paint · {text} text · {effect} effect · {bindings} bindings',
        roleCount: '{count} roles',
        gridNote:
          'Grid styles are left alone: Figma exposes no binding API for them, so there is nothing to derive and the Spec Gate keeps their values in step with Spacing instead.'
      }
    },
    bindings: {
      title: '3. Bindings Manager',
      description: 'Connects existing Variables to supported properties on existing Styles.',
      count: 'bindings',
      show: 'Show all bindings',
      table: {
        style: 'Style',
        property: 'Property',
        variable: 'Variable',
        note: 'Note'
      }
    },
    importExport: {
      title: '4. Import / Export',
      description: 'Download the bundle, then drop it into the Hertls Design Import plugin in Figma.',
      actions: {
        figmaDtcg: 'Download Figma import bundle',
        iconsOnly: 'Download icons only',
        portableTokens: 'Download portable tokens'
      },
      iconsHint: 'Both icon sets travel in every export, ticked or not. Whether a page of icon components gets built is decided in the plugin at import time, where the person looking at the Figma file can weigh the cost.',
      confirmWarnings: '{count} warnings are still open. Export the bundle anyway?'
    },
    preview: {
      title: 'Example component preview',
      description: 'Reads live Semantic tokens — updates instantly with a new brand colour or a fresh Sync.',
      cardTitle: 'Card title',
      cardBody: 'Body text sits on the raised surface, one step lighter than the page behind it.',
      cardLink: 'a link',
      inputPlaceholder: 'Input placeholder',
      badge: 'Success',
      primaryAction: 'Primary action',
      secondaryAction: 'Secondary',
      densityLabel: 'Density',
      density: {
        default: 'Default',
        compact: 'Compact',
        comfortable: 'Comfortable'
      }
    },
    payloads: {
      copy: 'Copy',
      copied: 'Copied',
      download: 'Download',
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
      description: 'Automated checks block creation; manual review items need confirming before publishing.',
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
      },
      locate: 'Locate'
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
        brand: '品牌',
        system: '系统',
        check: '检查',
        export: '导出'
      }
    },
    overview: {
      eyebrow: 'React 前端 · Figma Variables · 右侧面板 Styles',
      title: 'Variables 和 Styles 分开创建，再通过 Bindings 连接。',
      description: '一个品牌色，生成一整套符合规范的 Figma 变量系统——集合、别名、作用域与 Web Code Syntax 一应俱全。',
      health: {
        ready: '可以导出',
        blocked: '存在 {count} 个阻断问题，暂不可导出',
        warnings: '{count} 项警告',
        unsynced: '{count} 项未同步变更'
      },
      restored: '已恢复 {when} 保存的库。所有改动都会保存在本浏览器中。',
      reset: '恢复演示库',
      status: {
        demo: '这是演示库——可以放心探索。',
        customized: '该库已被自定义修改。'
      },
      confirmReset: '确定要恢复为演示库吗？当前的修改将会丢失。',
      justReset: '已恢复演示库，从上方的品牌色开始探索吧。'
    },
    stepBar: {
      label: '进度',
      status: {
        notStarted: '未开始',
        inProgress: '进行中',
        visited: '已浏览',
        done: '已完成'
      }
    },
    healthBar: {
      label: '库健康度',
      errors: '{count} 个阻断项',
      warnings: '{count} 个警告',
      unsynced: '{count} 项未同步',
      exportReady: '可以导出',
      exportBlocked: '修复 {count} 个问题后导出'
    },
    disclosure: {
      roles: '个角色',
      tokens: '个 token',
      products: '个产品',
      variables: '个变量',
      styles: '个样式',
      bindings: '条绑定',
      passing: '条通过',
      showPassing: '已通过的检查',
      colourScales: '数值比例',
      roleTable: '角色表',
      coverage: '组件覆盖检查',
      collections: '本库的集合',
      needsAttention: '项待处理',
      clear: '全部通过'
    },
    variables: {
      fontFamily: {
        title: '全局字体',
        label: '字体',
        nameLabel: '字体名称',
        custom: '其他 — 手动输入',
        groups: {
          ui: '界面无衬线 — 拉丁',
          cjk: '中日韩'
        },
        description:
          '整套系统用一个字体。这个名称会变成 Figma 里一个 scope 为 FONT_FAMILY 的 STRING 变量，所有文本样式的字体都绑定到它——换字体只改一处，不是六处。',
        preview: '照照新磨剑 书阁读书学 The quick brown fox 0123456789',
        note: '列表里全是 Google Fonts——Figma 自带、无需上传，且都是 OFL 或 Apache 2.0 授权，可直接商用。其他字体请按 Figma 里的写法精确输入：差一个字符就匹配不到，而导入时这只是一条警告。'
      },
      iconLibrary: {
        title: '图标库',
        weightLabel: '字重',
        defaultBadge: '默认',
        description:
          '按需勾选图标库，可多选，也可以一个都不选。两个库都以字体图标形式发布，所以每个选择本质上是一个字体名——一个 scope 为 FONT_FAMILY 的 Figma STRING 变量。第一个勾选的库就是 icon-family/default 指向的那个。',
        previewLabel: '示例图标',
        countLabel: '个图标',
        note: 'Phosphor 每个字重是独立的字体名，所以字重包含在字体名里。在这里勾选只决定生成哪些 token；要不要在 Figma 里再建一页图标组件，是导入对话框里的开关。该页画的是矢量，无需安装字体。',
        emptyNote: '当前没有选图标库，所以库里不会有图标 token。但两个库在每次导出里都会带上，所以照样可以在导入对话框里建出「Icons Library」页，之后再回来勾选采用哪个。'
      },
      title: '1. Variables 管理',
      description: 'Theme → Scale → Semantic → Brand → Component，每层一条模式轴。',
      collectionCount: 'collections',
      policy: {
        sourceOfTruth: '唯一真源',
        scopesRequired: '必须设置 Scoping',
        codeSyntaxRequired: '必须填写 Web Code Syntax'
      },
      diagram: {
        ariaLabel: '变量分层架构：Theme、Scale、Semantic、Brand、Component',
        notCreated: '尚未创建',
        aliasHint: 'Semantic、Brand、Component 都指回更早的层——绝不指向后面。'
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
        description: '从系统级颜色决策出发，而不是随意加色块。核心色必需；条件色只有在产品高频使用对应反馈或品牌角色时，才需要独立色相。所有色阶都在 OKLCH 中生成——同一条明度曲线可服务全部九个色相，同一档在任何角色下看起来都是同一档。',
        primitiveName: 'Figma 变量组名称',
        baseColor: '基准色——Hex 或 OKLCH',
        asOklch: '切换为 OKLCH',
        asHex: '切换为 Hex',
        outOfGamut: '已压低彩度以落入 sRGB',
        themes: '上排明色、下排暗色——两条色阶每一档的含义完全相同',
        showDetail: '查看完整 12 档色阶',
        generate: {
          title: '用一个品牌色生成整套系统',
          description:
            '多数团队只定得下一个颜色,其余八个靠眼睛挑。给出主色,其余由它推导:带品牌色调的中性色;仍然是红、绿、琥珀、蓝,但带一丝品牌倾向的状态色;以及按黄金角分布的八个图表色相。生成的每个值在下方仍可单独编辑。',
          modes: {
            generated: '由主色生成',
            manual: '高级手动配置'
          },
          primaryLabel: '主品牌色——Hex 或 OKLCH',
          strategyLabel: '策略',
          strategyHint: '策略只影响推导出的颜色,永远不改主色。Conservative 会压低彩度、缩小 accent 距离、减弱中性色偏色;Expressive 反之。',
          strategies: {
            conservative: 'Conservative 克制',
            balanced: 'Balanced 均衡',
            expressive: 'Expressive 张扬'
          },
          action: '生成系统',
          generated: '已生成',
          preview: '生成结果预览',
          collision: '以下角色推导出了同一个颜色:{pairs}。状态色相就是它的含义,不能为了避开品牌色而挪动;品牌色也不该由工具改动——请在下方手动调整其中一个。',
          chartNote: '八个色相对多数读者可区分,但不是对所有人——没有任何八色色板能完整扛过色觉障碍。图表必须再带一层区分:直接标注、不同形状、描边样式或注释。',
          overwriteNote: '生成会覆盖下方所有角色。不按按钮就不会有任何改动,所以手工微调过的色板不会因为改主色而丢失。',
          achromatic: '该品牌色没有可用的色相——在这个彩度下,色相角只是取整噪声。主色会原样保留;由它推导的颜色改用紫色作为回退色相。'
        },
        onColor: '实测前景色',
        alphaRamp: '中性透明阶——阴影与遮罩',
        against: {
          white: '白色文字',
          ink: '墨色文字'
        },
        semanticTargets: '语义目标',
        priority: {
          core: '核心',
          conditional: '条件必需',
          optional: '可选'
        },
        copyJson: '复制 JSON',
        copied: '已复制',
        invalidBase: '请输入 3 位或 6 位 Hex 色值，或 CSS oklch()——例如 oklch(72% 0.15 232)。',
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
        chartSeries: '图表色 {n}',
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
        eyebrow: 'Theme 与 Scale',
        title: 'Theme 与 Scale：其余各层引用的取值',
        description: '颜色色阶进入 Theme（带明暗切换）；数值比例进入 Scale（无模式）。',
        syncToPrimitives: '同步 Theme 与 Scale',
        syncBlocked: '请先修正 {roles} 的基准 Hex——无法解析的颜色会让整条色阶消失，所有指向它的语义别名都会悬空。',
        synced: '已同步',
        colourLivesInBrand: '本次同步包含在「品牌」步骤生成的 {count} 条色阶——需要调整请回到那里。',
        valueStep: '数字、间距、字号等尺度',
        fontStep: '字体',
        iconStep: '图标库',
        valuesTitle: 'Scale 数值编辑',
        valuesDescription: '编辑间距、尺寸、圆角、描边、字号、行高、透明度、模糊与层级。它们全部进入单模式的 Scale。',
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
          opacity: '10 层透明度梯度。状态和遮罩在 Semantic 层挑其中一档。',
          blur: '阴影模糊半径（像素），供 Effect Style 绑定。',
          elevation: '供 Effect 映射使用的数字层级。'
        }
      },
      semantic: {
        eyebrow: 'Semantic 创建',
        title: 'Semantic：设计师直接绑定的角色',
        description: '每个角色映射一个档位名，明暗由 Theme 的开关解析。',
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
          layout: '间距、尺寸与字阶（Scale）'
        },
        unusedTitle: '未被引用的 token',
        unusedDescription:
          '反向校验：没有任何组件族认领的角色。要么归入某个组件族，要么从集合中删除。',
        allReferenced: '全部已引用',
        unreferenced: '个未引用'
      },
      spacing: {
        eyebrow: '数值角色',
        title: '密度感知的间距、尺寸与字阶',
        description: 'Default 引用 Scale；Compact 与 Comfortable 是密度开关切换的字面值。',
        syncToSpacing: '同步数值角色',
        synced: '已同步',
        token: 'Numeric role',
        modes: {
          default: 'Default（别名）',
          compact: 'Compact',
          comfortable: 'Comfortable'
        }
      },
      brand: {
        eyebrow: 'Brand 设置',
        title: '创建可选的 Brand 覆盖层',
        description: '一个产品即一个模式，选定自己的品牌色阶即可。',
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
        description: '组件唯一直接绑定的层，每个取值都引用 Semantic 或 Brand。',
        syncToComponent: '同步到 Component',
        synced: '已同步',
        token: 'Component token',
        source: '来源集合',
        target: '引用的 token'
      }
    },
    styles: {
      title: '2. Styles 管理',
      description: 'Figma 右侧面板资源：Paint / Text / Effect / Grid，独立于 Variables 创建。',
      count: 'styles',
      show: '查看全部样式',
      paint: 'Paint Styles',
      text: 'Text Styles',
      effect: 'Effect Styles',
      grid: 'Grid Styles',
      setup: {
        eyebrow: 'Styles 生成',
        title: 'Styles 由角色推导,而不是手工罗列',
        description: 'Paint / Text / Effect Style 全部由角色生成，样式选择器不会与角色脱节。',
        sync: '同步 Styles 与 Bindings',
        synced: '已同步',
        counts: '{paint} 个 Paint · {text} 个 Text · {effect} 个 Effect · {bindings} 条绑定',
        roleCount: '{count} 个角色',
        gridNote:
          'Grid Style 保持不动:Figma 没有对应的绑定 API,没有可推导的东西,改由 Spec Gate 检查它的数值是否与 Spacing 保持一致。'
      }
    },
    bindings: {
      title: '3. Bindings 管理',
      description: '把已创建的 Variables 绑定到已有 Styles 的属性上。',
      count: 'bindings',
      show: '查看全部绑定',
      table: {
        style: 'Style',
        property: '属性',
        variable: 'Variable',
        note: '备注'
      }
    },
    importExport: {
      title: '4. 导入 / 导出',
      description: '下载导入包，然后拖进 Figma 里的 Hertls Design Import 插件。',
      actions: {
        figmaDtcg: '下载 Figma 导入包',
        iconsOnly: '只下载图标',
        portableTokens: '下载通用 Token JSON'
      },
      iconsHint: '两个图标库在每次导出里都会带上，勾没勾都一样。要不要真的建出图标组件页，由插件在导入时决定——那时人就站在 Figma 文件前，能自己掂量代价。',
      confirmWarnings: '仍有 {count} 项警告未处理，确定要导出吗？'
    },
    preview: {
      title: '示例组件预览',
      description: '直接读取当前 Semantic token，换色或同步后立即更新。',
      cardTitle: '卡片标题',
      cardBody: '正文文字位于抬升表面上，比背后的页面浅一档。',
      cardLink: '一个链接',
      inputPlaceholder: '输入框占位符',
      badge: '成功',
      primaryAction: '主操作',
      secondaryAction: '次操作',
      densityLabel: '密度',
      density: {
        default: '默认',
        compact: '紧凑',
        comfortable: '宽松'
      }
    },
    payloads: {
      copy: '复制',
      copied: '已复制',
      download: '下载',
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
      description: '自动检查项会阻断创建；人工复核项需要发布前确认。',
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
      },
      locate: '定位'
    }
  }
};

export type AppCopy = (typeof translations)['en'];

export function getCopy(language: Language): AppCopy {
  return translations[language];
}
