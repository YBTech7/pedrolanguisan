import React, { Suspense, lazy, useEffect, useState } from 'react';
import {
  Users,
  GitBranch,
  Landmark,
  Wallet,
  HeartHandshake,
  ShieldCheck,
  Globe,
  LogOut,
  Bell,
  Menu,
  X,
} from 'lucide-react';
import { apiRequest, setSessionToken, setUnauthorizedHandler } from './lib/api.ts';
import type { AuthUser } from './shared/types.ts';
import { PublicSite, type PublicData, type PublicPageId } from './pages/PublicSite.tsx';
import { AuthModal } from './components/AuthModal.tsx';
import { PPLA_ASSETS, PPLA_MOTTO } from './lib/assets.ts';
import { PplaEmblem } from './components/BrandElements.tsx';
import { TribalPatternBackground } from './components/heritage/HeritageDesignSystem.tsx';

const MembershipPortal = lazy(() =>
  import('./portals/MembershipPortal.tsx').then((m) => ({ default: m.MembershipPortal }))
);
const GenealogyHeritagePortal = lazy(() =>
  import('./portals/GenealogyHeritagePortal.tsx').then((m) => ({ default: m.GenealogyHeritagePortal }))
);
const GovernanceElectionsPortal = lazy(() =>
  import('./portals/GovernanceElectionsPortal.tsx').then((m) => ({ default: m.GovernanceElectionsPortal }))
);
const FinancePortal = lazy(() =>
  import('./portals/FinancePortal.tsx').then((m) => ({ default: m.FinancePortal }))
);
const CommunityPortal = lazy(() =>
  import('./portals/CommunityPortal.tsx').then((m) => ({ default: m.CommunityPortal }))
);
const ExecutiveAdminPortal = lazy(() =>
  import('./portals/ExecutiveAdminPortal.tsx').then((m) => ({ default: m.ExecutiveAdminPortal }))
);

type PortalSection = 'membership' | 'genealogy' | 'governance' | 'finance' | 'community' | 'admin';

const PORTAL_HERITAGE_META: Record<
  PortalSection,
  { kicker: string; title: string; image: string; alt: string }
> = {
  membership: {
    kicker: 'PLATFORM B · MEMBER REGISTRY',
    title: 'Membership & Verification Workspace',
    image: PPLA_ASSETS.wovenTextile,
    alt: 'Handwoven maroon and gold heritage motif',
  },
  genealogy: {
    kicker: 'PLATFORM D · ANCESTRAL ARCHIVE',
    title: 'Genealogy & Heritage Preservation',
    image: PPLA_ASSETS.ancestralHomes,
    alt: 'Traditional Northern Philippine ancestral timber homesteads',
  },
  governance: {
    kicker: 'PLATFORM C · DEMOCRATIC GOVERNANCE',
    title: 'Board of Trustees, Committees & Elections',
    image: PPLA_ASSETS.governancePavilion,
    alt: 'Hardwood council pavilion overlooking Northern Philippine mountains',
  },
  finance: {
    kicker: 'PLATFORM E · TREASURY & AUDIT',
    title: 'Financial Stewardship & Dual Authorization',
    image: PPLA_ASSETS.archivalManuscripts,
    alt: 'Archival ledger books and official brass seal',
  },
  community: {
    kicker: 'COMMUNITY & YOUTH DEVELOPMENT',
    title: 'Scholarships, Nueva Era Programs & Grants',
    image: PPLA_ASSETS.youthEldersEducation,
    alt: 'Elders and youth reviewing family heritage albums',
  },
  admin: {
    kicker: 'PLATFORM F · EXECUTIVE COMMAND',
    title: 'Institutional Administration & Compliance',
    image: PPLA_ASSETS.nuevaEraMountains,
    alt: 'Misty mountain ridges of Nueva Era, Ilocos Norte',
  },
};

export default function App() {
  const [mode, setMode] = useState<'public' | 'portal'>('public');
  const [publicPage, setPublicPage] = useState<PublicPageId>('home');
  const [portalSection, setPortalSection] = useState<PortalSection>('membership');
  const [publicData, setPublicData] = useState<PublicData | null>(null);
  const [user, setUser] = useState<AuthUser | null>(null);
  const [notifications, setNotifications] = useState<any[]>([]);
  const [showNotifications, setShowNotifications] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  const [authModalOpen, setAuthModalOpen] = useState(false);
  const [authModalMode, setAuthModalMode] = useState<'login' | 'register' | 'bootstrap'>('login');

  const fetchPublicOverview = async () => {
    try {
      const res = await apiRequest<PublicData>('/public/overview');
      setPublicData(res);
    } catch {
      // Keep graceful UI fallback
    }
  };

  const refreshUser = async () => {
    try {
      const [meRes, notifRes] = await Promise.all([
        apiRequest<{ user: AuthUser }>('/auth/me'),
        apiRequest<{ notifications: any[] }>('/notifications'),
      ]);
      setUser(meRes.user);
      setNotifications(notifRes.notifications || []);
    } catch {
      // Session invalid or expired
    }
  };

  useEffect(() => {
    fetchPublicOverview();
    setUnauthorizedHandler(() => {
      setUser(null);
      setNotifications([]);
      setMode('public');
      setAuthModalMode('login');
      setAuthModalOpen(true);
    });
    return () => setUnauthorizedHandler(null);
  }, []);

  const handleOpenAuth = (m: 'login' | 'register' | 'bootstrap' = 'login') => {
    setAuthModalMode(m);
    setAuthModalOpen(true);
  };

  const handleAuthenticated = (authedUser: AuthUser) => {
    setUser(authedUser);
    refreshUser();
    // Direct officers cleanly to Executive Command Center or Membership Portal
    if (authedUser.roles.includes('PRESIDENT') || authedUser.roles.includes('SYSTEM_ADMINISTRATOR')) {
      setPortalSection('admin');
    } else {
      setPortalSection('membership');
    }
    setMode('portal');
  };

  const handleLogout = async () => {
    try {
      await apiRequest('/auth/logout', { method: 'POST' });
    } catch {
      // ignore
    }
    setSessionToken(null);
    setUser(null);
    setNotifications([]);
    setMode('public');
    setPublicPage('home');
  };

  const handleEnterPortal = (section?: string) => {
    if (!user) {
      handleOpenAuth('login');
      return;
    }
    if (section && ['membership', 'genealogy', 'governance', 'finance', 'community', 'admin'].includes(section)) {
      setPortalSection(section as PortalSection);
    }
    setMode('portal');
  };

  const unreadCount = notifications.filter((n) => !n.is_read).length;

  const markRead = async (id: string) => {
    await apiRequest(`/notifications/${id}/read`, { method: 'POST' });
    setNotifications((prev) => prev.map((n) => (n.id === id ? { ...n, is_read: 1 } : n)));
  };

  const portalNavItems: Array<{ id: PortalSection; label: string; icon: React.ReactNode }> = [
    { id: 'membership', label: 'Membership Portal', icon: <Users className="w-4 h-4" /> },
    { id: 'genealogy', label: 'Genealogy & Archive', icon: <GitBranch className="w-4 h-4" /> },
    { id: 'governance', label: 'Governance & Elections', icon: <Landmark className="w-4 h-4" /> },
    { id: 'finance', label: 'Finance & Treasury', icon: <Wallet className="w-4 h-4" /> },
    { id: 'community', label: 'Community Programs', icon: <HeartHandshake className="w-4 h-4" /> },
    { id: 'admin', label: 'Executive Admin', icon: <ShieldCheck className="w-4 h-4" /> },
  ];

  const activePortalMeta = PORTAL_HERITAGE_META[portalSection];

  return (
    <>
      {mode === 'public' || !user ? (
        <PublicSite
          page={publicPage}
          onNavigate={setPublicPage}
          publicData={publicData}
          user={user}
          onOpenAuth={handleOpenAuth}
          onEnterPortal={handleEnterPortal}
          onRefreshPublic={fetchPublicOverview}
        />
      ) : (
        <div className="min-h-screen flex bg-[#FAF6EE] text-[#242020]">
          {/* Enterprise Institutional Sidebar — PPLA Ancestral Heritage Accents */}
          <aside
            className={`fixed lg:static inset-y-0 left-0 z-40 w-64 bg-[#390B19] text-[#F2E8D5] border-r border-[#C6A15B]/35 flex flex-col transition-transform duration-200 relative overflow-hidden ${
              sidebarOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
            }`}
          >
            <div className="h-[3px] w-full ppla-weave-border opacity-80 shrink-0" aria-hidden="true" />
            <div className="p-5 border-b border-[#C6A15B]/30 flex items-center justify-between gap-3 relative">
              <div className="ppla-brand-container">
                <PplaEmblem size="sm" surface="dark" priority />
                <div className="ppla-brand-text">
                  <div className="font-display text-xs tracking-wider text-[#F2E8D5] truncate">PPLA PORTAL</div>
                  <div className="text-[11px] text-[#DFC389] truncate">Ancestral Institution</div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setSidebarOpen(false)}
                className="lg:hidden p-1 text-[#F2E8D5]"
                aria-label="Close portal menu"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <nav className="flex-1 p-3 space-y-1 overflow-y-auto relative" aria-label="Institutional Portal Navigation">
              {portalNavItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setPortalSection(item.id);
                    setSidebarOpen(false);
                  }}
                  className={`w-full flex items-center gap-3 px-3.5 py-2.5 text-xs font-medium transition-colors whitespace-nowrap ${
                    portalSection === item.id
                      ? 'bg-[#5A1026] text-[#DFC389] border border-[#C6A15B]/55'
                      : 'text-[#F2E8D5]/85 hover:bg-[#5A1026]/55 border border-transparent'
                  }`}
                >
                  {item.icon}
                  <span>{item.label}</span>
                </button>
              ))}
            </nav>

            <div className="px-4 py-3 border-t border-[#C6A15B]/20 text-[10px] font-formal italic text-[#DFC389]/80 leading-relaxed">
              &ldquo;{PPLA_MOTTO.line1} {PPLA_MOTTO.line2}&rdquo;
            </div>

            <div className="p-4 border-t border-[#C6A15B]/30 space-y-2 text-xs relative">
              <button
                type="button"
                onClick={() => {
                  setMode('public');
                  fetchPublicOverview();
                }}
                className="w-full flex items-center gap-2 px-3 py-2 text-[#F2E8D5]/85 hover:text-[#DFC389] transition-colors"
              >
                <Globe className="w-4 h-4" /> Public Institutional Site
              </button>
              <button
                type="button"
                onClick={handleLogout}
                className="w-full flex items-center gap-2 px-3 py-2 text-[#A66B76] hover:text-[#F2E8D5] transition-colors"
              >
                <LogOut className="w-4 h-4" /> Sign Out
              </button>
            </div>
          </aside>

          {/* Main Authenticated Workspace */}
          <div className="flex-1 flex flex-col min-w-0">
            <header className="h-16 bg-white border-b border-[#C6A15B]/40 px-4 sm:px-6 flex items-center justify-between gap-4 sticky top-0 z-30">
              <div className="flex items-center gap-3 min-w-0">
                <button
                  type="button"
                  onClick={() => setSidebarOpen(true)}
                  className="lg:hidden p-2 text-[#390B19]"
                  aria-label="Open portal navigation"
                >
                  <Menu className="w-5 h-5" />
                </button>
                <div className="text-xs text-[#79533C] truncate">
                  <span className="font-display text-[#5A1026] font-semibold tracking-wider">PPLA</span>{' '}
                  <span className="text-[#C6A15B] mx-1">/</span>{' '}
                  <span className="text-[#390B19] font-medium">
                    {portalNavItems.find((i) => i.id === portalSection)?.label}
                  </span>
                </div>
              </div>

              <div className="flex items-center gap-4 shrink-0">
                <div className="relative">
                  <button
                    type="button"
                    onClick={() => setShowNotifications((v) => !v)}
                    aria-label="Institutional notifications"
                    className="p-2 text-[#5A1026] hover:bg-[#F2E8D5] transition-colors relative"
                  >
                    <Bell className="w-4 h-4" />
                    {unreadCount > 0 && (
                      <span className="absolute -top-0.5 -right-0.5 bg-[#5A1026] text-[#F2E8D5] text-[10px] font-mono px-1 tabular-nums">
                        {unreadCount}
                      </span>
                    )}
                  </button>
                  {showNotifications && (
                    <div className="absolute right-0 mt-2 w-80 bg-white border border-[#C6A15B]/55 shadow-xl z-50">
                      <div className="px-4 py-2.5 bg-[#390B19] text-[#F2E8D5] text-xs font-medium flex justify-between">
                        <span>Notifications</span>
                        <button type="button" onClick={() => setShowNotifications(false)} className="text-[#DFC389]">Close</button>
                      </div>
                      <div className="max-h-72 overflow-y-auto divide-y divide-[#79533C]/15 text-xs">
                        {notifications.length === 0 ? (
                          <div className="p-4 text-[#79533C]">No institutional notifications yet.</div>
                        ) : (
                          notifications.map((n) => (
                            <div key={n.id} className={`p-3 ${n.is_read ? 'opacity-70' : 'bg-[#FAF6EE]'}`}>
                              <div className="font-semibold text-[#390B19]">{n.title}</div>
                              <div className="text-[#242020]/80 mt-0.5">{n.message}</div>
                              {!n.is_read && (
                                <button type="button" onClick={() => markRead(n.id)} className="text-[11px] text-[#5A1026] hover:underline mt-1">
                                  Mark as read
                                </button>
                              )}
                            </div>
                          ))
                        )}
                      </div>
                    </div>
                  )}
                </div>

                <div className="text-right hidden sm:block">
                  <div className="text-xs font-semibold text-[#390B19]">
                    {user.firstName} {user.lastName}
                  </div>
                  <div className="text-[11px] text-[#79533C] max-w-[220px] truncate">
                    {user.roles.slice(0, 2).join(' · ')}
                    {user.roles.length > 2 ? ` +${user.roles.length - 2}` : ''}
                  </div>
                </div>
              </div>
            </header>

            {/* Restrained Per-Portal Heritage Accent Strip (Visual Continuity without Admin Clutter) */}
            <div className="relative bg-[#390B19] text-[#F2E8D5] border-b border-[#C6A15B]/45 overflow-hidden">
              <img
                src={activePortalMeta.image}
                alt={activePortalMeta.alt}
                referrerPolicy="no-referrer"
                className="absolute inset-0 w-full h-full object-cover opacity-20 pointer-events-none"
              />
              <div className="absolute inset-0 bg-gradient-to-r from-[#390B19]/95 via-[#390B19]/85 to-[#5A1026]/80 pointer-events-none" />
              <TribalPatternBackground variant="subtle" position="top" />
              <div className="relative max-w-7xl w-full mx-auto px-4 sm:px-6 lg:px-8 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                <div>
                  <p className="text-[11px] tracking-[0.2em] text-[#DFC389] font-medium">
                    {activePortalMeta.kicker}
                  </p>
                  <p className="font-display text-base sm:text-lg text-[#F2E8D5]">
                    {activePortalMeta.title}
                  </p>
                </div>
                <div className="text-[11px] font-formal italic text-[#DFC389]/85 hidden md:block">
                  {PPLA_MOTTO.full}
                </div>
              </div>
            </div>

            <main className="flex-1 p-4 sm:p-6 lg:p-8 max-w-7xl w-full mx-auto">
              <Suspense
                fallback={
                  <div className="p-10 bg-white border border-[#C6A15B]/40 flex flex-col items-center justify-center gap-4 text-center">
                    <PplaEmblem size="lg" surface="light" priority variant="hero" />
                    <div className="space-y-1">
                      <p className="font-display text-sm tracking-wider text-[#390B19]">
                        PEDRO PERLAS LANGUISAN ASSOCIATION
                      </p>
                      <p className="text-xs text-[#79533C]">
                        Loading PPLA institutional workspace...
                      </p>
                    </div>
                  </div>
                }
              >
                {portalSection === 'membership' && <MembershipPortal user={user} onRefreshUser={refreshUser} />}
                {portalSection === 'genealogy' && <GenealogyHeritagePortal user={user} />}
                {portalSection === 'governance' && <GovernanceElectionsPortal user={user} />}
                {portalSection === 'finance' && <FinancePortal user={user} />}
                {portalSection === 'community' && <CommunityPortal user={user} />}
                {portalSection === 'admin' && <ExecutiveAdminPortal user={user} onRefreshPublic={fetchPublicOverview} />}
              </Suspense>
            </main>
          </div>
        </div>
      )}

      <AuthModal
        open={authModalOpen}
        initialMode={authModalMode}
        onClose={() => setAuthModalOpen(false)}
        onAuthenticated={handleAuthenticated}
      />
    </>
  );
}
