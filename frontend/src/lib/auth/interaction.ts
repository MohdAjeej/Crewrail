import { create } from 'zustand';
import { entraConfigured } from '@/lib/env';

/**
 * True unless MSAL reports InteractionStatus.None, i.e. while it is starting up, processing a
 * redirect response, or sending the user to Microsoft. Written by msal.ts; kept apart from it so
 * the sign-in page can read it without loading the MSAL bundle.
 */
export const useEntraInteraction = create<{ busy: boolean }>(() => ({ busy: entraConfigured }));
