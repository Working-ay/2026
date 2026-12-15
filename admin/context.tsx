import { createContext, useContext } from 'react';
import { SiteContent } from '../lib/site';
import { Agreement } from '../lib/agreements';

export interface PanelState {
  draft: SiteContent;
  update: (fn: (c: SiteContent) => SiteContent) => void;
  dirty: boolean;
  saving: boolean;
  save: (note?: string) => Promise<boolean>;
  discard: () => void;
  agreements: Agreement[] | null;
  setAgreements: (fn: (a: Agreement[]) => Agreement[]) => void;
  reloadAgreements: () => Promise<void>;
  onError: (e: any) => void;
}

export const PanelContext = createContext<PanelState>(null as unknown as PanelState);
export const usePanel = () => useContext(PanelContext);
