import React from 'react';
import { Link } from 'react-router-dom';
import { ArrowRight } from 'lucide-react';
import { useSite } from '../lib/site';

export const Hero: React.FC = () => {
  const { content } = useSite();
  const { hero, socials } = content;

  return (
    <section className="h-[calc(100vh-3.5rem)] min-h-[520px] flex items-center justify-center px-5">
      <div className="max-w-xl text-center fade-up">
        {hero.commissionsOpen && (
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full border border-line bg-surface text-xs text-muted mb-6">
            <span className="relative flex w-2 h-2">
              <span className="absolute inset-0 rounded-full bg-ink animate-ping opacity-50" />
              <span className="relative w-2 h-2 rounded-full bg-ink" />
            </span>
            {hero.commissionsText}
          </div>
        )}
        {hero.eyebrow && <p className="text-sm text-dim mb-5">{hero.eyebrow}</p>}
        <h1 className="font-serif text-5xl md:text-7xl tracking-tight leading-[1.05] text-ink">
          {hero.title}
        </h1>
        {hero.subtitle && (
          <p className="mt-6 text-lg text-muted leading-relaxed">{hero.subtitle}</p>
        )}
        <div className="flex flex-wrap justify-center gap-3 mt-9">
          <Link
            to="/projects"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl bg-ink text-bg text-sm font-medium hover:bg-white transition-colors"
          >
            View projects <ArrowRight size={16} />
          </Link>
          <a
            href={socials.discord}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-line text-sm text-ink hover:bg-white/5 transition-colors"
          >
            Contact on Discord
          </a>
        </div>
      </div>
    </section>
  );
};
