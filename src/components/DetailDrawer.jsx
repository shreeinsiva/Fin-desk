import { useEffect } from 'react';
import { X } from 'lucide-react';

export default function DetailDrawer({
  open,
  title,
  subtitle,
  onClose,
  children,
}) {
  useEffect(() => {
    if (!open) return undefined;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={title}
      data-testid="detail-drawer"
      className="fixed inset-0 z-50 flex justify-end"
    >
      <div
        className="fixed inset-0 bg-[#0b1b16]/45 transition-opacity"
        onClick={onClose}
      />

      <aside className="relative z-10 w-full max-w-md bg-white border-l border-[#e4e4df] h-full flex flex-col shadow-2xl">
        <div className="flex items-start justify-between gap-4 px-6 py-5 border-b border-stone-200">
          <div className="min-w-0">
            <h2 className="font-display text-lg font-bold tracking-tight text-stone-950 truncate">
              {title}
            </h2>
            {subtitle && (
              <p className="mt-0.5 font-mono text-xs text-stone-500 truncate">
                {subtitle}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close details drawer"
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-stone-200 text-stone-500 hover:bg-stone-50 hover:text-stone-900 shrink-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-700"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
          {children}
        </div>
      </aside>
    </div>
  );
}
