import type { ReactNode } from "react";

/** Encabezado de una sección del dashboard, agrupa varias `Card`. */
export function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-10">
      <h2 className="mb-3 text-xl font-bold text-fg">{title}</h2>
      {children}
    </section>
  );
}

export function Card({
  title,
  subtitle,
  children,
  className,
}: {
  title?: string;
  subtitle?: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={`surface-card rounded-lg p-4 ${className ?? ""}`}>
      {title && (
        <header className="mb-3">
          <div className="flex items-center gap-2">
            <span className="h-3.5 w-1 rounded-full bg-primary" />
            <h3 className="text-base font-medium text-fg">
              {title}
            </h3>
          </div>
          {subtitle && (
            <p className="mt-0.5 pl-3 text-xs text-muted">{subtitle}</p>
          )}
        </header>
      )}
      {children}
    </section>
  );
}
