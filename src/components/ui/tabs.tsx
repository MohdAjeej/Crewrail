import * as React from 'react';
import * as T from '@radix-ui/react-tabs';
import { cn } from '@/lib/utils';

export const Tabs = T.Root;

export const TabsList = React.forwardRef<React.ElementRef<typeof T.List>, React.ComponentPropsWithoutRef<typeof T.List> & { variant?: 'pill' | 'line' }>(
  ({ className, variant = 'line', ...props }, ref) => (
    <T.List
      ref={ref}
      className={cn(
        'scrollbar-thin flex max-w-full items-center overflow-x-auto overflow-y-hidden',
        variant === 'pill' ? 'inline-flex h-9 gap-1 rounded-lg bg-muted p-1' : 'gap-1 border-b',
        className,
      )}
      data-variant={variant}
      {...props}
    />
  ),
);
TabsList.displayName = 'TabsList';

export const TabsTrigger = React.forwardRef<React.ElementRef<typeof T.Trigger>, React.ComponentPropsWithoutRef<typeof T.Trigger>>(
  ({ className, ...props }, ref) => (
    <T.Trigger
      ref={ref}
      className={cn(
        'inline-flex shrink-0 items-center justify-center gap-1.5 whitespace-nowrap px-3 text-sm font-medium text-muted-foreground transition-colors hover:text-foreground disabled:pointer-events-none disabled:opacity-50 [&_svg]:size-4',
        '[[data-variant=line]_&]:-mb-px [[data-variant=line]_&]:h-10 [[data-variant=line]_&]:border-b-2 [[data-variant=line]_&]:border-transparent [[data-variant=line]_&]:data-[state=active]:border-primary [[data-variant=line]_&]:data-[state=active]:text-foreground',
        '[[data-variant=pill]_&]:h-7 [[data-variant=pill]_&]:rounded-md [[data-variant=pill]_&]:data-[state=active]:bg-card [[data-variant=pill]_&]:data-[state=active]:text-foreground [[data-variant=pill]_&]:data-[state=active]:shadow-sm',
        className,
      )}
      {...props}
    />
  ),
);
TabsTrigger.displayName = 'TabsTrigger';

export const TabsContent = React.forwardRef<React.ElementRef<typeof T.Content>, React.ComponentPropsWithoutRef<typeof T.Content>>(
  ({ className, ...props }, ref) => <T.Content ref={ref} className={cn('mt-4 focus-visible:outline-none', className)} {...props} />,
);
TabsContent.displayName = 'TabsContent';
