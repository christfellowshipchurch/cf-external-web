/** Browser storage key: the first-visit location pop-up was closed. */
export const LOCATION_PROMPT_SEEN_KEY = 'groupFinderLocationPromptSeen';

/**
 * Browser-only: call from an effect or a handler, never during render.
 * Blocked storage reads as seen, or the pop-up would come back on every visit.
 */
export function hasSeenLocationPrompt(): boolean {
  try {
    return window.localStorage.getItem(LOCATION_PROMPT_SEEN_KEY) !== null;
  } catch {
    return true;
  }
}

export function markLocationPromptSeen() {
  try {
    window.localStorage.setItem(LOCATION_PROMPT_SEEN_KEY, 'true');
  } catch {
    // A full quota: the choice just isn't kept.
  }
}
