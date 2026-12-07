import { useRef, useEffect, useState, ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown } from 'lucide-react';
import { clsx } from 'clsx';

export interface DropdownItem {
  label?: string;
  onClick?: () => void;
  icon?: ReactNode;
  disabled?: boolean;
  danger?: boolean;
  divider?: boolean;
}

interface DropdownProps {
  trigger: ReactNode;
  items: DropdownItem[];
  align?: 'left' | 'right';
  offset?: number;
}

export function Dropdown({ trigger, items, align = 'left', offset = 4 }: DropdownProps) {
  const [isOpen, setIsOpen] = useState(false);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const dropdownRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (triggerRef.current?.contains(e.target as Node)) return;
      if (dropdownRef.current?.contains(e.target as Node)) return;
      setIsOpen(false);
    };

    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Escape') {
      setIsOpen(false);
      triggerRef.current?.focus();
    }
  };

  if (!isOpen) {
    return (
      <div className="relative inline-block">
        {typeof trigger === 'object' && trigger !== null && 'props' in trigger
          ? // @ts-ignore
            React.cloneElement(trigger, { onClick: () => setIsOpen(true), 'aria-haspopup': true, 'aria-expanded': false })
          : // @ts-ignore
            <button onClick={() => setIsOpen(true)} className="btn-ghost" aria-haspopup="true" aria-expanded="false">{trigger}</button>
        }
      </div>
    );
  }

  const dropdownContent = (
    <div
      ref={dropdownRef}
      className={clsx('dropdown', align === 'right' ? 'right-0' : 'left-0')}
      style={{ marginTop: offset }}
      role="menu"
      onKeyDown={handleKeyDown}
    >
      {items.map((item, index) => {
        if (item.divider) {
          return <div key={`divider-${index}`} className="dropdown-divider" role="separator" />;
        }
        return (
          <button
            key={index}
            onClick={() => { item.onClick?.(); setIsOpen(false); }}
            disabled={item.disabled}
            className={clsx('dropdown-item w-full text-left', item.danger && 'text-red-600 hover:bg-red-50')}
            role="menuitem"
            tabIndex={-1}
          >
            {item.icon && <span className="w-4 h-4 flex-shrink-0">{item.icon}</span>}
            {item.label}
          </button>
        );
      })}
    </div>
  );

  return (
    <div className="relative inline-block">
      {typeof trigger === 'object' && trigger !== null && 'props' in trigger
        ? // @ts-ignore
          React.cloneElement(trigger, { 
            onClick: () => setIsOpen(false), 
            'aria-haspopup': true, 
            'aria-expanded': true,
            ref: triggerRef,
            className: clsx('btn-ghost', trigger.props.className)
          })
        : // @ts-ignore
          <button 
            ref={triggerRef}
            onClick={() => setIsOpen(false)} 
            className="btn-ghost" 
            aria-haspopup="true" 
            aria-expanded="true"
          >
            {trigger}
            <ChevronDown className="w-4 h-4 ml-1" />
          </button>
      }
      {createPortal(dropdownContent, document.body)}
    </div>
  );
}

interface SelectOption {
  value: string;
  label: string;
  disabled?: boolean;
}

interface SelectProps {
  value: string;
  onChange: (value: string) => void;
  options: SelectOption[];
  placeholder?: string;
  label?: string;
  error?: string;
  disabled?: boolean;
  className?: string;
}

export function Select({ value, onChange, options, placeholder, label, error, disabled, className }: SelectProps) {
  const selectId = label?.toLowerCase().replace(/\s+/g, '-') || 'select';

  return (
    <div className="w-full">
      {label && <label htmlFor={selectId} className="label">{label}</label>}
      <div className="relative">
        <select
          id={selectId}
          value={value}
          onChange={(e) => onChange(e.target.value)}
          disabled={disabled}
          className={clsx('input appearance-none pr-10', error && 'input-error', className)}
          aria-invalid={error ? 'true' : 'false'}
        >
          {placeholder && <option value="" disabled>{placeholder}</option>}
          {options.map((opt) => (
            <option key={opt.value} value={opt.value} disabled={opt.disabled}>
              {opt.label}
            </option>
          ))}
        </select>
        <div className="absolute inset-y-0 right-0 flex items-center pr-3 pointer-events-none text-surface-400">
          <ChevronDown className="w-4 h-4" />
        </div>
      </div>
      {error && <p className="mt-1 text-sm text-red-600" role="alert">{error}</p>}
    </div>
  );
}