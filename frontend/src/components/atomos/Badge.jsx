import React from 'react';

export function Badge({
  children,
  variant = 'default',
  size = 'md',
  className = ''
}) {
  const variants = {
    default: 'bg-slate-100 text-slate-800 border-slate-200',
    success: 'bg-emerald-50 text-emerald-700 border-emerald-200',
    warning: 'bg-[#fffbeb] text-[#996f00] border-[#EAAA00]/40',
    danger: 'bg-rose-50 text-rose-700 border-rose-200',
    info: 'bg-[#eff6ff] text-[#002d72] border-[#002d72]/30',
    purple: 'bg-purple-50 text-purple-700 border-purple-200',
    indigo: 'bg-indigo-50 text-indigo-700 border-indigo-200',
    maroon: 'bg-[#fdf2f6] text-[#910048] border-[#910048]/30',
    navy: 'bg-[#eff6ff] text-[#002d72] border-[#002d72]/30',
    gold: 'bg-[#fffbeb] text-[#996f00] border-[#EAAA00]/40 font-bold',
    uide: 'bg-[#910048] text-white border-none font-bold'
  };

  const sizes = {
    sm: 'text-[11px] px-2 py-0.5',
    md: 'text-xs px-2.5 py-1',
    lg: 'text-sm px-3 py-1.5'
  };

  return (
    <span className={`inline-flex items-center font-medium rounded-full border ${variants[variant] || variants.default} ${sizes[size] || sizes.md} ${className}`}>
      {children}
    </span>
  );
}

export default Badge;

