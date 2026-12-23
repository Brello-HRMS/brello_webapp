import type { OfferWizardState } from '../types/offerTypes';

/**
 * Unsent offer drafts live in localStorage, one per candidate, so starting an
 * offer for candidate B can never restore candidate A's half-filled form.
 */
const KEY_PREFIX = 'offer_wizard_draft:';
/** Pre-2026-12 single-slot key. Read once for migration, then removed. */
const LEGACY_KEY = 'offer_wizard_draft';
const MAX_AGE_MS = 7 * 24 * 60 * 60 * 1000;

interface StoredDraft {
  state: OfferWizardState;
  saved_at: number;
}

const keyFor = (candidateId: string) => `${KEY_PREFIX}${candidateId}`;

const parse = (raw: string | null): StoredDraft | null => {
  if (!raw) return null;
  try {
    const parsed = JSON.parse(raw);
    const state: OfferWizardState | undefined = parsed?.state ?? parsed;
    if (!state || typeof state !== 'object' || !state.candidate_id) return null;
    return { state, saved_at: Number(parsed?.saved_at) || 0 };
  } catch {
    return null;
  }
};

export const loadOfferDraft = (candidateId: string): OfferWizardState | null => {
  if (!candidateId) return null;
  try {
    let draft = parse(localStorage.getItem(keyFor(candidateId)));

    // One-time migration of the old single-slot draft, only if it belongs to this candidate.
    const legacy = parse(localStorage.getItem(LEGACY_KEY));
    if (legacy) {
      localStorage.removeItem(LEGACY_KEY);
      if (!draft && legacy.state.candidate_id === candidateId) draft = legacy;
      else if (legacy.state.candidate_id && legacy.state.candidate_id !== candidateId) {
        localStorage.setItem(keyFor(legacy.state.candidate_id), JSON.stringify(legacy));
      }
    }

    if (!draft) return null;
    if (Date.now() - draft.saved_at > MAX_AGE_MS) {
      localStorage.removeItem(keyFor(candidateId));
      return null;
    }
    // The wizard has two screens now; older drafts may hold step 3-5.
    return { ...draft.state, step: 1 };
  } catch {
    return null;
  }
};

export const saveOfferDraft = (state: OfferWizardState) => {
  if (!state.candidate_id) return;
  try {
    const value: StoredDraft = { state, saved_at: Date.now() };
    localStorage.setItem(keyFor(state.candidate_id), JSON.stringify(value));
  } catch {
    // Storage full or unavailable — drafts are a convenience, never block the user.
  }
};

export const clearOfferDraft = (candidateId: string) => {
  if (!candidateId) return;
  try {
    localStorage.removeItem(keyFor(candidateId));
  } catch {
    // ignore
  }
};
