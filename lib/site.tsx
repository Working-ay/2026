import React, { createContext, useContext, useEffect, useState } from 'react';
import { PROJECTS, REVIEWS, SKILLS, SOCIAL_LINKS, GALLERY_IMAGES, TERMS_OF_SERVICE, PRIVACY_POLICY, TOS_RESERVATION_CLAUSE } from '../constants';
import { ProjectStatus, TOSCategory } from '../types';
import { api } from './api';

export interface SiteProject {
  id: string;
  name: string;
  role: string;
  description: string;
  status: 'current' | 'past';
  logo?: string;
  date?: string;
  discord?: string;
  website?: string;
  ip?: string;
}

export interface SiteReview {
  id: string;
  username: string;
  rating: number;
  content: string;
  date?: string;
  hidden?: boolean;
}

export interface GalleryItem {
  id: string;
  src: string;
  title: string;
  description?: string;
}

export interface Notice {
  id: string;
  title: string;
  body: string;
}

export interface LegalDoc {
  lastUpdated: string;
  categories: TOSCategory[];
  footer?: string;
}

export interface SiteContent {
  hero: { eyebrow: string; title: string; subtitle: string; commissionsOpen: boolean; commissionsText: string };
  socials: { github: string; discord: string; email: string };
  projects: SiteProject[];
  reviews: SiteReview[];
  skills: string[];
  gallery: GalleryItem[];
  notices: Notice[];
  tos: LegalDoc;
  privacy: LegalDoc;
  updatedAt?: number;
}

export const uid = () => Math.random().toString(36).slice(2, 10);

export const DEFAULT_CONTENT: SiteContent = {
  hero: {
    eyebrow: 'Configurator · Optimiser · SysAdmin',
    title: "Hi, I'm Ayrix",
    subtitle: 'I set up, configure and optimise Minecraft networks, from full server setups to bug fixing and performance tuning.',
    commissionsOpen: false,
    commissionsText: 'Commissions are open',
  },
  socials: { ...SOCIAL_LINKS },
  projects: PROJECTS.map((p) => ({
    id: uid(),
    name: p.name,
    role: p.role,
    description: p.description,
    status: p.status === ProjectStatus.PAST ? 'past' : 'current',
    logo: p.logo,
    date: p.date,
    discord: p.discord,
    website: p.website,
    ip: p.ip,
  })),
  reviews: REVIEWS.map((r) => ({ id: uid(), ...r })),
  skills: SKILLS.map((s) => s.name),
  gallery: GALLERY_IMAGES.map((g) => ({ id: uid(), ...g })),
  notices: [
    {
      id: uid(),
      title: 'Client decisions',
      body: "I build setups based on what the owner asks for. I provide recommendations, but the final output is always their choice.\n\nIf you dislike a setup, don't judge my abilities for delivering what was requested. I'm not arguing about this or discussing it further.",
    },
    {
      id: uid(),
      title: 'Service boundary',
      body: 'I am exclusively a **Configurator** and **Optimiser**. While Java Plugin Development is listed as a skill, it is **not a service I offer** to any server under any circumstances.\n\nPressuring or threatening me to write plugins will not be tolerated. Any threats made will be formally reported. This is non-negotiable.',
    },
    {
      id: uid(),
      title: 'Scope of work',
      body: 'Hiring me as a developer does **not** give you the right to demand I learn skills outside my expertise. I will not be forced to acquire knowledge beyond what I already offer, unless it is something reasonably straightforward.\n\nAny attempt to pressure me beyond this boundary falls under my **Terms of Service** and will be handled accordingly.',
    },
    {
      id: uid(),
      title: 'Similar setups',
      body: "If I am working on your server and another server at the same time, some configs or styles may look the **same**. This is because the owner gave me an example to follow, **not** because I copied anyone's work.\n\nAccusing me of copying, warning me, or telling me not to copy over this will **not be accepted or tolerated**. Please use common sense before raising it.",
    },
  ],
  tos: { lastUpdated: 'April 17, 2026', categories: TERMS_OF_SERVICE, footer: TOS_RESERVATION_CLAUSE },
  privacy: { lastUpdated: 'April 17, 2026', categories: PRIVACY_POLICY },
};

export const withDefaults = (c?: Partial<SiteContent> | null): SiteContent => ({
  ...DEFAULT_CONTENT,
  ...(c || {}),
  hero: { ...DEFAULT_CONTENT.hero, ...(c?.hero || {}) },
  socials: { ...DEFAULT_CONTENT.socials, ...(c?.socials || {}) },
});

interface SiteState {
  content: SiteContent;
  ready: boolean;
  setContent: (c: SiteContent) => void;
}

const SiteContext = createContext<SiteState>({ content: DEFAULT_CONTENT, ready: false, setContent: () => {} });

export const SiteProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const [content, setContent] = useState<SiteContent>(DEFAULT_CONTENT);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setReady(true), 2500);
    api<{ content: SiteContent | null }>('content')
      .then((r) => r.content && setContent(withDefaults(r.content)))
      .catch(() => {})
      .finally(() => {
        clearTimeout(timer);
        setReady(true);
      });
    return () => clearTimeout(timer);
  }, []);

  return <SiteContext.Provider value={{ content, ready, setContent }}>{children}</SiteContext.Provider>;
};

export const useSite = () => useContext(SiteContext);
