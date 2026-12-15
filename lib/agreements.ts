import { SiteContent } from './site';

export type AgreementStatus = 'pending' | 'accepted' | 'declined' | 'expired';

export interface AgreementSection {
  title: string;
  body: string;
}

export interface Agreement {
  slug: string;
  client: string;
  title: string;
  intro: string;
  sections: AgreementSection[];
  summary: { price: string; deadline: string; payment: string; scope: string };
  expiresAt: string;
  notes?: string;
  status: AgreementStatus;
  createdAt: number;
  updatedAt: number;
  views?: number;
  viewedAt?: number | null;
  lastViewedAt?: number | null;
  respondedAt: number | null;
  response: { name: string; note: string; ip?: string; device?: string } | null;
}

export const RESERVED = [
  'login', 'panel', 'admin', 'projects', 'skills', 'gallery', 'reviews', 'imp', 'tos', 'privacy',
  'api', 'i', 'assets', 'public', 'index', 'upload', 'showcase', 'favicon', 'robots', 'sitemap',
];

export const toSlug = (s: string) => s.toLowerCase().trim().replace(/[^a-z0-9-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 60);

export const isExpired = (a: Pick<Agreement, 'status' | 'expiresAt'>) =>
  a.status === 'pending' && !!a.expiresAt && new Date(`${a.expiresAt}T23:59:59`).getTime() < Date.now();

export const effectiveStatus = (a: Agreement): AgreementStatus => (isExpired(a) ? 'expired' : a.status);

export const SERVICES = [
  'Full server setup',
  'Plugin configuration',
  'Performance optimisation',
  'Bug fixing',
  'Network setup (Velocity/Bungee)',
  'GUI & menu design',
  'Pterodactyl / hosting setup',
  'Ongoing maintenance',
];

export interface GeneratorInput {
  client: string;
  server: string;
  services: string[];
  upfront: number;
  revisions: number;
  supportDays: number;
  includeStandard: boolean;
  includePrivacy: boolean;
}

export function generateTerms(g: GeneratorInput, site: SiteContent): Pick<Agreement, 'title' | 'intro' | 'sections'> {
  const who = g.client || 'the Client';
  const where = g.server ? ` for **${g.server}**` : '';
  const services = g.services.length ? g.services : ['Minecraft server configuration'];
  const sections: AgreementSection[] = [
    {
      title: 'Scope of work',
      body: `I (AyrixMC) will provide the following services${where}:\n\n${services.map((s) => `- ${s}`).join('\n')}\n\nAnything not listed above is outside this agreement and will be quoted separately before any work starts.`,
    },
    {
      title: 'Payment',
      body: g.upfront >= 100
        ? 'Full payment is due **before** work begins. Work starts once payment has cleared. Any transaction fees are covered by the Client.'
        : `**${g.upfront}%** is due before work begins, and the remaining **${100 - g.upfront}%** is due on delivery, before final files or access are handed over. Any transaction fees are covered by the Client.`,
    },
    {
      title: 'Revisions',
      body: g.revisions > 0
        ? `This agreement includes **${g.revisions} round${g.revisions === 1 ? '' : 's'} of revisions** on delivered work. Further changes are billed as new work.`
        : 'Revisions are not included. Changes after delivery are billed as new work.',
    },
    {
      title: 'Access & communication',
      body: `${who} will provide all access needed (panel, SFTP, Discord permissions) within 24 hours of the start date. Delays in access extend the deadline by the same amount. Communication happens through Discord.`,
    },
    {
      title: 'Support after delivery',
      body: g.supportDays > 0
        ? `I will fix bugs caused by my own work for **${g.supportDays} days** after delivery at no extra cost. Issues caused by later updates, other plugins or changes made by others are not covered.`
        : 'Support after delivery is not included. Fixes requested after delivery are billed as new work.',
    },
    {
      title: 'Ownership',
      body: `${who} receives a licence to use the delivered configs on their own server. Reselling, leaking or redistributing my work is not allowed. I may show the work in my portfolio unless we agree otherwise in writing.`,
    },
  ];

  if (g.includeStandard) {
    sections.push(
      ...site.tos.categories.map((c) => ({
        title: c.title.replace(/^\d+\.\s*/, ''),
        body: c.points.map((p) => `**${p.label}.** ${p.text}`).join('\n\n'),
      }))
    );
  }
  if (g.includePrivacy) {
    sections.push({
      title: 'Privacy',
      body: site.privacy.categories.flatMap((c) => c.points.map((p) => `**${p.label}.** ${p.text}`)).join('\n\n'),
    });
  }

  return {
    title: g.server ? `${g.server} — Service Agreement` : 'Service Agreement',
    intro: `This agreement is between **AyrixMC** and **${who}**. Please read it carefully. Accepting it below means you agree to everything on this page.`,
    sections,
  };
}

export function standardTerms(site: SiteContent): Pick<Agreement, 'title' | 'intro' | 'sections'> {
  return {
    title: 'Terms of Service',
    intro: 'These are my standard terms. Accepting them below means you agree to everything on this page.',
    sections: site.tos.categories.map((c) => ({
      title: c.title.replace(/^\d+\.\s*/, ''),
      body: c.points.map((p) => `**${p.label}.** ${p.text}`).join('\n\n'),
    })),
  };
}
