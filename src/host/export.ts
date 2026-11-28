import * as vscode from 'vscode';

export async function openMarkdownDocument(content: string): Promise<void> {
  const doc = await vscode.workspace.openTextDocument({
    language: 'markdown',
    content,
  });
  await vscode.window.showTextDocument(doc, { preview: false });
}

export async function saveMarkdownDocument(
  content: string,
  suggestedName = 'synthesized-canvas.md'
): Promise<boolean> {
  const ws = vscode.workspace.workspaceFolders?.[0];
  const defaultUri = ws ? vscode.Uri.joinPath(ws.uri, suggestedName) : undefined;
  const targetUri = await vscode.window.showSaveDialog({
    defaultUri,
    filters: { Markdown: ['md', 'markdown'] },
  });
  if (!targetUri) return false;
  await vscode.workspace.fs.writeFile(targetUri, new TextEncoder().encode(content));
  const doc = await vscode.workspace.openTextDocument(targetUri);
  await vscode.window.showTextDocument(doc, { preview: false });
  return true;
}
