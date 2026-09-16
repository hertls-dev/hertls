import type { DesignVariable, RgbaColor, StyleVariableBinding, TokenLibrary, VariableAliasValue, VariableCollection, VariableCollectionRole, VariableModeValue } from '../domain/types';
import { isRgbaColor } from './color';
import { BASE_RAMP_STEP, contrastRatio } from './colorRamp';
import { oklabDistance, rgbToOklch } from './oklch';
import type { Language } from '../i18n';

export type RuleSeverity = 'error' | 'warning' | 'review' | 'pass';
export type RuleSectionKey = 'architecture' | 'naming' | 'modes' | 'aliasing' | 'scoping' | 'color' | 'usage' | 'publishing';

export interface VariableSpecCheck {
  id: string;
  severity: RuleSeverity;
  section: string;
  sectionKey: RuleSectionKey;
  title: string;
  detail: string;
  automated: boolean;
}

const VARIABLE_NAME_PATTERN = /^[a-z0-9]+(?:-[a-z0-9]+)*(?:\/[a-z0-9]+(?:-[a-z0-9]+)*){1,3}$/;
const FORBIDDEN_MODE_NAMES = new Set(['Mode 1', 'Mode 2', 'mode 1', 'mode 2']);
const VALUE_NAME_PATTERN = /(?:^|\/)(?:#[0-9a-f]{3,8}|\d+px|\d+|[a-z]+-[0-9a-f]{3,8})(?:\/|$)/i;

const sectionCopy = {
  en: {
    architecture: 'Collection architecture',
    naming: 'Naming and structure',
    modes: 'Modes and values',
    aliasing: 'Alias dependencies',
    scoping: 'Scoping and Code Syntax',
    color: 'Color and accessibility',
    usage: 'Component usage and delivery',
    publishing: 'Publishing and change management'
  },
  zh: {
    architecture: '集合架构',
    naming: '命名与结构',
    modes: '模式与取值',
    aliasing: '别名依赖',
    scoping: '作用域与 Code Syntax',
    color: '色彩与无障碍',
    usage: '组件使用与交付',
    publishing: '发布与变更管理'
  }
} as const;

function isAlias(value: VariableModeValue): value is VariableAliasValue {
  return typeof value === 'object' && value !== null && 'type' in value && value.type === 'VARIABLE_ALIAS';
}

function hasWebCodeSyntax(variable: DesignVariable): boolean {
  return variable.codeSyntax?.some((item) => item.platform === 'WEB' && item.value.trim().length > 0) ?? false;
}

function needsWebCodeSyntax(variable: DesignVariable): boolean {
  return variable.resolvedType === 'COLOR' || variable.name.startsWith('space/');
}

function localize(language: Language, en: string, zh: string): string {
  return language === 'zh' ? zh : en;
}

function addCheck(
  checks: VariableSpecCheck[],
  language: Language,
  sectionKey: RuleSectionKey,
  severity: RuleSeverity,
  automated: boolean,
  title: { en: string; zh: string },
  detail: { en: string; zh: string }
): void {
  checks.push({
    id: `${checks.length + 1}-${title.en.toLowerCase().replace(/[^a-z0-9]+/g, '-')}`,
    severity,
    section: sectionCopy[language][sectionKey],
    sectionKey,
    title: localize(language, title.en, title.zh),
    detail: localize(language, detail.en, detail.zh),
    automated
  });
}

function findCollectionByRole(library: TokenLibrary, role: VariableCollectionRole): VariableCollection | undefined {
  return library.variables.collections.find((collection) => collection.role === role);
}

function getRoleByCollectionName(library: TokenLibrary, name: string): VariableCollectionRole | undefined {
  return library.variables.collections.find((collection) => collection.name === name)?.role;
}

function validateCollectionArchitecture(library: TokenLibrary, language: Language, checks: VariableSpecCheck[]): void {
  const expected: Array<{ role: VariableCollectionRole; name: string; required: boolean }> = [
    { role: 'THEME', name: 'Theme', required: true },
    { role: 'SCALE', name: 'Scale', required: true },
    { role: 'SEMANTIC', name: 'Semantic', required: true },
    { role: 'BRAND', name: 'Brand', required: false },
    { role: 'COMPONENT', name: 'Component', required: false }
  ];

  for (const item of expected) {
    const collection = findCollectionByRole(library, item.role);
    if (!collection && item.required) {
      addCheck(checks, language, 'architecture', 'error', true, {
        en: `${item.name} collection exists`,
        zh: `存在 ${item.name} 集合`
      }, {
        en: `${item.name} is required by the variable architecture.`,
        zh: `变量架构要求必须存在 ${item.name}。`
      });
      continue;
    }

    if (collection) {
      const nameMatches = collection.name === item.name;
      addCheck(checks, language, 'architecture', nameMatches ? 'pass' : 'error', true, {
        en: `${collection.name} collection name`,
        zh: `${collection.name} 集合名称`
      }, {
        en: nameMatches
          ? `${collection.name} uses the canonical layer name.`
          : `${collection.name} should be named exactly "${item.name}": the layer name is referenced by every alias and by the import manifest.`,
        zh: nameMatches
          ? `${collection.name} 使用了规范的层名。`
          : `${collection.name} 的名称应当恰好是 "${item.name}"：每条 alias 与导入 manifest 都按层名引用它。`
      });
    }
  }

  // Figma has no reorder API: a collection's position in the variables panel is its creation
  // order and nothing else. With the numeric prefixes gone, sortOrder is the only thing that
  // decides the sequence exports and importers create them in, so it has to be exact.
  const expectedOrder: VariableCollectionRole[] = ['THEME', 'SCALE', 'SEMANTIC', 'BRAND', 'COMPONENT'];
  const present = expectedOrder.filter((role) => library.variables.collections.some((collection) => collection.role === role));
  const actual = [...library.variables.collections].sort((a, b) => a.sortOrder - b.sortOrder).map((collection) => collection.role);
  const ordered = actual.length === present.length && actual.every((role, index) => role === present[index]);

  addCheck(checks, language, 'architecture', ordered ? 'pass' : 'error', true, {
    en: 'Collection creation order',
    zh: '集合创建顺序'
  }, {
    en: ordered
      ? `sortOrder puts the collections in layer order: ${actual.join(' -> ')}.`
      : `Collections resolve to ${actual.join(' -> ')} but must be ${present.join(' -> ')}. Figma cannot reorder collections, so the order they are created in is final.`,
    zh: ordered
      ? `sortOrder 给出的层级顺序为：${actual.join(' -> ')}。`
      : `当前顺序为 ${actual.join(' -> ')}，应为 ${present.join(' -> ')}。Figma 无法重排集合，创建顺序即最终顺序。`
  });

  const duplicateSortOrders = new Set(library.variables.collections.map((collection) => collection.sortOrder)).size !==
    library.variables.collections.length;
  addCheck(checks, language, 'architecture', duplicateSortOrders ? 'error' : 'pass', true, {
    en: 'Distinct sortOrder per collection',
    zh: '每个集合的 sortOrder 唯一'
  }, {
    en: duplicateSortOrders
      ? 'Two collections share a sortOrder, so their creation order is undefined and the panel order becomes luck.'
      : 'Every collection has its own sortOrder, so the creation sequence is deterministic.',
    zh: duplicateSortOrders
      ? '存在 sortOrder 相同的集合，创建顺序不确定，面板顺序将变成偶然结果。'
      : '每个集合的 sortOrder 互不相同，创建顺序是确定的。'
  });
}

function validateCollectionModes(collection: VariableCollection, language: Language, checks: VariableSpecCheck[]): void {
  if (collection.role === 'THEME') {
    // This collection's name is the label on Figma's mode switch, so the axis has to be here
    // and nowhere else: a role then maps to one step name in both themes.
    const themeModes = collection.modes.map((mode) => mode.name);
    const carriesTheme = themeModes.length === 2 && themeModes[0] === 'Light' && themeModes[1] === 'Dark';
    addCheck(checks, language, 'modes', carriesTheme ? 'pass' : 'error', true, {
      en: 'Theme carries the light and dark scales',
      zh: 'Theme 承载明暗色阶'
    }, {
      en: carriesTheme
        ? `${collection.name} holds the Light and Dark scales, so a semantic role maps to one step in both themes.`
        : `${collection.name}: must have exactly the modes Light and Dark — this collection names the theme switch a designer sees.`,
      zh: carriesTheme
        ? `${collection.name} 同时持有 Light 与 Dark 色阶，语义角色在两个主题下指向同一档位。`
        : `${collection.name}：必须恰好拥有 Light 与 Dark 两个模式——设计师看到的主题开关就是用这个集合名做标签的。`
    });

    addCheck(checks, language, 'architecture', collection.hiddenFromPublishing ? 'error' : 'pass', true, {
      en: 'Theme publishable so the switch is reachable',
      zh: 'Theme 可发布以便切换'
    }, {
      en: collection.hiddenFromPublishing
        ? `${collection.name}: hiding the collection that carries the theme axis leaves consumers unable to switch theme. Keep it publishable and rely on scopes for alias-only discipline.`
        : `${collection.name} is publishable, so a consumer of the library can select Light or Dark.`,
      zh: collection.hiddenFromPublishing
        ? `${collection.name}：承载明暗轴的集合若隐藏发布，消费者将无法切换主题。应保持可发布，靠 scopes 约束越层绑定。`
        : `${collection.name} 可发布，库的消费者能够选择 Light 或 Dark。`
    });
  }

  if (collection.role === 'SCALE') {
    // Every extra mode on a collection is another switch on the designer's panel. Nothing in
    // here depends on the theme or the density, so it must not add one.
    const single = collection.modes.length === 1;
    addCheck(checks, language, 'modes', single ? 'pass' : 'error', true, {
      en: 'Scale adds no mode switch',
      zh: 'Scale 不引入模式开关'
    }, {
      en: single
        ? `${collection.name} has a single mode, so it never appears as a switch on a layer.`
        : `${collection.name}: nothing here varies by theme or density, so a second mode only adds a switch a designer has to reason about.`,
      zh: single
        ? `${collection.name} 只有一个模式，不会在图层上出现为开关。`
        : `${collection.name}：这里没有任何值随主题或密度变化，多一个模式只会多一个设计师需要理解的开关。`
    });
  }

  for (const mode of collection.modes) {
    if (FORBIDDEN_MODE_NAMES.has(mode.name)) {
      addCheck(checks, language, 'modes', 'error', true, {
        en: 'Default mode renamed',
        zh: '默认 Mode 已重命名'
      }, {
        en: `${collection.name}: "${mode.name}" must be renamed before creation.`,
        zh: `${collection.name}："${mode.name}" 必须在创建前重命名。`
      });
    }
  }
}

function validateVariableName(variable: DesignVariable, language: Language, checks: VariableSpecCheck[]): void {
  const isValid = VARIABLE_NAME_PATTERN.test(variable.name);
  addCheck(checks, language, 'naming', isValid ? 'pass' : 'error', true, {
    en: `${variable.name} naming`,
    zh: `${variable.name} 命名`
  }, {
    en: isValid
      ? `${variable.name} uses lowercase slash groups with hyphenated words.`
      : `${variable.name}: use lowercase slash groups, hyphenated words, and no spaces/camelCase/underscores.`,
    zh: isValid
      ? `${variable.name} 已使用小写、斜杠分组和连字符。`
      : `${variable.name}：应使用全小写、/ 分组、连字符，禁止空格、驼峰和下划线。`
  });

  // color/, space/ and opacity/ end in a number that is a position on a ramp, not a leaked value:
  // color/neutral/9 is the ninth step, space/4 is four base units, opacity/2 is the second stop.
  const isRampPosition = ['color/', 'space/', 'opacity/'].some((prefix) => variable.name.startsWith(prefix));
  if (VALUE_NAME_PATTERN.test(variable.name) && !isRampPosition) {
    addCheck(checks, language, 'naming', 'warning', true, {
      en: 'No concrete values in names',
      zh: '名称不携带具体值'
    }, {
      en: `${variable.name}: confirm the name does not encode a concrete pixel value, color value, or one-off implementation detail.`,
      zh: `${variable.name}：请确认名称没有携带具体像素值、色值或一次性实现细节。`
    });
  }
}

function validateVariableModes(collection: VariableCollection, variable: DesignVariable, language: Language, checks: VariableSpecCheck[]): void {
  const modeIds = new Set(collection.modes.map((mode) => mode.id));
  const valueModeIds = Object.keys(variable.valuesByMode);
  const missingModes = [...modeIds].filter((modeId) => !valueModeIds.includes(modeId));
  addCheck(checks, language, 'modes', missingModes.length === 0 ? 'pass' : 'error', true, {
    en: `${variable.name} mode completeness`,
    zh: `${variable.name} 模式取值完整性`
  }, {
    en: missingModes.length === 0
      ? `${variable.name} has explicit values for every mode in ${collection.name}.`
      : `${variable.name}: missing values for ${missingModes.join(', ')}.`,
    zh: missingModes.length === 0
      ? `${variable.name} 在 ${collection.name} 的每个模式下都有明确取值。`
      : `${variable.name}：缺少 ${missingModes.join(', ')} 的明确取值。`
  });
}

function validateScopingAndCodeSyntax(collection: VariableCollection, variable: DesignVariable, language: Language, checks: VariableSpecCheck[]): void {
  // Figma treats an empty scopes array as ALL_SCOPES, so leaving it empty opens binding
  // rather than closing it. Every layer, primitives included, must name its scopes.
  const isOpenlyScoped = variable.scopes.length === 0 || variable.scopes.includes('ALL_SCOPES');
  addCheck(checks, language, 'scoping', isOpenlyScoped ? 'error' : 'pass', true, {
    en: `${variable.name} explicit scopes`,
    zh: `${variable.name} 明确作用域`
  }, {
    en: isOpenlyScoped
      ? `${variable.name}: an empty scope list resolves to ALL_SCOPES in Figma and pollutes every property picker. Name the scopes this variable can fill.`
      : `${variable.name} declares explicit binding scopes.`,
    zh: isOpenlyScoped
      ? `${variable.name}：空作用域在 Figma 中等同 ALL_SCOPES，会污染所有属性选择器。请显式声明该变量可绑定的作用域。`
      : `${variable.name} 已设置明确绑定作用域。`
  });

  if (needsWebCodeSyntax(variable)) {
    addCheck(checks, language, 'scoping', hasWebCodeSyntax(variable) ? 'pass' : 'error', true, {
      en: `${variable.name} Web Code Syntax`,
      zh: `${variable.name} Web Code Syntax`
    }, {
      en: hasWebCodeSyntax(variable)
        ? `${variable.name} includes Web Code Syntax for Dev Mode handoff.`
        : `${variable.name}: color and spacing variables require Web Code Syntax such as var(--color-action-primary-bg).`,
      zh: hasWebCodeSyntax(variable)
        ? `${variable.name} 已填写 Web Code Syntax，便于 Dev Mode 交付。`
        : `${variable.name}：颜色与间距变量必须填写 Web Code Syntax，例如 var(--color-action-primary-bg)。`
    });
  }
}

function validateAliases(
  library: TokenLibrary,
  collection: VariableCollection,
  variable: DesignVariable,
  language: Language,
  checks: VariableSpecCheck[]
): void {
  const values = Object.values(variable.valuesByMode);

  if (collection.role === 'THEME' || collection.role === 'SCALE') {
    const hasAlias = values.some(isAlias);
    if (hasAlias) {
      addCheck(checks, language, 'aliasing', 'error', true, {
        en: `${variable.name} primitive raw values`,
        zh: `${variable.name} Primitives 原始值`
      }, {
        en: `${variable.name}: primitives must be raw values and must not reference other variables.`,
        zh: `${variable.name}：Primitives 必须是原始值，禁止引用任何变量。`
      });
    }
    return;
  }

  // Semantic and Component must alias in every mode (creationPolicy.enforceAliasForSemanticAndComponent).
  // Spacing and Brand only have to anchor their base mode: their remaining modes exist precisely to
  // carry density and brand overrides, which are literal by design.
  if (collection.role === 'COMPONENT') {
    const allAliases = values.every(isAlias);
    addCheck(checks, language, 'aliasing', allAliases ? 'pass' : 'error', true, {
      en: `${variable.name} alias values`,
      zh: `${variable.name} alias 取值`
    }, {
      en: allAliases
        ? `${variable.name} uses aliases instead of raw values.`
        : `${variable.name}: the component layer must use aliases rather than raw values.`,
      zh: allAliases
        ? `${variable.name} 已使用 alias，而非写死原始值。`
        : `${variable.name}：Component 层必须使用 alias，禁止写死原始值。`
    });
  }

  // Semantic holds numeric roles whose density modes are literal overrides by design, so only
  // the base mode has to anchor to a primitive.
  if (collection.role === 'SEMANTIC' || collection.role === 'BRAND') {
    const baseModeId = collection.modes[0]?.id;
    const baseValue = baseModeId === undefined ? undefined : variable.valuesByMode[baseModeId];
    const baseIsAlias = baseValue !== undefined && isAlias(baseValue);
    addCheck(checks, language, 'aliasing', baseIsAlias ? 'pass' : 'error', true, {
      en: `${variable.name} base mode alias`,
      zh: `${variable.name} 基准模式 alias`
    }, {
      en: baseIsAlias
        ? `${variable.name} anchors its base mode to a primitive; other modes may override with literals.`
        : `${variable.name}: the base mode of a semantic or brand role must alias Theme or Scale.`,
      zh: baseIsAlias
        ? `${variable.name} 的基准模式已锚定到 Primitives，其余模式可用字面值覆盖。`
        : `${variable.name}：Semantic / Brand 角色的基准模式必须引用 Theme 或 Scale。`
    });
  }

  for (const value of values) {
    if (!isAlias(value)) continue;

    // Direction alone is not enough: an alias can point at the right collection and still
    // name a variable that was never created — which is exactly what happens when a colour
    // ramp fails to generate and silently disappears.
    const targetExists = Boolean(
      library.variables.collections
        .find((candidate) => candidate.name === value.collectionName)
        ?.variables.some((candidate) => candidate.name === value.variableName)
    );
    addCheck(checks, language, 'aliasing', targetExists ? 'pass' : 'error', true, {
      en: `${variable.name} alias target exists`,
      zh: `${variable.name} alias 目标存在`
    }, {
      en: targetExists
        ? `${variable.name} resolves to ${value.collectionName} / ${value.variableName}.`
        : `${variable.name}: aliases ${value.collectionName} / ${value.variableName}, which does not exist. Figma will refuse to create this variable.`,
      zh: targetExists
        ? `${variable.name} 可解析到 ${value.collectionName} / ${value.variableName}。`
        : `${variable.name}：引用了不存在的 ${value.collectionName} / ${value.variableName}，Figma 将拒绝创建该变量。`
    });

    const targetRole = getRoleByCollectionName(library, value.collectionName);
    // Components consume the whole consumable tier, not just colour: their padding, radius,
    // control height and type scale come from the numeric roles in Semantic, and Brand exists
    // precisely so a component can pick up a brand override.
    const isAllowed =
      // Semantic may draw a brand-carrying role from Brand so a product swap re-hues it.
      (collection.role === 'SEMANTIC' && (targetRole === 'THEME' || targetRole === 'SCALE' || targetRole === 'BRAND')) ||
      (collection.role === 'BRAND' && targetRole === 'THEME') ||
      (collection.role === 'COMPONENT' && (targetRole === 'SEMANTIC' || targetRole === 'BRAND'));

    addCheck(checks, language, 'aliasing', isAllowed ? 'pass' : 'error', true, {
      en: `${variable.name} dependency direction`,
      zh: `${variable.name} 依赖方向`
    }, {
      en: isAllowed
        ? `${variable.name} follows the allowed one-way dependency direction.`
        : `${variable.name}: invalid alias dependency from ${collection.role} to ${targetRole ?? value.collectionName}.`,
      zh: isAllowed
        ? `${variable.name} 符合单向依赖方向。`
        : `${variable.name}：从 ${collection.role} 指向 ${targetRole ?? value.collectionName} 的 alias 依赖不符合规范。`
    });
  }
}

function validateOnColorPairs(library: TokenLibrary, language: Language, checks: VariableSpecCheck[]): void {
  const allNames = new Set(library.variables.collections.flatMap((collection) => collection.variables.map((variable) => variable.name)));
  const bgNames = [...allNames].filter((name) => /^color\/(action|status)\/.+\/bg$/.test(name));
  for (const bgName of bgNames) {
    const fgName = bgName.replace(/\/bg$/, '/fg');
    addCheck(checks, language, 'color', allNames.has(fgName) ? 'pass' : 'error', true, {
      en: `${bgName} foreground pair`,
      zh: `${bgName} 前景配对`
    }, {
      en: allNames.has(fgName)
        ? `${bgName} has a paired foreground variable ${fgName}.`
        : `${bgName}: every solid background should have a paired /fg variable.`,
      zh: allNames.has(fgName)
        ? `${bgName} 已存在配套前景变量 ${fgName}。`
        : `${bgName}：每个实心背景都必须配套 /fg 前景变量。`
    });
  }
}

/**
 * A primitive colour ramp nobody aliases is dead weight: it ships 12 variables into
 * Figma that no component can legitimately reach, because only Semantic is consumable.
 */
function validateRampConsumption(library: TokenLibrary, language: Language, checks: VariableSpecCheck[]): void {
  const primitives = findCollectionByRole(library, 'THEME');
  const semantic = findCollectionByRole(library, 'SEMANTIC');
  if (!primitives || !semantic) return;

  const rampOf = (name: string) => name.split('/').slice(0, 2).join('/');
  const ramps = new Set(
    primitives.variables.filter((variable) => variable.resolvedType === 'COLOR').map((variable) => rampOf(variable.name))
  );

  // A ramp reached through Brand is still consumed, so count the whole consumable tier.
  const consumers = library.variables.collections.filter(
    (collection) => collection.role === 'SEMANTIC' || collection.role === 'BRAND'
  );
  const consumed = new Set<string>();
  for (const collection of consumers) {
    for (const variable of collection.variables) {
      for (const value of Object.values(variable.valuesByMode)) {
        if (isAlias(value) && value.collectionName === primitives.name) consumed.add(rampOf(value.variableName));
      }
    }
  }

  for (const ramp of [...ramps].sort()) {
    const isConsumed = consumed.has(ramp);
    addCheck(checks, language, 'color', isConsumed ? 'pass' : 'warning', true, {
      en: `${ramp} consumed by the consumable tier`,
      zh: `${ramp} 已被可消费层引用`
    }, {
      en: isConsumed
        ? `${ramp} is aliased by at least one Semantic, Spacing or Brand variable.`
        : `${ramp}: nothing in the consumable tier aliases this ramp, so no component can reach it. Add a role for it or drop the ramp.`,
      zh: isConsumed
        ? `${ramp} 至少被一个 Semantic / Spacing / Brand 变量引用。`
        : `${ramp}：可消费层没有任何变量引用该色阶，组件无法触达。请为其补充角色，或删除该色阶。`
    });
  }
}

/**
 * A generated ramp can still come back with two steps on one value — a base typed at the very
 * end of the lightness scale leaves its tail nowhere to go. That used to ship silently: the
 * Figma file held `neutral/10` and `neutral/11` as the same colour, so every role aliased to
 * one of them was indistinguishable from the other. Nothing measures a ramp against itself,
 * so this does.
 */
/**
 * Two ramps that mean different things and render the same colour.
 *
 * Separation *within* a ramp is checked below; nothing checked separation *between* them. The
 * generator places accent and secondary at fixed angles from the brand and each status colour
 * at its own hue anchor, and for some brands those landing spots overlap: a blue brand puts
 * secondary where success already lives and the two come out 0.006 apart, a red brand puts
 * danger four degrees from primary so confirm and delete are the same button.
 *
 * Measured in Oklab rather than as a contrast ratio. Contrast is a luminance ratio, so it calls
 * a blue and a red of similar lightness indistinguishable at 1.15:1 when nobody would confuse
 * them — the wrong question entirely for "can these two be told apart".
 *
 * A warning, not an error. Two roles sharing a hue can be a deliberate choice, and the fix is
 * always a human decision: move the brand, or set that one role by hand.
 */
const RAMP_SEPARATION_THRESHOLD = 0.05;

/** Ramps whose meanings are distinct enough that sharing a colour is a defect. */
const DISTINCT_RAMPS = [
  'color/primary',
  'color/danger',
  'color/success',
  'color/warning',
  'color/info',
  'color/accent',
  'color/secondary-brand'
];

function validateRampDistinctness(library: TokenLibrary, language: Language, checks: VariableSpecCheck[]): void {
  const primitives = findCollectionByRole(library, 'THEME');
  if (!primitives) return;

  // Step 9 is the solid fill and the step a designer seeds, so it is where a ramp's identity
  // is decided. It is also the same in both themes, so this is asked once.
  const solid = new Map<string, RgbaColor>();
  for (const ramp of DISTINCT_RAMPS) {
    const value = resolveColor(library, primitives.name, `${ramp}/${BASE_RAMP_STEP}`, primitives.modes[0]?.name ?? '');
    if (value) solid.set(ramp, value);
  }

  const names = [...solid.keys()];
  const collisions: Array<{ pair: string; distance: number }> = [];
  for (let i = 0; i < names.length; i += 1) {
    for (let j = i + 1; j < names.length; j += 1) {
      const distance = oklabDistance(rgbToOklch(solid.get(names[i])!), rgbToOklch(solid.get(names[j])!));
      if (distance < RAMP_SEPARATION_THRESHOLD) {
        collisions.push({ pair: `${names[i]} and ${names[j]}`, distance: Number(distance.toFixed(3)) });
      }
    }
  }

  const passes = collisions.length === 0;
  addCheck(checks, language, 'color', passes ? 'pass' : 'warning', true, {
    en: 'Roles that mean different things look different',
    zh: '含义不同的角色在视觉上可区分'
  }, {
    en: passes
      ? `All ${names.length} role ramps are perceptually distinct at step ${BASE_RAMP_STEP}.`
      : `${collisions.map((entry) => `${entry.pair} are ${entry.distance} apart in Oklab`).join('; ')}. Below ${RAMP_SEPARATION_THRESHOLD} two solid fills read as one colour, so a user cannot tell these roles apart by colour. Reseed one of them by hand.`,
    zh: passes
      ? `${names.length} 条角色色阶在第 ${BASE_RAMP_STEP} 档上均可区分。`
      : `${collisions.map((entry) => `${entry.pair} 在 Oklab 中相距 ${entry.distance}`).join('；')}。低于 ${RAMP_SEPARATION_THRESHOLD} 时两个实心填充会被看成同一个颜色，用户无法靠颜色区分这些角色。请手动调整其中一个的基准色。`
  });
}

/**
 * Steps a user sees replace one another in the same place, or rank one another.
 *
 * These are the only pairs that have to be perceptibly different. A hover background that looks
 * like the default background means the hover does nothing; two text levels that match mean the
 * hierarchy says nothing.
 */
const STATE_PAIRS: Array<[number, number]> = [
  [3, 4],   // component background -> hover
  [4, 5],   // hover -> pressed
  [9, 10],  // solid fill -> its hover
  [11, 12]  // low-contrast text -> high-contrast text
];

/**
 * The contrast a state change has to clear.
 *
 * Measured, not chosen. Across eleven seeds in both themes the curve puts 3->4 at 1.12 at worst
 * and 4->5 at 1.14, so a healthy ramp clears this comfortably; the pairs that fall below it are
 * the ones that genuinely collapsed, down to 1.00.
 */
const STATE_CHANGE_CONTRAST = 1.1;

/**
 * Whether a ramp has run out of room.
 *
 * This used to test every adjacent pair against 1.1 and so fired on all seventeen ramps,
 * healthy ones included — because the surface steps are *designed* to sit close. The curve puts
 * 1->2 at 1.06 and 2->3 at 1.08 for every seed in both themes; those are layering distinctions,
 * meant to be felt rather than told apart, and reporting them was reporting the design.
 *
 * Seventeen identical warnings is the same as none: the one that mattered — a black seed
 * rendering steps 9 and 10 as the same #000000 — was the third clause of the fourth of them.
 * So what is reported now is what is actually wrong: two steps that render the same colour, and
 * state changes nobody would see.
 */
function validateRampSeparation(library: TokenLibrary, language: Language, checks: VariableSpecCheck[]): void {
  const primitives = findCollectionByRole(library, 'THEME');
  if (!primitives) return;

  // Alpha is part of the value. Without it the neutral alpha ramp — one colour at six
  // opacities, which is exactly what it is for — reads as six copies of the same token.
  const toHex = (color: RgbaColor) => {
    const channel = (value: number) => Math.round(value * 255).toString(16).padStart(2, '0');
    const rgb = `#${channel(color.r)}${channel(color.g)}${channel(color.b)}`;
    return color.a >= 1 ? rgb : `${rgb}${channel(color.a)}`;
  };
  const rampOf = (name: string) => name.split('/').slice(0, 2).join('/');
  const stepOf = (name: string) => Number(name.split('/').pop());
  const isOpaque = (color: RgbaColor) => color.a >= 1;

  const ramps = new Map<string, DesignVariable[]>();
  for (const variable of primitives.variables) {
    if (variable.resolvedType !== 'COLOR' || !/\/\d+$/.test(variable.name)) continue;
    const key = rampOf(variable.name);
    ramps.set(key, [...(ramps.get(key) ?? []), variable]);
  }

  for (const [ramp, variables] of [...ramps].sort(([a], [b]) => a.localeCompare(b))) {
    const duplicates: string[] = [];
    const flatStates: string[] = [];

    for (const mode of primitives.modes) {
      const byStep = new Map<number, RgbaColor>();
      const seen = new Map<string, string>();

      for (const variable of [...variables].sort((a, b) => stepOf(a.name) - stepOf(b.name))) {
        const value = variable.valuesByMode[mode.id];
        if (!isRgbaColor(value)) continue;
        byStep.set(stepOf(variable.name), value);

        // Two tokens holding one value is always wrong, wherever in the ramp it happens: the
        // second of them is a name with nothing behind it.
        const hex = toHex(value);
        const duplicate = seen.get(hex);
        if (duplicate) duplicates.push(`${mode.name}: ${duplicate} and ${variable.name} are both ${hex}`);
        else seen.set(hex, variable.name);
      }

      for (const [from, to] of STATE_PAIRS) {
        const before = byStep.get(from);
        const after = byStep.get(to);
        if (!before || !after) continue;
        if (toHex(before) === toHex(after)) continue; // already reported as a duplicate
        // Contrast against what? A translucent colour has no measurable contrast until you know
        // what is behind it, and the ramp that carries them is shadows, which have no states.
        if (!isOpaque(before) || !isOpaque(after)) continue;

        const ratio = contrastRatio(before, after);
        if (ratio < STATE_CHANGE_CONTRAST) {
          flatStates.push(`${mode.name}: ${ramp}/${from} to ${ramp}/${to} changes by only ${ratio.toFixed(2)}:1`);
        }
      }
    }

    const problems = [...duplicates, ...flatStates];
    addCheck(checks, language, 'color', problems.length === 0 ? 'pass' : 'warning', true, {
      en: `${ramp} has room for its steps`,
      zh: `${ramp} 的档位有足够空间`
    }, {
      en: problems.length === 0
        ? `${ramp} renders a distinct colour at every step, and every state change is visible.`
        : `${ramp} has run out of room: ${problems.join('; ')}. ${
            duplicates.length > 0
              ? 'Tokens sharing a value are names with nothing behind them. '
              : 'A state change nobody can see is a state that does not exist. '
          }The base sits too near the end of the lightness scale for the curve to fit — reseed it nearer the middle.`,
      zh: problems.length === 0
        ? `${ramp} 每一档都是不同颜色，每次状态变化都看得见。`
        : `${ramp} 空间不足：${problems.join('；')}。${
            duplicates.length > 0
              ? '共用同一取值的 token，其名字背后没有东西。'
              : '看不见的状态变化等于没有这个状态。'
          }基色过于贴近明度区间端点，曲线放不下——请把基色向中间调整。`
    });
  }
}

const STYLE_NAME_PATTERN = /^[A-Z][A-Za-z0-9]*(?: [A-Za-z0-9]+)*(?:\/[A-Z0-9][A-Za-z0-9]*(?: [A-Za-z0-9]+)*)+$/;
const COLOUR_PROPERTY_PATTERN = /(^|\.)color$/;

/**
 * Styles and bindings were previously unvalidated: a binding could name a style or a
 * variable that does not exist, or bind a colour property to a number, and nothing
 * would say so until the plugin threw inside Figma.
 */
/** WCAG AA: normal text 4.5:1, large text and UI elements 3:1. */
const AA_TEXT = 4.5;

/** WCAG's floor for a non-text indicator: a focus ring has to be seen, not read. */
const AA_NON_TEXT = 3;

/** Roles that mark something rather than say something, and so are held to the lower floor. */
const NON_TEXT_INDICATORS = ['color/border/focus'];

export function resolveColor(library: TokenLibrary, collectionName: string, variableName: string, themeMode: string): RgbaColor | undefined {
  const collection = library.variables.collections.find((candidate) => candidate.name === collectionName);
  const variable = collection?.variables.find((candidate) => candidate.name === variableName);
  if (!collection || !variable) return undefined;

  const mode = collection.modes.find((candidate) => candidate.name === themeMode) ?? collection.modes[0];
  const value = variable.valuesByMode[mode.id];
  if (isAlias(value)) return resolveColor(library, value.collectionName, value.variableName, themeMode);
  return isRgbaColor(value) ? value : undefined;
}

/**
 * The numeric twin of `resolveColor`. Density lives on Semantic the same way theme lives on
 * Theme: Default aliases Scale (one mode, so the mode-name lookup below falls back to it),
 * Compact and Comfortable are literal overrides — the recursion handles both without needing to
 * know which case it is in.
 */
export function resolveNumber(library: TokenLibrary, collectionName: string, variableName: string, densityMode: string): number | undefined {
  const collection = library.variables.collections.find((candidate) => candidate.name === collectionName);
  const variable = collection?.variables.find((candidate) => candidate.name === variableName);
  if (!collection || !variable) return undefined;

  const mode = collection.modes.find((candidate) => candidate.name === densityMode) ?? collection.modes[0];
  const value = variable.valuesByMode[mode.id];
  if (isAlias(value)) return resolveNumber(library, value.collectionName, value.variableName, densityMode);
  return typeof value === 'number' ? value : undefined;
}

/**
 * The old model checked only that a `/bg` had a matching `/fg`, never what the pair measured.
 * That is how a primary button shipped at 2.09:1 in both themes. Now that the scale carries
 * the theme, a pair can be resolved and measured once per theme.
 */
function validateContrastPairs(library: TokenLibrary, language: Language, checks: VariableSpecCheck[]): void {
  const semantic = findCollectionByRole(library, 'SEMANTIC');
  const primitives = findCollectionByRole(library, 'THEME');
  if (!semantic || !primitives) return;

  const names = new Set(semantic.variables.map((variable) => variable.name));
  const pairs: Array<{ bg: string; fg: string; target: number }> = [...names]
    .filter((name) => name.endsWith('/bg'))
    .map((bg) => ({ bg, fg: bg.replace(/\/bg$/, '/fg'), target: AA_TEXT }))
    .filter((pair) => names.has(pair.fg));

  // Text roles never form a /bg + /fg pair, so they were never measured — which is how a
  // link at 2.09:1 on the page surface stayed invisible to the gate.
  const TEXT_ON_SURFACE = ['color/content/primary', 'color/content/secondary', 'color/content/link'];
  const surface = 'color/surface/default';
  if (names.has(surface)) {
    for (const text of TEXT_ON_SURFACE) {
      if (names.has(text)) pairs.push({ bg: surface, fg: text, target: AA_TEXT });
    }
  }

  // A focus ring is not text, so it is held to the 3:1 a non-text indicator needs rather than
  // 4.5 — but it was held to nothing at all, and that is how a white brand shipped a 1.02:1
  // ring on the light page and the shipped default measured 2.06:1. Neither raised anything,
  // because the gate only ever measured roles that came in /bg + /fg pairs.
  for (const indicator of NON_TEXT_INDICATORS) {
    if (names.has(indicator) && names.has(surface)) pairs.push({ bg: surface, fg: indicator, target: AA_NON_TEXT });
  }

  for (const theme of primitives.modes) {
    for (const pair of pairs) {
      const bg = resolveColor(library, semantic.name, pair.bg, theme.name);
      const fg = resolveColor(library, semantic.name, pair.fg, theme.name);
      if (!bg || !fg) continue;

      const ratio = Number(contrastRatio(bg, fg).toFixed(2));
      const passes = ratio >= pair.target;
      addCheck(checks, language, 'color', passes ? 'pass' : 'error', true, {
        en: `${pair.bg} contrast in ${theme.name}`,
        zh: `${pair.bg} 在 ${theme.name} 下的对比度`
      }, {
        en: passes
          ? `${pair.fg} on ${pair.bg} measures ${ratio}:1 in ${theme.name}.`
          : `${pair.fg} on ${pair.bg} measures ${ratio}:1 in ${theme.name}, below the ${pair.target}:1 it needs.`,
        zh: passes
          ? `${theme.name} 下 ${pair.fg} 压在 ${pair.bg} 上实测 ${ratio}:1。`
          : `${theme.name} 下 ${pair.fg} 压在 ${pair.bg} 上实测 ${ratio}:1，低于所需的 ${pair.target}:1。`
      });
    }
  }
}

function validateStylesAndBindings(library: TokenLibrary, language: Language, checks: VariableSpecCheck[]): void {
  const variablesByCollection = new Map(
    library.variables.collections.map((collection) => [
      collection.name,
      new Map(collection.variables.map((variable) => [variable.name, variable]))
    ])
  );
  const styleNames: Record<StyleVariableBinding['styleKind'], Set<string>> = {
    PAINT: new Set(library.styles.paint.map((style) => style.name)),
    TEXT: new Set(library.styles.text.map((style) => style.name)),
    EFFECT: new Set(library.styles.effect.map((style) => style.name)),
    GRID: new Set(library.styles.grid.map((style) => style.name))
  };

  for (const styles of Object.values(library.styles)) {
    for (const style of styles as Array<{ name: string }>) {
      const validName = STYLE_NAME_PATTERN.test(style.name);
      addCheck(checks, language, 'usage', validName ? 'pass' : 'warning', true, {
        en: `${style.name} style name`,
        zh: `${style.name} 样式命名`
      }, {
        en: validName
          ? `${style.name} uses the Group/Name convention that keeps the right panel grouped.`
          : `${style.name}: style names should read Group/Name in title case so Figma groups them in the right panel.`,
        zh: validName
          ? `${style.name} 使用 Group/Name 命名，可在右侧面板正确分组。`
          : `${style.name}：样式名应采用 Group/Name 的标题式命名，Figma 才能在右侧面板正确分组。`
      });
    }
  }

  for (const binding of library.bindings) {
    // Verified against the Plugin API: PaintStyle binds through setBoundVariableForPaint,
    // EffectStyle through setBoundVariableForEffect, TextStyle through setBoundVariable.
    // GridStyle exposes no binding API at all, so a GRID binding can never be applied.
    const bindable = binding.styleKind !== 'GRID';
    addCheck(checks, language, 'usage', bindable ? 'pass' : 'error', true, {
      en: `${binding.styleName} binding is applicable`,
      zh: `${binding.styleName} 绑定可落地`
    }, {
      en: bindable
        ? `${binding.styleKind} styles accept variable bindings.`
        : `${binding.styleName}: Figma exposes no binding API for Grid styles, so this binding can never be applied.`,
      zh: bindable
        ? `${binding.styleKind} 样式支持变量绑定。`
        : `${binding.styleName}：Figma 没有为 Grid Style 提供任何绑定接口，该绑定永远无法生效。`
    });

    const styleExists = styleNames[binding.styleKind].has(binding.styleName);
    addCheck(checks, language, 'usage', styleExists ? 'pass' : 'error', true, {
      en: `${binding.styleName} binding target style`,
      zh: `${binding.styleName} 绑定目标样式`
    }, {
      en: styleExists
        ? `${binding.styleName} exists as a ${binding.styleKind} style.`
        : `${binding.styleName}: this binding names a ${binding.styleKind} style that does not exist.`,
      zh: styleExists
        ? `${binding.styleName} 存在于 ${binding.styleKind} 样式中。`
        : `${binding.styleName}：该绑定指向的 ${binding.styleKind} 样式不存在。`
    });

    const variable = variablesByCollection.get(binding.collectionName)?.get(binding.variableName);
    addCheck(checks, language, 'usage', variable ? 'pass' : 'error', true, {
      en: `${binding.styleName}.${binding.property} binding target variable`,
      zh: `${binding.styleName}.${binding.property} 绑定目标变量`
    }, {
      en: variable
        ? `${binding.styleName}.${binding.property} resolves to ${binding.collectionName} / ${binding.variableName}.`
        : `${binding.styleName}.${binding.property}: ${binding.collectionName} / ${binding.variableName} does not exist.`,
      zh: variable
        ? `${binding.styleName}.${binding.property} 可解析到 ${binding.collectionName} / ${binding.variableName}。`
        : `${binding.styleName}.${binding.property}：${binding.collectionName} / ${binding.variableName} 不存在。`
    });

    const targetRole = getRoleByCollectionName(library, binding.collectionName);
    const consumable = targetRole === 'SEMANTIC' || targetRole === 'BRAND';
    addCheck(checks, language, 'usage', consumable ? 'pass' : 'error', true, {
      en: `${binding.styleName}.${binding.property} binds the consumable tier`,
      zh: `${binding.styleName}.${binding.property} 绑定可消费层`
    }, {
      en: consumable
        ? `${binding.styleName}.${binding.property} binds a consumable-tier variable.`
        : `${binding.styleName}.${binding.property}: styles must bind Semantic or Brand variables, not ${targetRole ?? binding.collectionName}.`,
      zh: consumable
        ? `${binding.styleName}.${binding.property} 绑定的是可消费层变量。`
        : `${binding.styleName}.${binding.property}：样式只能绑定 Semantic / Brand 变量，不能是 ${targetRole ?? binding.collectionName}。`
    });

    if (!variable) continue;
    // Three property classes, three variable types: a colour, a typeface name, a number.
    const expectedType = COLOUR_PROPERTY_PATTERN.test(binding.property)
      ? 'COLOR'
      : binding.property === 'fontFamily'
        ? 'STRING'
        : 'FLOAT';
    const typeMatches = variable.resolvedType === expectedType;
    addCheck(checks, language, 'usage', typeMatches ? 'pass' : 'error', true, {
      en: `${binding.styleName}.${binding.property} binding type`,
      zh: `${binding.styleName}.${binding.property} 绑定类型`
    }, {
      en: typeMatches
        ? `${binding.styleName}.${binding.property} binds a ${variable.resolvedType} variable, which the property accepts.`
        : `${binding.styleName}.${binding.property} expects a ${expectedType} variable but ${binding.variableName} is ${variable.resolvedType}.`,
      zh: typeMatches
        ? `${binding.styleName}.${binding.property} 绑定的是 ${variable.resolvedType} 变量，与属性类型匹配。`
        : `${binding.styleName}.${binding.property} 需要 ${expectedType} 变量，但 ${binding.variableName} 是 ${variable.resolvedType}。`
    });
  }

  const boundProperties = new Map<string, Set<string>>();
  for (const binding of library.bindings) {
    const key = `${binding.styleKind}:${binding.styleName}`;
    if (!boundProperties.has(key)) boundProperties.set(key, new Set());
    boundProperties.get(key)?.add(binding.property);
  }

  for (const style of library.styles.paint) {
    const bound = boundProperties.get(`PAINT:${style.name}`);
    const hasColor = [...(bound ?? [])].some((property) => COLOUR_PROPERTY_PATTERN.test(property));
    addCheck(checks, language, 'usage', hasColor ? 'pass' : 'error', true, {
      en: `${style.name} colour binding`,
      zh: `${style.name} 颜色绑定`
    }, {
      en: hasColor
        ? `${style.name} binds its paint colour to a variable.`
        : `${style.name}: a paint style with a hardcoded colour cannot follow Light/Dark. Bind paints[0].color.`,
      zh: hasColor
        ? `${style.name} 的填充颜色已绑定到变量。`
        : `${style.name}：写死颜色的 Paint Style 无法跟随 Light / Dark，必须绑定 paints[0].color。`
    });
  }

  for (const style of library.styles.grid) {
    const { pattern, alignment, offset, sectionSize } = style.layoutGrid;
    const isRowsOrColumns = pattern === 'COLUMNS' || pattern === 'ROWS';
    // Figma rejects the whole layoutGrids assignment on an unrecognised key, so these
    // combinations cannot be created at all — they are errors, not style preferences.
    const offsetAllowed = !isRowsOrColumns || alignment === 'MIN' || alignment === 'MAX' || alignment === 'STRETCH';
    const offsetValid = offset === undefined || offsetAllowed;
    addCheck(checks, language, 'usage', offsetValid ? 'pass' : 'error', true, {
      en: `${style.name} grid offset`,
      zh: `${style.name} 网格外边距`
    }, {
      en: offsetValid
        ? `${style.name} declares its margin with an alignment that accepts offset.`
        : `${style.name}: Figma only accepts offset on a MIN, MAX or STRETCH grid; ${alignment ?? 'CENTER'} rejects the key outright.`,
      zh: offsetValid
        ? `${style.name} 的外边距使用了允许 offset 的对齐方式。`
        : `${style.name}：Figma 只在 MIN / MAX / STRETCH 对齐下接受 offset，${alignment ?? 'CENTER'} 会直接拒绝该键。`
    });

    const sectionValid = sectionSize === undefined || alignment !== 'STRETCH';
    addCheck(checks, language, 'usage', sectionValid ? 'pass' : 'error', true, {
      en: `${style.name} grid section size`,
      zh: `${style.name} 网格列宽`
    }, {
      en: sectionValid
        ? `${style.name} keeps sectionSize compatible with its alignment.`
        : `${style.name}: a STRETCH grid sizes its columns from the frame, so sectionSize is not a valid key.`,
      zh: `${style.name}：STRETCH 网格的列宽由画板决定，sectionSize 不是合法键。`
    });
  }

  for (const style of library.styles.effect) {
    const bound = boundProperties.get(`EFFECT:${style.name}`) ?? new Set<string>();
    const colourBound = [...bound].some((property) => COLOUR_PROPERTY_PATTERN.test(property));
    addCheck(checks, language, 'usage', colourBound ? 'pass' : 'error', true, {
      en: `${style.name} shadow colour binding`,
      zh: `${style.name} 阴影颜色绑定`
    }, {
      en: colourBound
        ? `${style.name} binds its shadow colour, so the shadow follows Light and Dark.`
        : `${style.name}: bind effects[0].color to color/shadow so the shadow follows Light and Dark instead of staying a fixed black.`,
      zh: colourBound
        ? `${style.name} 的阴影颜色已绑定，可跟随 Light / Dark。`
        : `${style.name}：应将 effects[0].color 绑定到 color/shadow，阴影才能跟随 Light / Dark，而不是固定的黑色。`
    });

    const radiusBound = [...bound].some((property) => property.endsWith('.radius'));
    addCheck(checks, language, 'usage', radiusBound ? 'pass' : 'error', true, {
      en: `${style.name} blur radius binding`,
      zh: `${style.name} 模糊半径绑定`
    }, {
      en: radiusBound
        ? `${style.name} binds its blur radius to the elevation scale.`
        : `${style.name}: bind effects[0].radius to blur/elevation so the shadow scale lives in one place.`,
      zh: radiusBound
        ? `${style.name} 的模糊半径已绑定到 elevation 比例。`
        : `${style.name}：应将 effects[0].radius 绑定到 blur/elevation，阴影比例才有唯一来源。`
    });
  }

  for (const style of library.styles.text) {
    const bound = boundProperties.get(`TEXT:${style.name}`) ?? new Set<string>();

    const familyBound = bound.has('fontFamily');
    addCheck(checks, language, 'usage', familyBound ? 'pass' : 'error', true, {
      en: `${style.name} fontFamily binding`,
      zh: `${style.name} 字体绑定`
    }, {
      en: familyBound
        ? `${style.name} binds its font family to the global typeface.`
        : `${style.name}: bind fontFamily to the global typeface role, or changing the font means editing every text style by hand.`,
      zh: familyBound
        ? `${style.name} 的字体已绑定到全局字体。`
        : `${style.name}：应将 fontFamily 绑定到全局字体角色，否则换字体就得逐个文本样式手改。`
    });

    for (const property of ['fontSize', 'lineHeight']) {
      const isBound = bound.has(property);
      addCheck(checks, language, 'usage', isBound ? 'pass' : 'error', true, {
        en: `${style.name} ${property} binding`,
        zh: `${style.name} ${property} 绑定`
      }, {
        en: isBound
          ? `${style.name} binds ${property} to the type ramp.`
          : `${style.name}: ${property} should bind to the Semantic type ramp so density modes reach the text style.`,
        zh: isBound
          ? `${style.name} 的 ${property} 已绑定到字阶。`
          : `${style.name}：${property} 应绑定到 Semantic 的字阶，密度模式才能作用到文本样式。`
      });
    }
  }
}

function addManualReviewChecklist(language: Language, checks: VariableSpecCheck[]): void {
  addCheck(checks, language, 'usage', 'review', false, {
    en: 'Shadow legibility checked in both themes',
    zh: '阴影在明暗两套主题下的可读性已复核'
  }, {
    en: 'Manual review: shadow colour and blur are both tokenised, so Dark mode swaps the neutral alpha step automatically. Confirm the swapped step still separates the surface from its background.',
    zh: '人工复核：阴影颜色与模糊半径均已 token 化，Dark 模式会自动切换到更重的 neutral alpha 档位。请确认切换后的档位仍能把表面与背景区分开。'
  });

  addCheck(checks, language, 'color', 'review', false, {
    en: 'Color ramps generated in OKLCH or equivalent perceptual space',
    zh: '色阶使用 OKLCH 或等价感知均匀色彩空间生成'
  }, {
    en: 'Manual review: confirm ramps were not created with HSL lighten/darken and that same-index colors have comparable visual weight.',
    zh: '人工复核：确认色阶不是用 HSL lighten/darken 生成，并且同档位跨色相视觉重量一致。'
  });

  addCheck(checks, language, 'color', 'review', false, {
    en: 'Color step responsibilities documented',
    zh: '色阶档位职责已定义'
  }, {
    en: 'Manual review: every step in the ramp should map to surface, component background, border, fill or foreground duties.',
    zh: '人工复核：每个色阶档位都应明确对应页面底色、组件背景、边框、实心填充或前景职责。'
  });

  addCheck(checks, language, 'color', 'review', false, {
    en: 'Contrast and dark-mode behavior verified',
    zh: '对比度与深色模式表现已验证'
  }, {
    en: 'Manual review: body text ≥4.5:1, large/bold text and non-text UI ≥3:1, focus rings visible on adjacent colors, disabled states remain readable, dark colors are not mechanical inversions.',
    zh: '人工复核：正文 ≥4.5:1，大号/粗体文字与非文本 UI ≥3:1，焦点环在相邻颜色上可见，禁用态保持可读，Dark 值不是机械反转。'
  });

  addCheck(checks, language, 'usage', 'review', false, {
    en: 'Components consume the consumable tier only',
    zh: '组件只消费可消费层'
  }, {
    en: 'Manual review: production components should bind to semantic/spacing tokens instead of primitives or hardcoded values.',
    zh: '人工复核：生产组件应绑定 Semantic / Spacing token，禁止直接使用 Primitives 或硬编码值。'
  });

  addCheck(checks, language, 'usage', 'review', false, {
    en: 'Figma variants and code props are aligned',
    zh: 'Figma 变体与代码 props 同名同值'
  }, {
    en: 'Manual review: confirm Figma component properties map cleanly to code props, and hover/pressed are not modeled as main variants.',
    zh: '人工复核：确认 Figma 组件属性能直接映射到代码 props，且 hover / pressed 不进入主组件 variant 维度。'
  });

  addCheck(checks, language, 'publishing', 'review', false, {
    en: 'Publish notes and token package version prepared',
    zh: 'Publish 说明与 token 包版本已准备'
  }, {
    en: 'Manual review: publish notes should summarize added/changed/deprecated variables and breaking changes should align with token package versioning.',
    zh: '人工复核：发布说明应包含新增 / 修改 / 废弃项，破坏性变更应与代码侧 token 包版本同步。'
  });
}

export function validateVariableSpec(library: TokenLibrary, language: Language = 'en'): VariableSpecCheck[] {
  const checks: VariableSpecCheck[] = [];

  validateCollectionArchitecture(library, language, checks);
  for (const collection of library.variables.collections) {
    validateCollectionModes(collection, language, checks);
    for (const variable of collection.variables) {
      validateVariableName(variable, language, checks);
      validateVariableModes(collection, variable, language, checks);
      validateScopingAndCodeSyntax(collection, variable, language, checks);
      validateAliases(library, collection, variable, language, checks);
    }
  }
  validateOnColorPairs(library, language, checks);
  validateRampConsumption(library, language, checks);
  validateRampSeparation(library, language, checks);
  validateRampDistinctness(library, language, checks);
  validateContrastPairs(library, language, checks);
  validateStylesAndBindings(library, language, checks);
  addManualReviewChecklist(language, checks);

  const errorCount = checks.filter((check) => check.severity === 'error').length;
  if (errorCount === 0) {
    addCheck(checks, language, 'publishing', 'pass', true, {
      en: 'Automated blockers cleared',
      zh: '自动阻断项已清空'
    }, {
      en: 'No automated blocker was found. Complete manual review items before publishing or running Create Variables.',
      zh: '未发现自动阻断项。发布或执行 Create Variables 前仍需完成所有人工复核项。'
    });
  }

  return checks;
}
