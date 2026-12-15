import { useEffect, useState } from 'react';
import { useLang } from '../i18n';
import { api } from '../api/client';

interface DetectionRow {
  id: string;
  type: string;
  location: string;
  confidence: string;
  outcome: string;
  review: string;
  reviewTone: string;
}

export function AiMonitoringPage() {
  const isAr = useLang() === 'ar';
  const [range, setRange] = useState('Last 7 days');
  const [stats, setStats] = useState({
    detections: 0,
    avgConfidence: 0,
    autoApprovalRate: 0,
    flagged: 0,
  });
  const [confidenceBands, setConfidenceBands] = useState([
    { label: '<60%', count: 0, heightPct: 2, highlight: false },
    { label: '60-79%', count: 0, heightPct: 2, highlight: false },
    { label: '80-89%', count: 0, heightPct: 2, highlight: false },
    { label: '90-100%', count: 0, heightPct: 2, highlight: true },
  ]);
  const [hazardTypes, setHazardTypes] = useState([
    { label: isAr ? 'حفر' : 'Potholes', count: 0, pct: 0, color: 'bg-[#fbc002]' },
    { label: isAr ? 'مطبات صناعية' : 'Speed bumps', count: 0, pct: 0, color: 'bg-[#171c25]' },
    { label: isAr ? 'تلف طريق' : 'Road damage', count: 0, pct: 0, color: 'bg-[#94a3b8]' },
  ]);
  const [history, setHistory] = useState<DetectionRow[]>([]);

  useEffect(() => {
    Promise.all([api.getAdminStats(), api.getAdminDetections()])
      .then(([statsRes, detRes]) => {
        const detections = detRes?.detections || [];
        const total = detections.length || statsRes?.kpis?.totalDetections || 0;
        const flagged = detections.filter((d: any) => (d.confidence ?? 0) < 0.9).length;
        const avg =
          detections.length > 0
            ? (detections.reduce((s: number, d: any) => s + (d.confidence ?? 0), 0) / detections.length) * 100
            : (statsRes?.kpis?.avgConfidence ?? 0) * 100;
        const autoRate = total > 0 ? ((total - flagged) / total) * 100 : 0;

        setStats({
          detections: total,
          avgConfidence: Math.round(avg * 10) / 10,
          autoApprovalRate: Math.round(autoRate * 10) / 10,
          flagged,
        });

        const b1 = detections.filter((d: any) => (d.confidence ?? 0) < 0.6).length;
        const b2 = detections.filter((d: any) => (d.confidence ?? 0) >= 0.6 && d.confidence < 0.8).length;
        const b3 = detections.filter((d: any) => (d.confidence ?? 0) >= 0.8 && d.confidence < 0.9).length;
        const b4 = detections.filter((d: any) => (d.confidence ?? 0) >= 0.9).length;
        const maxB = Math.max(1, b1, b2, b3, b4);

        setConfidenceBands([
          { label: '<60%', count: b1, heightPct: Math.max(2, Math.round((b1 / maxB) * 90)), highlight: false },
          { label: '60-79%', count: b2, heightPct: Math.max(2, Math.round((b2 / maxB) * 90)), highlight: false },
          { label: '80-89%', count: b3, heightPct: Math.max(2, Math.round((b3 / maxB) * 90)), highlight: false },
          { label: '90-100%', count: b4, heightPct: Math.max(2, Math.round((b4 / maxB) * 90)), highlight: true },
        ]);

        const potholes = detections.filter((d: any) => String(d.hazardType || d.type).toLowerCase().includes('pothole')).length;
        const bumps = detections.filter((d: any) => String(d.hazardType || d.type).toLowerCase().includes('bump')).length;
        const damage = Math.max(0, total - potholes - bumps);
        const denom = Math.max(1, total);

        setHazardTypes([
          { label: isAr ? 'حفر' : 'Potholes', count: potholes, pct: total ? Math.round((potholes / denom) * 100) : 0, color: 'bg-[#fbc002]' },
          { label: isAr ? 'مطبات صناعية' : 'Speed bumps', count: bumps, pct: total ? Math.round((bumps / denom) * 100) : 0, color: 'bg-[#171c25]' },
          { label: isAr ? 'تلف طريق' : 'Road damage', count: damage, pct: total ? Math.round((damage / denom) * 100) : 0, color: 'bg-[#94a3b8]' },
        ]);

        setHistory(
          detections.map((d: any, i: number) => ({
            id: d._id ? `DT-${d._id.slice(-4).toUpperCase()}` : `DT-${i + 1}`,
            type: d.hazardType || d.type || 'Hazard',
            location: d.address || 'Aswan, Egypt',
            confidence: `${Math.round((d.confidence ?? 0) * 1000) / 10}%`,
            outcome: (d.confidence ?? 0) >= 0.9 ? (isAr ? 'معتمد تلقائياً' : 'Approved · New hazard') : (isAr ? 'معلّم حسب السياسة' : 'Flagged by policy'),
            review: (d.confidence ?? 0) >= 0.9 ? (isAr ? 'غير مطلوب' : 'Not required') : (isAr ? 'يحتاج مراجعة' : 'Needs review'),
            reviewTone: (d.confidence ?? 0) >= 0.9 ? 'text-[#667085]' : 'text-[#b13d31] font-medium',
          }))
        );
      })
      .catch(() => {});
  }, [isAr]);

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-[28px] font-bold text-[#171c25] tracking-tight leading-[1.3]">
            {isAr ? 'مراقبة الذكاء الاصطناعي' : 'AI Monitoring'}
          </h1>
          <p className="text-[13px] text-[#667085] mt-1">
            {isAr ? 'مراقبة أداء الاكتشاف والمعالجة التلقائية للمخاطر.' : 'Observe detection health and automatic hazard processing.'}
          </p>
        </div>
        <select
          value={range}
          onChange={(e) => setRange(e.target.value)}
          className="h-[38px] px-3.5 bg-white border border-[#e7eaf0] rounded-[8px] text-[13px] font-medium text-[#171c25] outline-none cursor-pointer self-start sm:self-auto"
        >
          <option value="Last 24 hours">{isAr ? 'آخر 24 ساعة' : 'Last 24 hours'}</option>
          <option value="Last 7 days">{isAr ? 'آخر 7 أيام' : 'Last 7 days'}</option>
          <option value="Last 30 days">{isAr ? 'آخر 30 يوماً' : 'Last 30 days'}</option>
        </select>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-[#e7eaf0] rounded-[12px] p-5">
          <div className="text-[12px] font-medium text-[#667085]">{isAr ? 'الاكتشافات' : 'Detections'}</div>
          <div className="text-[28px] font-bold text-[#171c25] mt-2 leading-none">{stats.detections}</div>
          <div className="text-[11px] text-[#667085] mt-2">{isAr ? 'بيانات حية من قاعدة البيانات' : 'Live from database'}</div>
        </div>
        <div className="bg-white border border-[#e7eaf0] rounded-[12px] p-5">
          <div className="text-[12px] font-medium text-[#667085]">{isAr ? 'متوسط ثقة الذكاء الاصطناعي' : 'Avg. AI confidence'}</div>
          <div className="text-[28px] font-bold text-[#171c25] mt-2 leading-none">{stats.avgConfidence}%</div>
          <div className="text-[11px] text-[#667085] mt-2">{isAr ? 'عبر جميع الاكتشافات' : 'Across all detections'}</div>
        </div>
        <div className="bg-white border border-[#e7eaf0] rounded-[12px] p-5">
          <div className="text-[12px] font-medium text-[#667085]">{isAr ? 'معدل الموافقة التلقائية' : 'Auto-approval rate'}</div>
          <div className="text-[28px] font-bold text-[#171c25] mt-2 leading-none">{stats.autoApprovalRate}%</div>
          <div className="text-[11px] text-[#667085] mt-2">{isAr ? 'قرارات تلقائية حسب السياسة' : 'Policy-based automatic decisions'}</div>
        </div>
        <div className="bg-white border border-[#e7eaf0] rounded-[12px] p-5">
          <div className="text-[12px] font-medium text-[#667085]">{isAr ? 'اكتشافات مبلغ عنها' : 'Flagged detections'}</div>
          <div className="text-[28px] font-bold text-[#171c25] mt-2 leading-none">{stats.flagged}</div>
          <div className="text-[11px] text-[#667085] mt-2">{isAr ? 'بانتظار مراجعة الاستثناء' : 'Awaiting exception review'}</div>
        </div>
      </div>

      {/* Charts Row */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
        <div className="lg:col-span-7 bg-white border border-[#e7eaf0] rounded-[12px] p-5">
          <h2 className="text-[15px] font-semibold text-[#171c25]">{isAr ? 'توزيع ثقة الذكاء الاصطناعي' : 'AI confidence distribution'}</h2>
          <p className="text-[12px] text-[#667085] mt-0.5">{isAr ? 'الاكتشافات حسب نطاق ثقة النموذج' : 'Detections by model confidence band'}</p>

          <div className="mt-6 flex items-end gap-4 h-[180px]">
            <div className="flex-1 grid grid-cols-4 gap-4 items-end h-full border-b border-[#e7eaf0] pb-1">
              {confidenceBands.map((band) => (
                <div key={band.label} className="flex flex-col items-center justify-end h-full">
                  <span className="text-[11px] font-semibold text-[#171c25] mb-1.5">
                    {band.count}
                  </span>
                  <div
                    style={{ height: `${band.heightPct}%` }}
                    className={`w-full max-w-[56px] rounded-t-[6px] ${
                      band.highlight ? 'bg-[#fbc002]' : 'bg-[#d9e0ea]'
                    }`}
                  />
                </div>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-4 gap-4 mt-2 text-center text-[11px] text-[#667085]">
            {confidenceBands.map((band) => (
              <span key={band.label}>{band.label}</span>
            ))}
          </div>
        </div>

        <div className="lg:col-span-5 bg-white border border-[#e7eaf0] rounded-[12px] p-5">
          <h2 className="text-[15px] font-semibold text-[#171c25]">{isAr ? 'أنواع المخاطر المكتشفة' : 'Detected hazard types'}</h2>
          <p className="text-[12px] text-[#667085] mt-0.5">
            {isAr ? `الإجمالي · ${stats.detections} اكتشاف` : `Total · ${stats.detections} detections`}
          </p>

          <div className="mt-6 space-y-5">
            {hazardTypes.map((item) => (
              <div key={item.label} className="space-y-2">
                <div className="flex items-center justify-between text-[12px]">
                  <span className="font-medium text-[#171c25]">{item.label}</span>
                  <span className="font-semibold text-[#171c25]">
                    {item.count} · {item.pct}%
                  </span>
                </div>
                <div className="w-full h-2 bg-[#eef1f6] rounded-full overflow-hidden">
                  <div
                    style={{ width: `${item.pct}%` }}
                    className={`h-full rounded-full ${item.color}`}
                  />
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* Detection history table */}
      <div className="bg-white border border-[#e7eaf0] rounded-[12px] p-5">
        <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
          <h2 className="text-[15px] font-semibold text-[#171c25]">{isAr ? 'سجل الاكتشافات' : 'Detection history'}</h2>
          <span className="text-[12px] font-medium text-[#217a4d]">
            Model RS-Vision v2.4 · Healthy
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#e7eaf0] text-[11px] font-medium text-[#667085]">
                <th className="pb-3 pr-4">{isAr ? 'الاكتشاف / الوقت' : 'Detection / Time'}</th>
                <th className="pb-3 pr-4">{isAr ? 'نوع الخطر' : 'Hazard type'}</th>
                <th className="pb-3 pr-4">{isAr ? 'الموقع' : 'Location'}</th>
                <th className="pb-3 pr-4">{isAr ? 'ثقة الذكاء الاصطناعي' : 'AI confidence'}</th>
                <th className="pb-3 pr-4">{isAr ? 'النتيجة التلقائية' : 'Automatic outcome'}</th>
                <th className="pb-3">{isAr ? 'المراجعة' : 'Review'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#e7eaf0] text-[12px]">
              {history.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-6 text-center text-[#667085]">
                    {isAr ? 'لا توجد اكتشافات مسجلة حالياً' : 'No detections recorded yet'}
                  </td>
                </tr>
              ) : (
                history.map((row) => (
                  <tr key={row.id} className="hover:bg-[#f7f8fa]">
                    <td className="py-3.5 pr-4 font-medium text-[#171c25]">{row.id}</td>
                    <td className="py-3.5 pr-4 text-[#536174]">{row.type}</td>
                    <td className="py-3.5 pr-4 text-[#536174]">{row.location}</td>
                    <td className="py-3.5 pr-4 font-semibold text-[#171c25]">{row.confidence}</td>
                    <td className="py-3.5 pr-4 text-[#536174]">{row.outcome}</td>
                    <td className={`py-3.5 ${row.reviewTone}`}>{row.review}</td>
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
