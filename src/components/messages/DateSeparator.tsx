interface DateSeparatorProps {
  label: string;
}

export function DateSeparator({ label }: DateSeparatorProps) {
  return (
    <div className="flex justify-center my-3">
      <span className="px-3 py-1 rounded-lg bg-[var(--wa-panel)] text-[11px] font-medium text-[var(--wa-text-secondary)] shadow-xs border border-[var(--wa-border)]/70 select-none">
        {label}
      </span>
    </div>
  );
}
