import React from 'react';
import {
  inferMaxLength,
  normalizeDecimalInput,
  normalizeTextInput
} from '../../services/inputNormalizer';

export function Input({
  label,
  id,
  type = 'text',
  placeholder,
  value,
  onChange,
  error,
  disabled = false,
  required = false,
  icon: Icon,
  maxLength,
  preserveCase = false,
  decimal = false,
  showCounter = true,
  className = '',
  ...props
}) {
  const isTextLike = type === 'text' || type === 'email' || type === 'search';
  const isDecimalMode = decimal || type === 'number';
  const resolvedMaxLength =
    maxLength !== undefined
      ? maxLength
      : isTextLike
        ? inferMaxLength(props.name || id || label, type)
        : undefined;

  const handleChange = (e) => {
    if (!onChange) return;
    const raw = e.target.value;

    if (isDecimalMode && typeof raw === 'string' && raw.includes(',')) {
      const normalized = normalizeDecimalInput(raw);
      const patchedEvent = {
        ...e,
        target: { ...e.target, value: normalized, name: e.target.name }
      };
      onChange(patchedEvent);
      return;
    }

    if (isTextLike && !preserveCase) {
      const normalized = normalizeTextInput(raw, {
        maxLength: resolvedMaxLength,
        preserveCase: false
      });
      if (normalized !== raw) {
        const patchedEvent = {
          ...e,
          target: { ...e.target, value: normalized, name: e.target.name }
        };
        onChange(patchedEvent);
        return;
      }
    }

    onChange(e);
  };

  const handleKeyDown = (e) => {
    // Si el usuario presiona coma en un campo decimal/numérico, convertirla a punto
    if (isDecimalMode && e.key === ',') {
      e.preventDefault();
      const input = e.target;
      const cur = String(value ?? input.value ?? '');
      if (!cur.includes('.') && onChange) {
        const nextVal = `${cur}.`;
        onChange({
          ...e,
          target: { ...input, value: nextVal, name: input.name }
        });
      }
    }
    props.onKeyDown?.(e);
  };

  const currentLen = typeof value === 'string' ? value.length : 0;

  return (
    <div className="w-full">
      {label && (
        <div className="flex items-center justify-between gap-2 mb-1.5">
          <label
            htmlFor={id}
            className="block text-xs font-semibold text-slate-700 uppercase tracking-wider"
          >
            {label} {required && <span className="text-rose-500">*</span>}
          </label>
          {showCounter && resolvedMaxLength && isTextLike && (
            <span
              className={`text-[10px] font-mono ${
                currentLen >= resolvedMaxLength ? 'text-rose-600 font-bold' : 'text-slate-400'
              }`}
            >
              {currentLen}/{resolvedMaxLength}
            </span>
          )}
        </div>
      )}
      <div className="relative">
        {Icon && (
          <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none text-slate-400">
            <Icon className="w-4 h-4" />
          </div>
        )}
        <input
          id={id}
          type={decimal ? 'text' : type}
          inputMode={isDecimalMode ? 'decimal' : props.inputMode}
          value={value ?? ''}
          onChange={handleChange}
          onKeyDown={handleKeyDown}
          maxLength={resolvedMaxLength}
          placeholder={placeholder}
          disabled={disabled}
          required={required}
          className={`w-full rounded-lg border bg-white px-3 py-2 text-sm text-slate-900 transition-colors placeholder:text-slate-400 
            ${Icon ? 'pl-9' : ''} 
            ${error ? 'border-rose-400 focus:border-rose-500 focus:ring-1 focus:ring-rose-400' : 'border-slate-300 focus:border-emerald-500 focus:ring-1 focus:ring-emerald-500'} 
            disabled:bg-slate-50 disabled:text-slate-500 ${className}`}
          {...props}
        />
      </div>
      {error && <p className="mt-1 text-xs text-rose-500">{error}</p>}
    </div>
  );
}

export default Input;
