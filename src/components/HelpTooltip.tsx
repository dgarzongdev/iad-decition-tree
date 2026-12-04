import { HelpCircle } from 'lucide-react';
import { useState } from 'react';

interface HelpTooltipProps {
  title: string;
  text: string;
}

export function HelpTooltip({ title, text }: HelpTooltipProps) {
  const [open, setOpen] = useState(false);

  return (
    <span className="relative inline-flex items-center align-middle ml-1.5">
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        onMouseEnter={() => setOpen(true)}
        onMouseLeave={() => setOpen(false)}
        aria-label={`Ayuda sobre ${title}`}
        className="inline-flex items-center justify-center w-5 h-5 rounded text-slate-400 hover:text-sky-700 focus-visible:outline-2 focus-visible:outline-sky-600 transition-colors cursor-pointer"
      >
        <HelpCircle className="w-3.5 h-3.5" />
      </button>
      {open && (
        <div
          role="tooltip"
          className="absolute z-40 bottom-full left-1/2 -translate-x-1/2 mb-2 w-72 p-3 bg-[#0B1F3A] text-slate-100 text-xs leading-relaxed rounded-lg shadow-lg border border-slate-700 pointer-events-none"
        >
          <div className="font-semibold text-sky-300 mb-1">{title}</div>
          <p className="text-slate-200 font-normal">{text}</p>
        </div>
      )}
    </span>
  );
}
