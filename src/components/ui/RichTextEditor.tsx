'use client';

import { useEffect, useRef, useState } from 'react';

interface RichTextEditorProps {
  label: string;
  value: string;
  onChange: (html: string) => void;
  placeholder?: string;
  minHeight?: number;
}

export function RichTextEditor({
  label,
  value,
  onChange,
  placeholder = 'Write here...',
  minHeight = 140,
}: RichTextEditorProps) {
  const editorRef = useRef<HTMLDivElement>(null);
  const [formats, setFormats] = useState({
    bold: false,
    italic: false,
    underline: false,
    ul: false,
    ol: false,
  });

  useEffect(() => {
    const el = editorRef.current;
    if (!el) return;
    if (el.innerHTML !== value) {
      el.innerHTML = value || '';
    }
  }, [value]);

  function refreshFormats() {
    try {
      setFormats({
        bold: document.queryCommandState('bold'),
        italic: document.queryCommandState('italic'),
        underline: document.queryCommandState('underline'),
        ul: document.queryCommandState('insertUnorderedList'),
        ol: document.queryCommandState('insertOrderedList'),
      });
    } catch {
      // Ignore queryCommandState errors outside active selection
    }
  }

  function exec(command: string) {
    editorRef.current?.focus();
    document.execCommand(command, false);
    if (editorRef.current) {
      onChange(editorRef.current.innerHTML);
    }
    refreshFormats();
  }

  function handleInput() {
    if (!editorRef.current) return;
    const html = editorRef.current.innerHTML;
    const textOnly = editorRef.current.textContent?.trim() ?? '';
    onChange(textOnly === '' && !html.includes('<li') ? '' : html);
    refreshFormats();
  }

  const isEmpty =
    !value ||
    value.replace(/<[^>]+>/g, '').replace(/&nbsp;/g, '').trim() === '';

  const btnClass = (active: boolean) =>
    `inline-flex h-7 w-7 items-center justify-center rounded-md transition-colors ${
      active
        ? 'bg-primary/15 text-primary dark:bg-[#22D3EE]/15 dark:text-[#22D3EE]'
        : 'text-slate-500 hover:bg-slate-100 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-white/[0.08] dark:hover:text-slate-200'
    }`;

  return (
    <div>
      <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">
        {label}
      </label>
      <div className="rounded-xl border border-slate-200 bg-white transition-colors focus-within:border-primary dark:border-white/[0.08] dark:bg-[#080F1F] dark:focus-within:border-[#22D3EE]/50">
        <div
          role="toolbar"
          aria-label={`${label} formatting`}
          className="flex flex-wrap items-center gap-0.5 border-b border-slate-100 px-2 py-1.5 dark:border-white/[0.06]"
        >
          <button
            type="button"
            aria-label="Bold"
            aria-pressed={formats.bold}
            title="Bold (Ctrl+B)"
            onMouseDown={(e) => {
              e.preventDefault();
              exec('bold');
            }}
            className={btnClass(formats.bold)}
          >
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M6 12h9a4 4 0 0 1 0 8H7a1 1 0 0 1-1-1V5a1 1 0 0 1 1-1h7a4 4 0 0 1 0 8" />
            </svg>
          </button>

          <button
            type="button"
            aria-label="Italic"
            aria-pressed={formats.italic}
            title="Italic (Ctrl+I)"
            onMouseDown={(e) => {
              e.preventDefault();
              exec('italic');
            }}
            className={btnClass(formats.italic)}
          >
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <line x1="19" x2="10" y1="4" y2="4" />
              <line x1="14" x2="5" y1="20" y2="20" />
              <line x1="15" x2="9" y1="4" y2="20" />
            </svg>
          </button>

          <button
            type="button"
            aria-label="Underline"
            aria-pressed={formats.underline}
            title="Underline (Ctrl+U)"
            onMouseDown={(e) => {
              e.preventDefault();
              exec('underline');
            }}
            className={btnClass(formats.underline)}
          >
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M6 4v6a6 6 0 0 0 12 0V4" />
              <line x1="4" x2="20" y1="20" y2="20" />
            </svg>
          </button>

          <span aria-hidden="true" className="mx-1 h-4 w-px bg-slate-200 dark:bg-white/[0.1]" />

          <button
            type="button"
            aria-label="Bulleted list"
            aria-pressed={formats.ul}
            title="Bulleted list"
            onMouseDown={(e) => {
              e.preventDefault();
              exec('insertUnorderedList');
            }}
            className={btnClass(formats.ul)}
          >
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M3 5h.01" />
              <path d="M3 12h.01" />
              <path d="M3 19h.01" />
              <path d="M8 5h13" />
              <path d="M8 12h13" />
              <path d="M8 19h13" />
            </svg>
          </button>

          <button
            type="button"
            aria-label="Numbered list"
            aria-pressed={formats.ol}
            title="Numbered list"
            onMouseDown={(e) => {
              e.preventDefault();
              exec('insertOrderedList');
            }}
            className={btnClass(formats.ol)}
          >
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M11 5h10" />
              <path d="M11 12h10" />
              <path d="M11 19h10" />
              <path d="M4 4h1v5" />
              <path d="M4 9h2" />
              <path d="M6.5 20H3.4c0-1 2.6-1.925 2.6-3.5a1.5 1.5 0 0 0-2.6-1.02" />
            </svg>
          </button>

          <span aria-hidden="true" className="mx-1 h-4 w-px bg-slate-200 dark:bg-white/[0.1]" />

          <button
            type="button"
            aria-label="Clear formatting"
            title="Clear formatting"
            onMouseDown={(e) => {
              e.preventDefault();
              exec('removeFormat');
            }}
            className={btnClass(false)}
          >
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d="M4 7V4h16v3" />
              <path d="M5 20h6" />
              <path d="M13 4 8 20" />
              <path d="m15 15 5 5" />
              <path d="m20 15-5 5" />
            </svg>
          </button>
        </div>

        <div className="relative">
          {isEmpty && (
            <div className="pointer-events-none absolute left-3.5 top-2.5 text-sm text-slate-400 dark:text-slate-500">
              {placeholder}
            </div>
          )}
          <div
            ref={editorRef}
            role="textbox"
            aria-multiline="true"
            aria-label={label}
            contentEditable
            suppressContentEditableWarning
            onInput={handleInput}
            onKeyUp={refreshFormats}
            onMouseUp={refreshFormats}
            style={{ minHeight: `${minHeight}px` }}
            className="max-h-[420px] overflow-y-auto px-3.5 py-2.5 text-sm text-slate-800 outline-none dark:text-[#F1F5F9] [&_div]:my-1 [&_li]:my-0.5 [&_ol]:my-1 [&_ol]:list-decimal [&_ol]:pl-5 [&_p]:my-1 [&_ul]:my-1 [&_ul]:list-disc [&_ul]:pl-5"
          />
        </div>
      </div>
    </div>
  );
}
