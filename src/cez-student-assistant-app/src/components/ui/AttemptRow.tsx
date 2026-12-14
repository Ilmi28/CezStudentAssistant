import { Fragment, type ReactNode } from "react";
import { formatDateTime } from "../../helpers/dateHelper";

interface AttemptRowProps {
  attemptNumber: number;
  startedAt: string;
  meta: string[];
  score: ReactNode;
  onOpen: () => void;
}

export default function AttemptRow({ attemptNumber, startedAt, meta, score, onOpen }: AttemptRowProps) {
  return (
    <div
      onClick={onOpen}
      className="group card-app-spring p-4 rounded-xl bg-card border border-border flex items-center justify-between gap-4 cursor-pointer select-none"
    >
      <div className="flex items-center gap-3.5 min-w-0">
        <div className="w-9 h-9 rounded-lg bg-background border border-border flex items-center justify-center text-xs font-bold text-foreground shrink-0">
          #{attemptNumber}
        </div>

        <div className="min-w-0">
          <span className="text-xs font-bold text-foreground block tile-title-scale">
            {formatDateTime(startedAt, {
              day: "numeric",
              month: "short",
              year: "numeric",
              hour: "2-digit",
              minute: "2-digit",
            })}
          </span>

          <div className="text-[11px] text-muted-foreground mt-0.5 flex items-center gap-2 flex-wrap">
            {meta.map((entry, index) => (
              <Fragment key={entry}>
                {index > 0 && <span>•</span>}
                <span>{entry}</span>
              </Fragment>
            ))}
          </div>
        </div>
      </div>

      <div className="flex items-center gap-4 shrink-0">{score}</div>
    </div>
  );
}
