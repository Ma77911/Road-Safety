import { useCallback, useEffect, useState } from 'react';
import { Search, Download, MapPin, Plus, Trash2, Edit2, X, Loader2 } from 'lucide-react';
import { Badge } from '../components/Badge';
import { LocationPickerMap } from '../components/LocationPickerMap';
import { searchPlaces, type PlaceResult } from '../utils/placeSearch';
import { api } from '../api/client';
import { useLang } from '../i18n';

interface HazardManagementPageProps {
  onNavigateToMap?: (lat: number, lng: number, label?: string) => void;
}

interface HazardRow {
  id: string;
  hazardType: string;
  description: string;
  severityLevel: 'low' | 'medium' | 'high' | 'critical';
  hazardStatus: 'pending' | 'active' | 'resolved' | 'rejected';
  latitude: number;
  longitude: number;
  address: string;
  verificationScore: number;
  createdAt: string;
  updatedAt: string;
}

export function HazardManagementPage({ onNavigateToMap }: HazardManagementPageProps) {
  const isAr = useLang() === 'ar';
  const [hazards, setHazards] = useState<HazardRow[]>([]);
  const [search, setSearch] = useState('');
  const [typeFilter, setTypeFilter] = useState('All');
  const [severityFilter, setSeverityFilter] = useState('All');
  const [statusFilter, setStatusFilter] = useState('All');
  const [selectedId, setSelectedId] = useState<string>('');
  const [actionMsg, setActionMsg] = useState<string | null>(null);

  const [showModal, setShowModal] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState({
    hazardType: 'pothole',
    severityLevel: 'medium' as HazardRow['severityLevel'],
    hazardStatus: 'active' as HazardRow['hazardStatus'],
    description: '',
    address: '',
    latitude: '24.0889',
    longitude: '32.8998',
  });
  const [modalError, setModalError] = useState<string | null>(null);
  const [searchingCoords, setSearchingCoords] = useState(false);
  const [searchResults, setSearchResults] = useState<PlaceResult[]>([]);
  const [saving, setSaving] = useState(false);

  const loadHazards = useCallback(() => {
    api
      .getAdminHazards(search, typeFilter, severityFilter, statusFilter)
      .then((res) => {
        const list = res?.hazards || [];
        const mapped: HazardRow[] = list.map((h: any) => ({
          id: h._id,
          hazardType: h.hazardType || 'pothole',
          description: h.description || '',
          severityLevel: h.severityLevel || 'low',
          hazardStatus: h.hazardStatus || 'pending',
          latitude: h.latitude ?? 0,
          longitude: h.longitude ?? 0,
          address: h.address || '',
          verificationScore: h.verificationScore ?? 0,
          createdAt: h.createdAt ? new Date(h.createdAt).toLocaleString() : '—',
          updatedAt: h.updatedAt ? new Date(h.updatedAt).toLocaleString() : '—',
        }));
        setHazards(mapped);
        setSelectedId((prev) => (mapped.some((m) => m.id === prev) ? prev : mapped[0]?.id || ''));
      })
      .catch(() => {});
  }, [search, typeFilter, severityFilter, statusFilter]);

  useEffect(() => {
    loadHazards();
    const timer = setInterval(loadHazards, 15000);
    return () => clearInterval(timer);
  }, [loadHazards]);

  const selected = hazards.find((h) => h.id === selectedId) || hazards[0];

  const showToast = (msg: string) => {
    setActionMsg(msg);
    setTimeout(() => setActionMsg(null), 3000);
  };

  const handleStatusUpdate = async (hazardStatus: HazardRow['hazardStatus']) => {
    if (!selected) return;
    try {
      await api.updateAdminHazard(selected.id, { hazardStatus });
      loadHazards();
      showToast(isAr ? 'تم تحديث حالة الخطر' : `Updated status to ${hazardStatus}`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Update failed');
    }
  };

  const handleDelete = async () => {
    if (!selected) return;
    if (selected.hazardStatus !== 'resolved') {
      showToast(isAr ? 'يمكن حذف المخاطر المحلولة فقط' : 'Only resolved hazards can be deleted');
      return;
    }
    const ok = window.confirm(isAr ? 'هل أنت متأكد من حذف هذا الخطر؟' : 'Delete this resolved hazard?');
    if (!ok) return;
    try {
      await api.deleteHazard(selected.id);
      loadHazards();
      showToast(isAr ? 'تم حذف الخطر' : 'Hazard deleted');
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Delete failed');
    }
  };

  const openCreateModal = () => {
    setEditingId(null);
    setForm({
      hazardType: 'pothole',
      severityLevel: 'medium',
      hazardStatus: 'active',
      description: '',
      address: '',
      latitude: '',
      longitude: '',
    });
    setSearchResults([]);
    setModalError(null);
    setShowModal(true);
  };

  const openEditModal = () => {
    if (!selected) return;
    setEditingId(selected.id);
    setForm({
      hazardType: selected.hazardType,
      severityLevel: selected.severityLevel,
      hazardStatus: selected.hazardStatus,
      description: selected.description,
      address: selected.address,
      latitude: String(selected.latitude),
      longitude: String(selected.longitude),
    });
    setSearchResults([]);
    setModalError(null);
    setShowModal(true);
  };

  const lookupAddressCoords = async (addr: string) => {
    if (!addr.trim()) {
      setModalError(isAr ? 'اكتب اسم المكان أو العنوان أولاً.' : 'Please enter a place name or address first.');
      return;
    }
    setModalError(null);
    setSearchResults([]);
    setSearchingCoords(true);
    try {
      const results = await searchPlaces(addr);
      if (results.length > 0) {
        setSearchResults(results);
      } else {
        setModalError(
          isAr
            ? 'لم يتم العثور على موقع مطابق في مصر. جرب اسماً آخر أو اضغط على الخريطة.'
            : 'No matching location found in Egypt. Try another name.'
        );
      }
    } catch {
      setModalError(
        isAr
          ? 'تعذر الاتصال بخدمة البحث عن الأماكن. يمكنك تحديد الموقع مباشرة على الخريطة.'
          : 'Failed to reach place search service. You can click directly on the map.'
      );
    } finally {
      setSearchingCoords(false);
    }
  };

  const handleSelectPlace = (place: PlaceResult) => {
    setForm((prev) => ({
      ...prev,
      address: place.address,
      latitude: place.latitude.toFixed(6),
      longitude: place.longitude.toFixed(6),
    }));
    setSearchResults([]);
    setModalError(null);
  };

  const handleSaveModal = async (e: React.FormEvent) => {
    e.preventDefault();
    setModalError(null);
    const lat = form.latitude ? Number(form.latitude) : NaN;
    const lng = form.longitude ? Number(form.longitude) : NaN;

    if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
      setModalError(
        isAr
          ? 'يرجى البحث واختيار المكان من القائمة أو الضغط على الخريطة لتحديد الموقع.'
          : 'Please search and select a place from the list, or click on the map.'
      );
      return;
    }

    setSaving(true);
    try {
      if (editingId) {
        await api.updateAdminHazard(editingId, {
          hazardType: form.hazardType,
          severityLevel: form.severityLevel,
          hazardStatus: form.hazardStatus,
          description: form.description,
          address: form.address,
          latitude: lat,
          longitude: lng,
        });
        showToast(isAr ? 'تم تعديل الخطر' : 'Hazard updated');
      } else {
        await api.createAdminHazard({
          hazardType: form.hazardType,
          severityLevel: form.severityLevel,
          description: form.description,
          address: form.address,
          latitude: lat,
          longitude: lng,
        });
        showToast(isAr ? 'تم إضافة الخطر' : 'Hazard created');
      }
      setShowModal(false);
      loadHazards();
    } catch (err) {
      setModalError(err instanceof Error ? err.message : 'Save failed');
    } finally {
      setSaving(false);
    }
  };

  const handleExport = () => {
    const csv = [
      'ID,Type,Severity,Status,Latitude,Longitude,Address,Description',
      ...hazards.map(
        (h) =>
          `${h.id},${h.hazardType},${h.severityLevel},${h.hazardStatus},${h.latitude},${h.longitude},"${h.address}","${h.description}"`
      ),
    ].join('\n');
    const blob = new Blob([csv], { type: 'text/csv' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'hazards.csv';
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-[28px] font-bold text-[#171c25] tracking-tight leading-[1.3]">
            {isAr ? 'إدارة المخاطر' : 'Hazard Management'}
          </h1>
          <p className="text-[13px] text-[#667085] mt-1">
            {isAr ? 'إدارة المخاطر المسجلة في قاعدة البيانات ومواقعها الجغرافية.' : 'Manage road hazards, coordinates, and statuses in MongoDB.'}
          </p>
        </div>
        <div className="flex items-center gap-2.5">
          {actionMsg && <span className="text-[12px] font-medium text-[#217a4d]">{actionMsg}</span>}
          <button
            type="button"
            onClick={openCreateModal}
            className="h-[40px] px-4 bg-[#fbc002] hover:bg-[#e5af02] rounded-[8px] text-[13px] font-semibold text-[#171c25] inline-flex items-center gap-1.5 cursor-pointer"
          >
            <Plus className="w-4 h-4" />
            {isAr ? 'إضافة خطر' : 'Add Hazard'}
          </button>
          <button
            type="button"
            onClick={handleExport}
            className="h-[40px] px-4 bg-white border border-[#e7eaf0] hover:bg-[#f7f8fa] rounded-[8px] text-[13px] font-semibold text-[#171c25] inline-flex items-center gap-2 cursor-pointer"
          >
            {isAr ? 'تصدير البيانات' : 'Export data'}
            <Download className="w-4 h-4 text-[#536174]" />
          </button>
        </div>
      </div>

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center gap-2.5">
        <div className="relative flex-1 min-w-[220px]">
          <Search className="w-4 h-4 text-[#94a3b8] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={isAr ? 'ابحث بالنوع أو العنوان أو الوصف...' : 'Search type, address, or description...'}
            className="w-full h-[38px] pl-9 pr-3 bg-white border border-[#e7eaf0] rounded-[8px] text-[12px] text-[#171c25] outline-none"
          />
        </div>

        <select
          value={typeFilter}
          onChange={(e) => setTypeFilter(e.target.value)}
          className="h-[38px] px-3 bg-white border border-[#e7eaf0] rounded-[8px] text-[12px] text-[#171c25] outline-none cursor-pointer"
        >
          <option value="All">{isAr ? 'النوع: الكل' : 'Type: All'}</option>
          <option value="pothole">pothole</option>
          <option value="crack">crack</option>
          <option value="debris">debris</option>
          <option value="speed_bump">speed_bump</option>
          <option value="flooding">flooding</option>
          <option value="accident">accident</option>
          <option value="other">other</option>
        </select>

        <select
          value={severityFilter}
          onChange={(e) => setSeverityFilter(e.target.value)}
          className="h-[38px] px-3 bg-white border border-[#e7eaf0] rounded-[8px] text-[12px] text-[#171c25] outline-none cursor-pointer"
        >
          <option value="All">{isAr ? 'الخطورة: الكل' : 'Severity: All'}</option>
          <option value="critical">critical</option>
          <option value="high">high</option>
          <option value="medium">medium</option>
          <option value="low">low</option>
        </select>

        <select
          value={statusFilter}
          onChange={(e) => setStatusFilter(e.target.value)}
          className="h-[38px] px-3 bg-white border border-[#e7eaf0] rounded-[8px] text-[12px] text-[#171c25] outline-none cursor-pointer"
        >
          <option value="All">{isAr ? 'الحالة: الكل' : 'Status: All'}</option>
          <option value="pending">pending</option>
          <option value="active">active</option>
          <option value="resolved">resolved</option>
          <option value="rejected">rejected</option>
        </select>
      </div>

      {/* Table */}
      <div className="bg-white border border-[#e7eaf0] rounded-[12px] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#e7eaf0] text-[11px] font-medium text-[#667085]">
                <th className="py-3 px-4">{isAr ? 'المعرف' : 'Hazard ID'}</th>
                <th className="py-3 px-3">{isAr ? 'النوع' : 'Type'}</th>
                <th className="py-3 px-3">{isAr ? 'الموقع' : 'Address / Coords'}</th>
                <th className="py-3 px-3">{isAr ? 'الخطورة' : 'Severity'}</th>
                <th className="py-3 px-3">{isAr ? 'الحالة' : 'Status'}</th>
                <th className="py-3 px-4">{isAr ? 'التاريخ' : 'Created'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#e7eaf0] text-[12px]">
              {hazards.length === 0 ? (
                <tr>
                  <td colSpan={6} className="py-8 text-center text-[#667085]">
                    {isAr ? 'لا توجد مخاطر مسجلة حالياً' : 'No hazards found'}
                  </td>
                </tr>
              ) : (
                hazards.map((row) => (
                  <tr
                    key={row.id}
                    onClick={() => setSelectedId(row.id)}
                    className={`cursor-pointer transition-colors ${
                      selected?.id === row.id ? 'bg-[#fff9e6]' : 'hover:bg-[#f7f8fa]'
                    }`}
                  >
                    <td className="py-3 px-4 font-mono text-[11px] font-semibold text-[#171c25]">
                      {row.id.slice(-6).toUpperCase()}
                    </td>
                    <td className="py-3 px-3 text-[#171c25]">{row.hazardType}</td>
                    <td className="py-3 px-3 text-[#536174]">
                      {row.address || `${row.latitude.toFixed(4)}, ${row.longitude.toFixed(4)}`}
                    </td>
                    <td className="py-3 px-3">
                      <Badge
                        variant={
                          row.severityLevel === 'critical' || row.severityLevel === 'high'
                            ? 'danger'
                            : row.severityLevel === 'medium'
                            ? 'warning'
                            : 'neutral'
                        }
                      >
                        {row.severityLevel}
                      </Badge>
                    </td>
                    <td className="py-3 px-3">
                      <Badge
                        variant={
                          row.hazardStatus === 'active'
                            ? 'success'
                            : row.hazardStatus === 'pending'
                            ? 'warning'
                            : 'neutral'
                        }
                      >
                        {row.hazardStatus}
                      </Badge>
                    </td>
                    <td className="py-3 px-4 text-[#667085]">{row.createdAt}</td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Selected Hazard Detail Card */}
      {selected && (
        <div className="bg-white border border-[#e7eaf0] rounded-[12px] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="text-[18px] font-bold text-[#171c25]">
                {selected.hazardType} · {selected.address || `${selected.latitude.toFixed(4)}, ${selected.longitude.toFixed(4)}`}
              </h2>
              <p className="text-[12px] text-[#667085] mt-0.5">
                {selected.description || (isAr ? 'لا يوجد وصف' : 'No description')}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Badge variant="warning">{selected.severityLevel}</Badge>
              <Badge variant={selected.hazardStatus === 'active' ? 'success' : 'neutral'}>
                {selected.hazardStatus}
              </Badge>
            </div>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-[12px] border-y border-[#e7eaf0] py-3">
            <div>
              <span className="text-[#667085] block">Latitude</span>
              <span className="font-mono font-semibold text-[#171c25]">{selected.latitude}</span>
            </div>
            <div>
              <span className="text-[#667085] block">Longitude</span>
              <span className="font-mono font-semibold text-[#171c25]">{selected.longitude}</span>
            </div>
            <div>
              <span className="text-[#667085] block">{isAr ? 'تاريخ الإنشاء' : 'Created'}</span>
              <span className="text-[#171c25]">{selected.createdAt}</span>
            </div>
            <div>
              <span className="text-[#667085] block">{isAr ? 'آخر تحديث' : 'Updated'}</span>
              <span className="text-[#171c25]">{selected.updatedAt}</span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            {onNavigateToMap && (
              <button
                type="button"
                onClick={() => onNavigateToMap(selected.latitude, selected.longitude, selected.hazardType)}
                className="h-[38px] px-4 bg-[#fbc002] hover:bg-[#e5af02] rounded-[8px] text-[12px] font-semibold text-[#171c25] inline-flex items-center gap-1.5 cursor-pointer"
              >
                <MapPin className="w-3.5 h-3.5" />
                {isAr ? 'عرض على الخريطة' : 'View on Map'}
              </button>
            )}
            <button
              type="button"
              onClick={openEditModal}
              className="h-[38px] px-4 bg-white border border-[#e7eaf0] hover:bg-[#f7f8fa] rounded-[8px] text-[12px] font-semibold text-[#171c25] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Edit2 className="w-3.5 h-3.5" />
              {isAr ? 'تعديل' : 'Edit'}
            </button>
            <button
              type="button"
              onClick={() => handleStatusUpdate('resolved')}
              className="h-[38px] px-4 bg-white border border-[#e7eaf0] hover:bg-[#f7f8fa] rounded-[8px] text-[12px] font-semibold text-[#171c25] cursor-pointer"
            >
              {isAr ? 'تحديد كمحلول' : 'Mark resolved'}
            </button>
            <button
              type="button"
              onClick={handleDelete}
              disabled={selected.hazardStatus !== 'resolved'}
              className="h-[38px] px-4 bg-white border border-[#e7eaf0] hover:bg-[#f7f8fa] disabled:opacity-40 rounded-[8px] text-[12px] font-semibold text-[#b13d31] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              {isAr ? 'حذف' : 'Delete'}
            </button>
          </div>
        </div>
      )}

      {/* Create / Edit Modal */}
      {showModal && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white border border-[#e7eaf0] rounded-[12px] w-full max-w-lg max-h-[92vh] overflow-y-auto p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-[16px] font-bold text-[#171c25]">
                {editingId ? (isAr ? 'تعديل الخطر' : 'Edit Hazard') : (isAr ? 'إضافة خطر جديد' : 'Add Hazard')}
              </h3>
              <button type="button" onClick={() => setShowModal(false)} className="cursor-pointer">
                <X className="w-4 h-4 text-[#667085]" />
              </button>
            </div>

            {modalError && (
              <div className="p-2.5 rounded bg-red-50 border border-red-200 text-red-700 text-[12px]">
                {modalError}
              </div>
            )}

            <form onSubmit={handleSaveModal} className="space-y-3 text-[12px]">
              <div className="grid grid-cols-2 gap-3">
                <select
                  value={form.hazardType}
                  onChange={(e) => setForm({ ...form, hazardType: e.target.value })}
                  className="h-[38px] px-3 border border-[#e7eaf0] rounded-[8px] outline-none"
                >
                  <option value="pothole">pothole</option>
                  <option value="crack">crack</option>
                  <option value="debris">debris</option>
                  <option value="speed_bump">speed_bump</option>
                  <option value="flooding">flooding</option>
                  <option value="accident">accident</option>
                  <option value="other">other</option>
                </select>
                <select
                  value={form.severityLevel}
                  onChange={(e) => setForm({ ...form, severityLevel: e.target.value as any })}
                  className="h-[38px] px-3 border border-[#e7eaf0] rounded-[8px] outline-none"
                >
                  <option value="low">low</option>
                  <option value="medium">medium</option>
                  <option value="high">high</option>
                  <option value="critical">critical</option>
                </select>
              </div>
              <div className="relative space-y-2">
                <div className="flex gap-2">
                  <input
                    type="text"
                    placeholder={isAr ? 'ابحث باسم المكان (مثال: حديقة فيريال أو Ferial Garden)' : 'Search place (e.g. Ferial Garden, Aswan)'}
                    value={form.address}
                    onChange={(e) => setForm({ ...form, address: e.target.value })}
                    className="flex-1 h-[38px] px-3 border border-[#e7eaf0] rounded-[8px] outline-none"
                  />
                  <button
                    type="button"
                    disabled={searchingCoords}
                    onClick={() => lookupAddressCoords(form.address)}
                    className="h-[38px] px-3.5 bg-[#f7f8fa] border border-[#e7eaf0] hover:bg-[#eef1f6] disabled:opacity-60 rounded-[8px] font-semibold text-[#171c25] inline-flex items-center gap-1.5 cursor-pointer whitespace-nowrap"
                  >
                    {searchingCoords && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                    {searchingCoords
                      ? isAr ? 'جاري البحث...' : 'Searching...'
                      : isAr ? 'بحث عن المكان' : 'Search Location'}
                  </button>
                </div>

                {searchResults.length > 0 && (
                  <div className="border border-[#e7eaf0] rounded-[8px] bg-white max-h-44 overflow-y-auto divide-y divide-[#e7eaf0] shadow-sm">
                    {searchResults.map((place) => (
                      <button
                        key={place.id}
                        type="button"
                        onClick={() => handleSelectPlace(place)}
                        className="w-full text-start px-3 py-2 hover:bg-[#fff9e6] transition-colors cursor-pointer"
                      >
                        <div className="font-semibold text-[#171c25]">{place.name}</div>
                        <div className="text-[11px] text-[#667085]">{place.address}</div>
                      </button>
                    ))}
                  </div>
                )}
              </div>
              <LocationPickerMap
                latitude={form.latitude ? Number(form.latitude) : null}
                longitude={form.longitude ? Number(form.longitude) : null}
                address={form.address}
                onChange={(lat, lng) => {
                  setModalError(null);
                  setForm((prev) => ({
                    ...prev,
                    latitude: lat.toFixed(6),
                    longitude: lng.toFixed(6),
                  }));
                }}
              />
              <p className="text-[11px] text-[#667085]">
                {isAr
                  ? 'ابحث بالعنوان أو اضغط على الخريطة أو اسحب العلامة لتحديد الموقع بدقة.'
                  : 'Search an address, click anywhere on the map, or drag the marker to adjust.'}
              </p>
              <textarea
                rows={2}
                placeholder={isAr ? 'الوصف' : 'Description'}
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                className="w-full p-3 border border-[#e7eaf0] rounded-[8px] outline-none"
              />
              {form.latitude && form.longitude && (
                <div className="text-[11px] font-medium text-[#217a4d]">
                  {isAr ? '✓ تم تحديد الموقع على الخريطة' : '✓ Location selected on map'}
                </div>
              )}
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowModal(false)}
                  className="h-[38px] px-4 border border-[#e7eaf0] rounded-[8px] font-semibold cursor-pointer"
                >
                  {isAr ? 'إلغاء' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="h-[38px] px-5 bg-[#fbc002] hover:bg-[#e5af02] disabled:opacity-60 rounded-[8px] font-semibold text-[#171c25] cursor-pointer"
                >
                  {saving ? '...' : isAr ? 'حفظ' : 'Save'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
