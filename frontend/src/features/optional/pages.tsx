import type { ReactNode } from 'react';
import { Bus, GraduationCap, ScrollText, ShieldAlert, UsersRound } from 'lucide-react';
import { RegisterTabs } from '../register/RegisterTabs';
import type { RegisterConfig } from '../register/types';
import { COACH, GROUPS, REGULATORY, SAFETY, TRAINING } from './configs';

const page = (base: string, title: string, description: string, icon: ReactNode, registers: RegisterConfig[]) => function ModulePage() {
  return <RegisterTabs base={base} title={title} description={description} icon={icon} tabs={registers.map((r) => ({ slug: r.key.split('.')[1], label: r.label, register: r }))} />;
};

export const MotorCoachPage = page('/motor-coach', 'Motor coach', 'Drivers, routes, trips and driver calling.', <Bus />, COACH);
export const SafetyPage = page('/safety', 'Rail safety', 'Occurrences, incidents, investigations and corrective actions.', <ShieldAlert />, SAFETY);
export const RegulatoryPage = page('/regulatory', 'Regulatory compliance', 'Certificates, expiry dates and renewal reminders.', <ScrollText />, REGULATORY);
export const TrainingPage = page('/training', 'Training', 'Courses, sessions, results and recurring requirements.', <GraduationCap />, TRAINING);
export const WorkforceGroupsPage = page('/workforce-groups', 'Workforce groups', 'Scheduling for On-Board Services, Stations, Call Centre and other groups.', <UsersRound />, GROUPS);
