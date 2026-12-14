import { ChevronLeft } from "lucide-react";
import { Badge } from "../ui/Badge";
import { SecondaryButton } from "../ui/Button";

interface StudyHeaderProps {
  title: string;
  courseName?: string | null;
  backLabel: string;
  onBack: () => void;
  compact?: boolean;
}

export default function StudyHeader({
  title,
  courseName,
  backLabel,
  onBack,
  compact = false,
}: StudyHeaderProps) {
  return (
    <div
      className={`sticky top-[57px] sm:top-[61px] md:top-[73px] z-30 bg-background/95 backdrop-blur-md -mx-4 px-4 sm:-mx-6 sm:px-6 py-2.5 sm:py-3 mb-2 border-b border-border/50 transition-all flex items-center ${
        compact ? "justify-between gap-3" : "gap-3.5 min-w-0"
      }`}
    >
      <div className={compact ? "flex items-center gap-3 min-w-0 flex-1" : "contents"}>
        <SecondaryButton
          type="button"
          onClick={onBack}
          aria-label={backLabel}
          icon={<ChevronLeft size={22} strokeWidth={2.25} />}
          className="w-10 h-10 p-0 flex items-center justify-center shrink-0"
        />
        <div className={`flex flex-col justify-center min-w-0${compact ? " flex-1" : ""}`}>
          {courseName && (
            <Badge variant="secondary" className={`self-start ${compact ? "mb-0.5" : "mb-1"}`}>
              {courseName}
            </Badge>
          )}
          <h1
            className={
              compact
                ? "text-base sm:text-lg font-bold text-foreground truncate leading-tight"
                : "text-xl font-bold text-foreground break-words leading-tight"
            }
          >
            {title}
          </h1>
        </div>
      </div>
    </div>
  );
}
