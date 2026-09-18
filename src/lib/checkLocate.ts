import { preferredScrollBehavior } from './motionPreference';
import type { TokenLibrary } from '../domain/types';
import { SYSTEM_COLOR_ROLES } from '../features/variables/ColorRampGenerator';
import type { StepId } from './uiState';
import type { VariableSpecCheck } from './variableSpecRules';

/**
 * Turns a Spec Gate finding into a place on the page, without teaching `variableSpecRules.ts`
 * anything about the UI. Every check already names the thing it is about inside its own title —
 * a variable name, a style name, or a collection name — so the title is parsed instead of
 * threading a UI-shaped "locate" field through fifty call sites in a module that is otherwise
 * pure data validation.
 */

export function variableElementId(collectionName: string, variableName: string): string {
  return `var::${collectionName}::${variableName}`;
}

export function collectionElementId(collectionName: string): string {
  return `collection::${collectionName}`;
}

export function brandRoleElementId(roleId: string): string {
  return `brand-role::${roleId}`;
}

export function styleElementId(styleKind: string, styleName: string): string {
  return `style::${styleKind}::${styleName}`;
}

/** `color/danger/9` and `color/neutral-alpha/3` both belong to the `danger`/`neutral` role row. */
function rampRoleId(variableName: string): string | null {
  const [group, slug] = variableName.split('/');
  if (group !== 'color' || !slug) return null;
  const rawSlug = slug.endsWith('-alpha') ? slug.slice(0, -'-alpha'.length) : slug;
  const role = SYSTEM_COLOR_ROLES.find((candidate) => candidate.name === `color/${rawSlug}`);
  return role?.id ?? null;
}

export interface LocateTarget {
  elementId: string | null;
  fallbackStep: StepId;
}

// A variable name: lowercase, hyphenated words, one or more `/` groups — e.g. `color/danger/9`.
const VARIABLE_NAME_LEAD = /^[a-z][a-z0-9-]*(?:\/[a-z0-9][a-z0-9-]*)+/;
// A style name: Title Case words that may contain spaces, one or more `/` groups — e.g.
// `Color/Input/Disabled Bg` or `Grid/Mobile/4 Columns`. Mirrors STYLE_NAME_PATTERN.
const STYLE_NAME_LEAD = /^[A-Z][A-Za-z0-9]*(?: [A-Za-z0-9]+)*(?:\/[A-Z0-9][A-Za-z0-9]*(?: [A-Za-z0-9]+)*)+/;
const COLLECTION_NAME_LEAD = /^(Theme|Scale|Semantic|Brand|Component)\b/;

interface CheckSubjectMatch {
  lead: string;
  elementId: string;
}

function matchVariable(text: string, library: TokenLibrary): CheckSubjectMatch | null {
  const lead = VARIABLE_NAME_LEAD.exec(text)?.[0];
  if (!lead) return null;

  // Theme colours are generated and hand-tuned on the brand step now, so that is the more
  // useful landing spot than the read-only variable table further down the page.
  const roleId = rampRoleId(lead);
  if (roleId) return { lead, elementId: brandRoleElementId(roleId) };

  for (const collection of library.variables.collections) {
    if (collection.variables.some((variable) => variable.name === lead)) {
      return { lead, elementId: variableElementId(collection.name, lead) };
    }
  }
  return null;
}

function matchStyle(text: string, library: TokenLibrary): CheckSubjectMatch | null {
  const lead = STYLE_NAME_LEAD.exec(text)?.[0];
  if (!lead) return null;

  for (const [kind, styles] of Object.entries(library.styles) as Array<[string, Array<{ name: string }>]>) {
    if (styles.some((style) => style.name === lead)) {
      return { lead, elementId: styleElementId(kind.toUpperCase(), lead) };
    }
  }
  return null;
}

function matchCollection(text: string, library: TokenLibrary): CheckSubjectMatch | null {
  const lead = COLLECTION_NAME_LEAD.exec(text)?.[1];
  if (lead && library.variables.collections.some((collection) => collection.name === lead)) {
    return { lead, elementId: collectionElementId(lead) };
  }
  return null;
}

// Most checks lead their title with the thing they are about (`${variable.name} naming`), but a
// few reuse one generic title across many variables and only name the offender in the detail
// sentence (`${variable.name}: confirm the name does not encode...`) — so both are tried, title
// first since it is the more deliberate, structured field.
function matchCheckSubject(check: VariableSpecCheck, library: TokenLibrary): CheckSubjectMatch | null {
  for (const text of [check.title, check.detail]) {
    const match = matchVariable(text, library) ?? matchStyle(text, library) ?? matchCollection(text, library);
    if (match) return match;
  }
  return null;
}

export function resolveLocateTarget(check: VariableSpecCheck, library: TokenLibrary): LocateTarget {
  const fallbackStep: StepId = 'create';
  const match = matchCheckSubject(check, library);
  // Nothing in the title or detail named a specific variable, style or collection — a purely
  // structural check like collection order. Landing on the system step, where every collection
  // and style lives, still beats doing nothing.
  return { elementId: match?.elementId ?? null, fallbackStep };
}

/**
 * The thing a check is actually about (`elevation/0`, `Color/Danger/Bg`, ...), for UI that lists
 * many checks side by side. Several rules share one generic title across every variable they
 * flag (`No concrete values in names`), so a title-only list renders indistinguishable rows —
 * this gives callers the one piece of text that tells those rows apart. Returns null for
 * structural checks that name nothing specific, same as `resolveLocateTarget`'s elementId.
 */
export function describeCheckSubject(check: VariableSpecCheck, library: TokenLibrary): string | null {
  return matchCheckSubject(check, library)?.lead ?? null;
}

const HIGHLIGHT_CLASS = 'locate-highlight';
const HIGHLIGHT_DURATION_MS = 2200;

function locateRenderedTarget(target: LocateTarget, allowReveal: boolean): void {
  const element = target.elementId ? document.getElementById(target.elementId) : null;

  if (!element && allowReveal && target.elementId?.startsWith('style::')) {
    // Style browsing now has real filters. A Spec Gate finding must still be able to locate a
    // style even when the user has filtered that row out, so ask the browser to reveal all rows
    // and retry after React commits the state update.
    window.dispatchEvent(new CustomEvent('hertls:reveal-style', { detail: { elementId: target.elementId } }));
    window.setTimeout(() => locateRenderedTarget(target, false), 0);
    return;
  }

  if (!element) {
    document.getElementById(target.fallbackStep)?.scrollIntoView({ behavior: preferredScrollBehavior(), block: 'start' });
    return;
  }

  let parent: HTMLElement | null = element.parentElement;
  while (parent) {
    if (parent.tagName === 'DETAILS') parent.setAttribute('open', '');
    parent = parent.parentElement;
  }
  element.scrollIntoView({ behavior: preferredScrollBehavior(), block: 'center' });
  element.classList.remove(HIGHLIGHT_CLASS);
  // Forces a reflow so the animation restarts if the same row is located twice in a row.
  void element.offsetWidth;
  element.classList.add(HIGHLIGHT_CLASS);
  window.setTimeout(() => element.classList.remove(HIGHLIGHT_CLASS), HIGHLIGHT_DURATION_MS);
}

/** Opens the row's collapsed table if it has one, scrolls to it, and flashes it briefly. */
export function locateAndHighlight(target: LocateTarget): void {
  locateRenderedTarget(target, true);
}
