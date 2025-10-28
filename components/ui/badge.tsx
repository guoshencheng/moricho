import * as React from 'react';
import { cn } from '@/lib/utils';

export interface BadgeProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: 'default' | 'secondary' | 'outline';
}

const Badge = React.forwardRef<HTMLDivElement, BadgeProps>(({ className, variant = 'default', ...props }, ref) => (
  <div
    ref={ref}
    className={cn(
      'inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-semibold transition-colors',
      {
        'bg-primary text-primary-foreground': variant === 'default',
        'bg-secondary text-secondary-foreground': variant === 'secondary',
        'text-foreground': variant === 'outline',
      },
      className
    )}
    {...props}
  />
));
Badge.displayName = 'Badge';

export { Badge };


