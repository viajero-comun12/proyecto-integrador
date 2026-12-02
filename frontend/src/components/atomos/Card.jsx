import React from 'react';

export function Card({
  children,
  className = '',
  title,
  subtitle,
  action,
  headerClassName = '',
  bodyClassName = ''
}) {
  return (
    <div className={`bg-white rounded-xl border border-slate-200/80 shadow-xs transition-shadow hover:shadow-md min-w-0 ${className}`}>
      {(title || action) && (
        <div className={`px-4 py-3.5 sm:px-5 sm:py-4 border-b border-slate-100 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 sm:gap-4 ${headerClassName}`}>
          <div className="min-w-0">
            {title && <h3 className="font-semibold text-slate-800 text-sm sm:text-base leading-snug">{title}</h3>}
            {subtitle && <p className="text-xs text-slate-500 mt-0.5">{subtitle}</p>}
          </div>
          {action && <div className="shrink-0 self-start sm:self-center">{action}</div>}
        </div>
      )}
      <div className={`p-4 sm:p-5 ${bodyClassName}`}>
        {children}
      </div>
    </div>
  );
}

export default Card;

