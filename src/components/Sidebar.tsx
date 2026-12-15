
import {
  LayoutDashboard,
  AlertTriangle,
  MapPin,
  Users,
  MessageSquare,
  ShieldCheck,
  Cpu,
  Bell,
  Settings,
} from 'lucide-react';
import type { PageId } from '../types';
import { translations, useLang } from '../i18n';

interface SidebarProps {
  activePage: PageId;
  onNavigate: (page: PageId) => void;
  mobileOpen?: boolean;
  onCloseMobile?: () => void;
}

const navItems: { id: PageId; label: string; icon: React.ComponentType<{ className?: string }> }[] = [
  { id: 'dashboard', label: 'Dashboard', icon: LayoutDashboard },
  { id: 'hazards', label: 'Hazard Management', icon: AlertTriangle },
  { id: 'map', label: 'Hazard Map', icon: MapPin },
  { id: 'users', label: 'User Management', icon: Users },
  { id: 'community', label: 'Community Management', icon: MessageSquare },
  { id: 'verification', label: 'Verification Requests', icon: ShieldCheck },
  { id: 'ai-monitoring', label: 'AI Monitoring', icon: Cpu },
  { id: 'notifications', label: 'Notifications', icon: Bell },
  { id: 'settings', label: 'Settings', icon: Settings },
];

export function Sidebar({ activePage, onNavigate, mobileOpen = false, onCloseMobile }: SidebarProps) {
  const lang = useLang();
  const navT = translations[lang].nav;

  return (
    <>
      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 bg-black/40 md:hidden"
          onClick={onCloseMobile}
        />
      )}
      <aside
        className={`fixed md:static inset-y-0 start-0 z-50 w-[240px] shrink-0 bg-white border-r border-[#e7eaf0] flex flex-col justify-between min-h-screen select-none transition-transform duration-200 ${
          mobileOpen ? 'translate-x-0' : '-translate-x-full md:translate-x-0 rtl:translate-x-full rtl:md:translate-x-0'
        }`}
      >
      <div>
        {/* Brand */}
        <div className="px-5 pt-6 pb-8 flex items-center gap-3">
          <img
            src="/road-safety-logo.png"
            alt="RoadSafety"
            className="w-[34px] h-[34px] rounded-lg object-cover"
          />
          <div>
            <div className="text-[15px] font-bold text-[#171c25] leading-tight">RoadSafety</div>
            <div className="text-[11px] font-medium text-[#667085]">{navT.adminConsole}</div>
          </div>
        </div>

        {/* Navigation */}
        <nav className="px-4 space-y-1.5">
          {navItems.map((item) => {
            const Icon = item.icon;
            const isActive = activePage === item.id;
            return (
              <button
                key={item.id}
                onClick={() => {
                  onNavigate(item.id);
                  onCloseMobile?.();
                }}
                className={`w-full flex items-center gap-3 px-3.5 h-[44px] rounded-[10px] text-[13px] font-medium transition-colors cursor-pointer ${isActive
                    ? 'bg-[#fbc002] text-[#171c25] font-semibold'
                    : 'text-[#536174] hover:bg-[#f7f8fa] hover:text-[#171c25]'
                  }`}
              >
                <Icon className={`w-[18px] h-[18px] shrink-0 ${isActive ? 'text-[#171c25]' : 'text-[#667085]'}`} />
                <span className="truncate">{navT[item.id]}</span>
              </button>
            );
          })}
        </nav>
      </div>
    </aside>
    </>
  );
}
