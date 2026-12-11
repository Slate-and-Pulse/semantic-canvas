/**
 * One-Click Multi-Step Playbooks ("Workflows") for Semantic Canvas.
 *
 * Chains existing zero-server canvas AI operations transparently on the board
 * using the user's own AI model (Copilot, Gemini, OpenAI, Anthropic, OpenRouter,
 * Ollama, or offline Demo mode) with live progress and full undo support.
 */

export type PlaybookId =
  | 'priority-plan'
  | 'red-team'
  | 'stakeholder-matrix'
  | 'launch-readiness';

export type PlaybookStepKind =
  | 'cluster-themes'
  | 'quadrant-view'
  | 'accent-classify'
  | 'contradiction-scan'
  | 'apply-lens'
  | 'synthesize-brief';

export interface PlaybookStepSpec {
  label: string;
  kind: PlaybookStepKind;
  quadrant?: {
    name: string;
    xLow: string;
    xHigh: string;
    yLow: string;
    yHigh: string;
  };
  accentCriterion?: string;
  lensPresetId?: string;
  lensMaxCards?: number;
  synthesisFormat?: 'brief' | 'spec' | 'faq' | 'actions';
}

export interface PlaybookDefinition {
  id: PlaybookId;
  name: string;
  audience: string;
  description: string;
  proOnly: boolean;
  minCards: number;
  steps: PlaybookStepSpec[];
}

export const BUILTIN_PLAYBOOKS: readonly PlaybookDefinition[] = [
  {
    id: 'priority-plan',
    name: 'Messy Notes -> Priority Plan',
    audience: 'Product, Ops & Founders',
    description:
      'Clusters cards into themes, saves an Effort x Impact 2D priority matrix, color-codes Quick Wins vs. Risks, and drafts a 1-page action plan.',
    proOnly: false,
    minCards: 2,
    steps: [
      { label: 'Cluster cards by theme', kind: 'cluster-themes' },
      {
        label: 'Score & save Effort x Impact 2D view',
        kind: 'quadrant-view',
        quadrant: {
          name: 'Effort x Impact',
          xLow: 'Low Effort',
          xHigh: 'High Effort',
          yLow: 'Low Impact',
          yHigh: 'High Impact',
        },
      },
      {
        label: 'Color-code Quick Wins vs. Blockers',
        kind: 'accent-classify',
        accentCriterion: 'priority, quick wins vs risks and blockers',
      },
      {
        label: 'Draft 1-page Executive Action Plan',
        kind: 'synthesize-brief',
        synthesisFormat: 'actions',
      },
    ],
  },
  {
    id: 'red-team',
    name: 'Proposal & Architecture Red-Team',
    audience: 'Architects, Staff Engineers & Tech Leads',
    description:
      'Scans the board for contradictions, runs Skeptical Reviewer and Seasoned Practitioner lenses on core cards, and synthesizes a Risk & Mitigation brief.',
    proOnly: true,
    minCards: 2,
    steps: [
      { label: 'Scan board for contradictions & tensions', kind: 'contradiction-scan' },
      {
        label: 'Run Skeptical Reviewer on core cards',
        kind: 'apply-lens',
        lensPresetId: 'skeptical-reviewer',
        lensMaxCards: 2,
      },
      {
        label: 'Run Seasoned Practitioner on core cards',
        kind: 'apply-lens',
        lensPresetId: 'seasoned-practitioner',
        lensMaxCards: 2,
      },
      {
        label: 'Synthesize Risk & Mitigation Spec',
        kind: 'synthesize-brief',
        synthesisFormat: 'spec',
      },
    ],
  },
  {
    id: 'stakeholder-matrix',
    name: 'Multi-Stakeholder Perspective Matrix',
    audience: 'PMs, Consultants, Strategy & Execs',
    description:
      'Applies Outside Reader, Thoughtful Contrarian, and Systems Thinker lenses across key cards and drafts a Stakeholder Alignment Brief.',
    proOnly: true,
    minCards: 1,
    steps: [
      {
        label: 'Apply Outside Reader lens',
        kind: 'apply-lens',
        lensPresetId: 'outside-reader',
        lensMaxCards: 2,
      },
      {
        label: 'Apply Thoughtful Contrarian lens',
        kind: 'apply-lens',
        lensPresetId: 'thoughtful-contrarian',
        lensMaxCards: 2,
      },
      {
        label: 'Apply Systems Thinker lens',
        kind: 'apply-lens',
        lensPresetId: 'systems-thinker',
        lensMaxCards: 2,
      },
      {
        label: 'Synthesize Stakeholder Alignment Brief',
        kind: 'synthesize-brief',
        synthesisFormat: 'brief',
      },
    ],
  },
  {
    id: 'launch-readiness',
    name: 'Launch Readiness Check',
    audience: 'Marketing & Go-To-Market Teams',
    description:
      'Groups launch initiatives by theme, plots Reach x Confidence on a 2D matrix, sharpens messaging with Strict Editor, and generates a Launch FAQ.',
    proOnly: true,
    minCards: 2,
    steps: [
      { label: 'Group launch initiatives by theme', kind: 'cluster-themes' },
      {
        label: 'Score & save Reach x Confidence 2D view',
        kind: 'quadrant-view',
        quadrant: {
          name: 'Reach x Confidence',
          xLow: 'Low Reach',
          xHigh: 'High Reach',
          yLow: 'Low Confidence',
          yHigh: 'High Confidence',
        },
      },
      {
        label: 'Tighten messaging with Strict Editor',
        kind: 'apply-lens',
        lensPresetId: 'strict-editor',
        lensMaxCards: 2,
      },
      {
        label: 'Generate Launch Checklist & FAQ Brief',
        kind: 'synthesize-brief',
        synthesisFormat: 'faq',
      },
    ],
  },
];

export function getPlaybookById(id: string): PlaybookDefinition | undefined {
  return BUILTIN_PLAYBOOKS.find(p => p.id === id);
}
