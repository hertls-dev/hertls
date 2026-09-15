export type StepId = 'brand' | 'system' | 'check' | 'export';

const STEP_IDS: StepId[] = ['brand', 'system', 'check', 'export'];

/**
 * Separate key from `hertls.library`: this is where the user was looking, not what they built,
 * and it should not ride on the library's revision gate — an older step value is never wrong
 * enough to throw away, just re-clamped to a known id.
 */
const STORAGE_KEY = 'hertls.ui';

interface StoredUiState {
  currentStep: StepId;
}

/** Same guard as persistence.ts: private mode and blocked storage throw rather than return null. */
export function loadCurrentStep(): StepId | null {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<StoredUiState>;
    return STEP_IDS.includes(parsed.currentStep as StepId) ? (parsed.currentStep as StepId) : null;
  } catch {
    return null;
  }
}

export function saveCurrentStep(step: StepId): void {
  try {
    const payload: StoredUiState = { currentStep: step };
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(payload));
  } catch {
    // Out of quota, or storage denied. The step just stops persisting; the session still works.
  }
}
