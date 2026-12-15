import React, { Suspense, lazy } from 'react';
import { BrowserRouter as Router, Routes, Route, Link, Outlet } from 'react-router-dom';
import { Github, Mail, MessageCircle } from 'lucide-react';
import { Navbar } from './components/Navbar';
import { Section } from './components/Section';
import { ProjectCard } from './components/ProjectCard';
import { ReviewCard } from './components/ReviewCard';
import { LegalPage } from './components/LegalPage';
import { Hero } from './components/Hero';
import { SiteProvider, useSite } from './lib/site';
import { Rich } from './lib/text';
import { AgreementPage } from './pages/Agreement';
import { NotFound } from './pages/NotFound';

const LoginPage = lazy(() => import('./pages/Login'));
const Panel = lazy(() => import('./admin/Panel'));

const Layout: React.FC = () => {
  const { content, ready } = useSite();
  const { socials } = content;

  return (
    <div className="min-h-screen bg-bg text-ink font-sans flex flex-col">
      <Navbar />
      <main className="flex-grow pt-14">
        {ready ? <Outlet /> : null}
      </main>
      <footer className="border-t border-line">
        <div className="max-w-3xl mx-auto px-5 py-8 flex flex-col sm:flex-row items-center justify-between gap-4 text-sm text-dim">
          <p>© {new Date().getFullYear()} AyrixMC</p>
          <div className="flex items-center gap-5">
            <Link to="/tos" className="hover:text-ink transition-colors">Terms</Link>
            <Link to="/privacy" className="hover:text-ink transition-colors">Privacy</Link>
            <span className="w-px h-4 bg-line" />
            {socials.github && <a href={socials.github} target="_blank" rel="noopener noreferrer" aria-label="GitHub" className="hover:text-ink transition-colors"><Github size={16} /></a>}
            {socials.discord && <a href={socials.discord} target="_blank" rel="noopener noreferrer" aria-label="Discord" className="hover:text-ink transition-colors"><MessageCircle size={16} /></a>}
            {socials.email && <a href={socials.email.includes(':') ? socials.email : `mailto:${socials.email}`} aria-label="Email" className="hover:text-ink transition-colors"><Mail size={16} /></a>}
          </div>
        </div>
      </footer>
    </div>
  );
};

const GroupLabel: React.FC<{ children: React.ReactNode; count?: number }> = ({ children, count }) => (
  <div className="flex items-center gap-2 mb-4 text-sm text-dim">
    <span>{children}</span>
    {count !== undefined && <span className="px-1.5 rounded-md bg-surface text-xs">{count}</span>}
  </div>
);

const ProjectsPage = () => {
  const { projects } = useSite().content;
  const current = projects.filter((p) => p.status === 'current');
  const past = projects.filter((p) => p.status === 'past');

  return (
    <Section id="projects" title="Projects" subtitle="Servers and networks I'm working with, and ones I've worked with before.">
      <div className="space-y-12">
        {current.length > 0 && (
          <div>
            <GroupLabel count={current.length}>Current</GroupLabel>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {current.map((p) => <ProjectCard key={p.id} project={p} />)}
            </div>
          </div>
        )}
        {past.length > 0 && (
          <div>
            <GroupLabel count={past.length}>Past</GroupLabel>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              {past.map((p) => <ProjectCard key={p.id} project={p} />)}
            </div>
          </div>
        )}
      </div>
    </Section>
  );
};

const SkillsPage = () => {
  const { skills } = useSite().content;
  return (
    <Section id="skills" title="Skills" subtitle="Tools and technologies I work with day to day.">
      <div className="flex flex-wrap gap-2">
        {skills.map((skill) => (
          <span
            key={skill}
            className="px-3 py-1.5 rounded-lg bg-surface border border-line text-sm text-muted hover:text-ink hover:border-white/15 transition-colors cursor-default"
          >
            {skill}
          </span>
        ))}
      </div>
    </Section>
  );
};

const GalleryPage = () => {
  const { gallery } = useSite().content;
  return (
    <Section id="gallery" title="Gallery" subtitle="A few screenshots from setups I've configured.">
      <div className="columns-1 sm:columns-2 gap-4">
        {gallery.map((img) => (
          <a
            key={img.id}
            href={img.src}
            target="_blank"
            rel="noopener noreferrer"
            className="group block mb-4 break-inside-avoid rounded-2xl border border-line bg-surface overflow-hidden hover:border-white/15 transition-colors"
          >
            <div className="overflow-hidden bg-raised">
              <img
                src={img.src}
                alt={img.title}
                loading="lazy"
                className="w-full h-auto transition-transform duration-500 group-hover:scale-[1.03]"
              />
            </div>
            <div className="p-4">
              <h3 className="text-sm font-medium text-ink">{img.title}</h3>
              {img.description && <p className="text-sm text-muted leading-relaxed mt-1">{img.description}</p>}
            </div>
          </a>
        ))}
      </div>
    </Section>
  );
};

const ReviewsPage = () => {
  const reviews = useSite().content.reviews.filter((r) => !r.hidden);
  return (
    <Section id="reviews" title="Reviews" subtitle={`What ${reviews.length} clients and collaborators have said.`}>
      <div className="columns-1 sm:columns-2 gap-4">
        {reviews.map((review) => <ReviewCard key={review.id} review={review} />)}
      </div>
    </Section>
  );
};

const ImpPage = () => {
  const { notices } = useSite().content;
  return (
    <Section id="imp" title="Important notice" subtitle="Please read before hiring me.">
      <div className="space-y-4">
        {notices.map((n) => (
          <div key={n.id} className="p-5 md:p-6 rounded-2xl bg-surface border border-line border-l-2 border-l-accent">
            {n.title && <h3 className="font-serif text-lg text-ink mb-3">{n.title}</h3>}
            <Rich text={n.body} className="text-[15px] text-muted leading-relaxed" />
          </div>
        ))}
      </div>
    </Section>
  );
};

const TosPage = () => {
  const { tos } = useSite().content;
  return <LegalPage title="Terms of Service" lastUpdated={tos.lastUpdated} data={tos.categories} footer={tos.footer} />;
};

const PrivacyPage = () => {
  const { privacy } = useSite().content;
  return <LegalPage title="Privacy Policy" lastUpdated={privacy.lastUpdated} data={privacy.categories} />;
};

const Blank = () => <div className="min-h-screen bg-bg" />;

const App: React.FC = () => (
  <SiteProvider>
    <Router>
      <Suspense fallback={<Blank />}>
        <Routes>
          <Route path="/login" element={<LoginPage />} />
          <Route path="/panel/*" element={<Panel />} />
          <Route element={<Layout />}>
            <Route path="/" element={<Hero />} />
            <Route path="/projects" element={<ProjectsPage />} />
            <Route path="/skills" element={<SkillsPage />} />
            <Route path="/gallery" element={<GalleryPage />} />
            <Route path="/reviews" element={<ReviewsPage />} />
            <Route path="/imp" element={<ImpPage />} />
            <Route path="/tos" element={<TosPage />} />
            <Route path="/privacy" element={<PrivacyPage />} />
            <Route path="/:slug" element={<AgreementPage />} />
            <Route path="*" element={<NotFound />} />
          </Route>
        </Routes>
      </Suspense>
    </Router>
  </SiteProvider>
);

export default App;
