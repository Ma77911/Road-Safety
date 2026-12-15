import { useCallback, useEffect, useState } from 'react';
import { Search, X } from 'lucide-react';
import { Badge } from '../components/Badge';
import { api, ApiError } from '../api/client';
import { useLang } from '../i18n';

type RoleFilter = 'all' | 'user' | 'admin';

interface UserRow {
  id: string;
  fullName: string;
  username: string;
  email: string;
  phoneNumber: string;
  role: 'user' | 'admin';
  accountStatus: 'active' | 'suspended' | 'banned';
  reputationScore: number;
  registrationDate: string;
  lastLogin: string;
}

export function UserManagementPage() {
  const isAr = useLang() === 'ar';
  const [users, setUsers] = useState<UserRow[]>([]);
  const [roleFilter, setRoleFilter] = useState<RoleFilter>('all');
  const [statusFilter, setStatusFilter] = useState<'All' | 'active' | 'suspended' | 'banned'>('All');
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState<string>('');
  const [counts, setCounts] = useState({ total: 0, normal: 0, verified: 0, admins: 0 });
  const [feedback, setFeedback] = useState<string | null>(null);

  // Add User Modal state
  const [showAddModal, setShowAddModal] = useState(false);
  const [addForm, setAddForm] = useState({
    fullName: '',
    username: '',
    email: '',
    phoneNumber: '',
    password: '',
    dateOfBirth: '1995-01-01',
    role: 'user' as 'user' | 'admin',
  });
  const [modalError, setModalError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  // Edit User Modal state
  const [showEditModal, setShowEditModal] = useState(false);
  const [editForm, setEditForm] = useState({
    fullName: '',
    phoneNumber: '',
    role: 'user' as 'user' | 'admin',
    accountStatus: 'active' as 'active' | 'suspended' | 'banned',
  });

  const loadData = useCallback(() => {
    Promise.all([api.getUsers(search, roleFilter, statusFilter), api.getAdminStats()])
      .then(([userRes, statsRes]) => {
        const list = userRes?.users || [];
        const mapped: UserRow[] = list.map((u: any) => ({
          id: u._id,
          fullName: u.fullName || u.username || 'User',
          username: u.username || '',
          email: u.email || '',
          phoneNumber: u.phoneNumber || '',
          role: u.role === 'admin' ? 'admin' : 'user',
          accountStatus: u.accountStatus || 'active',
          reputationScore: u.reputationScore ?? 0,
          registrationDate: u.registrationDate
            ? new Date(u.registrationDate).toLocaleDateString()
            : '—',
          lastLogin: u.lastLogin ? new Date(u.lastLogin).toLocaleString() : '—',
        }));
        setUsers(mapped);
        setSelectedId((prev) => (mapped.some((m) => m.id === prev) ? prev : mapped[0]?.id || ''));

        if (statsRes?.kpis) {
          setCounts({
            total: statsRes.kpis.totalUsers ?? 0,
            normal: statsRes.kpis.normalUsers ?? 0,
            verified: statsRes.kpis.verifiedUsers ?? 0,
            admins: statsRes.kpis.adminUsers ?? 0,
          });
        }
      })
      .catch(() => {});
  }, [search, roleFilter, statusFilter]);

  useEffect(() => {
    loadData();
    const timer = setInterval(loadData, 15000);
    return () => clearInterval(timer);
  }, [loadData]);

  const selected = users.find((u) => u.id === selectedId) || users[0];

  const showToast = (msg: string) => {
    setFeedback(msg);
    setTimeout(() => setFeedback(null), 3000);
  };

  const handleCreateUser = async (e: React.FormEvent) => {
    e.preventDefault();
    setModalError(null);
    setSubmitting(true);
    try {
      await api.createAdminUser(addForm);
      setShowAddModal(false);
      setAddForm({
        fullName: '',
        username: '',
        email: '',
        phoneNumber: '',
        password: '',
        dateOfBirth: '1995-01-01',
        role: 'user',
      });
      loadData();
      showToast(isAr ? 'تم إنشاء المستخدم بنجاح' : 'User created successfully');
    } catch (err) {
      setModalError(err instanceof Error ? err.message : 'Failed to create user');
    } finally {
      setSubmitting(false);
    }
  };

  const handleOpenEdit = () => {
    if (!selected) return;
    setEditForm({
      fullName: selected.fullName,
      phoneNumber: selected.phoneNumber,
      role: selected.role,
      accountStatus: selected.accountStatus,
    });
    setModalError(null);
    setShowEditModal(true);
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selected) return;
    setModalError(null);
    setSubmitting(true);
    try {
      await api.updateAdminUser(selected.id, editForm);
      setShowEditModal(false);
      loadData();
      showToast(isAr ? 'تم تحديث بيانات المستخدم' : 'User updated successfully');
    } catch (err) {
      if (err instanceof ApiError && err.fields) {
        setModalError(Object.values(err.fields).join(' · ') || err.message);
      } else {
        setModalError(err instanceof Error ? err.message : 'Failed to update user');
      }
    } finally {
      setSubmitting(false);
    }
  };

  const handleStatusChange = async (nextStatus: 'active' | 'suspended' | 'banned') => {
    if (!selected) return;
    try {
      await api.updateAdminUser(selected.id, { accountStatus: nextStatus });
      loadData();
      showToast(isAr ? 'تم تحديث حالة الحساب' : `Account status updated to ${nextStatus}`);
    } catch (err) {
      showToast(err instanceof Error ? err.message : 'Action failed');
    }
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-[28px] font-bold text-[#171c25] tracking-tight leading-[1.3]">
            {isAr ? 'إدارة المستخدمين' : 'User Management'}
          </h1>
          <p className="text-[13px] text-[#667085] mt-1">
            {isAr ? 'إدارة الصلاحيات وحالة الحسابات وتوثيق المستخدمين.' : 'Manage access, community standing, and account verification.'}
          </p>
        </div>
        <div className="flex items-center gap-3">
          {feedback && (
            <span className="text-[12px] font-medium text-[#217a4d]">{feedback}</span>
          )}
          <button
            type="button"
            onClick={() => {
              setModalError(null);
              setShowAddModal(true);
            }}
            className="h-[40px] px-5 bg-[#fbc002] hover:bg-[#e5af02] rounded-[8px] text-[13px] font-semibold text-[#171c25] cursor-pointer"
          >
            {isAr ? 'إضافة مستخدم' : 'Add User'}
          </button>
        </div>
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="bg-white border border-[#e7eaf0] rounded-[12px] p-5">
          <div className="text-[12px] font-medium text-[#667085]">{isAr ? 'إجمالي المستخدمين' : 'Total users'}</div>
          <div className="text-[28px] font-bold text-[#171c25] mt-2 leading-none">{counts.total}</div>
        </div>
        <div className="bg-white border border-[#e7eaf0] rounded-[12px] p-5">
          <div className="text-[12px] font-medium text-[#667085]">{isAr ? 'المستخدمون العاديون' : 'Normal users'}</div>
          <div className="text-[28px] font-bold text-[#171c25] mt-2 leading-none">{counts.normal}</div>
        </div>
        <div className="bg-white border border-[#e7eaf0] rounded-[12px] p-5">
          <div className="text-[12px] font-medium text-[#667085]">{isAr ? 'المستخدمون الموثقون' : 'Verified users'}</div>
          <div className="text-[28px] font-bold text-[#171c25] mt-2 leading-none">{counts.verified}</div>
        </div>
        <div className="bg-white border border-[#e7eaf0] rounded-[12px] p-5">
          <div className="text-[12px] font-medium text-[#667085]">{isAr ? 'المشرفون' : 'Admins'}</div>
          <div className="text-[28px] font-bold text-[#171c25] mt-2 leading-none">{counts.admins}</div>
        </div>
      </div>

      {/* Main 2-column layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Users Table */}
        <div className="lg:col-span-8 bg-white border border-[#e7eaf0] rounded-[12px] overflow-hidden">
          <div className="p-4 border-b border-[#e7eaf0] space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              {(
                [
                  { id: 'all', label: isAr ? 'كل المستخدمين' : 'All users' },
                  { id: 'user', label: isAr ? 'عادي' : 'Regular User' },
                  { id: 'admin', label: isAr ? 'المشرفون' : 'Admins' },
                ] as const
              ).map((tab) => (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => setRoleFilter(tab.id)}
                  className={`h-[32px] px-3.5 rounded-[8px] text-[12px] border cursor-pointer ${
                    roleFilter === tab.id
                      ? 'bg-[#fff0b3] border-[#fbc002] font-semibold text-[#171c25]'
                      : 'bg-white border-[#e7eaf0] font-medium text-[#667085]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <div className="flex items-center justify-between gap-3">
              <div className="relative flex-1">
                <Search className="w-4 h-4 text-[#94a3b8] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder={isAr ? 'ابحث عن المستخدمين...' : 'Search users...'}
                  className="w-full h-[36px] pl-9 pr-3 bg-[#f7f8fa] border border-[#e7eaf0] rounded-[8px] text-[12px] text-[#171c25] outline-none focus:border-[#171c25]"
                />
              </div>
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value as any)}
                className="h-[36px] px-3 bg-white border border-[#e7eaf0] rounded-[8px] text-[12px] text-[#171c25] outline-none cursor-pointer"
              >
                <option value="All">{isAr ? 'الحالة: الكل' : 'Status: All'}</option>
                <option value="active">{isAr ? 'نشط' : 'Active'}</option>
                <option value="suspended">{isAr ? 'موقوف' : 'Suspended'}</option>
                <option value="banned">{isAr ? 'محظور' : 'Banned'}</option>
              </select>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#e7eaf0] text-[11px] font-medium text-[#667085]">
                  <th className="py-3 px-4">{isAr ? 'الاسم / البريد' : 'Name / Email'}</th>
                  <th className="py-3 px-3">{isAr ? 'الدور' : 'Role'}</th>
                  <th className="py-3 px-3">{isAr ? 'الحالة' : 'Status'}</th>
                  <th className="py-3 px-3">{isAr ? 'السمعة' : 'Reputation'}</th>
                  <th className="py-3 px-4">{isAr ? 'الإجراء' : 'Action'}</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#e7eaf0] text-[12px]">
                {users.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-6 text-center text-[#667085]">
                      {isAr ? 'لا يوجد مستخدمون' : 'No users found'}
                    </td>
                  </tr>
                ) : (
                  users.map((u) => {
                    const isSelected = selected?.id === u.id;
                    return (
                      <tr
                        key={u.id}
                        onClick={() => setSelectedId(u.id)}
                        className={`cursor-pointer transition-colors ${
                          isSelected ? 'bg-[#fff9e6]' : 'hover:bg-[#f7f8fa]'
                        }`}
                      >
                        <td className="py-3 px-4">
                          <div className="font-semibold text-[#171c25]">{u.fullName}</div>
                          <div className="text-[11px] text-[#667085]">{u.email}</div>
                        </td>
                        <td className="py-3 px-3 text-[#536174]">
                          {u.role === 'admin' ? (isAr ? 'مشرف' : 'Admin') : (isAr ? 'مستخدم' : 'User')}
                        </td>
                        <td className="py-3 px-3">
                          <Badge variant={u.accountStatus === 'active' ? 'success' : 'danger'}>
                            {u.accountStatus === 'active' ? 'Active' : u.accountStatus === 'suspended' ? 'Suspended' : 'Banned'}
                          </Badge>
                        </td>
                        <td className="py-3 px-3 font-medium text-[#171c25]">
                          {u.reputationScore}
                        </td>
                        <td className="py-3 px-4 font-semibold text-[#171c25]">
                          {isAr ? 'عرض ←' : 'View →'}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Right: User Profile */}
        {selected && (
          <div className="lg:col-span-4 bg-white border border-[#e7eaf0] rounded-[12px] p-5 space-y-5">
            <div>
              <h2 className="text-[15px] font-semibold text-[#171c25]">
                {isAr ? 'ملف المستخدم' : 'User profile'}
              </h2>
              <div className="mt-3 flex items-center gap-2">
                <Badge variant={selected.role === 'admin' ? 'info' : 'neutral'}>
                  {selected.role === 'admin' ? (isAr ? 'مشرف' : 'Admin') : (isAr ? 'مستخدم عادي' : 'Regular User')}
                </Badge>
                <Badge variant={selected.accountStatus === 'active' ? 'success' : 'danger'}>
                  {selected.accountStatus}
                </Badge>
              </div>
              <div className="text-[20px] font-bold text-[#171c25] mt-2">{selected.fullName}</div>
              <div className="text-[12px] text-[#667085]">@{selected.username} · {selected.email}</div>
              <div className="text-[11px] text-[#94a3b8] mt-1">{selected.phoneNumber}</div>
            </div>

            <div className="space-y-2 border-y border-[#e7eaf0] py-4 text-[12px]">
              <div className="flex justify-between">
                <span className="text-[#667085]">{isAr ? 'تاريخ التسجيل' : 'Registered'}</span>
                <span className="font-medium text-[#171c25]">{selected.registrationDate}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#667085]">{isAr ? 'آخر دخول' : 'Last login'}</span>
                <span className="font-medium text-[#171c25]">{selected.lastLogin}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-[#667085]">{isAr ? 'نقاط السمعة' : 'Reputation'}</span>
                <span className="font-semibold text-[#171c25]">{selected.reputationScore}</span>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-2.5 pt-1">
              <button
                type="button"
                onClick={handleOpenEdit}
                className="h-[38px] bg-[#fbc002] hover:bg-[#e5af02] rounded-[8px] text-[12px] font-semibold text-[#171c25] cursor-pointer"
              >
                {isAr ? 'تعديل الحساب' : 'Edit account'}
              </button>
              <button
                type="button"
                onClick={() =>
                  handleStatusChange(selected.accountStatus === 'active' ? 'suspended' : 'active')
                }
                className="h-[38px] bg-white border border-[#e7eaf0] hover:bg-[#f7f8fa] rounded-[8px] text-[12px] font-semibold text-[#171c25] cursor-pointer"
              >
                {selected.accountStatus === 'active'
                  ? isAr ? 'إيقاف' : 'Suspend'
                  : isAr ? 'تفعيل' : 'Activate'}
              </button>
              <button
                type="button"
                onClick={() => handleStatusChange('banned')}
                className="col-span-2 h-[38px] bg-white border border-[#e7eaf0] hover:bg-[#f7f8fa] rounded-[8px] text-[12px] font-semibold text-[#b13d31] cursor-pointer"
              >
                {isAr ? 'تعطيل / حظر الحساب' : 'Deactivate / Ban'}
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Add User Modal */}
      {showAddModal && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white border border-[#e7eaf0] rounded-[12px] w-full max-w-md p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-[16px] font-bold text-[#171c25]">
                {isAr ? 'إضافة مستخدم جديد' : 'Add New User'}
              </h3>
              <button type="button" onClick={() => setShowAddModal(false)} className="cursor-pointer">
                <X className="w-4 h-4 text-[#667085]" />
              </button>
            </div>

            {modalError && (
              <div className="p-2.5 rounded bg-red-50 border border-red-200 text-red-700 text-[12px]">
                {modalError}
              </div>
            )}

            <form onSubmit={handleCreateUser} className="space-y-3 text-[12px]">
              <input
                type="text"
                required
                placeholder={isAr ? 'الاسم الكامل' : 'Full Name'}
                value={addForm.fullName}
                onChange={(e) => setAddForm({ ...addForm, fullName: e.target.value })}
                className="w-full h-[38px] px-3 border border-[#e7eaf0] rounded-[8px] outline-none"
              />
              <input
                type="text"
                required
                placeholder={isAr ? 'اسم المستخدم (username)' : 'Username'}
                value={addForm.username}
                onChange={(e) => setAddForm({ ...addForm, username: e.target.value })}
                className="w-full h-[38px] px-3 border border-[#e7eaf0] rounded-[8px] outline-none"
              />
              <input
                type="email"
                required
                placeholder={isAr ? 'البريد الإلكتروني' : 'Email'}
                value={addForm.email}
                onChange={(e) => setAddForm({ ...addForm, email: e.target.value })}
                className="w-full h-[38px] px-3 border border-[#e7eaf0] rounded-[8px] outline-none"
              />
              <input
                type="text"
                required
                placeholder={isAr ? 'رقم الموبايل المصري (010...)' : 'Phone Number (e.g. 01012345678)'}
                value={addForm.phoneNumber}
                onChange={(e) => setAddForm({ ...addForm, phoneNumber: e.target.value })}
                className="w-full h-[38px] px-3 border border-[#e7eaf0] rounded-[8px] outline-none"
              />
              <input
                type="password"
                required
                placeholder={isAr ? 'كلمة المرور' : 'Password'}
                value={addForm.password}
                onChange={(e) => setAddForm({ ...addForm, password: e.target.value })}
                className="w-full h-[38px] px-3 border border-[#e7eaf0] rounded-[8px] outline-none"
              />
              <div className="grid grid-cols-2 gap-3">
                <input
                  type="date"
                  required
                  value={addForm.dateOfBirth}
                  onChange={(e) => setAddForm({ ...addForm, dateOfBirth: e.target.value })}
                  className="w-full h-[38px] px-3 border border-[#e7eaf0] rounded-[8px] outline-none"
                />
                <select
                  value={addForm.role}
                  onChange={(e) => setAddForm({ ...addForm, role: e.target.value as 'user' | 'admin' })}
                  className="w-full h-[38px] px-3 border border-[#e7eaf0] rounded-[8px] outline-none"
                >
                  <option value="user">{isAr ? 'مستخدم عادي' : 'Regular User'}</option>
                  <option value="admin">{isAr ? 'مشرف (Admin)' : 'Admin'}</option>
                </select>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowAddModal(false)}
                  className="h-[38px] px-4 border border-[#e7eaf0] rounded-[8px] font-semibold cursor-pointer"
                >
                  {isAr ? 'إلغاء' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="h-[38px] px-5 bg-[#fbc002] hover:bg-[#e5af02] rounded-[8px] font-semibold text-[#171c25] cursor-pointer"
                >
                  {submitting ? '...' : isAr ? 'إنشاء' : 'Create'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Edit User Modal */}
      {showEditModal && selected && (
        <div className="fixed inset-0 z-50 bg-black/40 flex items-center justify-center p-4">
          <div className="bg-white border border-[#e7eaf0] rounded-[12px] w-full max-w-md p-6 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-[16px] font-bold text-[#171c25]">
                {isAr ? 'تعديل حساب المستخدم' : 'Edit User'}
              </h3>
              <button type="button" onClick={() => setShowEditModal(false)} className="cursor-pointer">
                <X className="w-4 h-4 text-[#667085]" />
              </button>
            </div>

            {modalError && (
              <div className="p-2.5 rounded bg-red-50 border border-red-200 text-red-700 text-[12px]">
                {modalError}
              </div>
            )}

            <form onSubmit={handleSaveEdit} className="space-y-3 text-[12px]">
              <input
                type="text"
                required
                value={editForm.fullName}
                onChange={(e) => setEditForm({ ...editForm, fullName: e.target.value })}
                className="w-full h-[38px] px-3 border border-[#e7eaf0] rounded-[8px] outline-none"
              />
              <input
                type="text"
                required
                value={editForm.phoneNumber}
                onChange={(e) => setEditForm({ ...editForm, phoneNumber: e.target.value })}
                className="w-full h-[38px] px-3 border border-[#e7eaf0] rounded-[8px] outline-none"
              />
              <div className="grid grid-cols-2 gap-3">
                <select
                  value={editForm.role}
                  onChange={(e) => setEditForm({ ...editForm, role: e.target.value as 'user' | 'admin' })}
                  className="w-full h-[38px] px-3 border border-[#e7eaf0] rounded-[8px] outline-none"
                >
                  <option value="user">{isAr ? 'مستخدم عادي' : 'Regular User'}</option>
                  <option value="admin">{isAr ? 'مشرف (Admin)' : 'Admin'}</option>
                </select>
                <select
                  value={editForm.accountStatus}
                  onChange={(e) => setEditForm({ ...editForm, accountStatus: e.target.value as any })}
                  className="w-full h-[38px] px-3 border border-[#e7eaf0] rounded-[8px] outline-none"
                >
                  <option value="active">{isAr ? 'نشط' : 'Active'}</option>
                  <option value="suspended">{isAr ? 'موقوف' : 'Suspended'}</option>
                  <option value="banned">{isAr ? 'محظور' : 'Banned'}</option>
                </select>
              </div>
              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setShowEditModal(false)}
                  className="h-[38px] px-4 border border-[#e7eaf0] rounded-[8px] font-semibold cursor-pointer"
                >
                  {isAr ? 'إلغاء' : 'Cancel'}
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="h-[38px] px-5 bg-[#fbc002] hover:bg-[#e5af02] rounded-[8px] font-semibold text-[#171c25] cursor-pointer"
                >
                  {submitting ? '...' : isAr ? 'حفظ' : 'Save'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
