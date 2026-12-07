import { useState, useRef, useEffect, ReactNode } from 'react';
import { createPortal } from 'react-dom';
import { clsx } from 'clsx';

interface TooltipProps {
  content: ReactNode;
  children: ReactNode;
  position?: 'top' | 'bottom' | 'left' | 'right';
  delay?: number;
  offset?: number;
}

const positionClasses = {
  top: 'bottom-full left-1/2 -translate-x-1/2 mb-2',
  bottom: 'top-full left-1/2 -translate-x-1/2 mt-2',
  left: 'right-full top-1/2 -translate-y-1/2 mr-2',
  right: 'left-full top-1/2 -translate-y-1/2 ml-2',
};

const arrowClasses = {
  top: 'top-full left-1/2 -translate-x-1/2 border-t-slate-900',
  bottom: 'bottom-full left-1/2 -translate-x-1/2 border-b-slate-900',
  left: 'left-full top-1/2 -translate-y-1/2 border-l-slate-900',
  right: 'right-full top-1/2 -translate-y-1/2 border-r-slate-900',
};

export function Tooltip({ content, children, position = 'top', delay = 200, offset = 8 }: TooltipProps) {
  const [isVisible, setIsVisible] = useState(false);
  const timeoutRef = useRef<NodeJS.Timeout>();
  const childRef = useRef<HTMLElement>(null);

  const showTooltip = () => { timeoutRef.current = setTimeout(() => setIsVisible(true), delay); };
  const hideTooltip = () => { if (timeoutRef.current) clearTimeout(timeoutRef.current); setIsVisible(false); };

  useEffect(() => () => { if (timeoutRef.current) clearTimeout(timeoutRef.current); }, []);

  const wrappedChildren = typeof children === 'object' && children !== null && 'props' in children
    ? // @ts-ignore
      React.cloneElement(children, { ref: childRef, onMouseEnter: showTooltip, onMouseLeave: hideTooltip, onFocus: showTooltip, onBlur: hideTooltip })
    : (
      <span ref={childRef} onMouseEnter={showTooltip} onMouseLeave={hideTooltip} onFocus={showTooltip} onBlur={hideTooltip} tabIndex={0}>{children}</span>
    );

  if (!isVisible) return <>{wrappedChildren}</>;

  const tooltipContent = (
    <div className={clsx('absolute z-50 px-3 py-2 text-xs bg-slate-900 text-white rounded-lg shadow-lg pointer-events-none animate-fade-in', positionClasses[position])} style={{ margin: offset }} role="tooltip">
      {content}
      <div className={clsx('absolute w-0 h-0 border-4 border-transparent', arrowClasses[position])} />
    </div>
  );

  return <> {wrappedChildren} {createPortal(tooltipContent, document.body)} </>;
}