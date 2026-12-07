import { clsx } from 'clsx';

interface LoadingSpinnerProps {
  size?: 'sm' | 'md' | 'lg' | 'xl';
  className?: string;
  color?: 'primary' | 'white' | 'surface';
}

const sizeClasses = {
  sm: 'w-4 h-4 border-2',
  md: 'w-6 h-6 border-2',
  lg: 'w-8 h-8 border-3',
  xl: 'w-12 h-12 border-4',
};

const colorClasses = {
  primary: 'border-primary-600 border-t-transparent',
  white: 'border-white border-t-transparent',
  surface: 'border-surface-600 border-t-transparent',
};

export function LoadingSpinner({ size = 'md', className, color = 'primary' }: LoadingSpinnerProps) {
  return (
    <svg
      className={clsx('animate-spin', sizeClasses[size], colorClasses[color], className)}
      viewBox="0 0 24 24"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      aria-hidden="true"
    >
      <circle cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
    </svg>
  );
}

export function LoadingOverlay({ message = 'Loading...', size = 'md' }: { message?: string; size?: 'sm' | 'md' | 'lg' }) {
  return (
    <div className="fixed inset-0 bg-white/80 backdrop-blur-sm z-50 flex flex-col items-center justify-center gap-4">
      <LoadingSpinner size={size} />
      <p className="text-surface-600 text-sm">{message}</p>
    </div>
  );
}

export function Skeleton({ className, variant = 'text', width, height }: { 
  className?: string; 
  variant?: 'text' | 'circular' | 'rectangular';
  width?: string | number;
  height?: string | number;
}) {
  const baseStyles = {
    background: 'linear-gradient(90deg, #f1f5f9 25%, #e2e8f0 50%, #f1f5f9 75%)',
    backgroundSize: '200% 100%',
    animation: 'shimmer 1.5s infinite',
    borderRadius: variant === 'circular' ? '9999px' : variant === 'rectangular' ? '0.5rem' : '0.25rem',
  };

  return (
    <div
      className={clsx('animate-pulse', className)}
      style={{
        ...baseStyles,
        width,
        height: height || (variant === 'text' ? '1rem' : '1rem'),
      }}
    />
  );
}