/**
 * Tiny observable state container. No framework, no hidden mutation.
 * Listeners receive (nextState, previousState).
 */
export function createStore(initialState) {
  let state = { ...initialState };
  const listeners = new Set();

  return {
    get() {
      return state;
    },
    set(patch) {
      const previous = state;
      const update = typeof patch === 'function' ? patch(previous) : patch;
      const next = { ...previous, ...update };
      state = next;
      for (const listener of [...listeners]) {
        listener(next, previous);
      }
      return next;
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}

export const initialState = {
  view: 'explore',
  selectedPartId: null,
  hoveredPartId: null,
  explodeAmount: 0,
  isolatedPartId: null,
  activeIssueId: null,
  activeGuideId: null,
  libraryGuideId: null,
  inspectorTab: 'overview',
  diagnosisAnswers: {},
  searchQuery: '',
  labelsEnabled: false,
  detailsEnabled: false,
  mobileSheetOpen: false,
  railOpen: false,
  modelStatus: 'loading',
};
