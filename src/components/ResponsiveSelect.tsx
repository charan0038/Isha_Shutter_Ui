import React, { useEffect, useRef, useState } from 'react';
import { Check, ChevronDown } from 'lucide-react';

export interface SelectOption {
  value: string;
  label: string;
}

interface ResponsiveSelectProps {
  value: string | number;
  onChange: (value: string) => void;
  options: SelectOption[];
  placeholder?: string;
  required?: boolean;
  disabled?: boolean;
  className?: string;
}

export const ResponsiveSelect: React.FC<ResponsiveSelectProps> = ({
  value,
  onChange,
  options,
  placeholder = '-- Select --',
  required = false,
  disabled = false,
  className = '',
}) => {
  const [open, setOpen] = useState(false);
  const [openUp, setOpenUp] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const buttonRef = useRef<HTMLButtonElement>(null);

  const stringValue = value === null || value === undefined ? '' : String(value);
  const selected = options.find((o) => o.value === stringValue);

  useEffect(() => {
    if (!open) return;

    const handleOutside = (e: MouseEvent | TouchEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        buttonRef.current?.focus();
      }
    };

    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('touchstart', handleOutside);
    document.addEventListener('keydown', handleKey);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('touchstart', handleOutside);
      document.removeEventListener('keydown', handleKey);
    };
  }, [open]);

  const toggleOpen = () => {
    if (disabled) return;
    if (!open && buttonRef.current) {
      const rect = buttonRef.current.getBoundingClientRect();
      const spaceBelow = window.innerHeight - rect.bottom;
      const spaceAbove = rect.top;
      setOpenUp(spaceBelow < 220 && spaceAbove > spaceBelow);
    }
    setOpen((prev) => !prev);
  };

  return (
    <div ref={containerRef} className="relative w-full min-w-0">
      {required && (
        <input
          type="text"
          tabIndex={-1}
          aria-hidden="true"
          required
          value={stringValue}
          onChange={() => {}}
          className="absolute inset-0 w-full h-full opacity-0 pointer-events-none"
        />
      )}

      <button
        ref={buttonRef}
        type="button"
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={open}
        onClick={toggleOpen}
        className={`w-full min-w-0 flex items-center justify-between gap-2 rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white text-left focus:outline-none focus:ring-2 focus:ring-blue-500 disabled:bg-slate-100 disabled:text-slate-600 disabled:cursor-not-allowed ${className}`}
      >
        <span className={`truncate ${selected ? 'text-slate-900' : 'text-slate-500'}`}>
          {selected ? selected.label : placeholder}
        </span>
        <ChevronDown
          className={`w-4 h-4 text-slate-400 shrink-0 transition-transform duration-150 ${
            open ? 'rotate-180' : ''
          }`}
        />
      </button>

      {open && (
        <ul
          role="listbox"
          className={`absolute left-0 right-0 z-50 w-full max-h-56 overflow-y-auto rounded-lg border border-slate-200 bg-white shadow-lg py-1 text-sm ${
            openUp ? 'bottom-full mb-1' : 'top-full mt-1'
          }`}
        >
          {placeholder && !required && (
            <li
              role="option"
              aria-selected={stringValue === ''}
              onClick={() => {
                onChange('');
                setOpen(false);
              }}
              className={`px-3 py-2 cursor-pointer flex items-center justify-between gap-2 hover:bg-blue-50 ${
                stringValue === '' ? 'bg-blue-50/70 text-blue-700 font-medium' : 'text-slate-600'
              }`}
            >
              <span className="truncate">{placeholder}</span>
              {stringValue === '' && <Check className="w-3.5 h-3.5 shrink-0" />}
            </li>
          )}
          {options.map((opt) => {
            const isSelected = opt.value === stringValue;
            return (
              <li
                key={opt.value}
                role="option"
                aria-selected={isSelected}
                onClick={() => {
                  onChange(opt.value);
                  setOpen(false);
                }}
                className={`px-3 py-2 cursor-pointer flex items-center justify-between gap-2 hover:bg-blue-50 ${
                  isSelected ? 'bg-blue-50 text-blue-700 font-semibold' : 'text-slate-800'
                }`}
              >
                <span className="truncate">{opt.label}</span>
                {isSelected && <Check className="w-3.5 h-3.5 shrink-0 text-blue-600" />}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
};
