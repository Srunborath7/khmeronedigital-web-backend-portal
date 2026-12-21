'use client';

import { useMemo, useRef, useState } from 'react';
import QRCode from 'qrcode';
import { toast } from '@/stores/useToastStore';

type PaperSize = 'single' | 'A4' | 'A3';

// Standard Code 39 encoding: 9 elements per character (5 bars, 4 spaces)
// 'n' = narrow (2px), 'w' = wide (6px)
const CODE39_MAP: Record<string, string> = {
  '0': 'nnnwwnwnn',
  '1': 'wnnwnnnnw',
  '2': 'nnwwnnnnw',
  '3': 'wnwwnnnnn',
  '4': 'nnnwwnnnw',
  '5': 'wnnwwnnnn',
  '6': 'nnwwwnnnn',
  '7': 'nnnwnnwnw',
  '8': 'wnnwnnwnn',
  '9': 'nnwwnnwnn',
  A: 'wnnnnwnnw',
  B: 'nnwnnwnnw',
  C: 'wnwnnwnnn',
  D: 'nnnnwwnnw',
  E: 'wnnnwwnnn',
  F: 'nnwnwwnnn',
  G: 'nnnnnwwnw',
  H: 'wnnnnwwnn',
  I: 'nnwnnwwnn',
  J: 'nnnnwwwnn',
  K: 'wnnnnnnww',
  L: 'nnwnnnnww',
  M: 'wnwnnnnwn',
  N: 'nnnnwnnww',
  O: 'wnnnwnnwn',
  P: 'nnwnwnnwn',
  Q: 'nnnnnnwww',
  R: 'wnnnnnwwn',
  S: 'nnwnnnwwn',
  T: 'nnnnwnwwn',
  U: 'wwnnnnnnw',
  V: 'nwwnnnnnw',
  W: 'wwwnnnnnn',
  X: 'nwnnwnnnw',
  Y: 'wwnnwnnnn',
  Z: 'nwwnwnnnn',
  '-': 'nwnnnnwnw',
  '.': 'wwnnnnwnn',
  ' ': 'nwwnnnwnn',
  $: 'nwnwnwnnn',
  '/': 'nwnwnnnwn',
  '+': 'nwnnnwnwn',
  '%': 'nnnwnwnwn',
  '*': 'nwnnwnwnn',
};

function buildCode39Bars(raw: string): {
  width: number;
  bars: Array<{ x: number; w: number }>;
} {
  const sanitized = raw
    .toUpperCase()
    .split('')
    .filter((ch) => ch in CODE39_MAP && ch !== '*')
    .join('');

  const full = `*${sanitized}*`;
  const bars: Array<{ x: number; w: number }> = [];
  let x = 0;

  for (let i = 0; i < full.length; i++) {
    const pattern = CODE39_MAP[full[i]];
    for (let j = 0; j < pattern.length; j++) {
      const w = pattern[j] === 'w' ? 6 : 2;
      if (j % 2 === 0) {
        bars.push({ x, w });
      }
      x += w;
    }
    if (i < full.length - 1) {
      x += 2;
    }
  }

  return { width: Math.max(x, 100), bars };
}

function buildQrSvgData(value: string): { size: number; path: string } {
  const qr = QRCode.create(value || 'PRODUCT', { errorCorrectionLevel: 'M' });
  const count = qr.modules.size;
  const margin = 4;
  const total = count + margin * 2;
  const parts: string[] = [];

  for (let r = 0; r < count; r++) {
    for (let c = 0; c < count; c++) {
      if (qr.modules.get(r, c)) {
        parts.push(`M${c + margin},${r + margin}h1v1h-1z`);
      }
    }
  }
  return { size: total, path: parts.join('') };
}

interface ProductTagSectionProps {
  code: string;
  productName: string;
  productId?: string;
}

export function ProductTagSection({
  code,
  productName,
  productId,
}: ProductTagSectionProps) {
  const tagCardRef = useRef<HTMLDivElement>(null);
  const qrSvgRef = useRef<SVGSVGElement>(null);

  const [paperSize, setPaperSize] = useState<PaperSize>('A4');
  const [copies, setCopies] = useState<number>(12);

  const displayCode = code.trim() || 'PENDING';
  const qrValue = useMemo(() => {
    if (typeof window !== 'undefined' && productId) {
      return `${window.location.origin}/inventory/products/${productId}`;
    }
    return displayCode;
  }, [displayCode, productId]);

  const qr = useMemo(() => buildQrSvgData(qrValue), [qrValue]);
  const barcode = useMemo(() => buildCode39Bars(displayCode), [displayCode]);

  function handlePaperChange(next: PaperSize) {
    setPaperSize(next);
    if (next === 'single') setCopies(1);
    else if (next === 'A4' && copies === 1) setCopies(12);
    else if (next === 'A3' && copies < 24) setCopies(24);
  }

  function buildPrintableHtml(cardHtml: string): string {
    const count = Math.max(1, Math.min(200, Number(copies) || 1));
    const cards = Array.from({ length: count }, () => cardHtml).join('');
    const pageRule =
      paperSize === 'single'
        ? '@page { margin: 8mm; }'
        : `@page { size: ${paperSize} portrait; margin: 10mm; }`;
    const gridStyle =
      paperSize === 'single'
        ? 'display: flex; justify-content: center;'
        : `display: grid; grid-template-columns: repeat(${
            paperSize === 'A3' ? 4 : 3
          }, minmax(0, 1fr)); gap: 10px;`;

    return `<!doctype html>
<html>
  <head>
    <title>Product Tags (${paperSize}) — ${displayCode}</title>
    <style>
      ${pageRule}
      * { box-sizing: border-box; }
      body { margin: 12px; font-family: system-ui, -apple-system, sans-serif; background: #fff; }
      .sheet { ${gridStyle} }
      .sheet > div { break-inside: avoid; page-break-inside: avoid; min-width: 0 !important; }
      @media print { body { margin: 0; } }
    </style>
  </head>
  <body>
    <div class="sheet">${cards}</div>
  </body>
</html>`;
  }

  function handleCopy() {
    if (!code.trim()) {
      toast.error('No code', 'Enter a SKU or Barcode first.');
      return;
    }
    navigator.clipboard.writeText(code.trim());
    toast.success('Copied', code.trim());
  }

  function handleDownloadQr() {
    const svg = qrSvgRef.current;
    if (!svg) return;
    const serializer = new XMLSerializer();
    const source = serializer.serializeToString(svg);
    const blob = new Blob([source], { type: 'image/svg+xml;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${displayCode}-qr.svg`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function handleDownloadSheet() {
    const card = tagCardRef.current;
    if (!card) return;
    const html = buildPrintableHtml(card.outerHTML);
    const blob = new Blob([html], { type: 'text/html;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${displayCode}-${paperSize}-x${copies}.html`;
    a.click();
    URL.revokeObjectURL(url);
  }

  function handlePrint() {
    const card = tagCardRef.current;
    if (!card) return;
    const win = window.open('', '_blank', 'width=900,height=700');
    if (!win) {
      toast.error('Popup blocked', 'Allow popups to print the product tags.');
      return;
    }
    win.document.write(buildPrintableHtml(card.outerHTML));
    win.document.close();
    win.focus();
    win.print();
  }

  return (
    <section className="rounded-2xl border border-slate-200/80 bg-white p-6 shadow-xs dark:border-cyan-500/15 dark:bg-[#111C35]">
      <div className="mb-4 flex items-end justify-between gap-3 border-b border-slate-100 pb-3 dark:border-white/[0.08]">
        <div className="min-w-0">
          <h2 className="text-sm font-semibold text-slate-900 dark:text-[#F1F5F9]">
            Product tag
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            For labelling and stock-takes.
          </p>
        </div>
      </div>

      <div className="flex flex-wrap items-start gap-5 rounded-xl border border-slate-200/80 p-4 dark:border-white/[0.08]">
        <div className="shrink-0">
          <div
            ref={tagCardRef}
            style={{
              border: '1px solid rgb(229, 231, 235)',
              borderRadius: '8px',
              padding: '12px 16px',
              background: '#ffffff',
              textAlign: 'center',
              minWidth: '240px',
            }}
          >
            <div
              style={{
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                gap: '14px',
              }}
            >
              <svg
                ref={qrSvgRef}
                viewBox={`0 0 ${qr.size} ${qr.size}`}
                width="104"
                height="104"
                role="img"
                aria-label={`QR code for product ${displayCode}`}
                shapeRendering="crispEdges"
                style={{ display: 'block', flexShrink: 0 }}
              >
                <rect width={qr.size} height={qr.size} fill="#fff" />
                <path d={qr.path} fill="#111827" />
              </svg>

              <svg
                viewBox={`0 0 ${barcode.width} 56`}
                width="200"
                height="56"
                role="img"
                aria-label={`Barcode for product ${displayCode}`}
                shapeRendering="crispEdges"
                style={{ display: 'block' }}
              >
                <rect width={barcode.width} height="56" fill="#fff" />
                {barcode.bars.map((bar, idx) => (
                  <rect
                    key={idx}
                    x={bar.x}
                    y={0}
                    width={bar.w}
                    height={56}
                    fill="#111827"
                  />
                ))}
              </svg>
            </div>

            <p
              style={{
                margin: '8px 0 0',
                fontFamily: 'ui-monospace, SFMono-Regular, Menlo, monospace',
                fontSize: '13px',
                fontWeight: 700,
                letterSpacing: '0.08em',
                color: '#111827',
              }}
            >
              {displayCode}
            </p>
            <p
              style={{
                margin: '2px auto 0',
                fontSize: '10px',
                color: '#6b7280',
                maxWidth: '260px',
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
              }}
            >
              {productName.trim() || 'Untitled Product'}
            </p>
          </div>
        </div>

        <div className="min-w-0 flex-1">
          <p className="text-sm font-medium text-slate-900 dark:text-[#F1F5F9]">
            Printable product tag
          </p>
          <ul className="mt-1.5 space-y-1 text-xs text-slate-500 dark:text-slate-400">
            <li>
              <span className="font-medium text-slate-700 dark:text-slate-300">
                QR
              </span>{' '}
              — scan with a phone to open this product’s record.
            </li>
            <li>
              <span className="font-medium text-slate-700 dark:text-slate-300">
                Barcode
              </span>{' '}
              — Code 39, for a handheld scanner during a stock-take.
            </li>
          </ul>

          {/* Paper Size & Multi-Tag Copies */}
          <div className="mt-3 flex flex-wrap items-center gap-3">
            <div className="flex items-center gap-1.5">
              <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Size:
              </span>
              {(['single', 'A4', 'A3'] as PaperSize[]).map((size) => (
                <button
                  key={size}
                  type="button"
                  onClick={() => handlePaperChange(size)}
                  className={`h-8 rounded-lg border px-2.5 text-xs font-semibold transition ${
                    paperSize === size
                      ? 'border-primary bg-primary/10 text-primary dark:border-[#22D3EE] dark:bg-[#22D3EE]/15 dark:text-[#22D3EE]'
                      : 'border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-white/[0.12] dark:text-slate-300 dark:hover:bg-white/[0.06]'
                  }`}
                >
                  {size === 'single' ? 'Single' : size}
                </button>
              ))}
            </div>

            <div className="flex items-center gap-1.5">
              <label
                htmlFor="tag-copies-input"
                className="text-xs font-medium text-slate-500 dark:text-slate-400"
              >
                Qty:
              </label>
              <input
                id="tag-copies-input"
                type="number"
                min={1}
                max={200}
                value={copies}
                onChange={(e) =>
                  setCopies(Math.max(1, Math.min(200, Number(e.target.value) || 1)))
                }
                className="h-8 w-20 rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs font-semibold tabular-nums text-slate-900 focus:border-primary focus:bg-white focus:outline-none dark:border-white/[0.12] dark:bg-[#080F1F] dark:text-[#F1F5F9]"
              />
            </div>
          </div>

          <div className="mt-3 flex flex-wrap gap-2">
            <button
              type="button"
              onClick={handlePrint}
              className="flex h-9 items-center gap-1.5 rounded-lg bg-[#0D87FF] px-3.5 text-sm font-medium text-white transition-colors hover:bg-[#0B6FD1]"
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2" />
                <path d="M6 9V3a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v6" />
                <rect x="6" y="14" width="12" height="8" rx="1" />
              </svg>
              Print {paperSize === 'single' ? 'tag' : `${paperSize} (${copies})`}
            </button>

            <button
              type="button"
              onClick={handleDownloadSheet}
              className="flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 px-3.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-white/[0.12] dark:text-slate-200 dark:hover:bg-white/[0.06]"
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M12 15V3" />
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                <path d="m7 10 5 5 5-5" />
              </svg>
              Download {paperSize === 'single' ? 'Tag' : `${paperSize} Sheet`}
            </button>

            <button
              type="button"
              onClick={handleDownloadQr}
              className="flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 px-3.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-white/[0.12] dark:text-slate-200 dark:hover:bg-white/[0.06]"
            >
              Download QR
            </button>

            <button
              type="button"
              onClick={handleCopy}
              className="flex h-9 items-center gap-1.5 rounded-lg border border-slate-200 px-3.5 text-sm font-medium text-slate-700 transition-colors hover:bg-slate-50 dark:border-white/[0.12] dark:text-slate-200 dark:hover:bg-white/[0.06]"
            >
              <svg
                xmlns="http://www.w3.org/2000/svg"
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <rect width="14" height="14" x="8" y="8" rx="2" ry="2" />
                <path d="M4 16c-1.1 0-2-.9-2-2V4c0-1.1.9-2 2-2h10c1.1 0 2 .9 2 2" />
              </svg>
              Copy code
            </button>
          </div>
        </div>
      </div>
    </section>
  );
}
