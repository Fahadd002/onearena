import type { ReactNode } from "react";
import type { LucideIcon } from "lucide-react";

interface Props {
  icon: LucideIcon;
  title: string;
  description?: string;
  /** Optional call-to-action rendered under the text (e.g. a reset button). */
  action?: ReactNode;
}

/**
 * Shared "nothing to show" box for the turf surfaces (public list + admin
 * book-slot). Keeps the icon, title, description and optional action identical.
 */
export function TurfEmptyState({ icon: Icon, title, description, action }: Props) {
  return (
    <div className="flex flex-col items-center gap-3 rounded-xl border border-dashed border-border/60 bg-card/50 py-8 text-center animate-in fade-in slide-in-from-bottom-2">
      <div className="flex size-14 items-center justify-center rounded-full bg-muted">
        <Icon className="size-6 text-muted-foreground" />
      </div>
      <div>
        <p className="text-sm font-bold text-foreground">{title}</p>
        {description && <p className="mt-0.5 text-xs text-muted-foreground">{description}</p>}
      </div>
      {action}
    </div>
  );
}