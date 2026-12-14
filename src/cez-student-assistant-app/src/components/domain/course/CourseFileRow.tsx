import { useTranslation } from "react-i18next";
import { Download, Eye, EyeOff, FileText, Trash2 } from "lucide-react";
import type { CourseResourceDto } from "../../../types";

interface CourseFileRowProps {
  file: CourseResourceDto;
  canDelete: boolean;
  onToggleVisibility: () => void;
  onDownload: () => void;
  onDelete: () => void;
}

export default function CourseFileRow({
  file,
  canDelete,
  onToggleVisibility,
  onDownload,
  onDelete,
}: CourseFileRowProps) {
  const { t } = useTranslation();

  const actionClassName =
    "p-2 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted transition-colors cursor-pointer";
  const visibilityLabel = file.isHidden ? t("courseDetails.unhideFile") : t("courseDetails.hideFile");

  return (
    <div
      className={`flex items-center justify-between p-3.5 rounded-xl border transition-all ${
        file.isHidden ? "bg-muted/15 border-dashed border-border/60" : "bg-muted/40 border-border"
      }`}
    >
      <div className="flex items-center gap-3 min-w-0">
        <div className="w-8 h-8 rounded-lg bg-card border border-border flex items-center justify-center text-muted-foreground flex-shrink-0">
          <FileText size={15} />
        </div>
        <div className="min-w-0">
          <div
            className={`text-xs font-medium truncate ${
              file.isHidden ? "text-muted-foreground" : "text-foreground"
            }`}
          >
            {file.displayName}
          </div>
          <div className="text-[11px] text-muted-foreground/60 flex items-center gap-1.5 flex-wrap">
            <span>{file.mimeType}</span>
            {file.estimatedTokens !== undefined && file.estimatedTokens > 0 && (
              <>
                <span>•</span>
                <span className="font-medium">
                  {t("courseDetails.tokensLabel", {
                    count: file.estimatedTokens.toLocaleString(),
                    pct: file.estimatedDailyUsagePercentage ?? 0,
                  })}
                </span>
              </>
            )}
          </div>
        </div>
      </div>

      <div className="flex items-center gap-1 shrink-0 ml-2">
        <button
          type="button"
          onClick={onToggleVisibility}
          title={visibilityLabel}
          aria-label={visibilityLabel}
          className={actionClassName}
        >
          {file.isHidden ? <EyeOff size={18} /> : <Eye size={18} />}
        </button>
        <button
          type="button"
          onClick={onDownload}
          title={t("courseDetails.downloadFile")}
          aria-label={t("courseDetails.downloadFile")}
          className={actionClassName}
        >
          <Download size={18} />
        </button>
        {canDelete && (
          <button
            type="button"
            onClick={onDelete}
            title={t("courseDetails.deleteFile")}
            aria-label={t("courseDetails.deleteFile")}
            className="p-2 rounded-lg text-muted-foreground hover:text-destructive hover:bg-muted transition-colors cursor-pointer"
          >
            <Trash2 size={18} />
          </button>
        )}
      </div>
    </div>
  );
}
