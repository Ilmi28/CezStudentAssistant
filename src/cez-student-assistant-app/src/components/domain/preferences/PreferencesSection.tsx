import type { ReactNode } from "react";
import { Heading } from "../../ui/Typography";

interface PreferencesSectionProps {
  title: string;
  action?: ReactNode;
  children: ReactNode;
}

export default function PreferencesSection({ title, action, children }: PreferencesSectionProps) {
  return (
    <section className="space-y-4">
      <div className="flex items-center justify-between border-b border-border pb-2.5">
        <Heading level={2} size="base" className="font-bold tracking-wide">
          {title}
        </Heading>
        {action}
      </div>
      {children}
    </section>
  );
}
