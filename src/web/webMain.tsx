import { Fragment, h, render } from 'preact';
import { useEffect, useState } from 'preact/hooks';
import { slugifyExportFilename } from '../shared/htmlExport';
import { App } from '../webview/App';
import { postToHost, setHostAdapter } from '../webview/bridge';
import { BoardsModal } from './BoardsModal';
import { ConnectAiModal } from './ConnectAiModal';
import { MarkdownPreviewModal } from './MarkdownPreviewModal';
import { WebHostController, WebShellUiState } from './webHost';

const controller = new WebHostController();
setHostAdapter(controller.adapter);

function WebShellApp() {
  const [shellState, setShellState] = useState<WebShellUiState>(() => controller.getUiState());
  const [updateReady, setUpdateReady] = useState(false);

  useEffect(() => controller.onUiStateChange(setShellState), []);

  // Listen for Service Worker updates on production HTTPS so installed PWAs notify cleanly
  useEffect(() => {
    if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return;
    const isLocalhost =
      window.location.hostname === 'localhost' ||
      window.location.hostname === '127.0.0.1' ||
      window.location.hostname === '[::1]';
    if (isLocalhost) return;
    const hadController = Boolean(navigator.serviceWorker.controller);
    const onControllerChange = () => {
      if (hadController) setUpdateReady(true);
    };
    navigator.serviceWorker.addEventListener('controllerchange', onControllerChange);
    return () => {
      navigator.serviceWorker.removeEventListener('controllerchange', onControllerChange);
    };
  }, []);

  // Support dragging and dropping a `.semcanvas` file directly onto the web canvas
  useEffect(() => {
    const onDrop = (e: DragEvent) => {
      const files = e.dataTransfer?.files;
      if (!files || files.length === 0) return;
      const semFile = [...files].find(f => /\.semcanvas$/i.test(f.name));
      if (!semFile) return;
      e.preventDefault();
      e.stopPropagation();
      void semFile.text().then(text => {
        void controller.loadExternalSemcanvasText(
          semFile.name.replace(/\.semcanvas$/i, ''),
          text,
          null
        );
      });
    };
    window.addEventListener('drop', onDrop, true);
    return () => window.removeEventListener('drop', onDrop, true);
  }, []);

  return (
    <Fragment>
      <App />
      <ConnectAiModal
        open={shellState.connectAiOpen}
        settings={shellState.aiSettings}
        statusMessage={shellState.pkceStatusMessage}
        onSave={next => controller.saveAiSettingsFromModal(next)}
        onClose={() => controller.closeConnectAiModal()}
      />
      <BoardsModal
        open={shellState.boardsOpen}
        boards={shellState.boards}
        activeBoardId={shellState.activeBoardId}
        fileBacked={shellState.fileBacked}
        canInstallPwa={shellState.canInstallPwa}
        onSelectBoard={id => void controller.switchToBoard(id)}
        onCreateBoard={() => void controller.createAndSwitchBoard()}
        onRenameBoard={(id, name) => void controller.renameBoard(id, name)}
        onDeleteBoard={id => void controller.deleteBoard(id)}
        onOpenLocalFile={() => void controller.openLocalSemcanvasFile()}
        onOpenRemoteUrl={url => controller.openRemoteCanvasUrl(url, { syncAddressBar: true })}
        onSaveAsFile={() => void controller.saveAsLocalFile()}
        onInstallPwa={() => void controller.triggerPwaInstall()}
        onOpenDemos={() => controller.openDemoPickerFromShell()}
        onClose={() => controller.closeBoardsModal()}
      />
      <MarkdownPreviewModal
        preview={shellState.markdownPreview}
        onCopy={content => {
          postToHost({ type: 'copyText', text: content });
        }}
        onDownload={(title, content) => {
          postToHost({
            type: 'saveMarkdown',
            content,
            suggestedName: `${slugifyExportFilename(title)}.md`,
          });
        }}
        onClose={() => controller.closeMarkdownPreview()}
      />
      {updateReady && (
        <div class="web-update-banner" role="status" aria-live="polite">
          <span>New version of Semantic Canvas is ready.</span>
          <button
            type="button"
            class="web-update-reload"
            onClick={() => window.location.reload()}
          >
            Reload
          </button>
          <button
            type="button"
            class="web-update-dismiss"
            aria-label="Dismiss update notice"
            onClick={() => setUpdateReady(false)}
          >
            ×
          </button>
        </div>
      )}
    </Fragment>
  );
}

const root = document.getElementById('app');
if (root) {
  render(<WebShellApp />, root);
}

// Manage offline PWA service worker:
// - On localhost/127.0.0.1: unregister any old dev SW & clear shell caches so local builds always load fresh.
// - On HTTPS (semcanvas.com): register with updateViaCache:'none' and check for updates on foreground return.
if (typeof window !== 'undefined' && 'serviceWorker' in navigator) {
  const isLocalhost =
    window.location.hostname === 'localhost' ||
    window.location.hostname === '127.0.0.1' ||
    window.location.hostname === '[::1]';

  if (isLocalhost) {
    void navigator.serviceWorker
      .getRegistrations()
      .then(regs => Promise.all(regs.map(r => r.unregister())))
      .catch(() => {});
    if ('caches' in window) {
      void caches
        .keys()
        .then(keys =>
          Promise.all(
            keys.filter(k => k.startsWith('semcanvas-pwa-')).map(k => caches.delete(k))
          )
        )
        .catch(() => {});
    }
  } else if (window.location.protocol === 'https:') {
    window.addEventListener('load', () => {
      void navigator.serviceWorker
        .register('./sw.js', { updateViaCache: 'none' })
        .then(reg => {
          document.addEventListener('visibilitychange', () => {
            if (document.visibilityState === 'visible') {
              void reg.update().catch(() => {});
            }
          });
        })
        .catch(() => {});
    });
  }
}

void h;
