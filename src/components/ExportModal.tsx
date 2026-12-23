import { useState } from 'react';
import { Box, Check, Download, FileStack, Image as ImageIcon, Layers, X } from 'lucide-react';
import type { DesignLayer, PartsMap } from '../types/studio';
import { buildProjectPsdBlob, canvasToPngBlob, triggerDownload } from '../lib/psdExport';
import { composeGarmentCanvas, makeCanvas, renderMockupCanvas } from '../lib/shirtRenderer';

interface ExportModalProps {
  open: boolean;
  onClose: () => void;
  parts: PartsMap;
  layers: DesignLayer[];
  backdrop2d: string;
  capture3dPng: () => Promise<Blob>;
  onNotify: (msg: string) => void;
}

type ExportKey = 'mockup2d' | 'render3d' | 'psd' | 'frontPng' | 'backPng';

export function ExportModal({
  open,
  onClose,
  parts,
  layers,
  backdrop2d,
  capture3dPng,
  onNotify,
}: ExportModalProps) {
  const [busy, setBusy] = useState<ExportKey | null>(null);
  const [done, setDone] = useState<ExportKey | null>(null);
  const [error, setError] = useState<string | null>(null);

  if (!open) return null;

  const runExport = async (key: ExportKey, filename: string, generate: () => Promise<Blob>) => {
    setBusy(key);
    setError(null);
    setDone(null);
    try {
      const blob = await generate();
      triggerDownload(filename, blob);
      setDone(key);
      onNotify(`Saved ${filename}`);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Could not export file.');
    } finally {
      setBusy(null);
    }
  };

  const options: Array<{
    key: ExportKey;
    title: string;
    detail: string;
    filename: string;
    icon: typeof ImageIcon;
    action: () => Promise<Blob>;
  }> = [
    {
      key: 'mockup2d',
      title: '2D Mockup PNG',
      detail: '2000 × 1100 px · Front and back flatlay with backdrop',
      filename: 'tee-mockup-2d.png',
      icon: ImageIcon,
      action: async () => {
        const c = makeCanvas(2000, 1100);
        renderMockupCanvas(c, parts, layers, backdrop2d);
        return canvasToPngBlob(c);
      },
    },
    {
      key: 'render3d',
      title: '3D Preview PNG',
      detail: '1080 × 1350 px · Current 3D camera angle and backdrop',
      filename: 'tee-mockup-3d.png',
      icon: Box,
      action: capture3dPng,
    },
    {
      key: 'frontPng',
      title: 'Front Print PNG',
      detail: '1000 × 1000 px · Front garment on transparent background',
      filename: 'tee-front.png',
      icon: Layers,
      action: async () => canvasToPngBlob(composeGarmentCanvas(parts, layers, 'front', true)),
    },
    {
      key: 'backPng',
      title: 'Back Print PNG',
      detail: '1000 × 1000 px · Back garment on transparent background',
      filename: 'tee-back.png',
      icon: Layers,
      action: async () => canvasToPngBlob(composeGarmentCanvas(parts, layers, 'back', true)),
    },
    {
      key: 'psd',
      title: 'Layered Project PSD',
      detail: '2000 × 1000 px · Separate pixel layers for parts, text, and logos',
      filename: 'tee-project.psd',
      icon: FileStack,
      action: async () => buildProjectPsdBlob(parts, layers),
    },
  ];

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="export-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="w-full max-w-lg overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl dark:border-slate-800 dark:bg-[#171c28]">
        <div className="flex items-center justify-between border-b border-slate-200 px-6 py-4 dark:border-slate-800">
          <div>
            <h2
              id="export-modal-title"
              className="text-lg font-semibold text-slate-900 dark:text-slate-100"
            >
              Export design
            </h2>
            <p className="text-xs text-slate-500 dark:text-slate-400">
              Choose a format to download directly to your device.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close export dialog"
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="divide-y divide-slate-100 px-2 py-2 dark:divide-slate-800/80">
          {options.map((opt) => {
            const Icon = opt.icon;
            const isBusy = busy === opt.key;
            const isDone = done === opt.key;
            return (
              <div
                key={opt.key}
                className="flex items-center justify-between gap-4 rounded-xl px-4 py-3.5 transition-colors hover:bg-slate-50 dark:hover:bg-slate-800/40"
              >
                <div className="flex min-w-0 items-center gap-3.5">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg bg-slate-100 text-slate-700 dark:bg-slate-800 dark:text-slate-300">
                    <Icon className="h-5 w-5" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-sm font-medium text-slate-900 dark:text-slate-100">
                      {opt.title}
                    </div>
                    <div className="truncate text-xs text-slate-500 dark:text-slate-400">
                      {opt.detail}
                    </div>
                  </div>
                </div>

                <button
                  type="button"
                  disabled={busy !== null}
                  onClick={() => runExport(opt.key, opt.filename, opt.action)}
                  className={`inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-lg px-3.5 text-sm font-medium transition-colors disabled:opacity-60 ${
                    isDone
                      ? 'bg-emerald-600 text-white'
                      : 'bg-slate-900 text-white hover:bg-slate-800 dark:bg-slate-100 dark:text-slate-900 dark:hover:bg-white'
                  }`}
                >
                  {isDone ? (
                    <>
                      <Check className="h-4 w-4" />
                      <span>Saved</span>
                    </>
                  ) : (
                    <>
                      <Download className="h-4 w-4" />
                      <span>{isBusy ? 'Preparing…' : 'Download'}</span>
                    </>
                  )}
                </button>
              </div>
            );
          })}
        </div>

        <div className="border-t border-slate-200 bg-slate-50 px-6 py-3 dark:border-slate-800 dark:bg-slate-900/50">
          {error ? (
            <p className="text-xs font-medium text-rose-600 dark:text-rose-400" role="alert">
              {error}
            </p>
          ) : (
            <p className="text-xs text-slate-500 dark:text-slate-400">
              PSD layers are rasterized pixels, so text layers will not be editable as live type.
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
