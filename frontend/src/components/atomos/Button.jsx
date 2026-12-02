import React from 'react';

export function Button({
  children,
  variant = 'primary',
  size = 'md',
  type = 'button',
  disabled = false,
  loading = false,
  icon: Icon,
  onClick,
  className = '',
  ...props
}) {
  const baseStyles = 'inline-flex items-center justify-center font-medium rounded-lg transition-all duration-150 focus:outline-none focus:ring-2 focus:ring-offset-1 disabled:opacity-50 disabled:cursor-not-allowed shadow-xs cursor-pointer';

  const variants = {
    primary: 'bg-[#910048] hover:bg-[#700037] text-white focus:ring-[#910048] shadow-sm shadow-[#910048]/20',
    secondary: 'bg-[#002d72] hover:bg-[#001d4a] text-white focus:ring-[#002d72] shadow-sm shadow-[#002d72]/20',
    gold: 'bg-[#EAAA00] hover:bg-[#c69000] text-slate-950 font-bold focus:ring-[#EAAA00] shadow-sm',
    accent: 'bg-[#EAAA00] hover:bg-[#c69000] text-slate-950 font-bold focus:ring-[#EAAA00] shadow-sm',
    outline: 'border border-[#910048]/30 hover:bg-[#fdf2f6] text-[#910048] focus:ring-[#910048] bg-white font-semibold',
    'outline-navy': 'border border-[#002d72]/30 hover:bg-[#eff6ff] text-[#002d72] focus:ring-[#002d72] bg-white font-semibold',
    ghost: 'text-slate-600 hover:bg-[#fdf2f6] hover:text-[#910048] focus:ring-[#910048] shadow-none',
    danger: 'bg-rose-600 hover:bg-rose-700 text-white focus:ring-rose-500 shadow-rose-200',
    success: 'bg-emerald-600 hover:bg-emerald-700 text-white focus:ring-emerald-500'
  };

  const sizes = {
    sm: 'text-xs px-2.5 py-1.5 gap-1.5',
    md: 'text-sm px-3.5 py-2 gap-2',
    lg: 'text-base px-5 py-2.5 gap-2.5'
  };

  return (
    <button
      type={type}
      disabled={disabled || loading}
      onClick={onClick}
      className={`${baseStyles} ${variants[variant] || variants.primary} ${sizes[size] || sizes.md} ${className}`}
      {...props}
    >
      {loading ? (
        <svg className="animate-spin -ml-1 mr-2 h-4 w-4 text-current" fill="none" viewBox="0 0 24 24">
          <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
          <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
        </svg>
      ) : Icon ? (
        <Icon className="w-4 h-4 shrink-0" />
      ) : null}
      {children}
    </button>
  );
}

export default Button;

