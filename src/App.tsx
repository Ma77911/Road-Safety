import { useEffect, useState } from 'react';
import { Sidebar } from './components/Sidebar';
import { TopBar } from './components/TopBar';
import { DashboardPage } from './pages/DashboardPage';
import { HazardManagementPage } from './pages/HazardManagementPage';
import { HazardMapPage } from './pages/HazardMapPage';
import { UserManagementPage } from './pages/UserManagementPage';
import { CommunityManagementPage } from './pages/CommunityManagementPage';
import { VerificationRequestsPage } from './pages/VerificationRequestsPage';
import { AiMonitoringPage } from './pages/AiMonitoringPage';
import { NotificationsPage } from './pages/NotificationsPage';
import { SettingsPage } from './pages/SettingsPage';
import { LoginPage } from './pages/LoginPage';
import { api, clearToken, getToken, type AuthUser } from './api/client';
import { getSavedLang } from './i18n';
import type { PageId } from './types';

export function App() {
  const [activePage, setActivePage] = useState<PageId>('dashboard');
  const [searchQuery, setSearchQuery] = useState('');
  const [user, setUser] = useState<AuthUser | null>(null);
  const [authChecked, setAuthChecked] = useState(false);
  const [mapFocus, setMapFocus] = useState<{ lat: number; lng: number; label?: string } | null>(null);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [unreadCount, setUnreadCount] = useState(0);

  useEffect(() => {
    const lang = getSavedLang();
    document.documentElement.lang = lang;
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    if (localStorage.getItem('road_safety_theme') === 'dark') {
      document.documentElement.classList.add('dark');
    }
    const onUnauthorized = () => setUser(null);
    window.addEventListener('road_safety_unauthorized', onUnauthorized);
    return () => window.removeEventListener('road_safety_unauthorized', onUnauthorized);
  }, []);

  useEffect(() => {
    if (!user) {
      setUnreadCount(0);
      return;
    }
    const fetchUnread = () => {
      api
        .getNotifications(true)
        .then((res) => {
          const list = Array.isArray(res) ? res : res?.notifications || res?.data || [];
          setUnreadCount(list.length);
        })
        .catch(() => {});
    };
    fetchUnread();
    const timer = setInterval(fetchUnread, 15000);
    return () => clearInterval(timer);
  }, [user]);

  useEffect(() => {
    const token = getToken();
    if (!token) {
      setAuthChecked(true);
      return;
    }
    api
      .getMe()
      .then((res) => {
        const me = 'user' in res && res.user ? res.user : (res as AuthUser);
        if (me?.role === 'admin') {
          setUser(me);
        } else {
          clearToken();
        }
      })
      .catch(() => {
        clearToken();
      })
      .finally(() => setAuthChecked(true));
  }, []);

  if (!authChecked) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-[#f7f8fa] text-[#64748b] text-sm">
        جاري التحقق من الجلسة...
      </div>
    );
  }

  if (!user) {
    return <LoginPage onSuccess={setUser} />;
  }

  const handleLogout = () => {
    clearToken();
    setUser(null);
  };

  const navigateToMap = (lat: number, lng: number, label?: string) => {
    setMapFocus({ lat, lng, label });
    setActivePage('map');
  };

  const renderPage = () => {
    switch (activePage) {
      case 'dashboard':
        return <DashboardPage onNavigate={setActivePage} />;
      case 'hazards':
        return <HazardManagementPage onNavigateToMap={navigateToMap} />;
      case 'map':
        return <HazardMapPage focusLocation={mapFocus} />;
      case 'users':
        return <UserManagementPage />;
      case 'community':
        return <CommunityManagementPage />;
      case 'verification':
        return <VerificationRequestsPage onNavigateToMap={navigateToMap} />;
      case 'ai-monitoring':
        return <AiMonitoringPage />;
      case 'notifications':
        return <NotificationsPage />;
      case 'settings':
        return <SettingsPage />;
    }
  };

  return (
    <div className="min-h-screen flex bg-[#f7f8fa] text-[#171c25]">
      <Sidebar
        activePage={activePage}
        onNavigate={setActivePage}
        mobileOpen={mobileMenuOpen}
        onCloseMobile={() => setMobileMenuOpen(false)}
      />
      <div className="flex-1 flex flex-col min-w-0">
        <TopBar
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          onNavigate={setActivePage}
          unreadCount={unreadCount}
          user={user}
          onLogout={handleLogout}
          onOpenMenu={() => setMobileMenuOpen(true)}
        />
        <main className="flex-1 p-7 max-w-[1280px] w-full mx-auto">
          {renderPage()}
        </main>
      </div>
    </div>
  );
}

export default App;
