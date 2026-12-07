import { useRef, useEffect, useState, ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { ChevronDown } from 'lucide-react';
import { clsx } from 'clsx';

interface DropdownItem {
  label: string;
  onClick: () => void;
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
    if (e.key === 'Escape') { setIsOpen(false); triggerRef.current?.focus(); }
  };

  const triggerElement = typeof trigger === 'object' && trigger !== null && 'props' in trigger
    ? // @ts-ignore
      React.cloneElement(trigger, { 
        onClick: isOpen ? () => setIsOpen(false) : () => setIsOpen(true), 
        'aria-haspopup': true, 
        'aria-expanded': isOpen,
        ref: triggerRef,
        className: clsx('inline-flex items-center gap-1 px-3 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50', trigger.props.className)
      })
    : (
      <button 
        ref={triggerRef}
        onClick={() => setIsOpen(!isOpen)} 
        className="inline-flex items-center gap-1 px-3 py-2 text-sm font-medium text-slate-700 bg-white border border-slate-300 rounded-lg hover:bg-slate-50"
        aria-haspopup="true" 
        aria-expanded={isOpen}
      >
        {trigger}
        <ChevronDown className="w-4 h-4" />
      </button>
    );

  if (!isOpen) return <div className="relative inline-block">{triggerElement}</div>;

  const dropdownContent = (
    <div ref={dropdownRef} className={clsx('absolute z-50 min-w-[160px] bg-white rounded-lg border border-slate-200 shadow-lg py-1 animate-fade-in', align === 'right' ? 'right-0' : 'left-0')} style={{ marginTop: offset }} role="menu" onKeyDown={handleKeyDown}>
      {items.map((item, index) => item.divider ? (
        <div key={`divider-${index}`} className="h-px bg-slate-200 my-1" role="separator" />
      ) : (
        <button key={index} onClick={() => { item.onClick(); setIsOpen(false); }} disabled={item.disabled} className={clsx('w-full flex items-center gap-2 px-4 py-2 text-sm text-left', item.danger ? 'text-red-600 hover:bg-red-50' : 'text-slate-700 hover:bg-slate-50')} role="menuitem" tabIndex={-1}>
          {item.icon && <span className="w-4 h-4 flex-shrink-0">{item.icon}</span>}
          {item.label}
        </button>
      ))}
    </div>
  );

  return (
    <div className="relative inline-block">
      {triggerElement}
      {createPortal(dropdownContent, document.body)}
    </div>
  );
}