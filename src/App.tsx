import { useEffect, useRef, useState, type ReactNode } from 'react';
import { HashRouter, NavLink, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { ErrorBoundary } from './components/ErrorBoundary';
import { MedipimLogo } from './components/logo';
import { Button, Icon, Segmented } from './components/ui';
import { useStore } from './data/store';
import type { IconName } from './icons.generated';
import { LANGS, lang, setLang, t, type Lang } from './i18n';
import { useUi } from './ui-context';
import { BrandView } from './views/BrandView';
import { BudgetView } from './views/BudgetView';
import { CalendarView } from './views/CalendarView';
import { CampaignsView } from './views/CampaignsView';
import { ContentView } from './views/ContentView';
import { Dashboard } from './views/Dashboard';
import { EventsView } from './views/EventsView';
import { ImpactView } from './views/ImpactView';
import { ItemDrawer } from './views/ItemDrawer';
import { PrView } from './views/PrView';
import { ProspectsView } from './views/ProspectsView';

/** A fresh boundary per page, so navigating away from a page that failed clears the message. */
function RouteBoundary({ children }: { children: ReactNode }) {
  return <ErrorBoundary key={useLocation().pathname}>{children}</ErrorBoundary>;
}

/** Dashboard and the brand first, then the work that carries it, then the money and what it brings, then who we reach; `group` starts a new block. */
const NAV: { to: string; key: keyof typeof t.app.nav; icon: IconName; group?: true }[] = [
  { to: '/dashboard', key: 'dashboard', icon: 'space_dashboard' },
  { to: '/merk', key: 'brand', icon: 'verified' },
  { to: '/kalender', key: 'calendar', icon: 'calendar_month', group: true },
  { to: '/content', key: 'content', icon: 'lightbulb' },
  { to: '/campagnes', key: 'campaigns', icon: 'ads_click' },
  { to: '/beurzen', key: 'events', icon: 'storefront' },
  { to: '/pr', key: 'pr', icon: 'article' },
  { to: '/budget', key: 'budget', icon: 'payments', group: true },
  { to: '/impact', key: 'impact', icon: 'insights' },
  { to: '/prospects', key: 'prospects', icon: 'contact_mail', group: true },
];

function useLanguage() {
  const [current, setCurrent] = useState<Lang>(lang);
  useEffect(() => { document.documentElement.lang = current; }, [current]);
  const change = (next: Lang) => {
    setLang(next);
    setCurrent(next);
  };
  return [current, change] as const;
}

function useColorMode() {
  const [mode, setMode] = useState<'light' | 'dark'>(() => (localStorage.getItem('mc-color-mode') as 'dark' | null) ?? 'light');
  useEffect(() => {
    document.documentElement.dataset.colorMode = mode;
    localStorage.setItem('mc-color-mode', mode);
  }, [mode]);
  return [mode, setMode] as const;
}

function DataActions() {
  const store = useStore();
  const { notify } = useUi();
  const file = useRef<HTMLInputElement>(null);
  const download = () => {
    const blob = new Blob([store.exportJson()], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `${t.app.exportFile}-${store.today}.json`;
    a.click();
    URL.revokeObjectURL(a.href);
    notify(t.app.exported);
  };
  const upload = async (f: File | undefined) => {
    if (!f) return;
    try {
      await store.importJson(await f.text());
      notify(t.app.imported);
    } catch (err) {
      notify(err instanceof Error ? err.message : t.app.importFailed);
    }
    if (file.current) file.current.value = '';
  };
  return (
    <div className="mc-sidebar-actions">
      <Button variant="text" intent="secondary" size="small" startIcon="download" onClick={download}>{t.app.export}</Button>
      <Button variant="text" intent="secondary" size="small" startIcon="upload" onClick={() => file.current?.click()}>{t.app.import}</Button>
      <input ref={file} type="file" accept="application/json" hidden onChange={(e) => upload(e.target.files?.[0])} />
    </div>
  );
}

export function App() {
  const store = useStore();
  const { toast } = useUi();
  const [mode, setMode] = useColorMode();
  const [language, setLanguage] = useLanguage();
  return (
    <HashRouter key={language}>
      <div className="mc-app">
        <aside className="mc-sidebar">
          <div className="mc-brand">
            <MedipimLogo />
            <span className="mc-brand-sub">{t.app.brandSub}</span>
          </div>
          <nav className="mc-nav" aria-label={t.app.mainNav}>
            {NAV.map((n) => (
              <NavLink key={n.to} to={n.to} className="mc-nav-link" data-group={n.group || undefined}>
                <Icon name={n.icon} size={20} />
                {t.app.nav[n.key]}
              </NavLink>
            ))}
          </nav>
          <div className="mc-sidebar-foot">
            <DataActions />
            <Button
              variant="text"
              intent="secondary"
              size="small"
              startIcon={mode === 'dark' ? 'light_mode' : 'dark_mode'}
              onClick={() => setMode(mode === 'dark' ? 'light' : 'dark')}
            >
              {mode === 'dark' ? t.app.lightMode : t.app.darkMode}
            </Button>
            <Segmented
              label={t.app.language}
              value={language}
              onChange={setLanguage}
              options={LANGS.map((l) => ({ value: l, label: l.toUpperCase() }))}
            />
            <p className="mc-sidebar-note">{t.app.localNote}</p>
            {import.meta.env.PROD && (
              <Button variant="text" intent="secondary" size="small" startIcon="logout" onClick={() => window.location.assign('/logout')}>
                {t.app.logout}
              </Button>
            )}
          </div>
        </aside>
        <main className="mc-main" aria-label={t.app.content}>
          {store.ready ? (
            <RouteBoundary>
            <Routes>
              <Route path="/dashboard" element={<Dashboard />} />
              <Route path="/kalender" element={<CalendarView />} />
              <Route path="/beurzen" element={<EventsView />} />
              <Route path="/campagnes" element={<CampaignsView />} />
              <Route path="/pr" element={<PrView />} />
              <Route path="/content" element={<ContentView />} />
              <Route path="/merk" element={<BrandView />} />
              <Route path="/budget" element={<BudgetView />} />
              <Route path="/impact" element={<ImpactView />} />
              <Route path="/prospects" element={<ProspectsView />} />
              <Route path="*" element={<Navigate to="/dashboard" replace />} />
            </Routes>
            </RouteBoundary>
          ) : (
            <div className="mc-loading" aria-busy="true">
              {store.blocked && <p role="alert">{t.app.blocked}</p>}
              <div className="mc-skeleton" /><div className="mc-skeleton" /><div className="mc-skeleton" />
            </div>
          )}
        </main>
        <ItemDrawer />
        <div className="mc-toast" role="status" aria-live="polite" data-open={!!toast || undefined}>
          {toast && <><Icon name="check_circle" size={18} />{toast}</>}
        </div>
      </div>
    </HashRouter>
  );
}
