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

  useEffect(() => controller.onUiStateChange(setShellState), []);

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
        onSelectBoard={id => void controller.switchToBoard(id)}
        onCreateBoard={() => void controller.createAndSwitchBoard()}
        onRenameBoard={(id, name) => void controller.renameBoard(id, name)}
        onDeleteBoard={id => void controller.deleteBoard(id)}
        onOpenLocalFile={() => void controller.openLocalSemcanvasFile()}
        onOpenRemoteUrl={url => controller.openRemoteCanvasUrl(url, { syncAddressBar: true })}
        onSaveAsFile={() => void controller.saveAsLocalFile()}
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
    </Fragment>
  );
}

const root = document.getElementById('app');
if (root) {
  render(<WebShellApp />, root);
}

// Register offline PWA service worker on HTTPS / localhost
if (
  typeof window !== 'undefined' &&
  'serviceWorker' in navigator &&
  (window.location.protocol === 'https:' ||
    window.location.hostname === 'localhost' ||
    window.location.hostname === '127.0.0.1')
) {
  window.addEventListener('load', () => {
    void navigator.serviceWorker.register('./sw.js').catch(() => {});
  });
}

void h;
