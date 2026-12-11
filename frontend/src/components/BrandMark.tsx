export function BrandMark({ compact = false }: { compact?: boolean }) {
  return (
    <div className="inline-flex items-center gap-3 select-none">
      <div className="relative flex h-8 w-8 items-center justify-center rounded-lg border border-white/12 bg-[#11141a] shadow-[inset_0_1px_0_rgba(255,255,255,0.08)]">
        <svg
          viewBox="0 0 24 24"
          className="h-4 w-4 text-[#e4e6eb]"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
        >
          <polygon points="12,2.5 20.5,7.25 20.5,16.75 12,21.5 3.5,16.75 3.5,7.25" />
          <circle cx="12" cy="12" r="3" className="stroke-[#c8b89a]" />
        </svg>
      </div>
      <div className="flex flex-col">
        <span className="text-[13px] font-semibold tracking-[0.16em] text-[#f3f4f6] uppercase">
          Monolith
        </span>
        {!compact && (
          <span className="font-mono text-[10px] tracking-[0.14em] text-[#7a8291] uppercase">
            Identity Vault
          </span>
        )}
      </div>
    </div>
  );
}
