// The panel shows replies as plain text. The system prompt asks Gemini not to use
// Markdown, but models don't always follow instructions, so strip the common markers
// (**bold**, __bold__, # headings) instead of showing stray symbols.
export function toPlainText(text: string): string {
  return text
    .replace(/\*\*(.+?)\*\*/g, '$1')
    .replace(/__(.+?)__/g, '$1')
    .replace(/^#{1,6}\s+/gm, '');
}
