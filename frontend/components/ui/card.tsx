import type { ReactNode } from "react";

interface CardProps {
  title?: ReactNode;
  actions?: ReactNode;
  children: ReactNode;
  className?: string;
}

export function Card({ title, actions, children, className = "" }: CardProps) {
  return (
    <section
      className={`rounded-lg border border-slate-200 bg-white shadow-sm ${className}`}
    >
      {(title || actions) && (
        <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3">
          {title && (
            <h2 className="text-sm font-semibold text-slate-800">{title}</h2>
          )}
          {actions}
        </div>
      )}
      {children}
    </section>
  );
}
