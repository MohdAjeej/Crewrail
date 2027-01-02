import type { ReactNode } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { PageHeader } from '@/components/common';
import { Register } from './Register';
import type { RegisterConfig } from './types';

export interface RegisterTab { slug: string; label: string; register?: RegisterConfig; content?: ReactNode }

/** A page of registers, one per tab. The tab is part of the address, so it can be linked and bookmarked. */
export function RegisterTabs({ title, description, icon, base, tabs, actions }: { title: string; description: string; icon: ReactNode; base: string; tabs: RegisterTab[]; actions?: ReactNode }) {
  const { tab } = useParams();
  const nav = useNavigate();
  const current = tabs.find((t) => t.slug === tab) ?? tabs[0];
  return (
    <div className="space-y-5">
      <PageHeader title={title} description={description} icon={icon} actions={actions} />
      <Tabs value={current.slug} onValueChange={(v) => nav(`${base}/${v}`)}>
        <div className="overflow-x-auto overflow-y-hidden">
          <TabsList variant="line">{tabs.map((t) => <TabsTrigger key={t.slug} value={t.slug}>{t.label}</TabsTrigger>)}</TabsList>
        </div>
        <TabsContent value={current.slug} className="mt-5">
          {current.register ? <Register key={current.slug} config={current.register} /> : current.content}
        </TabsContent>
      </Tabs>
    </div>
  );
}
