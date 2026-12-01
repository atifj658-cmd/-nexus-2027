import React, { useState } from 'react';
import {
  BookOpen,
  Briefcase,
  CalendarDays,
  CheckSquare,
  Compass,
  FolderKanban,
  GraduationCap,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  RotateCw,
  Sun,
  X,
} from 'lucide-react';
import { OfflineIndicator } from './components/OfflineIndicator';
import { PWAInstallButton } from './components/PWAInstallButton';
import { AuthProvider, useAuth } from './context/AuthContext';
import { DailyPlannerView } from './modules/DailyPlannerView';
import { DashboardView } from './modules/DashboardView';
import { FypTrackerView } from './modules/FypTrackerView';
import { HabitTrackerView } from './modules/HabitTrackerView';
import { LearningTrackerView } from './modules/LearningTrackerView';
import { OpportunityHubView } from './modules/OpportunityHubView';
import { ReadingJournalView } from './modules/ReadingJournalView';
import { RoadmapView } from './modules/RoadmapView';
import { WeeklyReviewView } from './modules/WeeklyReviewView';
import { formatKarachiDisplayDate, getKarachiDateString } from './shared/karachiTime';

const NAV_ITEMS = [
  { id: 'dashboard', label: 'Dashboard', section: 'Core', icon: LayoutDashboard },
  { id: 'planner', label: 'Daily Planner', section: 'Core', icon: CheckSquare },
  { id: 'roadmap', label: '2027 Roadmap', section: 'Core', icon: Compass },
  { id: 'fyp', label: 'DocMind FYP', section: 'Build & Growth', icon: FolderKanban },
  { id: 'habits', label: 'Habit Tracker', section: 'Build & Growth', icon: CalendarDays },
  { id: 'learning', label: 'Learning Tracker', section: 'Build & Growth', icon: GraduationCap },
  { id: 'reading', label: 'Reading & Journal', section: 'Reflect & Career', icon: BookOpen },
  { id: 'opportunities', label: 'Opportunity Hub', section: 'Reflect & Career', icon: Briefcase },
  { id: 'review', label: 'Weekly Review', section: 'Reflect & Career', icon: RotateCw },
] as const;

const MOBILE_BOTTOM_TABS = [
  { id: 'dashboard', label: 'Home', icon: LayoutDashboard },
  { id: 'planner', label: 'Planner', icon: CheckSquare },
  { id: 'roadmap', label: 'Roadmap', icon: Compass },
  { id: 'fyp', label: 'DocMind', icon: FolderKanban },
  { id: 'habits', label: 'Habits', icon: CalendarDays },
] as const;

const NexusShell: React.FC = () => {
  const {
    firebaseUser,
    profile,
    loading,
    authError,
    signInWithGoogle,
    logout,
    refreshProfile,
    updateProfile,
  } = useAuth();
  const [activeTab, setActiveTab] = useState<string>('dashboard');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const theme = profile?.themePreference === 'light' ? 'light' : 'dark';
  const todayPkt = formatKarachiDisplayDate(getKarachiDateString());

  const toggleTheme = async () => {
    const next = theme === 'dark' ? 'light' : 'dark';
    document.documentElement.setAttribute('data-theme', next);
    if (profile) {
      await updateProfile({ themePreference: next });
    }
  };

  if (loading) {
    return (
      <div className="auth-screen">
        <div className="auth-card">
          <h1 style={{ fontSize: '1.35rem' }}>NEXUS 2027</h1>
          <div className="skeleton" style={{ height: 18 }} />
          <div className="skeleton" style={{ height: 40 }} />
        </div>
      </div>
    );
  }

  if (!firebaseUser) {
    return (
      <div className="auth-screen">
        <div className="auth-card">
          <div>
            <p className="brand-wordmark" style={{ fontSize: '1.35rem', marginBottom: 8 }}>
              NEXUS<span className="brand-year">2027</span>
            </p>
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.94rem' }}>
              Your personal Life Operating System for 2027 full-stack & AI engineering, DocMind
              FYP, Deen, daily habits, reading, and weekly synthesis.
            </p>
          </div>

          {authError && (
            <div className="banner banner-error">
              <span>{authError}</span>
            </div>
          )}

          <button type="button" className="btn btn-primary" onClick={signInWithGoogle}>
            Sign in with Google
          </button>

          <p style={{ fontSize: '0.78rem', color: 'var(--text-muted)' }}>
            All plans, milestones, and reflections sync securely to your personal PostgreSQL
            workspace in Asia/Karachi time.
          </p>
        </div>
      </div>
    );
  }

  const currentNav = NAV_ITEMS.find((item) => item.id === activeTab) ?? NAV_ITEMS[0];
  const sections = ['Core', 'Build & Growth', 'Reflect & Career'] as const;

  const navigate = (tabId: string) => {
    setActiveTab(tabId);
    setMobileMenuOpen(false);
  };

  return (
    <div className="app-shell">
      <div
        className={`sidebar-backdrop ${mobileMenuOpen ? 'open' : ''}`}
        onClick={() => setMobileMenuOpen(false)}
      />

      <aside className={`sidebar ${mobileMenuOpen ? 'open' : ''}`} aria-label="Main navigation">
        <div className="sidebar-brand">
          <span className="brand-wordmark">
            NEXUS<span className="brand-year">2027</span>
          </span>
          <button
            type="button"
            className="icon-btn mobile-menu-btn"
            aria-label="Close navigation"
            onClick={() => setMobileMenuOpen(false)}
          >
            <X size={16} />
          </button>
        </div>

        <nav className="sidebar-nav">
          {sections.map((section) => (
            <React.Fragment key={section}>
              <div className="nav-section-label">{section}</div>
              {NAV_ITEMS.filter((item) => item.section === section).map((item) => {
                const Icon = item.icon;
                const isActive = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    className={`nav-item ${isActive ? 'active' : ''}`}
                    onClick={() => navigate(item.id)}
                  >
                    <Icon size={17} />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </React.Fragment>
          ))}
        </nav>

        <div className="sidebar-footer">
          <div className="user-summary">
            <p style={{ fontSize: '0.84rem', fontWeight: 600 }}>
              {profile?.displayName || 'Personal Workspace'}
            </p>
            <p className="user-email">{profile?.email || firebaseUser.email}</p>
          </div>
          <button type="button" className="btn btn-ghost btn-sm" onClick={logout} style={{ justifyContent: 'flex-start' }}>
            <LogOut size={15} />
            Sign Out
          </button>
        </div>
      </aside>

      <div className="main-area">
        <header className="topbar">
          <div className="topbar-left">
            <button
              type="button"
              className="mobile-menu-btn"
              aria-label="Open navigation"
              onClick={() => setMobileMenuOpen(true)}
            >
              <Menu size={18} />
            </button>
            <span className="topbar-breadcrumb">{currentNav.label}</span>
            <span className="topbar-date mono">· {todayPkt}</span>
          </div>

          <div className="topbar-actions">
            <PWAInstallButton />
            <button
              type="button"
              className="icon-btn"
              onClick={toggleTheme}
              aria-label={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
              title={`Switch to ${theme === 'dark' ? 'light' : 'dark'} theme`}
            >
              {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
            </button>
          </div>
        </header>

        <main>
          {authError && (
            <div className="content-container" style={{ paddingBottom: 0 }}>
              <div className="banner banner-error">
                <span>Workspace connection issue: {authError}</span>
                <button
                  type="button"
                  className="btn btn-secondary btn-sm"
                  onClick={refreshProfile}
                >
                  Retry Connection
                </button>
              </div>
            </div>
          )}
          {activeTab === 'dashboard' && <DashboardView onNavigate={navigate} />}
          {activeTab === 'planner' && <DailyPlannerView />}
          {activeTab === 'roadmap' && <RoadmapView />}
          {activeTab === 'fyp' && <FypTrackerView />}
          {activeTab === 'habits' && <HabitTrackerView />}
          {activeTab === 'learning' && <LearningTrackerView />}
          {activeTab === 'reading' && <ReadingJournalView />}
          {activeTab === 'opportunities' && <OpportunityHubView />}
          {activeTab === 'review' && <WeeklyReviewView />}
        </main>
      </div>

      <nav className="mobile-bottom-nav" aria-label="Quick mobile navigation">
        {MOBILE_BOTTOM_TABS.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              className={`mobile-bottom-btn ${isActive ? 'active' : ''}`}
              onClick={() => navigate(tab.id)}
            >
              <Icon size={18} />
              <span>{tab.label}</span>
            </button>
          );
        })}
      </nav>

      <OfflineIndicator />
    </div>
  );
};

export default function App() {
  return (
    <AuthProvider>
      <NexusShell />
    </AuthProvider>
  );
}
