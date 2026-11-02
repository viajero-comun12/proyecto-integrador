import React from 'react';
import { Search, X } from 'lucide-react';
import Input from '../atomos/Input';

export function SearchBar({
  value,
  onChange,
  onClear,
  placeholder = 'Buscar por número de serie, clasificación...',
  className = ''
}) {
  return (
    <div className={`relative flex items-center w-full max-w-md ${className}`}>
      <Input
        type="text"
        value={value}
        onChange={onChange}
        placeholder={placeholder}
        icon={Search}
        className="pr-8"
      />
      {value && (
        <button
          onClick={onClear}
          className="absolute right-2.5 p-1 text-slate-400 hover:text-slate-600 rounded-full"
          type="button"
          title="Limpiar búsqueda"
        >
          <X className="w-3.5 h-3.5" />
        </button>
      )}
    </div>
  );
}

export default SearchBar;

