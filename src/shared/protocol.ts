import { BrandKit, ExportBrandConfig } from './brandKits';
import { LicenseVerificationResult, ProLicensePayload } from './license';
import { CustomPersona } from './personas';
import { CardSource, LensPreset } from './schema';
import { ThemeId } from './themes';

export type ModelTier = 'smart' | 'fast';

export type HostKind = 'vscode' | 'web' | 'viewer';

export type LlmProviderId =
  | 'auto'
  | 'vscode-lm'
  | 'openrouter'
  | 'gemini'
  | 'openai'
  | 'anthropic'
  | 'openai-compatible'
  | 'demo';

export interface QueueJobInfo {
  id: number;
  label: string;
  tier: ModelTier;
  status: 'running' | 'queued';
  startedAt: number;
}

export type WebShellAction =
  | 'openFile'
  | 'saveAs'
  | 'openBoards'
  | 'newBoard'
  | 'cloneRemoteBoard'
  | 'installPwa';

export interface HostConfigState {
  modelLabel: string;
  modelAvailable: boolean;
  isDemo: boolean;
  maxConcurrentRequests: number;
  lensPresets: LensPreset[];
  theme?: ThemeId;
  providerId?: LlmProviderId;
  hostKind?: HostKind;
  readOnly?: boolean;
  boardTitle?: string;
  fileBacked?: boolean;
  remoteSourceUrl?: string;
  canInstallPwa?: boolean;
  proLicense?: ProLicensePayload | null;
  personalPersonas?: CustomPersona[];
  brandKits?: BrandKit[];
  exportBrand?: ExportBrandConfig;
  watermarkPreview?: boolean;
}

export type WebviewToHostMessage =
  | { type: 'ready' }
  | { type: 'edit'; text: string }
  | { type: 'save'; text?: string }
  | { type: 'llm'; id: number; prompt: string; tier: ModelTier; label?: string }
  | { type: 'cancel'; id: number }
  | { type: 'cancelAll' }
  | { type: 'import' }
  | { type: 'importUrl'; url: string }
  | { type: 'undo' }
  | { type: 'redo' }
  | { type: 'pickModel' }
  | { type: 'configureProvider' }
  | { type: 'setTheme'; theme: ThemeId }
  | { type: 'open'; src: CardSource | string }
  | { type: 'openMarkdown'; content: string; title?: string }
  | { type: 'saveMarkdown'; content: string; suggestedName?: string }
  | { type: 'copyText'; text: string }
  | { type: 'exportJson'; text: string; suggestedName?: string }
  | {
      type: 'exportHtml';
      text: string;
      suggestedName?: string;
      title?: string;
      theme?: ThemeId;
      brand?: ExportBrandConfig;
      password?: string;
      watermarkPreview?: boolean;
    }
  | { type: 'validateProLicense'; id: number; key: string }
  | { type: 'saveProLicense'; key: string; payload: ProLicensePayload }
  | { type: 'clearProLicense' }
  | { type: 'savePersonalPersonas'; personas: CustomPersona[] }
  | { type: 'saveBrandKits'; brandKits: BrandKit[] }
  | { type: 'webAction'; action: WebShellAction };

export type HostToWebviewMessage =
  | { type: 'load'; text: string; fitView?: boolean }
  | { type: 'saved' }
  | { type: 'config'; config: HostConfigState }
  | { type: 'llm'; id: number; text?: string; error?: string; code?: string }
  | { type: 'proLicenseResult'; id: number; result: LicenseVerificationResult }
  | { type: 'queueState'; running: QueueJobInfo[]; queued: QueueJobInfo[] }
  | { type: 'addNote'; text: string; src: CardSource | null }
  | { type: 'importText'; text: string; name: string; src: CardSource | null }
  | { type: 'triggerSynthesize' }
  | { type: 'openDemoPicker'; welcome?: boolean }
  | { type: 'notify'; message: string };
