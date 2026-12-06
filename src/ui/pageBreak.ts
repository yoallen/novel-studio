import { Node, mergeAttributes } from '@tiptap/react';

// Start a New Page Here: a page break inside a chapter, the way a word processor does it. On the page it is a
// ruby line with Remove beside it; the next words begin a fresh page. Exports and Book Design keep it.

export const PageBreak = Node.create({
  name: 'pageBreak',
  group: 'block',
  atom: true,
  selectable: true,
  parseHTML: () => [{ tag: 'div[data-page-break]' }],
  renderHTML: ({ HTMLAttributes }) => ['div', mergeAttributes(HTMLAttributes, { 'data-page-break': '' })],
  addCommands() {
    return {
      setPageBreak: () => ({ chain }: { chain: () => any }) => chain().insertContent([{ type: 'pageBreak' }, { type: 'paragraph' }]).run(),
    } as any;
  },
  addKeyboardShortcuts() {
    return { 'Mod-Enter': () => (this.editor.commands as any).setPageBreak() };
  },
  addNodeView() {
    return ({ editor, getPos }) => {
      const dom = document.createElement('div');
      dom.className = 'page-break';
      dom.contentEditable = 'false';
      dom.setAttribute('role', 'separator');
      dom.setAttribute('aria-label', 'A new page starts here');
      const line1 = document.createElement('span'); line1.className = 'page-break-line';
      const label = document.createElement('span'); label.className = 'page-break-label'; label.textContent = 'A New Page Starts Here';
      const remove = document.createElement('button'); remove.type = 'button'; remove.className = 'page-break-remove'; remove.textContent = 'Remove';
      remove.addEventListener('mousedown', (e) => e.preventDefault());
      remove.addEventListener('click', () => {
        const pos = typeof getPos === 'function' ? getPos() : null;
        if (pos == null || !editor.isEditable) return;
        editor.chain().focus().deleteRange({ from: pos, to: pos + 1 }).run();
      });
      const line2 = document.createElement('span'); line2.className = 'page-break-line';
      dom.append(line1, label, remove, line2);
      return { dom };
    };
  },
});
