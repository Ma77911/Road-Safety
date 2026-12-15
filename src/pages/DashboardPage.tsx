import { useEffect, useState } from 'react';
import { Download, TrendingUp, TrendingDown } from 'lucide-react';
import { Badge } from '../components/Badge';
import type { PageId } from '../types';
import { useLang } from '../i18n';
import { api } from '../api/client';

interface DashboardPageProps {
  onNavigate: (page: PageId) => void;
}

function buildLast7DaysEmpty(isAr: boolean) {
  const fmt = new Intl.DateTimeFormat(isAr ? 'ar-EG' : 'en-US', { weekday: 'short' });
  const days: { date: string; day: string; value: number }[] = [];
  for (let i = 6; i >= 0; i -= 1) {
    const d = new Date(Date.now() - i * 24 * 60 * 60 * 1000);
    const key = new Intl.DateTimeFormat('en-CA', { year: 'numeric', month: '2-digit', day: '2-digit' }).format(d);
    days.push({ date: key, day: fmt.format(d), value: 0 });
  }
  return days;
}

const recentHazards = [
  { id: 'HZ-4921', type: 'Pothole', location: 'King Fahd Rd, Exit 14', severity: 'High', status: 'Pending', confidence: '96.4%' },
  { id: 'HZ-4920', type: 'Speed Bump', location: 'Al Olaya St, Block 3', severity: 'Medium', status: 'Verified', confidence: '91.8%' },
  { id: 'HZ-4919', type: 'Road Damage', location: 'Ring Rd East, KM 22', severity: 'Critical', status: 'Escalated', confidence: '98.1%' },
  { id: 'HZ-4918', type: 'Pothole', location: 'Tahlia St, Intersection 5', severity: 'Low', status: 'Resolved', confidence: '88.5%' },
];

export function DashboardPage({ onNavigate }: DashboardPageProps) {
  const isAr = useLang() === 'ar';
  const [liveKpis, setLiveKpis] = useState([
    { label: isAr ? 'إجمالي المستخدمين' : 'Total users', value: '0', delta: '—', positive: true },
    { label: isAr ? 'المستخدمون الموثقون' : 'Verified users', value: '0', delta: '—', positive: true },
    { label: isAr ? 'المخاطر النشطة' : 'Active hazards', value: '0', delta: '—', positive: true },
    { label: isAr ? 'بلاغات قيد المراجعة' : 'Pending reviews', value: '0', delta: '—', positive: true },
    { label: isAr ? 'منشورات المجتمع' : 'Community posts', value: '0', delta: '—', positive: true },
  ]);
  const [activeCount, setActiveCount] = useState(0);
  const [potholePct, setPotholePct] = useState(0);
  const [otherPct, setOtherPct] = useState(0);
  const [liveHazards, setLiveHazards] = useState<typeof recentHazards>([]);
  const [trendData, setTrendData] = useState(() => buildLast7DaysEmpty(isAr));

  useEffect(() => {
    Promise.all([api.getAdminStats(), api.getAdminHazards()])
      .then(([res, hazRes]) => {
        if (res?.kpis) {
          const k = res.kpis;
          setLiveKpis([
            { label: isAr ? 'إجمالي المستخدمين' : 'Total users', value: String(k.totalUsers ?? 0), delta: 'Live', positive: true },
            { label: isAr ? 'المستخدمون الموثقون' : 'Verified users', value: String(k.verifiedUsers ?? 0), delta: 'Live', positive: true },
            { label: isAr ? 'المخاطر النشطة' : 'Active hazards', value: String(k.activeHazards ?? 0), delta: `${k.resolvedHazards ?? 0} resolved`, positive: true },
            { label: isAr ? 'بلاغات قيد المراجعة' : 'Pending reviews', value: String(k.pendingReports ?? 0), delta: `${k.pendingResolutionRequests ?? 0} res.`, positive: true },
            { label: isAr ? 'منشورات المجتمع' : 'Community posts', value: String(k.totalPosts ?? 0), delta: 'Live', positive: true },
          ]);
          setActiveCount(k.activeHazards ?? 0);

          const byType = res.charts?.hazardsByType || [];
          const totalTypes = byType.reduce((s: number, t: any) => s + (t.count || 0), 0);
          const potholes = byType.find((t: any) => String(t._id).toLowerCase().includes('pothole'))?.count || 0;
          if (totalTypes > 0) {
            const pPct = Math.round((potholes / totalTypes) * 100);
            setPotholePct(pPct);
            setOtherPct(100 - pPct);
          } else {
            setPotholePct(0);
            setOtherPct(0);
          }
          const daily = res.charts?.dailyReports;
          if (Array.isArray(daily) && daily.length > 0) {
            const weekdayFmt = new Intl.DateTimeFormat(isAr ? 'ar-EG' : 'en-US', { weekday: 'short' });
            setTrendData(
              daily.map((item: { date: string; count: number }) => {
                const [y, m, d] = String(item.date).split('-').map(Number);
                const dt = new Date(y, (m || 1) - 1, d || 1, 12, 0, 0);
                return {
                  date: item.date,
                  day: Number.isNaN(dt.getTime()) ? item.date : weekdayFmt.format(dt),
                  value: Number(item.count) || 0,
                };
              })
            );
          } else {
            setTrendData(buildLast7DaysEmpty(isAr));
          }
        }

        const list = Array.isArray(hazRes) ? hazRes : hazRes?.hazards || [];
        setLiveHazards(
          list.slice(0, 5).map((h: any, idx: number) => ({
            id: h._id ? `HZ-${h._id.slice(-4).toUpperCase()}` : `HZ-${idx + 1}`,
            type: h.type || 'Pothole',
            location: h.address || 'Aswan, Egypt',
            severity: h.severity || 'Medium',
            status: h.status || 'active',
            confidence: h.confidence ? `${Math.round(h.confidence * 100)}%` : '—',
          }))
        );
      })
      .catch(() => {});
  }, [isAr]);

  const maxVal = Math.max(5, ...trendData.map((d) => d.value));
  const points = trendData
    .map((d, i) => {
      const x = 40 + i * 95;
      const y = 170 - (d.value / maxVal) * 140;
      return `${x},${y}`;
    })
    .join(' ');

  const areaPoints = `40,170 ${points} ${40 + (trendData.length - 1) * 95},170`;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-[22px] font-bold text-[#171c25] tracking-tight">
            {isAr ? 'نظرة عامة على المنصة' : 'Platform Overview'}
          </h1>
          <p className="text-[13px] text-[#667085] mt-0.5">
            {isAr ? 'متابعة المخاطر المرورية ونشاط المراجعة ومؤشرات النظام لحظياً' : 'Real-time road hazard telemetry, moderation activity, and system metrics'}
          </p>
        </div>
        <button
          onClick={() => alert('Exporting platform report CSV...')}
          className="h-[40px] px-4 bg-white border border-[#e7eaf0] hover:bg-[#f7f8fa] rounded-[8px] text-[13px] font-semibold text-[#171c25] inline-flex items-center gap-2 transition-colors cursor-pointer"
        >
          <Download className="w-4 h-4 text-[#536174]" />
          Export report
        </button>
      </div>

      {/* KPI Row */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
        {liveKpis.map((kpi) => (
          <div
            key={kpi.label}
            className="bg-white border border-[#e7eaf0] rounded-[12px] p-5 flex flex-col justify-between"
          >
            <span className="text-[12px] font-medium text-[#667085]">{kpi.label}</span>
            <div className="mt-2 flex items-baseline justify-between">
              <span className="text-[24px] font-bold text-[#171c25] tracking-tight">{kpi.value}</span>
              <span
                className={`inline-flex items-center gap-1 text-[11px] font-semibold px-2 py-0.5 rounded-full ${
                  kpi.positive ? 'bg-[#eaf7ef] text-[#217a4d]' : 'bg-[#fdedea] text-[#b13d31]'
                }`}
              >
                {kpi.positive ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />}
                {kpi.delta}
              </span>
            </div>
          </div>
        ))}
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
        {/* Hazard Detection Trend */}
        <div className="lg:col-span-2 bg-white border border-[#e7eaf0] rounded-[12px] p-5">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-[15px] font-semibold text-[#171c25]">
                {isAr ? 'اتجاه البلاغات اليومية' : 'Daily Reports Trend'}
              </h2>
              <p className="text-[12px] text-[#667085]">
                {isAr ? 'عدد بلاغات المخاطر المسجلة خلال آخر 7 أيام' : 'Number of hazard reports recorded over the last 7 days'}
              </p>
            </div>
            <Badge variant="success">Live</Badge>
          </div>
          <div className="w-full overflow-x-auto">
            <svg viewBox="0 0 650 200" className="w-full h-[200px]">
              <defs>
                <linearGradient id="trendGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor="#fbc002" stopOpacity="0.35" />
                  <stop offset="100%" stopColor="#fbc002" stopOpacity="0.0" />
                </linearGradient>
              </defs>
              {[40, 82, 124, 166].map((y) => (
                <line key={y} x1="30" y1={y} x2="620" y2={y} stroke="#eff2f6" strokeWidth="1" />
              ))}
              <polygon points={areaPoints} fill="url(#trendGrad)" />
              <polyline
                fill="none"
                stroke="#fbc002"
                strokeWidth="3"
                strokeLinecap="round"
                strokeLinejoin="round"
                points={points}
              />
              {trendData.map((d, i) => {
                const x = 40 + i * 95;
                const y = 170 - (d.value / maxVal) * 140;
                return (
                  <g key={d.date || d.day}>
                    <circle cx={x} cy={y} r="4.5" fill="#171c25" stroke="#fbc002" strokeWidth="2" />
                    <text x={x} y={Math.max(14, y - 10)} textAnchor="middle" className="fill-[#171c25] text-[11px] font-semibold">
                      {d.value}
                    </text>
                    <text x={x} y="192" textAnchor="middle" className="fill-[#667085] text-[11px]">
                      {d.day}
                    </text>
                  </g>
                );
              })}
            </svg>
          </div>
        </div>

        {/* Hazard Type Distribution */}
        <div className="bg-white border border-[#e7eaf0] rounded-[12px] p-5 flex flex-col justify-between">
          <div>
            <h2 className="text-[15px] font-semibold text-[#171c25]">
              {isAr ? 'توزيع أنواع المخاطر' : 'Hazard type distribution'}
            </h2>
            <p className="text-[12px] text-[#667085]">
              {isAr ? 'نسبة الاكتشافات النشطة' : 'Share of active detections'}
            </p>
          </div>
          <div className="flex items-center justify-center my-4">
            <svg viewBox="0 0 160 160" className="w-[150px] h-[150px]">
              <circle
                cx="80"
                cy="80"
                r="56"
                fill="none"
                stroke={activeCount === 0 ? '#cbd5e1' : '#171c25'}
                strokeWidth="22"
              />
              <circle
                cx="80"
                cy="80"
                r="56"
                fill="none"
                stroke="#fbc002"
                strokeWidth="22"
                strokeDasharray={`${(potholePct / 100) * 352} 352`}
                strokeDashoffset="0"
                transform="rotate(-90 80 80)"
              />
              <text x="80" y="76" textAnchor="middle" className="fill-[#171c25] text-[20px] font-bold">
                {activeCount}
              </text>
              <text x="80" y="94" textAnchor="middle" className="fill-[#667085] text-[10px]">
                {isAr ? 'نشط' : 'Active'}
              </text>
            </svg>
          </div>
          <div className="space-y-2">
            <div className="flex items-center justify-between text-[12px]">
              <span className="flex items-center gap-2 text-[#171c25] font-medium">
                <span className="w-2.5 h-2.5 rounded-full bg-[#fbc002]" />
                {isAr ? 'الحفر' : 'Potholes'}
              </span>
              <span className="font-semibold text-[#171c25]">{potholePct}%</span>
            </div>
            <div className="flex items-center justify-between text-[12px]">
              <span className="flex items-center gap-2 text-[#171c25] font-medium">
                <span className="w-2.5 h-2.5 rounded-full bg-[#171c25]" />
                {isAr ? 'المطبات وتلف الطرق' : 'Speed Bumps & Road Damage'}
              </span>
              <span className="font-semibold text-[#171c25]">{otherPct}%</span>
            </div>
          </div>
        </div>
      </div>

      {/* Recent Hazards Table */}
      <div className="bg-white border border-[#e7eaf0] rounded-[12px] overflow-hidden">
        <div className="px-5 py-4 border-b border-[#e7eaf0] flex items-center justify-between">
          <div>
            <h2 className="text-[15px] font-semibold text-[#171c25]">
              {isAr ? 'أحدث اكتشافات المخاطر' : 'Recent hazard detections'}
            </h2>
            <p className="text-[12px] text-[#667085]">
              {isAr ? 'أحدث البلاغات الواردة من الكاميرات والمجتمع' : 'Latest incoming reports from edge cameras and community'}
            </p>
          </div>
          <button
            onClick={() => onNavigate('hazards')}
            className="text-[13px] font-semibold text-[#171c25] hover:text-[#8a6000] transition-colors cursor-pointer"
          >
            {isAr ? 'عرض الكل ←' : 'View all →'}
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-[#f7f8fa] border-b border-[#e7eaf0] text-[11px] font-semibold text-[#667085] uppercase tracking-wider">
                <th className="py-3 px-5">{isAr ? 'المعرف' : 'ID'}</th>
                <th className="py-3 px-5">{isAr ? 'النوع' : 'Type'}</th>
                <th className="py-3 px-5">{isAr ? 'الموقع' : 'Location'}</th>
                <th className="py-3 px-5">{isAr ? 'الخطورة' : 'Severity'}</th>
                <th className="py-3 px-5">{isAr ? 'الحالة' : 'Status'}</th>
                <th className="py-3 px-5">{isAr ? 'ثقة الذكاء الاصطناعي' : 'AI Confidence'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#e7eaf0] text-[13px]">
              {liveHazards.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-6 text-center text-[#667085]">
                    {isAr ? 'لا توجد مخاطر مسجلة حالياً' : 'No hazards recorded yet'}
                  </td>
                </tr>
              ) : (
                liveHazards.map((h) => (
                <tr key={h.id} className="hover:bg-[#f7f8fa] transition-colors">
                  <td className="py-3.5 px-5 font-semibold text-[#171c25]">{h.id}</td>
                  <td className="py-3.5 px-5 text-[#171c25]">{h.type}</td>
                  <td className="py-3.5 px-5 text-[#536174]">{h.location}</td>
                  <td className="py-3.5 px-5">
                    <Badge
                      variant={
                        h.severity === 'Critical' || h.severity === 'High'
                          ? 'danger'
                          : h.severity === 'Medium'
                          ? 'warning'
                          : 'neutral'
                      }
                    >
                      {h.severity}
                    </Badge>
                  </td>
                  <td className="py-3.5 px-5">
                    <Badge
                      variant={
                        h.status === 'Verified' || h.status === 'Resolved'
                          ? 'success'
                          : h.status === 'Pending'
                          ? 'warning'
                          : 'danger'
                      }
                    >
                      {h.status}
                    </Badge>
                  </td>
                  <td className="py-3.5 px-5 font-medium text-[#171c25]">{h.confidence}</td>
                </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>
    </div>
  );
}
