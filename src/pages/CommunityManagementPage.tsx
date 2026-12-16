import { useCallback, useEffect, useState } from 'react';
import { Search, Trash2 } from 'lucide-react';
import { Badge } from '../components/Badge';
import { api } from '../api/client';
import { useLang } from '../i18n';

type PostTab = 'all' | 'pending' | 'approved' | 'rejected';

interface PostRow {
  id: string;
  content: string;
  postType: string;
  mediaUrl?: string;
  location?: string;
  date: string;
  authorName: string;
  authorUsername: string;
  status: 'pending' | 'approved' | 'rejected';
}

export function CommunityManagementPage() {
  const isAr = useLang() === 'ar';
  const [posts, setPosts] = useState<PostRow[]>([]);
  const [tab, setTab] = useState<PostTab>('all');
  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState<string>('');
  const [actionMsg, setActionMsg] = useState<string | null>(null);

  const loadPosts = useCallback(() => {
    api
      .getAdminPosts(tab)
      .then((res) => {
        const list = res?.posts || [];
        const mapped: PostRow[] = list.map((p: any) => ({
          id: p._id,
          content: p.content || '',
          postType: p.postType || 'general',
          mediaUrl: p.mediaUrl,
          location: p.location || '',
          date: p.createdAt ? new Date(p.createdAt).toLocaleString() : '—',
          authorName: p.user?.fullName || 'User',
          authorUsername: p.user?.username || '',
          status: p.status || 'pending',
        }));
        setPosts(mapped);
        setSelectedId((prev) => (mapped.some((m) => m.id === prev) ? prev : mapped[0]?.id || ''));
      })
      .catch(() => {});
  }, [tab]);

  useEffect(() => {
    loadPosts();
    const timer = setInterval(loadPosts, 15000);
    return () => clearInterval(timer);
  }, [loadPosts]);

  const filtered = posts.filter((p) => {
    if (!search) return true;
    const q = search.toLowerCase();
    return (
      p.content.toLowerCase().includes(q) ||
      p.authorName.toLowerCase().includes(q) ||
      p.authorUsername.toLowerCase().includes(q)
    );
  });

  const selected = filtered.find((p) => p.id === selectedId) || filtered[0];

  const handleReview = async (decision: 'approved' | 'rejected' | 'pending') => {
    if (!selected) return;
    try {
      await api.reviewPost(selected.id, decision as 'approved' | 'rejected');
      loadPosts();
      setActionMsg(
        decision === 'approved'
          ? isAr ? 'تم اعتماد المنشور ونشره للمجتمع' : 'Post approved'
          : decision === 'rejected'
          ? isAr ? 'تم رفض المنشور' : 'Post rejected'
          : isAr ? 'تمت إعادة المنشور إلى قيد المراجعة' : 'Post moved to pending'
      );
      setTimeout(() => setActionMsg(null), 3000);
    } catch (err) {
      setActionMsg(err instanceof Error ? err.message : 'Action failed');
    }
  };

  const handleDelete = async () => {
    if (!selected) return;
    const ok = window.confirm(
      isAr ? 'هل أنت متأكد من حذف هذا المنشور نهائياً؟' : 'Delete this post permanently?'
    );
    if (!ok) return;
    try {
      await api.deletePost(selected.id);
      loadPosts();
      setActionMsg(isAr ? 'تم حذف المنشور' : 'Post deleted');
      setTimeout(() => setActionMsg(null), 3000);
    } catch (err) {
      setActionMsg(err instanceof Error ? err.message : 'Delete failed');
    }
  };

  return (
    <div className="space-y-5">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-[28px] font-bold text-[#171c25] tracking-tight leading-[1.3]">
            {isAr ? 'إدارة المجتمع' : 'Community Management'}
          </h1>
          <p className="text-[13px] text-[#667085] mt-1">
            {isAr
              ? 'مراجعة واعتماد منشورات المستخدمين الواردة من تطبيق الموبايل.'
              : 'Moderate and review community posts submitted from the mobile app.'}
          </p>
        </div>
        {actionMsg && <span className="text-[13px] font-medium text-[#217a4d]">{actionMsg}</span>}
      </div>

      {/* Filter Bar */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2.5">
          {(
            [
              { id: 'all', label: isAr ? 'الكل' : 'All' },
              { id: 'pending', label: isAr ? 'قيد المراجعة' : 'Pending' },
              { id: 'approved', label: isAr ? 'مقبولة' : 'Approved' },
              { id: 'rejected', label: isAr ? 'مرفوضة' : 'Rejected' },
            ] as const
          ).map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTab(t.id)}
              className={`h-[34px] px-4 rounded-[8px] text-[12px] border cursor-pointer ${
                tab === t.id
                  ? 'bg-[#fff0b3] border-[#fbc002] font-semibold text-[#171c25]'
                  : 'bg-white border-[#e7eaf0] font-medium text-[#667085]'
              }`}
            >
              {t.label}
            </button>
          ))}
        </div>

        <div className="relative">
          <Search className="w-4 h-4 text-[#94a3b8] absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={isAr ? 'ابحث عن المنشورات أو الكتّاب' : 'Search posts or authors'}
            className="h-[36px] pl-9 pr-3 bg-white border border-[#e7eaf0] rounded-[8px] text-[12px] text-[#171c25] outline-none"
          />
        </div>
      </div>

      {/* Table */}
      <div className="bg-white border border-[#e7eaf0] rounded-[12px] overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-[#e7eaf0] text-[11px] font-medium text-[#667085]">
                <th className="py-3 px-4">{isAr ? 'المنشور / المحتوى' : 'Post / Content'}</th>
                <th className="py-3 px-3">{isAr ? 'الكاتب' : 'Author'}</th>
                <th className="py-3 px-3">{isAr ? 'النوع' : 'Type'}</th>
                <th className="py-3 px-3">{isAr ? 'الحالة' : 'Status'}</th>
                <th className="py-3 px-4">{isAr ? 'الإجراء' : 'Action'}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#e7eaf0] text-[12px]">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-8 text-center text-[#667085]">
                    {isAr ? 'لا توجد منشورات في هذا القسم' : 'No posts in this queue'}
                  </td>
                </tr>
              ) : (
                filtered.map((p) => (
                  <tr
                    key={p.id}
                    onClick={() => setSelectedId(p.id)}
                    className={`cursor-pointer transition-colors ${
                      selected?.id === p.id ? 'bg-[#fff9e6]' : 'hover:bg-[#f7f8fa]'
                    }`}
                  >
                    <td className="py-3 px-4">
                      <div className="font-semibold text-[#171c25] line-clamp-1">
                        {p.content || (isAr ? 'منشور وسائط' : 'Media post')}
                      </div>
                      <div className="text-[11px] text-[#667085]">{p.date}</div>
                    </td>
                    <td className="py-3 px-3 text-[#536174]">
                      {p.authorName} {p.authorUsername ? `(@${p.authorUsername})` : ''}
                    </td>
                    <td className="py-3 px-3 text-[#536174]">{p.postType}</td>
                    <td className="py-3 px-3">
                      <Badge
                        variant={
                          p.status === 'approved'
                            ? 'success'
                            : p.status === 'rejected'
                            ? 'danger'
                            : 'warning'
                        }
                      >
                        {p.status}
                      </Badge>
                    </td>
                    <td className="py-3 px-4 font-semibold text-[#171c25]">
                      {isAr ? 'مراجعة ←' : 'Review →'}
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Selected Post Detail */}
      {selected && (
        <div className="bg-white border border-[#e7eaf0] rounded-[12px] p-5 space-y-4">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 className="text-[16px] font-bold text-[#171c25]">{selected.authorName}</h2>
              <p className="text-[12px] text-[#667085] mt-0.5">
                {selected.date} {selected.location ? `· ${selected.location}` : ''}
              </p>
            </div>
            <Badge
              variant={
                selected.status === 'approved'
                  ? 'success'
                  : selected.status === 'rejected'
                  ? 'danger'
                  : 'warning'
              }
            >
              {selected.status}
            </Badge>
          </div>

          {selected.content && (
            <div className="bg-[#f7f8fa] border border-[#e7eaf0] rounded-[8px] p-4 text-[13px] text-[#171c25]">
              {selected.content}
            </div>
          )}

          {selected.mediaUrl && (
            <img
              src={selected.mediaUrl}
              alt="Post media"
              className="max-h-60 rounded-[8px] border border-[#e7eaf0] object-cover"
            />
          )}

          <div className="flex flex-wrap items-center gap-2.5 pt-1">
            {selected.status !== 'approved' && (
              <button
                type="button"
                onClick={() => handleReview('approved')}
                className="h-[38px] px-4 bg-[#fbc002] hover:bg-[#e5af02] rounded-[8px] text-[12px] font-semibold text-[#171c25] cursor-pointer"
              >
                {isAr ? 'اعتماد المنشور' : 'Approve post'}
              </button>
            )}
            {selected.status !== 'rejected' && (
              <button
                type="button"
                onClick={() => handleReview('rejected')}
                className="h-[38px] px-4 bg-white border border-[#e7eaf0] hover:bg-[#f7f8fa] rounded-[8px] text-[12px] font-semibold text-[#b13d31] cursor-pointer"
              >
                {isAr ? 'رفض المنشور' : 'Reject post'}
              </button>
            )}
            {selected.status !== 'pending' && (
              <button
                type="button"
                onClick={() => handleReview('pending')}
                className="h-[38px] px-4 bg-white border border-[#e7eaf0] hover:bg-[#f7f8fa] rounded-[8px] text-[12px] font-semibold text-[#171c25] cursor-pointer"
              >
                {isAr ? 'إعادة لقيد المراجعة' : 'Set pending'}
              </button>
            )}
            <button
              type="button"
              onClick={handleDelete}
              className="h-[38px] px-4 bg-white border border-[#e7eaf0] hover:bg-[#f7f8fa] rounded-[8px] text-[12px] font-semibold text-[#b13d31] inline-flex items-center gap-1.5 cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              {isAr ? 'حذف المنشور' : 'Delete post'}
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
