import { useEffect, useState } from 'react';
import { Badge } from '../components/Badge';
import { api } from '../api/client';
import { useLang, tr } from '../i18n';

type FilterTab = 'all' | 'unread' | 'system' | 'disputed' | 'reported' | 'verification';

interface NotificationItem {
  id: string;
  title: string;
  description: string;
  time: string;
  badge: string;
  badgeVariant: 'warning' | 'neutral' | 'danger' | 'success';
  category: Exclude<FilterTab, 'all' | 'unread'>;
  unread: boolean;
  detail: {
    statusBadge: string;
    heading: string;
    location: string;
    actor: string;
    timestamp: string;
    quote: string;
    context: { label: string; value: string }[];
    ctaLabel: string;
  };
}

const initialNotifications: NotificationItem[] = [
  {
    id: '1',
    title: 'Disputed hazard needs review',
    description: 'Mariam Adel says hazard HZ-2839 has been repaired.',
    time: '8 min ago',
    badge: 'Hazard dispute',
    badgeVariant: 'warning',
    category: 'disputed',
    unread: true,
    detail: {
      statusBadge: 'Needs review',
      heading: 'Hazard disputed',
      location: 'HZ-2839 · Airport Road, Aswan',
      actor: 'Mariam Adel',
      timestamp: 'Today at 08:14',
      quote: '"Road repaired; hazard is no longer present."',
      context: [
        { label: 'Original decision', value: 'Auto approved' },
        { label: 'AI confidence', value: '88.2%' },
        { label: 'Severity', value: 'High' },
        { label: 'Resolution', value: 'Evidence required' },
      ],
      ctaLabel: 'Open hazard review',
    },
  },
  {
    id: '2',
    title: 'New verification request',
    description: 'Nour Ahmed submitted a verification application.',
    time: '14 min ago',
    badge: 'Verification',
    badgeVariant: 'neutral',
    category: 'verification',
    unread: true,
    detail: {
      statusBadge: 'Pending',
      heading: 'Verification request',
      location: 'VR-1042 · Aswan University',
      actor: 'Nour Ahmed',
      timestamp: 'Today at 08:08',
      quote: '"Submitted national ID and vehicle registration for trusted reporter status."',
      context: [
        { label: 'Account age', value: '6 months' },
        { label: 'Prior reports', value: '14 approved' },
        { label: 'Trust score', value: '92%' },
        { label: 'Documents', value: '2 attached' },
      ],
      ctaLabel: 'Open verification review',
    },
  },
  {
    id: '3',
    title: 'Community post reported',
    description: 'PS-1048 received 3 reports for unsafe advice.',
    time: '21 min ago',
    badge: 'Reported post',
    badgeVariant: 'danger',
    category: 'reported',
    unread: true,
    detail: {
      statusBadge: 'Flagged',
      heading: 'Reported community post',
      location: 'PS-1048 · Corniche El Nile',
      actor: 'Community Moderation',
      timestamp: 'Today at 08:01',
      quote: '"3 users flagged this post for recommending an unverified detour."',
      context: [
        { label: 'Reports count', value: '3' },
        { label: 'Reason', value: 'Unsafe advice' },
        { label: 'Post status', value: 'Under review' },
        { label: 'Author', value: 'Karim Mansour' },
      ],
      ctaLabel: 'Open post review',
    },
  },
  {
    id: '4',
    title: 'Low-confidence detection flagged',
    description: 'DT-8919 · Road damage · AI confidence 61.4%.',
    time: '31 min ago',
    badge: 'AI exception',
    badgeVariant: 'warning',
    category: 'system',
    unread: false,
    detail: {
      statusBadge: 'Needs review',
      heading: 'AI detection exception',
      location: 'DT-8919 · Sadat Road, Aswan',
      actor: 'AI Detection Pipeline',
      timestamp: 'Today at 07:51',
      quote: '"Confidence 61.4% is below auto-approval threshold (90%)."',
      context: [
        { label: 'Model', value: 'RoadDamage-v2.4' },
        { label: 'AI confidence', value: '61.4%' },
        { label: 'Severity', value: 'Medium' },
        { label: 'Status', value: 'Pending community vote' },
      ],
      ctaLabel: 'Open AI monitoring',
    },
  },
  {
    id: '5',
    title: 'Automatic resolution completed',
    description: 'HZ-2784 resolved after repeated clear-road evidence.',
    time: '48 min ago',
    badge: 'Auto resolved',
    badgeVariant: 'success',
    category: 'system',
    unread: false,
    detail: {
      statusBadge: 'Resolved',
      heading: 'Hazard auto-resolved',
      location: 'HZ-2784 · Al-Aqad Street',
      actor: 'Automation Engine',
      timestamp: 'Today at 07:34',
      quote: '"5 consecutive clear-road detections confirmed hazard removal."',
      context: [
        { label: 'Original decision', value: 'Auto approved' },
        { label: 'Clear passes', value: '5 / 5' },
        { label: 'Severity', value: 'Low' },
        { label: 'Resolution', value: 'Closed automatically' },
      ],
      ctaLabel: 'View hazard log',
    },
  },
  {
    id: '6',
    title: 'Scheduled pipeline check complete',
    description: 'Detection and duplicate matching services are healthy.',
    time: '1 hour ago',
    badge: 'System alert',
    badgeVariant: 'success',
    category: 'system',
    unread: false,
    detail: {
      statusBadge: 'Healthy',
      heading: 'Pipeline health check',
      location: 'All regions · Edge & Cloud',
      actor: 'System Monitor',
      timestamp: 'Today at 07:22',
      quote: '"All detection workers and 30m duplicate-merge services passed."',
      context: [
        { label: 'Uptime', value: '99.98%' },
        { label: 'Avg latency', value: '142 ms' },
        { label: 'Active workers', value: '12 / 12' },
        { label: 'Queue depth', value: '0 pending' },
      ],
      ctaLabel: 'Open system status',
    },
  },
];

export function NotificationsPage() {
  const isAr = useLang() === 'ar';
  const [items, setItems] = useState<NotificationItem[]>([]);
  const [filter, setFilter] = useState<FilterTab>('all');
  const [selectedId, setSelectedId] = useState<string>('');

  useEffect(() => {
    api
      .getNotifications()
      .then((res) => {
        const list = Array.isArray(res) ? res : res?.notifications || res?.data || [];
        const mapped: NotificationItem[] = list.map((n: any, idx: number) => ({
          id: n._id || String(idx + 1),
          title: n.title || n.type || 'Notification',
          description: n.message || n.body || '',
          time: n.createdAt ? new Date(n.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '',
          badge: n.type || 'System alert',
          badgeVariant: 'neutral',
          category: 'system',
          unread: !n.read,
          detail: {
            statusBadge: n.read ? 'Read' : 'Unread',
            heading: n.title || 'Notification',
            location: 'Aswan, Egypt',
            actor: 'System',
            timestamp: n.createdAt ? new Date(n.createdAt).toLocaleString() : '',
            quote: n.message || n.body || '',
            context: [],
            ctaLabel: 'Open hazard review',
          },
        }));
        setItems(mapped);
        setSelectedId(mapped[0]?.id || '');
      })
      .catch(() => {
        setItems(initialNotifications);
        setSelectedId(initialNotifications[0]?.id || '');
      });
  }, []);

  const filtered = items.filter((item) => {
    if (filter === 'all') return true;
    if (filter === 'unread') return item.unread;
    return item.category === filter;
  });

  const selected = items.find((i) => i.id === selectedId) || filtered[0] || items[0];

  const handleMarkAllRead = () => {
    setItems((prev) => prev.map((i) => ({ ...i, unread: false })));
    api.markAllNotificationsRead().catch(() => {});
  };

  const unreadCount = items.filter((i) => i.unread).length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-[28px] font-bold text-[#171c25] tracking-tight leading-[1.3]">
            {isAr ? 'الإشعارات' : 'Notifications'}
          </h1>
          <p className="text-[13px] text-[#667085] mt-1">
            {isAr ? 'متابعة حالة النظام والحالات التي تتطلب انتباهك.' : 'Stay on top of system health and cases that need your attention.'}
          </p>
        </div>
        <button
          type="button"
          onClick={handleMarkAllRead}
          className="h-[40px] px-4 bg-white border border-[#e7eaf0] hover:bg-[#f7f8fa] rounded-[8px] text-[13px] font-semibold text-[#171c25] cursor-pointer self-start sm:self-auto"
        >
          {isAr ? 'تحديد الكل كمقروء' : 'Mark all as read'}
        </button>
      </div>

      {/* Filter Tabs */}
      <div className="flex flex-wrap items-center gap-2.5">
        {(
          [
            { id: 'all', label: isAr ? 'كل النشاط' : 'All activity' },
            { id: 'unread', label: isAr ? `غير مقروء ${unreadCount}` : `Unread ${unreadCount}` },
            { id: 'system', label: isAr ? 'النظام' : 'System' },
            { id: 'disputed', label: isAr ? 'مخاطر متنازع عليها' : 'Disputed hazards' },
            { id: 'reported', label: isAr ? 'منشورات مبلغ عنها' : 'Reported posts' },
            { id: 'verification', label: isAr ? 'التحقق' : 'Verification' },
          ] as const
        ).map((tab) => {
          const isActive = filter === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setFilter(tab.id)}
              className={`h-[34px] px-4 rounded-[8px] text-[12px] border transition-colors cursor-pointer ${
                isActive
                  ? 'bg-[#fff0b3] border-[#fbc002] font-semibold text-[#171c25]'
                  : 'bg-white border-[#e7eaf0] font-medium text-[#667085] hover:bg-[#f7f8fa]'
              }`}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {/* Main 2-column layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Notification List */}
        <div className="lg:col-span-7 bg-white border border-[#e7eaf0] rounded-[12px] overflow-hidden">
          <div className="px-5 pt-4 pb-2 text-[10px] font-semibold uppercase tracking-wider text-[#667085]">
            {isAr ? 'اليوم · 08 يونيو 2025' : 'TODAY · 08 JUN 2025'}
          </div>

          <div className="divide-y divide-[#e7eaf0]">
            {filtered.length === 0 ? (
              <div className="px-5 py-8 text-center text-[13px] text-[#667085]">
                {isAr ? 'لا توجد إشعارات حالياً' : 'No notifications yet'}
              </div>
            ) : (
              filtered.map((item) => {
                const isSelected = selected?.id === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setSelectedId(item.id);
                      setItems((prev) =>
                        prev.map((i) => (i.id === item.id ? { ...i, unread: false } : i))
                      );
                    }}
                    className={`w-full text-left px-5 py-4 flex items-start justify-between gap-4 transition-colors cursor-pointer ${
                      isSelected ? 'bg-[#fff9e6]' : 'hover:bg-[#f7f8fa]'
                    }`}
                  >
                    <div className="min-w-0">
                      <div className="text-[13px] font-semibold text-[#171c25]">{tr(item.title, isAr)}</div>
                      <div className="text-[12px] text-[#667085] mt-0.5">{tr(item.description, isAr)}</div>
                      <div className="text-[11px] text-[#94a3b8] mt-1.5">{item.time}</div>
                    </div>
                    <Badge variant={item.badgeVariant}>{tr(item.badge, isAr)}</Badge>
                  </button>
                );
              })
            )}
          </div>
        </div>

        {/* Right: Detail Panel */}
        {selected && (
          <div className="lg:col-span-5 bg-white border border-[#e7eaf0] rounded-[12px] p-5 space-y-5">
            <div>
              <Badge variant={selected.badgeVariant}>{tr(selected.detail.statusBadge, isAr)}</Badge>
              <h2 className="text-[20px] font-bold text-[#171c25] mt-3">
                {tr(selected.detail.heading, isAr)}
              </h2>
              <p className="text-[12px] text-[#667085] mt-0.5">{selected.detail.location}</p>
            </div>

            <div>
              <div className="text-[13px] font-semibold text-[#171c25]">{selected.detail.actor}</div>
              <div className="text-[11px] text-[#667085] mt-0.5">{selected.detail.timestamp}</div>
            </div>

            <div className="bg-[#f7f8fa] border border-[#e7eaf0] rounded-[8px] p-4 text-[13px] text-[#171c25]">
              {selected.detail.quote}
            </div>

            <div className="space-y-3 pt-1">
              <div className="text-[10px] font-semibold uppercase tracking-wider text-[#667085]">
                {isAr ? 'سياق الخطر' : 'HAZARD CONTEXT'}
              </div>
              <div className="space-y-2.5 text-[12px]">
                {selected.detail.context.map((row) => (
                  <div key={row.label} className="flex items-center justify-between">
                    <span className="text-[#667085]">{tr(row.label, isAr)}</span>
                    <span className="font-semibold text-[#171c25]">{tr(row.value, isAr)}</span>
                  </div>
                ))}
              </div>
            </div>

            <div>
              <button
                type="button"
                className="w-full h-[40px] bg-[#fbc002] hover:bg-[#e5af02] rounded-[8px] text-[13px] font-semibold text-[#171c25] transition-colors cursor-pointer"
              >
                {tr(selected.detail.ctaLabel, isAr)}
              </button>
              <p className="text-[10px] text-[#667085] mt-2">
                {isAr ? 'يتم تسجيل القرارات الإدارية في سجل المراجعة.' : 'Administrative decisions are audit logged.'}
              </p>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
