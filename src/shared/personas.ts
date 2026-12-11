/**
 * Custom Stakeholder Personas ("My Personas" & Board Personas) for Semantic Canvas.
 *
 * Storage model (zero backend, zero accounts):
 * - Personal Personas (`scope: 'personal'`): Stored strictly on-device (`localStorage` on Web,
 *   `globalState` in VS Code). Private descriptions and writing samples are STRIPPED when
 *   persisting generated lens results onto `.semcanvas` cards so candid notes never leak into Git.
 * - Board Personas (`scope: 'board'`): Explicitly opted-in shared personas stored inside
 *   `.semcanvas` (`doc.boardLenses[]`) so teammates opening the file inherit them.
 */

export type PersonaMode = 'challenge' | 'rewrite_for' | 'voice';
export type PersonaScope = 'personal' | 'board';

export interface CustomPersona {
  id: string;
  name: string;
  description: string;
  mode: PersonaMode;
  writingSample?: string;
  scope: PersonaScope;
}

export const PERSONAL_PERSONAS_STORAGE_KEY = 'semcanvas:web:personas:v1';

export const PERSONA_MODE_META: Record<
  PersonaMode,
  { label: string; shortLabel: string; hint: string }
> = {
  challenge: {
    label: 'Challenge like them',
    shortLabel: 'Challenge',
    hint: 'Stress-test your card from their point of view, surfacing objections and missing proof.',
  },
  rewrite_for: {
    label: 'Rewrite to win them over',
    shortLabel: 'Rewrite for',
    hint: 'Reframe your card to address their priorities, vocabulary, and decision criteria.',
  },
  voice: {
    label: 'Write in their style',
    shortLabel: 'Voice',
    hint: 'Express the card clearly in their tone and communication rhythm without caricature.',
  },
};

export function normalizePersona(raw: unknown, fallbackScope: PersonaScope = 'personal'): CustomPersona | null {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  const r = raw as Record<string, unknown>;
  const name = typeof r.name === 'string' ? r.name.trim().slice(0, 60) : '';
  const description = typeof r.description === 'string' ? r.description.trim().slice(0, 800) : '';
  if (!name || !description) return null;
  const mode: PersonaMode =
    r.mode === 'rewrite_for' || r.mode === 'voice' || r.mode === 'challenge'
      ? r.mode
      : 'challenge';
  const scope: PersonaScope = r.scope === 'board' || r.scope === 'personal' ? r.scope : fallbackScope;
  const id =
    typeof r.id === 'string' && r.id.trim()
      ? r.id.trim().slice(0, 64)
      : `pers_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 6)}`;
  const writingSample =
    typeof r.writingSample === 'string' && r.writingSample.trim()
      ? r.writingSample.trim().slice(0, 2000)
      : undefined;

  return {
    id,
    name,
    description,
    mode,
    ...(writingSample ? { writingSample } : {}),
    scope,
  };
}

export function normalizePersonaList(raw: unknown, fallbackScope: PersonaScope = 'personal'): CustomPersona[] {
  if (!Array.isArray(raw)) return [];
  const seen = new Set<string>();
  const out: CustomPersona[] = [];
  for (const item of raw) {
    const p = normalizePersona(item, fallbackScope);
    if (!p || seen.has(p.id)) continue;
    seen.add(p.id);
    out.push(p);
  }
  return out.sort((a, b) => a.id.localeCompare(b.id));
}

/**
 * Builds the lens instruction prompt for a custom stakeholder persona.
 */
export function buildPersonaLensPrompt(persona: CustomPersona): string {
  const modeInstruction =
    persona.mode === 'rewrite_for'
      ? `Rewrite and reframe the card specifically to persuade and inform "${persona.name}". Lead with what they care about most, anticipate their top questions, and make the takeaway immediately actionable for them.`
      : persona.mode === 'voice'
        ? `Express the card's substance in the clear, natural communication rhythm of "${persona.name}". Stay grounded and authentic - never exaggerate or parody their voice.`
        : `Review and challenge this card from the perspective of "${persona.name}". Surface the exact objections, blind spots, operational friction, or missing proof they would raise first.`;

  return `${modeInstruction}\nStakeholder profile: ${persona.description}`;
}

/**
 * Returns the persisted prompt string for `card.lenses[]`.
 * Privacy rule: Personal Personas strip private profile descriptions and writing samples
 * before persisting into `.semcanvas` so candid notes never leak into Git or shared exports.
 */
export function persistedPromptForPersona(persona: CustomPersona): string {
  return persona.scope === 'personal' ? '' : buildPersonaLensPrompt(persona);
}

export function serializePersonasBackup(personas: CustomPersona[]): string {
  return (
    JSON.stringify(
      {
        kind: 'semantic-canvas-personas',
        version: 1,
        personas: normalizePersonaList(personas, 'personal'),
      },
      null,
      2
    ) + '\n'
  );
}

export function parsePersonasBackup(jsonText: string): CustomPersona[] {
  const parsed = JSON.parse(jsonText) as unknown;
  if (Array.isArray(parsed)) {
    return normalizePersonaList(parsed, 'personal');
  }
  if (parsed && typeof parsed === 'object' && Array.isArray((parsed as { personas?: unknown }).personas)) {
    return normalizePersonaList((parsed as { personas: unknown[] }).personas, 'personal');
  }
  throw new Error('Invalid personas backup file. Expected a JSON personas export.');
}

export function loadStoredPersonalPersonas(): CustomPersona[] {
  try {
    const raw = localStorage.getItem(PERSONAL_PERSONAS_STORAGE_KEY);
    if (!raw) return [];
    return normalizePersonaList(JSON.parse(raw), 'personal');
  } catch {
    return [];
  }
}

export function saveStoredPersonalPersonas(personas: CustomPersona[]): void {
  try {
    const clean = normalizePersonaList(personas, 'personal').map(p => ({
      ...p,
      scope: 'personal' as const,
    }));
    localStorage.setItem(PERSONAL_PERSONAS_STORAGE_KEY, JSON.stringify(clean));
  } catch {
    // Ignore storage restrictions
  }
}
