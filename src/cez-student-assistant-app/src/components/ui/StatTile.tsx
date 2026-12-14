import type { ReactNode } from "react";

interface StatTileProps {
  icon: ReactNode;
  label: string;
  value: string;
  isFirst?: boolean;
  noWrapValue?: boolean;
}

export default function StatTile({ icon, label, value, isFirst = false, noWrapValue = false }: StatTileProps) {
  return (
    <div
      className={`flex items-center gap-2.5 p-2.5 sm:p-0 ${
        isFirst ? "" : "sm:pl-3 xl:pl-4 "
      }rounded-xl sm:rounded-none bg-secondary/40 sm:bg-transparent border border-border/40 sm:border-none`}
    >
      <div className="w-8 h-8 sm:w-9 sm:h-9 rounded-lg bg-secondary/80 border border-border flex items-center justify-center text-foreground dark:text-white shrink-0">
        {icon}
      </div>
      <div className="min-w-0">
        <span className="text-[10px] sm:text-[10.5px] uppercase tracking-wider text-muted-foreground font-semibold block whitespace-nowrap truncate">
          {label}
        </span>
        <span
          key={value}
          className={`text-base sm:text-lg font-bold text-foreground block ${
            noWrapValue ? "whitespace-nowrap " : ""
          }truncate animate-in fade-in zoom-in-95 duration-300`}
        >
          {value}
        </span>
      </div>
    </div>
  );
}
