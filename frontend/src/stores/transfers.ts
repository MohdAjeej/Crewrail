import { create } from 'zustand';
import { persist } from 'zustand/middleware';
import { uuid } from '@/lib/utils';

/** Files exchanged with other systems from this browser: names and counts only, never the content. */
export interface Transfer { id: string; at: string; by: string; kind: 'HR' | 'TIME' | 'PAYROLL'; direction: 'IN' | 'OUT'; file: string; records: number | null; rejected: number | null }
interface TransferState { items: Transfer[]; add: (t: Omit<Transfer, 'id' | 'at'>) => void }
const MAX = 200;

export const useTransferStore = create<TransferState>()(
  persist((set) => ({ items: [], add: (t) => set((s) => ({ items: [{ ...t, id: uuid(), at: new Date().toISOString() }, ...s.items].slice(0, MAX) })) }), { name: 'crewrail-transfers' }),
);
