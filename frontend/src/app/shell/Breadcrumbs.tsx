import { Link, useLocation } from 'react-router-dom';
import { ChevronRight } from 'lucide-react';
import { titleCase } from '@/lib/utils';

const LABELS: Record<string, string> = {
  admin: 'Administration', dispatcher: 'Dispatcher', scheduler: 'Scheduler', supervisor: 'Supervisor', manager: 'Manager', me: 'My CrewRail',
  'control-room': 'Control room', 'duty-rest': 'Duty & rest', master: 'Master data', 'assignment-types': 'Assignment types', boards: 'Crew boards',
  calling: 'Crew calling', leave: 'Leave & availability', bidding: 'Job bidding', attendance: 'Time & attendance', rules: 'Business rules',
  integrations: 'Integrations', offline: 'Offline & outage', audit: 'Audit log', organization: 'Organization', builder: 'Report builder', new: 'New', 'book-off': 'Book-off',
  operations: 'Operational updates', 'motor-coach': 'Motor coach', safety: 'Rail safety', regulatory: 'Regulatory compliance', 'workforce-groups': 'Workforce groups', analytics: 'Workforce analytics',
  'data-exports': 'Data exports', forecast: 'Staffing forecast', service: 'Service information', rest: 'Rest requests', privacy: 'Privacy',
};

export function Breadcrumbs() {
  const { pathname } = useLocation();
  const parts = pathname.split('/').filter(Boolean);
  if (!parts.length) return null;
  return (
    <nav aria-label="Breadcrumb" className="hidden min-w-0 md:block">
      <ol className="flex items-center gap-1 text-sm text-muted-foreground">
        {parts.map((p, i) => {
          const href = '/' + parts.slice(0, i + 1).join('/');
          const last = i === parts.length - 1;
          const label = LABELS[p] ?? (/^[A-Za-z]+-\d+|^[a-z]+-\d{4}$/.test(p) || /\d/.test(p) ? decodeURIComponent(p).toUpperCase() : titleCase(p));
          const isRoleRoot = i === 0 && ['dispatcher', 'scheduler', 'supervisor', 'manager'].includes(p);
          return (
            <li key={href} className="flex min-w-0 items-center gap-1">
              {i > 0 && <ChevronRight className="h-3.5 w-3.5 shrink-0" aria-hidden />}
              {last || isRoleRoot ? (
                <span aria-current={last ? 'page' : undefined} className={last ? 'truncate font-medium text-foreground' : 'truncate'}>{label}</span>
              ) : (
                <Link to={href} className="truncate hover:text-foreground">{label}</Link>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}
