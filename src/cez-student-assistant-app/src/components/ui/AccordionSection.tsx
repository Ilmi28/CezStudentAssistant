import type { ReactNode } from "react";
import { ChevronDown, Plus } from "lucide-react";
import { SecondaryButton } from "./Button";

interface AccordionSectionProps {
  title: string;
  count: number;
  isExpanded: boolean;
  onToggle: () => void;
  emptyText: string;
  onAddClick?: () => void;
  addTitle?: string;
  children: ReactNode;
}

export default function AccordionSection({
  title,
  count,
  isExpanded,
  onToggle,
  emptyText,
  onAddClick,
  addTitle,
  children,
}: AccordionSectionProps) {
  return (
    <div className="bg-card rounded-xl border border-border p-5 shadow-sm">
      <div
        onClick={onToggle}
        className="flex items-center justify-between cursor-pointer select-none group py-1"
      >
        <h3 className="text-sm font-bold uppercase tracking-wider text-foreground">
          {title} ({count})
        </h3>
        <div className="flex items-center gap-1">
          {onAddClick && (
            <SecondaryButton
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onAddClick();
              }}
              title={addTitle}
              aria-label={addTitle}
              icon={<Plus size={18} strokeWidth={2.25} />}
              className="w-9 h-9 p-0 flex items-center justify-center shrink-0"
            />
          )}
          <div className="w-9 h-9 flex items-center justify-center text-muted-foreground group-hover:text-foreground transition-colors cursor-pointer shrink-0">
            <ChevronDown
              size={18}
              className={`transition-transform duration-300 ${isExpanded ? "rotate-180" : ""}`}
            />
          </div>
        </div>
      </div>

      <div
        className={`grid transition-all duration-300 ease-in-out ${
          isExpanded ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0 pointer-events-none"
        }`}
      >
        <div className="overflow-hidden p-1 -m-1">
          <div className="pt-3.5 border-t border-border mt-3.5 px-0.5">
            {count === 0 ? (
              <div className="py-4 text-center">
                <p className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                  {emptyText}
                </p>
              </div>
            ) : (
              children
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
