import { h } from 'preact';
import { useRef, useState } from 'preact/hooks';
import { FREE_PERSONAL_PERSONA_LIMIT } from '../../shared/license';
import {
  CustomPersona,
  PERSONA_MODE_META,
  PersonaMode,
  PersonaScope,
  parsePersonasBackup,
  serializePersonasBackup,
} from '../../shared/personas';
import { useModalDialog } from './modalDialog';

export interface PersonasModalProps {
  open: boolean;
  isPro: boolean;
  personalPersonas: CustomPersona[];
  boardPersonas: CustomPersona[];
  onSavePersonalPersonas: (next: CustomPersona[]) => void;
  onSaveBoardPersonas: (next: CustomPersona[]) => void;
  onOpenPro: (featureName: string) => void;
  onNotify: (msg: string) => void;
  onClose: () => void;
}

export function PersonasModal({
  open,
  isPro,
  personalPersonas,
  boardPersonas,
  onSavePersonalPersonas,
  onSaveBoardPersonas,
  onOpenPro,
  onNotify,
  onClose,
}: PersonasModalProps) {
  const dialogRef = useRef<HTMLDialogElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [mode, setMode] = useState<PersonaMode>('challenge');
  const [writingSample, setWritingSample] = useState('');
  const [scope, setScope] = useState<PersonaScope>('personal');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  useModalDialog(dialogRef, open, onClose);

  const personalLimitReached = !isPro && personalPersonas.length >= FREE_PERSONAL_PERSONA_LIMIT;

  const handleAdd = (e: Event) => {
    e.preventDefault();
    setErrorMsg(null);
    const cleanName = name.trim();
    const cleanDesc = description.trim();
    if (!cleanName || !cleanDesc) {
      setErrorMsg('Enter both a persona name and what they care about.');
      return;
    }
    if (scope === 'board' && !isPro) {
      onOpenPro('Shared Board Personas');
      return;
    }
    if (scope === 'personal' && personalLimitReached) {
      onOpenPro('Unlimited Custom Personas');
      return;
    }
    if (writingSample.trim() && !isPro) {
      onOpenPro('Persona Communication Samples');
      return;
    }

    const nextPersona: CustomPersona = {
      id: `pers_${Date.now().toString(36)}_${Math.random().toString(36).slice(2, 5)}`,
      name: cleanName.slice(0, 60),
      description: cleanDesc.slice(0, 800),
      mode,
      ...(writingSample.trim() ? { writingSample: writingSample.trim().slice(0, 2000) } : {}),
      scope,
    };

    if (scope === 'board') {
      onSaveBoardPersonas([...boardPersonas, nextPersona]);
    } else {
      onSavePersonalPersonas([...personalPersonas, nextPersona]);
    }
    setName('');
    setDescription('');
    setWritingSample('');
    onNotify(`Saved ${scope === 'board' ? 'board' : 'personal'} persona "${nextPersona.name}"`);
  };

  const handleExportJson = () => {
    const json = serializePersonasBackup(personalPersonas);
    const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'semantic-canvas-personas.json';
    document.body.appendChild(a);
    a.click();
    a.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  };

  const handleImportFile = async (e: Event) => {
    const input = e.currentTarget as HTMLInputElement;
    const file = input.files?.[0];
    input.value = '';
    if (!file) return;
    try {
      const imported = parsePersonasBackup(await file.text());
      const mergedMap = new Map(personalPersonas.map(p => [p.id, p]));
      for (const p of imported) {
        if (!isPro && mergedMap.size >= FREE_PERSONAL_PERSONA_LIMIT) break;
        mergedMap.set(p.id, { ...p, scope: 'personal' });
      }
      onSavePersonalPersonas([...mergedMap.values()]);
      onNotify(`Imported ${imported.length} persona(s)`);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Failed to import personas JSON.');
    }
  };

  return (
    <dialog
      ref={dialogRef}
      id="personas-dialog"
      class="sc-pro-dialog sc-personas-dialog"
      aria-labelledby="sc-personas-title"
      onPointerDown={e => e.stopPropagation()}
      {...({ closedby: 'any' } as Record<string, string>)}
    >
      <div class="sc-pro-hd">
        <div>
          <span class="sc-pro-kicker">Custom Stakeholder Lenses</span>
          <h1 id="sc-personas-title" class="sc-pro-title">
            My Personas
          </h1>
        </div>
        <button
          type="button"
          class="sc-pro-close"
          aria-label="Close Personas dialog"
          onClick={onClose}
        >
          ×
        </button>
      </div>

      <div class="sc-pro-body">
        <p class="sc-pro-lead">
          Model real stakeholders (e.g. <em>VP of Finance</em> or <em>Lead Architect</em>) to
          challenge or rewrite cards. <strong>Personal Personas</strong> stay strictly private on
          your device and automatically strip private notes &amp; writing samples from saved boards.
        </p>

        <form class="sc-persona-form" onSubmit={handleAdd}>
          <div class="sc-form-row">
            <label class="sc-field">
              <span class="sc-field-label">Persona Name</span>
              <input
                type="text"
                class="sc-input"
                data-persona-name="1"
                placeholder="e.g. Joe - Principal Architect"
                value={name}
                onInput={e => setName(e.currentTarget.value)}
                onKeyDown={e => {
                  if (e.isComposing || e.keyCode === 229) return;
                }}
              />
            </label>
            <label class="sc-field">
              <span class="sc-field-label">Lens Mode</span>
              <select
                class="sc-input"
                value={mode}
                onChange={e => setMode(e.currentTarget.value as PersonaMode)}
              >
                {(Object.keys(PERSONA_MODE_META) as PersonaMode[]).map(m => (
                  <option key={m} value={m}>
                    {PERSONA_MODE_META[m].label}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <label class="sc-field">
            <span class="sc-field-label">Who they are &amp; what they push back on</span>
            <textarea
              class="sc-textarea"
              data-persona-desc="1"
              rows={2}
              placeholder="Prioritizes operational simplicity, hates hidden cloud dependencies, always asks for rollback plans."
              value={description}
              onInput={e => setDescription(e.currentTarget.value)}
            />
          </label>

          <label class="sc-field">
            <span class="sc-field-label">
              Optional Communication Sample (Slack/email style){' '}
              {!isPro && <span class="sc-pro-tag">PRO</span>}
            </span>
            <textarea
              class="sc-textarea"
              data-persona-sample="1"
              rows={2}
              placeholder="Paste 1-3 short real messages to mirror their priorities & clarity without caricature..."
              value={writingSample}
              onInput={e => setWritingSample(e.currentTarget.value)}
            />
          </label>

          <div class="sc-persona-scope-row">
            <label class="sc-radio">
              <input
                type="radio"
                name="persona-scope"
                checked={scope === 'personal'}
                onChange={() => setScope('personal')}
              />
              <span>Private to this device (recommended)</span>
            </label>
            <label class="sc-radio">
              <input
                type="radio"
                name="persona-scope"
                checked={scope === 'board'}
                onChange={() => setScope('board')}
              />
              <span>
                Save inside this board {!isPro && <span class="sc-pro-tag">PRO</span>}
              </span>
            </label>
          </div>

          {errorMsg && (
            <div class="sc-pro-error" role="alert">
              {errorMsg}
            </div>
          )}

          <div class="sc-persona-form-footer">
            <span class="sc-muted-note">
              {isPro
                ? 'Unlimited personal & board personas unlocked.'
                : `Free plan includes ${FREE_PERSONAL_PERSONA_LIMIT} personal persona (${personalPersonas.length}/${FREE_PERSONAL_PERSONA_LIMIT} used).`}
            </span>
            <button type="submit" class="sc-btn-primary" data-persona-add="1">
              + Save Persona
            </button>
          </div>
        </form>

        <div class="sc-persona-list-section">
          <div class="sc-persona-list-hd">
            <h2>Saved Personas ({personalPersonas.length + boardPersonas.length})</h2>
            <div class="sc-persona-io">
              <button
                type="button"
                class="sc-btn-secondary sc-btn-xs"
                disabled={personalPersonas.length === 0}
                onClick={handleExportJson}
              >
                Export JSON
              </button>
              <button
                type="button"
                class="sc-btn-secondary sc-btn-xs"
                onClick={() => fileInputRef.current?.click()}
              >
                Import JSON
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept=".json,application/json"
                style={{ display: 'none' }}
                onChange={e => void handleImportFile(e)}
              />
            </div>
          </div>

          {personalPersonas.length === 0 && boardPersonas.length === 0 ? (
            <p class="sc-muted-note">
              No custom personas yet. Create one above and it will appear inside every card's{' '}
              <strong>Lenses</strong> menu.
            </p>
          ) : (
            <ul class="sc-persona-list">
              {personalPersonas.map(p => (
                <li key={p.id} class="sc-persona-item" data-persona-item={p.id}>
                  <div class="sc-persona-item-info">
                    <strong>{p.name}</strong>
                    <span class="sc-pill-subtle">{PERSONA_MODE_META[p.mode].shortLabel}</span>
                    <span class="sc-pill-subtle">Private</span>
                    <p>{p.description}</p>
                  </div>
                  <button
                    type="button"
                    class="sc-btn-danger sc-btn-xs"
                    aria-label={`Delete ${p.name}`}
                    onClick={() =>
                      onSavePersonalPersonas(personalPersonas.filter(x => x.id !== p.id))
                    }
                  >
                    Remove
                  </button>
                </li>
              ))}
              {boardPersonas.map(p => (
                <li key={p.id} class="sc-persona-item" data-persona-item={p.id}>
                  <div class="sc-persona-item-info">
                    <strong>{p.name}</strong>
                    <span class="sc-pill-subtle">{PERSONA_MODE_META[p.mode].shortLabel}</span>
                    <span class="sc-pill-subtle">Board</span>
                    <p>{p.description}</p>
                  </div>
                  <button
                    type="button"
                    class="sc-btn-danger sc-btn-xs"
                    aria-label={`Delete ${p.name}`}
                    onClick={() => onSaveBoardPersonas(boardPersonas.filter(x => x.id !== p.id))}
                  >
                    Remove
                  </button>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </dialog>
  );
}

void h;
