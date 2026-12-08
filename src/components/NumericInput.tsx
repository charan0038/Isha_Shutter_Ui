import React, { useEffect, useState } from 'react';

interface NumericInputProps
  extends Omit<React.InputHTMLAttributes<HTMLInputElement>, 'value' | 'onChange' | 'type'> {
  value: number;
  onChange: (value: number) => void;
  /** When true, displays empty string (with placeholder) instead of "0" when value is 0. */
  emptyOnZero?: boolean;
}

export const NumericInput: React.FC<NumericInputProps> = ({
  value,
  onChange,
  emptyOnZero = true,
  placeholder = '0',
  onFocus,
  onBlur,
  ...rest
}) => {
  const formatInitial = (num: number) => {
    if (emptyOnZero && num === 0) return '';
    return String(num);
  };

  const [focused, setFocused] = useState(false);
  const [text, setText] = useState<string>(() => formatInitial(value));

  useEffect(() => {
    if (!focused) {
      setText(formatInitial(value));
    }
  }, [value, focused, emptyOnZero]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const raw = e.target.value;
    if (raw === '') {
      setText('');
      onChange(0);
      return;
    }
    const normalized = raw.replace(/^0+(?=\d)/, '');
    setText(normalized);
    const parsed = Number(normalized);
    if (!Number.isNaN(parsed)) {
      onChange(parsed);
    }
  };

  const handleFocus = (e: React.FocusEvent<HTMLInputElement>) => {
    setFocused(true);
    if (text === '0') {
      setText('');
    }
    onFocus?.(e);
  };

  const handleBlur = (e: React.FocusEvent<HTMLInputElement>) => {
    setFocused(false);
    if (text === '') {
      setText(emptyOnZero ? '' : '0');
    } else {
      const parsed = Number(text);
      if (!Number.isNaN(parsed)) {
        setText(emptyOnZero && parsed === 0 ? '' : String(parsed));
      }
    }
    onBlur?.(e);
  };

  return (
    <input
      {...rest}
      type="number"
      placeholder={placeholder}
      value={text}
      onChange={handleChange}
      onFocus={handleFocus}
      onBlur={handleBlur}
    />
  );
};
