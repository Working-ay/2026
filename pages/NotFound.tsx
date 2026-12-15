import React from 'react';
import { Link } from 'react-router-dom';

export const NotFound: React.FC<{ text?: string }> = ({ text }) => (
  <section className="min-h-[60vh] flex items-center justify-center px-5">
    <div className="text-center fade-up">
      <p className="text-sm text-dim mb-3">404</p>
      <h1 className="font-serif text-4xl text-ink">Nothing here</h1>
      <p className="mt-3 text-muted">{text || "This page doesn't exist, or the link has changed."}</p>
      <Link to="/" className="inline-block mt-8 px-4 py-2.5 rounded-xl border border-line text-sm text-ink hover:bg-white/5 transition-colors">
        Back home
      </Link>
    </div>
  </section>
);
