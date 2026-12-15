import { useCallback, useEffect, useState } from 'react';
import { Search, ArrowRight, MapPin } from 'lucide-react';
import { Badge } from '../components/Badge';
import { api } from '../api/client';
import { useLang } from '../i18n';

interface VerificationRequestsPageProps {
  onNavigateToMap?: (lat: number, lng: number, label?: string) => void;
}

type SectionMode = 'reports' | 'resolutions';
type StatusTab = 'pending' | 'approved' | 'rejected';

interface ReportRow {
  id: string;
  userName: string;
  userEmail: string;
  hazardType: string;
  description: string;
  severity: string;
  latitude: number;
  longitude: number;
  evidenceImageUrl?: string;
  status: StatusTab;
  date: string;
  linkedHazardId?: string;
}

interface ResolutionRow {
  id: string;
  userName: string;
  hazardId: string;
  hazardType: string;
  description: string;
  evidenceImageUrl?: string;
  status: StatusTab;
  date: string;
  latitude?: number;
  longitude?: number;
  adminComment?: string;
}

export function VerificationRequestsPage({ onNavigateToMap }: VerificationRequestsPageProps) {
  const isAr = useLang() === 'ar';
  const [section, setSection] = useState<SectionMode>('reports');
  const [statusTab, setStatusTab] = useState<StatusTab>('pending');
  const [search, setSearch] = useState('');

  const [reports, setReports] = useState<ReportRow[]>([]);
  const [resolutions, setResolutions] = useState<ResolutionRow[]>([]);
  const [selectedId, setSelectedId] = useState<string>('');
  const [comment, setComment] = useState('');
  const [actionMsg, setActionMsg] = useState<string | null>(null);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const loadData = useCallback(() => {
    if (section === 'reports') {
      api
        .getReports(statusTab)
        .then((res) => {
          const list = res?.reports || [];
          const mapped: ReportRow[] = list.map((r: any) => ({
            id: r._id,
            userName: r.user?.fullName || r.user?.username || 'User',
            userEmail: r.user?.email || '',
            hazardType: r.reportedHazardType || 'pothole',
            description: r.description || '',
            severity: r.severityLevel || 'low',
            latitude: r.latitude,
            longitude: r.longitude,
            evidenceImageUrl: r.evidenceImageUrl,
            status: r.reportStatus || statusTab,
            date: r.reportDate ? new Date(r.reportDate).toLocaleString() : '—',
            linkedHazardId: r.hazard?._id || r.hazard,
          }));
          setReports(mapped);
          setSelectedId((prev) => (mapped.some((m) => m.id === prev) ? prev : mapped[0]?.id || ''));
        })
        .catch(() => {});
    } else {
      api
        .getResolutionRequests(statusTab)
        .then((res) => {
          const list = res?.requests || [];
          const mapped: ResolutionRow[] = list.map((r: any) => ({
            id: r._id,
            userName: r.user?.fullName || r.user?.username || 'User',
            hazardId: r.hazard?._id || r.hazard || '',
            hazardType: r.hazard?.hazardType || 'hazard',
            description: r.description || '',
            evidenceImageUrl: r.evidenceImageUrl,
            status: r.status || statusTab,
            date: r.requestDate ? new Date(r.requestDate).toLocaleString() : '—',
            latitude: r.hazard?.latitude,
            longitude: r.hazard?.longitude,
            adminComment: r.adminComment,
          }));
          setResolutions(mapped);
          setSelectedId((prev) => (mapped.some((m) => m.id === prev) ? prev : mapped[0]?.id || ''));
        })
        .catch(() => {});
    }
  }, [section, statusTab]);

  useEffect(() => {
    loadData();
    const timer = setInterval(loadData, 15000);
    return () => clearInterval(timer);
  }, [loadData]);

  const filteredReports = reports.filter(
    (r) =>
      r.userName.toLowerCase().includes(search.toLowerCase()) ||
      r.hazardType.toLowerCase().includes(search.toLowerCase()) ||
      r.description.toLowerCase().includes(search.toLowerCase())
  );

  const filteredResolutions = resolutions.filter(
    (r) =>
      r.userName.toLowerCase().includes(search.toLowerCase()) ||
      r.hazardType.toLowerCase().includes(search.toLowerCase()) ||
      r.description.toLowerCase().includes(search.toLowerCase())
  );

  const selectedReport = filteredReports.find((r) => r.id === selectedId) || filteredReports[0];
  const selectedResolution =
    filteredResolutions.find((r) => r.id === selectedId) || filteredResolutions[0];

  const handleReviewReport = async (decision: 'approved' | 'rejected') => {
    if (!selectedReport) return;
    setErrorMsg(null);
    if (decision === 'rejected' && !comment.trim()) {
      setErrorMsg(isAr ? 'يرجى كتابة سبب الرفض أولاً.' : 'Please enter a rejection reason.');
      return;
    }
    const ok = window.confirm(
      isAr
        ? `هل أنت متأكد من ${decision === 'approved' ? 'قبول' : 'رفض'} هذا البلاغ؟`
        : `Are you sure you want to ${decision} this report?`
    );
    if (!ok) return;

    try {
      await api.reviewReport(selectedReport.id, decision, comment.trim() || undefined);
      setComment('');
      loadData();
      setActionMsg(decision === 'approved' ? (isAr ? 'تم قبول البلاغ' : 'Report approved') : (isAr ? 'تم رفض البلاغ' : 'Report rejected'));
      setTimeout(() => setActionMsg(null), 3000);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Review failed');
    }
  };

  const handleReviewResolution = async (decision: 'approved' | 'rejected') => {
    if (!selectedResolution) return;
    setErrorMsg(null);
    if (decision === 'rejected' && !comment.trim()) {
      setErrorMsg(isAr ? 'التعليق مطلوب عند رفض طلب الحل.' : 'Admin comment is required when rejecting.');
      return;
    }
    const ok = window.confirm(
      isAr
        ? `هل أنت متأكد من ${decision === 'approved' ? 'قبول' : 'رفض'} طلب الحل؟`
        : `Are you sure you want to ${decision} this resolution request?`
    );
    if (!ok) return;

    try {
      await api.reviewResolutionRequest(selectedResolution.id, decision, comment.trim() || undefined);
      setComment('');
      loadData();
      setActionMsg(decision === 'approved' ? (isAr ? 'تم قبول طلب الحل' : 'Resolution approved') : (isAr ? 'تم رفض طلب الحل' : 'Resolution rejected'));
      setTimeout(() => setActionMsg(null), 3000);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : 'Review failed');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-[28px] font-bold text-[#171c25] tracking-tight leading-[1.3]">
            {isAr ? 'مراجعة البلاغات وطلبات الحل' : 'Reports & Resolution Requests'}
          </h1>
          <p className="text-[13px] text-[#667085] mt-1">
            {isAr
              ? 'مراجعة بلاغات المخاطر الواردة من تطبيق الموبايل وطلبات حل المخاطر.'
              : 'Review mobile hazard reports and hazard resolution requests.'}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => setSection('reports')}
            className={`h-[38px] px-4 rounded-[8px] text-[12px] font-semibold border cursor-pointer ${
              section === 'reports'
                ? 'bg-[#fbc002] border-[#fbc002] text-[#171c25]'
                : 'bg-white border-[#e7eaf0] text-[#667085]'
            }`}
          >
            {isAr ? 'بلاغات المخاطر' : 'Hazard Reports'}
          </button>
          <button
            type="button"
            onClick={() => setSection('resolutions')}
            className={`h-[38px] px-4 rounded-[8px] text-[12px] font-semibold border cursor-pointer ${
              section === 'resolutions'
                ? 'bg-[#fbc002] border-[#fbc002] text-[#171c25]'
                : 'bg-white border-[#e7eaf0] text-[#667085]'
            }`}
          >
            {isAr ? 'طلبات الحل' : 'Resolution Requests'}
          </button>
        </div>
      </div>

      {/* Status Tabs */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          {(
            [
              { id: 'pending', label: isAr ? 'قيد الانتظار' : 'Pending' },
              { id: 'approved', label: isAr ? 'مقبول' : 'Approved' },
              { id: 'rejected', label: isAr ? 'مرفوض' : 'Rejected' },
            ] as const
          ).map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setStatusTab(tab.id)}
              className={`h-[34px] px-4 rounded-[8px] text-[12px] border cursor-pointer ${
                statusTab === tab.id
                  ? 'bg-[#fff0b3] border-[#fbc002] font-semibold text-[#171c25]'
                  : 'bg-white border-[#e7eaf0] font-medium text-[#667085]'
              }`}
            >
              {tab.label}
            </button>
          ))}
        </div>
        {actionMsg && <span className="text-[12px] font-medium text-[#217a4d]">{actionMsg}</span>}
      </div>

      {/* Main 2-column layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left List */}
        <div className="lg:col-span-4 bg-white border border-[#e7eaf0] rounded-[12px] overflow-hidden">
          <div className="p-3 border-b border-[#e7eaf0]">
            <div className="relative">
              <Search className="w-4 h-4 text-[#94a3b8] absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={isAr ? 'ابحث...' : 'Search...'}
                className="w-full h-[36px] pl-9 pr-3 bg-[#f7f8fa] border border-[#e7eaf0] rounded-[8px] text-[12px] text-[#171c25] outline-none"
              />
            </div>
          </div>

          <div className="divide-y divide-[#e7eaf0]">
            {section === 'reports' ? (
              filteredReports.length === 0 ? (
                <div className="p-6 text-center text-[12px] text-[#667085]">
                  {isAr ? 'لا توجد بلاغات' : 'No reports found'}
                </div>
              ) : (
                filteredReports.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setSelectedId(item.id)}
                    className={`w-full text-left px-4 py-3.5 flex items-center justify-between gap-3 cursor-pointer ${
                      selectedReport?.id === item.id ? 'bg-[#fff9e6]' : 'hover:bg-[#f7f8fa]'
                    }`}
                  >
                    <div>
                      <div className="text-[13px] font-semibold text-[#171c25]">{item.userName}</div>
                      <div className="text-[11px] text-[#667085] mt-0.5">
                        {item.hazardType} · {item.severity}
                      </div>
                      <div className="text-[10px] text-[#94a3b8] mt-1">{item.date}</div>
                    </div>
                    <ArrowRight className="w-4 h-4 text-[#667085] shrink-0" />
                  </button>
                ))
              )
            ) : filteredResolutions.length === 0 ? (
              <div className="p-6 text-center text-[12px] text-[#667085]">
                {isAr ? 'لا توجد طلبات حل' : 'No resolution requests found'}
              </div>
            ) : (
              filteredResolutions.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSelectedId(item.id)}
                  className={`w-full text-left px-4 py-3.5 flex items-center justify-between gap-3 cursor-pointer ${
                    selectedResolution?.id === item.id ? 'bg-[#fff9e6]' : 'hover:bg-[#f7f8fa]'
                  }`}
                >
                  <div>
                    <div className="text-[13px] font-semibold text-[#171c25]">{item.userName}</div>
                    <div className="text-[11px] text-[#667085] mt-0.5">{item.hazardType}</div>
                    <div className="text-[10px] text-[#94a3b8] mt-1">{item.date}</div>
                  </div>
                  <ArrowRight className="w-4 h-4 text-[#667085] shrink-0" />
                </button>
              ))
            )}
          </div>
        </div>

        {/* Right Detail */}
        <div className="lg:col-span-8 bg-white border border-[#e7eaf0] rounded-[12px] p-6 space-y-5">
          {section === 'reports' && selectedReport ? (
            <>
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h2 className="text-[20px] font-bold text-[#171c25]">
                    {selectedReport.hazardType} · {selectedReport.severity}
                  </h2>
                  <p className="text-[12px] text-[#667085] mt-1">
                    {selectedReport.userName} ({selectedReport.userEmail}) · {selectedReport.date}
                  </p>
                  <p className="text-[11px] text-[#94a3b8] mt-0.5">
                    ID: {selectedReport.id}
                  </p>
                </div>
                <Badge
                  variant={
                    selectedReport.status === 'approved'
                      ? 'success'
                      : selectedReport.status === 'rejected'
                      ? 'danger'
                      : 'warning'
                  }
                >
                  {selectedReport.status}
                </Badge>
              </div>

              <div className="bg-[#f7f8fa] border border-[#e7eaf0] rounded-[8px] p-4 text-[13px] text-[#171c25]">
                {selectedReport.description || (isAr ? 'لا يوجد وصف' : 'No description provided')}
              </div>

              {selectedReport.evidenceImageUrl && (
                <img
                  src={selectedReport.evidenceImageUrl}
                  alt="Evidence"
                  className="max-h-56 rounded-[8px] border border-[#e7eaf0] object-cover"
                />
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 text-[12px] border-y border-[#e7eaf0] py-3">
                <span className="font-mono text-[#667085]">
                  {selectedReport.latitude.toFixed(5)}, {selectedReport.longitude.toFixed(5)}
                </span>
                {onNavigateToMap && (
                  <button
                    type="button"
                    onClick={() =>
                      onNavigateToMap(
                        selectedReport.latitude,
                        selectedReport.longitude,
                        `${selectedReport.hazardType} (${selectedReport.userName})`
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[8px] bg-[#f7f8fa] border border-[#e7eaf0] font-semibold text-[#171c25] cursor-pointer"
                  >
                    <MapPin className="w-3.5 h-3.5" />
                    {isAr ? 'عرض الموقع على الخريطة' : 'View Location on Map'}
                  </button>
                )}
              </div>

              {selectedReport.status === 'pending' && (
                <>
                  <textarea
                    rows={2}
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                    placeholder={isAr ? 'ملاحظة أو سبب الرفض...' : 'Reviewer comment / rejection reason...'}
                    className="w-full p-3 bg-[#f7f8fa] border border-[#e7eaf0] rounded-[8px] text-[12px] outline-none"
                  />
                  {errorMsg && <div className="text-[12px] text-[#b13d31]">{errorMsg}</div>}
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => handleReviewReport('approved')}
                      className="h-[40px] px-5 bg-[#fbc002] hover:bg-[#e5af02] rounded-[8px] text-[13px] font-semibold text-[#171c25] cursor-pointer"
                    >
                      {isAr ? 'قبول البلاغ' : 'Approve Report'}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleReviewReport('rejected')}
                      className="h-[40px] px-5 bg-white border border-[#e7eaf0] hover:bg-[#f7f8fa] rounded-[8px] text-[13px] font-semibold text-[#b13d31] cursor-pointer"
                    >
                      {isAr ? 'رفض البلاغ' : 'Reject Report'}
                    </button>
                  </div>
                </>
              )}
            </>
          ) : section === 'resolutions' && selectedResolution ? (
            <>
              <div className="flex items-start justify-between gap-4">
                <div>
                  <h2 className="text-[20px] font-bold text-[#171c25]">
                    {selectedResolution.hazardType}
                  </h2>
                  <p className="text-[12px] text-[#667085] mt-1">
                    {selectedResolution.userName} · {selectedResolution.date}
                  </p>
                </div>
                <Badge
                  variant={
                    selectedResolution.status === 'approved'
                      ? 'success'
                      : selectedResolution.status === 'rejected'
                      ? 'danger'
                      : 'warning'
                  }
                >
                  {selectedResolution.status}
                </Badge>
              </div>

              <div className="bg-[#f7f8fa] border border-[#e7eaf0] rounded-[8px] p-4 text-[13px] text-[#171c25]">
                {selectedResolution.description}
              </div>

              {selectedResolution.latitude !== undefined &&
                selectedResolution.longitude !== undefined &&
                onNavigateToMap && (
                  <button
                    type="button"
                    onClick={() =>
                      onNavigateToMap(
                        selectedResolution.latitude!,
                        selectedResolution.longitude!,
                        selectedResolution.hazardType
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-[8px] bg-[#f7f8fa] border border-[#e7eaf0] text-[12px] font-semibold text-[#171c25] cursor-pointer"
                  >
                    <MapPin className="w-3.5 h-3.5" />
                    {isAr ? 'عرض موقع الخطر' : 'View Hazard Location'}
                  </button>
                )}

              {selectedResolution.status === 'pending' && (
                <>
                  <textarea
                    rows={2}
                    value={comment}
                    onChange={(e) => setComment(e.target.value)}
                    placeholder={isAr ? 'تعليق المشرف (مطلوب عند الرفض)...' : 'Admin comment (required on reject)...'}
                    className="w-full p-3 bg-[#f7f8fa] border border-[#e7eaf0] rounded-[8px] text-[12px] outline-none"
                  />
                  {errorMsg && <div className="text-[12px] text-[#b13d31]">{errorMsg}</div>}
                  <div className="flex items-center gap-3">
                    <button
                      type="button"
                      onClick={() => handleReviewResolution('approved')}
                      className="h-[40px] px-5 bg-[#fbc002] hover:bg-[#e5af02] rounded-[8px] text-[13px] font-semibold text-[#171c25] cursor-pointer"
                    >
                      {isAr ? 'قبول طلب الحل' : 'Approve Request'}
                    </button>
                    <button
                      type="button"
                      onClick={() => handleReviewResolution('rejected')}
                      className="h-[40px] px-5 bg-white border border-[#e7eaf0] hover:bg-[#f7f8fa] rounded-[8px] text-[13px] font-semibold text-[#b13d31] cursor-pointer"
                    >
                      {isAr ? 'رفض الطلب' : 'Reject Request'}
                    </button>
                  </div>
                </>
              )}
            </>
          ) : (
            <div className="py-12 text-center text-[13px] text-[#667085]">
              {isAr ? 'اختر عنصراً لعرض التفاصيل' : 'Select an item to view details'}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
