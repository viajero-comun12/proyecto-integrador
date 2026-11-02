import React from 'react';

export function Select({
  label,
  id,
  value,
  onChange,
  options = [],
  placeholder = '-- Seleccionar opción --',
  error,
  disabled = false,
  required = false,
  className = '',
  ...props
}) {
  return (
    <div className="w-full">
      {label && (
        <label htmlFor={id} className="block text-xs font-semibold text-slate-700 uppercase tracking-wider mb-1.5">
          {label} {required && <span className="text-rose-500">*</span>}
        </label>
      )}
      <select
        id={id}
        value={value ?? ''}
        onChange={onChange}
        disabled={disabled}
        required={required}
        className={`w-full rounded-lg border bg-white px-3 py-2 text-sm text-slate-900 transition-colors
          ${error ? 'border-rose-400 focus:border-rose-500 focus:ring-1 focus:ring-rose-400' : 'border-slate-300 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500'}
          disabled:bg-slate-50 disabled:text-slate-500 ${className}`}
        {...props}
      >
        {placeholder && <option value="">{placeholder}</option>}
        {options.map((opt) => {
          const val = typeof opt === 'object' ? opt.value : opt;
          const labelText = typeof opt === 'object' ? opt.label : opt;
          return (
            <option key={String(val)} value={val}>
              {labelText}
            </option>
          );
        })}
      </select>
      {error && <p className="mt-1 text-xs text-rose-500">{error}</p>}
    </div>
  );
}

export default Select;

