import * as React from 'react';
import * as T from '@radix-ui/react-tooltip';
import { cn } from '@/lib/utils';

export const TooltipProvider = T.Provider;

export function Tooltip({ content, children, side = 'top' }: { content: React.ReactNode; children: React.ReactNode; side?: 'top' | 'bottom' | 'left' | 'right' }) {
  if (!content) return <>{children}</>;
  return (
    <T.Root>
      <T.Trigger asChild>{children}</T.Trigger>
      <T.Portal>
        <T.Content
          side={side}
          sideOffset={6}
          className={cn('z-[60] max-w-xs rounded-md bg-navy px-2 py-1 text-xs text-white shadow-elevated animate-in fade-in-0 zoom-in-95 dark:bg-secondary dark:text-foreground')}
        >
          {content}
        </T.Content>
      </T.Portal>
    </T.Root>
  );
}
