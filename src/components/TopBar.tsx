import { useEffect, useState } from 'react';
import { Search, Bell, Moon, Sun, LogOut, Menu } from 'lucide-react';
import type { PageId } from '../types';
import type { AuthUser } from '../api/client';
import { useLang } from '../i18n';

interface TopBarProps {
  searchQuery: string;
  onSearchChange: (q: string) => void;
  onNavigate: (page: PageId) => void;
  unreadCount?: number;
  user?: AuthUser | null;
  onLogout?: () => void;
  onOpenMenu?: () => void;
}

export function TopBar({ searchQuery, onSearchChange, onNavigate, unreadCount = 0, user, onLogout, onOpenMenu }: TopBarProps) {
  const lang = useLang();
  const [dark, setDark] = useState(() => document.documentElement.classList.contains('dark'));
  const [displayName, setDisplayName] = useState(user?.fullName || '');
  const [avatarUrl, setAvatarUrl] = useState('/admin-avatar.jpg');

  useEffect(() => {
    if (user?.fullName) setDisplayName(user.fullName);
  }, [user?.fullName]);

  useEffect(() => {
    const onProfileUpdated = (e: Event) => {
      const detail = (e as CustomEvent<{ fullName?: string; avatarUrl?: string }>).detail;
      if (detail?.fullName) setDisplayName(detail.fullName);
      if (detail?.avatarUrl) setAvatarUrl(detail.avatarUrl);
    };
    window.addEventListener('road_safety_profile_updated', onProfileUpdated);
    return () => window.removeEventListener('road_safety_profile_updated', onProfileUpdated);
  }, []);

  const toggleTheme = () => {
    const next = !dark;
    setDark(next);
    document.documentElement.classList.toggle('dark', next);
    localStorage.setItem('road_safety_theme', next ? 'dark' : 'light');
  };

  return (
    <header className="h-[80px] bg-white border-b border-[#e7eaf0] px-4 md:px-8 flex items-center justify-between gap-3 shrink-0">
      <div className="flex items-center gap-3 flex-1 min-w-0">
        {onOpenMenu && (
          <button
            type="button"
            onClick={onOpenMenu}
            className="md:hidden w-10 h-10 rounded-[10px] bg-[#f7f8fa] flex items-center justify-center shrink-0 cursor-pointer"
            aria-label="Open menu"
          >
            <Menu className="w-5 h-5 text-[#171c25]" />
          </button>
        )}
        {/* Global Search */}
        <div className="relative w-[400px] max-w-full">
        <Search className="w-4 h-4 text-[#667085] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder={lang === 'ar' ? 'ابحث عن المخاطر أو المستخدمين أو المنشورات…' : 'Search hazards, users, or posts…'}
          className="w-full h-[40px] bg-[#f7f8fa] border border-transparent focus:border-[#e7eaf0] focus:bg-white rounded-[8px] pl-10 pr-14 text-[13px] text-[#171c25] placeholder-[#667085] outline-none transition-colors"
        />
        <kbd className="hidden sm:inline-block absolute right-3 top-1/2 -translate-y-1/2 text-[11px] font-medium text-[#667085] bg-white border border-[#e7eaf0] rounded px-1.5 py-0.5">
          ⌘ K
        </kbd>
      </div>
      </div>

      {/* Right Actions */}
      <div className="flex items-center gap-5">
        <button
          type="button"
          onClick={toggleTheme}
          className="w-10 h-10 rounded-[10px] bg-[#f7f8fa] hover:bg-[#eff2f6] flex items-center justify-center transition-colors cursor-pointer"
          title={dark ? 'Light Mode' : 'Dark Mode'}
        >
          {dark ? <Sun className="w-[18px] h-[18px] text-[#171c25]" /> : <Moon className="w-[18px] h-[18px] text-[#171c25]" />}
        </button>
        <button
          onClick={() => onNavigate('notifications')}
          className="relative w-10 h-10 rounded-[10px] bg-[#f7f8fa] hover:bg-[#eff2f6] flex items-center justify-center transition-colors cursor-pointer"
          title="Notifications"
        >
          <Bell className="w-[18px] h-[18px] text-[#171c25]" />
          {unreadCount > 0 && (
            <span className="absolute top-2 right-2.5 w-2 h-2 rounded-full bg-[#b13d31] ring-2 ring-white" />
          )}
        </button>

        <div className="flex items-center gap-3 pl-2 border-l border-[#e7eaf0]">
          <img
            src={avatarUrl}
            alt={displayName || 'Tamer Abdel Latif'}
            className="w-9 h-9 rounded-full object-cover border border-[#e7eaf0]"
          />
          <div className="leading-tight">
            <div className="text-[13px] font-semibold text-[#171c25]">
              {displayName || 'Tamer Abdel Latif'}
            </div>
          </div>
          {onLogout && (
            <button
              type="button"
              onClick={onLogout}
              title={lang === 'ar' ? 'تسجيل الخروج' : 'Logout'}
              className="ml-1 w-9 h-9 rounded-[8px] bg-[#f7f8fa] hover:bg-[#fdedea] text-[#b13d31] flex items-center justify-center transition-colors cursor-pointer"
            >
              <LogOut className="w-4 h-4" />
            </button>
          )}
        </div>
      </div>
    </header>
  );
}
