import type { ReactNode } from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { MockBadge } from '@/components/common';
import type { EndpointId } from '@/lib/api/endpoints';
import { cn } from '@/lib/utils';

export function Panel({ title, href, sources, children, className, action }: { title: string; href?: string; sources?: EndpointId[]; children: ReactNode; className?: string; action?: ReactNode }) {
  return (
    <Card className={cn('flex flex-col', className)}>
      <CardHeader className="flex-row items-center justify-between space-y-0">
        <div className="flex items-center gap-2">
          <CardTitle>{title}</CardTitle>
          {sources && <MockBadge sources={sources} />}
        </div>
        {action ?? (href && (
          <Button asChild variant="ghost" size="sm" className="-mr-2 h-7 text-xs">
            <Link to={href}>View all <ArrowRight className="h-3 w-3" /></Link>
          </Button>
        ))}
      </CardHeader>
      <CardContent className="flex-1">{children}</CardContent>
    </Card>
  );
}
