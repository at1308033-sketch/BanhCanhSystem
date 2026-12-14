import React, { useState } from 'react';
import { User } from '../types';
import { ApiService } from '../services/api';
import { getUserTier, MEMBERSHIP_TIERS, formatVND, getVouchersForTier, claimVoucher } from '../services/membership';
import { formatUserCode } from '../utils/codes';
import { demoPost, getCsrfDemoMode } from '../services/csrf-demo';
import { User as UserIcon, Phone, Mail, MapPin, Lock, Save, X, Camera, Calendar, ShoppingBag, Award, Gift, Star, TrendingUp, Ticket, Copy, Check, LogOut } from 'lucide-react';

interface ProfileSectionProps {
  user: User;
  isBackendConnected: boolean;
  onUpdateUser?: (user: Partial<User>) => void;
  onLogout?: () => void;
  orderCount?: number;
  onRefresh?: () => Promise<void>;
}

export function ProfileSection({ user, isBackendConnected, onUpdateUser, onLogout, orderCount = 0, onRefresh }: ProfileSectionProps) {
  const [editing, setEditing] = useState(false);
  const [form, setForm] = useState({ fullName: user.fullName || '', phone: user.phone || '', address: user.address || '', email: user.email || '', avatarUrl: user.avatarUrl || '' });
  const [pwForm, setPwForm] = useState({ oldPassword: '', newPassword: '', confirmPassword: '' });
  const [voucherMsg, setVoucherMsg] = useState('');
  const [profileVouchers, setProfileVouchers] = useState<any[]>([]);
  const [claiming, setClaiming] = useState(false);
  const [showPwForm, setShowPwForm] = useState(false);
  const [msg, setMsg] = useState<{ type: 'success' | 'error'; text: string } | null>(null);
  const [saving, setSaving] = useState(false);
  const [copiedCode, setCopiedCode] = useState(false);
  const displayUserCode = formatUserCode(user.id, user.userCode);

  React.useEffect(() => {
    if (!editing) setForm({ fullName: user.fullName || '', phone: user.phone || '', address: user.address || '', email: user.email || '', avatarUrl: user.avatarUrl || '' });
  }, [editing, user.fullName, user.phone, user.address, user.email, user.avatarUrl]);

  const refresh = async (reset = false) => {
    setSaving(true); setMsg(null);
    try {
      if (reset) {
        const response = await demoPost('/api/reset');
        if (!response.ok) throw new Error('Không thể khôi phục địa chỉ mẫu');
      }
      await onRefresh?.();
      setMsg({ type: 'success', text: reset ? 'Đã khôi phục địa chỉ mẫu.' : 'Đã tải lại thông tin từ máy chủ.' });
    } catch (error) {
      setMsg({ type: 'error', text: error instanceof Error ? error.message : 'Không thể tải lại thông tin' });
    } finally { setSaving(false); }
  };

  const profileTier = getUserTier(user.total_spent || 0, user.total_orders || 0);

  React.useEffect(() => {
    if (profileTier.voucherCount > 0) {
      const userIdNum = Number(user.id);
      if (isBackendConnected && !isNaN(userIdNum)) {
        getVouchersForTier(profileTier, userIdNum).then(setProfileVouchers).catch(() => {});
      } else {
        getVouchersForTier(profileTier).then(setProfileVouchers).catch(() => {});
      }
    }
  }, [user.id, profileTier.id, isBackendConnected]);

  const handleSave = async () => {
    setSaving(true);
    setMsg(null);
    try {
      if (isBackendConnected) {
        const updated = await ApiService.updateUser(user.id, { fullName: form.fullName, phone: form.phone, address: form.address, email: form.email });
        if (onUpdateUser) onUpdateUser({ fullName: updated.fullName, phone: updated.phone, address: updated.address, email: updated.email, avatarUrl: updated.avatarUrl });
      } else {
        if (onUpdateUser) onUpdateUser(form);
      }
      setMsg({ type: 'success', text: 'Đã cập nhật thông tin thành công!' });
      setTimeout(() => setMsg(null), 3000);
      setEditing(false);
    } catch (err: any) {
      setMsg({ type: 'error', text: err.message || 'Lỗi khi cập nhật' });
    } finally {
      setSaving(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (pwForm.newPassword !== pwForm.confirmPassword) { setMsg({ type: 'error', text: 'Mật khẩu mới không khớp!' }); return; }
    if (pwForm.newPassword.length < 6) { setMsg({ type: 'error', text: 'Mật khẩu phải có ít nhất 6 ký tự!' }); return; }
    setSaving(true); setMsg(null);
    try {
      if (isBackendConnected) await ApiService.changePassword(user.id, pwForm.oldPassword, pwForm.newPassword);
      setMsg({ type: 'success', text: 'Đã đổi mật khẩu thành công!' });
      setTimeout(() => setMsg(null), 3000);
      setPwForm({ oldPassword: '', newPassword: '', confirmPassword: '' }); setShowPwForm(false);
    } catch (err: any) { setMsg({ type: 'error', text: err.message || 'Lỗi khi đổi mật khẩu' }); }
    finally { setSaving(false); }
  };

  const inputClass = "w-full text-sm p-3 rounded-lg border border-[#D4BC96] dark:border-[#4A2E1E] bg-white dark:bg-[#160D09] text-[#2B170E] dark:text-[#FAF3E6] focus:outline-none focus:ring-2 focus:ring-[#C88A2E]/40 focus:border-[#9A5B13] transition-all duration-200 placeholder:text-[#9C8269]";
  const labelClass = "text-[11px] font-bold text-[#6B503B] dark:text-[#CDBB9E] uppercase tracking-wider mb-1.5 flex items-center gap-1.5";
  const statCardClass = "bg-[#FDF8EF] dark:bg-[#1E120C] rounded-xl border border-[#D4BC96] dark:border-[#3D2518] p-4 text-center shadow-xs";
  const initial = (user.fullName || user.username).charAt(0).toUpperCase();

  return (
    <div className="w-full space-y-6">
      {/* COVER + AVATAR BANNER — Full-width wood-grain header */}
      <div className="relative bg-[#FDF8EF] dark:bg-[#1E120C] rounded-2xl border border-[#D4BC96] dark:border-[#3D2518] overflow-hidden shadow-sm">
        <div className="h-28 sm:h-36 surface-wood-dark border-b border-[#C88A2E]/45 relative">
          <div className="absolute inset-0 bg-gradient-to-r from-black/25 via-transparent to-black/25 pointer-events-none" />
        </div>
        <div className="px-5 sm:px-8 pb-6 pt-5">
          <div className="flex flex-col sm:flex-row sm:flex-wrap items-center sm:items-end gap-4 relative z-10">
            <div className="relative group -mt-16 sm:-mt-20">
              <div className="w-24 h-24 sm:w-28 sm:h-28 rounded-2xl border-4 border-[#FDF8EF] dark:border-[#1E120C] bg-[#A82A1D] flex items-center justify-center text-3xl sm:text-4xl font-serif font-black text-[#FAF3E6] shadow-lg shrink-0 overflow-hidden">
                {user.avatarUrl ? (
                  <img src={user.avatarUrl} alt="" className="w-full h-full object-cover" />
                ) : (
                  initial
                )}
              </div>
              {editing && (
                <label className="absolute -bottom-1 -right-1 w-8 h-8 rounded-full bg-[#C88A2E] border-2 border-[#FDF8EF] dark:border-[#1E120C] flex items-center justify-center cursor-pointer hover:bg-[#9A5B13] transition-colors shadow-md">
                  <Camera className="w-4 h-4 text-white" />
                  <input type="text" value={form.avatarUrl} onChange={e => setForm(p => ({ ...p, avatarUrl: e.target.value }))} className="hidden" />
                </label>
              )}
            </div>
            <div className="text-center sm:text-left flex-1 min-w-0 sm:min-w-[180px] mt-2 sm:mt-0">
              {editing ? (
                <input type="text" value={form.fullName} onChange={e => setForm(p => ({ ...p, fullName: e.target.value }))} placeholder="Họ và tên" className="text-lg sm:text-xl font-bold bg-transparent border-b-2 border-[#C88A2E] text-[#2B170E] dark:text-[#FAF3E6] focus:outline-none w-full sm:w-auto placeholder:text-[#9C8269]" />
              ) : (
                <>
                  <h2 className="font-serif text-xl sm:text-2xl font-bold text-[#2B170E] dark:text-[#FAF3E6]">{user.fullName || user.username}</h2>
                  <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2 mt-1">
                    <p className="text-xs text-[#6B503B] dark:text-[#CDBB9E]">@{user.username}</p>
                    {displayUserCode && (
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard?.writeText(displayUserCode).catch(() => {});
                          setCopiedCode(true);
                          setTimeout(() => setCopiedCode(false), 1800);
                        }}
                        title="Sao chép mã người dùng"
                        className="inline-flex items-center gap-1 text-[11px] font-mono font-bold px-2 py-0.5 rounded-md bg-[#F3E7D3] dark:bg-[#2C1B12] text-[#7A3F0E] dark:text-[#E3B463] border border-[#D4BC96] dark:border-[#4A2E1E] hover:border-[#9A5B13] transition-colors cursor-pointer"
                      >
                        <span>Mã KH: {displayUserCode}</span>
                        {copiedCode ? <Check className="w-3 h-3 text-emerald-600" /> : <Copy className="w-3 h-3 opacity-70" />}
                      </button>
                    )}
                  </div>
                </>
              )}
            </div>
            <div className="flex flex-wrap gap-2 shrink-0 sm:w-full xl:w-auto sm:justify-end">
              {onRefresh && !editing && <button type="button" onClick={() => refresh()} disabled={saving} className="px-4 py-2.5 rounded-lg border border-[#D4BC96] text-xs font-bold text-[#6B503B] dark:text-[#CDBB9E] cursor-pointer disabled:opacity-50">Tải lại thông tin</button>}
              {!editing ? (
                <>
                  <button type="button" onClick={() => setEditing(true)} className="bg-[#A82A1D] hover:bg-[#8E2217] text-[#FAF3E6] text-xs font-bold px-4 py-2.5 rounded-lg transition-all duration-200 shadow-sm hover:shadow-md cursor-pointer flex items-center gap-1.5 border border-[#E3B463]/35">
                    <UserIcon className="w-3.5 h-3.5" /> Chỉnh Sửa
                  </button>
                  {onLogout && (
                    <button type="button" onClick={onLogout} className="px-4 py-2.5 rounded-lg border border-[#D4BC96] dark:border-[#4A2E1E] bg-white/85 dark:bg-[#160D09] text-xs font-bold text-[#A82A1D] dark:text-red-400 hover:bg-red-50 dark:hover:bg-red-950/30 transition-colors cursor-pointer flex items-center gap-1.5">
                      <LogOut className="w-3.5 h-3.5" /> Đăng xuất
                    </button>
                  )}
                </>
              ) : (
                <>
                  <button onClick={() => { setEditing(false); setForm({ fullName: user.fullName || '', phone: user.phone || '', address: user.address || '', email: user.email || '', avatarUrl: user.avatarUrl || '' }); }} className="px-4 py-2.5 rounded-lg border border-[#D4BC96] dark:border-[#4A2E1E] text-xs font-bold text-[#3B2518] dark:text-[#EADBC7] hover:bg-[#EFE3CE] dark:hover:bg-[#2A1810] transition-colors cursor-pointer flex items-center gap-1.5">
                    <X className="w-3.5 h-3.5" /> Hủy
                  </button>
                  <button onClick={handleSave} disabled={saving} className="bg-[#2B170E] dark:bg-[#E3B463] text-[#FAF3E6] dark:text-[#1D0F0A] px-4 py-2.5 rounded-lg text-xs font-bold hover:opacity-90 disabled:opacity-50 transition-all cursor-pointer flex items-center gap-1.5 shadow-sm">
                    <Save className="w-3.5 h-3.5" /> {saving ? 'Đang lưu...' : 'Lưu'}
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* TOAST */}
      {getCsrfDemoMode() && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[#D4BC96] bg-[#FDF8EF] dark:bg-[#1E120C] p-4 text-xs text-[#6B503B] dark:text-[#CDBB9E]">
          <span>Địa chỉ được lưu trong bảng users của database local.</span>
          <div className="flex flex-wrap gap-4">
            <a className="font-bold underline" href="/__csrf-demo/database-proof" target="_blank" rel="noopener">Xem bản ghi database ↗</a>
            <button type="button" disabled={saving} onClick={() => refresh(true)} className="font-bold cursor-pointer disabled:opacity-50">Khôi phục địa chỉ mẫu</button>
          </div>
        </div>
      )}
      {msg && (
        <div role="status" className={`flex items-center gap-3 p-4 rounded-xl text-xs font-bold shadow-sm border ${
          msg.type === 'success'
            ? 'bg-emerald-50 dark:bg-emerald-950/30 text-emerald-800 dark:text-emerald-300 border-emerald-200 dark:border-emerald-900/40'
            : 'bg-red-50 dark:bg-red-950/30 text-red-800 dark:text-red-300 border-red-200 dark:border-red-900/40'
        }`}>
          <span>{msg.text}</span>
        </div>
      )}

      {/* MAIN 12-COLUMN FULL-WIDTH GRID */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* LEFT COLUMN (7 cols): THÔNG TIN CÁ NHÂN + BẢO MẬT */}
        <div className="lg:col-span-7 space-y-6">
          {/* THÔNG TIN CÁ NHÂN */}
          <div className="bg-[#FDF8EF] dark:bg-[#1E120C] rounded-2xl border border-[#D4BC96] dark:border-[#3D2518] shadow-sm overflow-hidden">
            <div className="px-6 py-4 border-b border-[#D4BC96]/70 dark:border-[#3D2518] bg-[#F3E7D3]/70 dark:bg-[#160D09] flex items-center gap-2">
              <UserIcon className="w-4 h-4 text-[#9A5B13] dark:text-[#E3B463]" />
              <h3 className="font-serif font-bold text-base text-[#2B170E] dark:text-[#FAF3E6]">Thông Tin Cá Nhân</h3>
            </div>
            <div className="p-6 space-y-5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div>
                  <label className={labelClass}><UserIcon className="w-3 h-3" /> Họ Và Tên</label>
                  {editing ? (
                    <input type="text" value={form.fullName} onChange={e => setForm(p => ({ ...p, fullName: e.target.value }))} placeholder="Nguyễn Văn A" className={inputClass} />
                  ) : (
                    <div className="flex items-center gap-3 p-3.5 rounded-xl bg-white/80 dark:bg-[#160D09] border border-[#E2CFAF] dark:border-[#3D2518]">
                      <div className="w-9 h-9 rounded-lg bg-[#9A5B13]/12 flex items-center justify-center text-sm shrink-0"><UserIcon className="w-4 h-4 text-[#9A5B13] dark:text-[#E3B463]" /></div>
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-[#2B170E] dark:text-[#FAF3E6] truncate">{user.fullName || <span className="italic text-[#9C8269] font-normal">Chưa cập nhật</span>}</p>
                        <p className="text-[10px] text-[#6B503B] dark:text-[#B89D7A]">Tên hiển thị của bạn</p>
                      </div>
                    </div>
                  )}
                </div>
                <div>
                  <label className={labelClass}><Mail className="w-3 h-3" /> Email</label>
                  {editing ? (
                    <input type="email" value={form.email} onChange={e => setForm(p => ({ ...p, email: e.target.value }))} placeholder="email@example.com" className={inputClass + (form.email !== user.email ? ' border-[#C88A2E]' : '')} />
                  ) : (
                    <div className="flex items-center gap-3 p-3.5 rounded-xl bg-white/80 dark:bg-[#160D09] border border-[#E2CFAF] dark:border-[#3D2518]">
                      <div className="w-9 h-9 rounded-lg bg-[#9A5B13]/12 flex items-center justify-center text-sm shrink-0"><Mail className="w-4 h-4 text-[#9A5B13] dark:text-[#E3B463]" /></div>
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-[#2B170E] dark:text-[#FAF3E6] truncate">{user.email}</p>
                        <p className="text-[10px] text-[#6B503B] dark:text-[#B89D7A]">Địa chỉ email đăng ký</p>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div>
                  <label className={labelClass}><Phone className="w-3 h-3" /> Số Điện Thoại</label>
                  {editing ? (
                    <input type="text" value={form.phone} onChange={e => setForm(p => ({ ...p, phone: e.target.value }))} placeholder="0912 345 678" className={inputClass} />
                  ) : (
                    <div className="flex items-center gap-3 p-3.5 rounded-xl bg-white/80 dark:bg-[#160D09] border border-[#E2CFAF] dark:border-[#3D2518]">
                      <div className="w-9 h-9 rounded-lg bg-[#9A5B13]/12 flex items-center justify-center text-sm shrink-0"><Phone className="w-4 h-4 text-[#9A5B13] dark:text-[#E3B463]" /></div>
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-[#2B170E] dark:text-[#FAF3E6]">{user.phone || <span className="italic text-[#9C8269] font-normal">Chưa cập nhật</span>}</p>
                        <p className="text-[10px] text-[#6B503B] dark:text-[#B89D7A]">Liên hệ khi giao hàng</p>
                      </div>
                    </div>
                  )}
                </div>
                <div>
                  <label className={labelClass}><MapPin className="w-3 h-3" /> Địa Chỉ Giao Hàng</label>
                  {editing ? (
                    <textarea aria-label="Địa chỉ giao hàng" value={form.address} onChange={e => setForm(p => ({ ...p, address: e.target.value }))} placeholder="Số nhà, đường, phường/xã..." className={inputClass + " resize-none"} rows={2} />
                  ) : (
                    <div className="flex items-start gap-3 p-3.5 rounded-xl bg-white/80 dark:bg-[#160D09] border border-[#E2CFAF] dark:border-[#3D2518]">
                      <div className="w-9 h-9 rounded-lg bg-[#9A5B13]/12 flex items-center justify-center text-sm shrink-0 mt-0.5"><MapPin className="w-4 h-4 text-[#9A5B13] dark:text-[#E3B463]" /></div>
                      <div className="min-w-0">
                        <p className="text-sm font-bold text-[#2B170E] dark:text-[#FAF3E6]">{user.address || <span className="italic text-[#9C8269] font-normal">Chưa cập nhật</span>}</p>
                        <p className="text-[10px] text-[#6B503B] dark:text-[#B89D7A]">Địa chỉ mặc định</p>
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {editing && (
                <div>
                  <label className={labelClass}><Camera className="w-3 h-3" /> Ảnh Đại Diện (URL)</label>
                  <input type="text" value={form.avatarUrl} onChange={e => setForm(p => ({ ...p, avatarUrl: e.target.value }))} placeholder="https://example.com/avatar.jpg" className={inputClass} />
                </div>
              )}
            </div>
          </div>

          {/* BẢO MẬT */}
          <div className="bg-[#FDF8EF] dark:bg-[#1E120C] rounded-2xl border border-[#D4BC96] dark:border-[#3D2518] shadow-sm overflow-hidden">
            <div className="px-6 py-4 border-b border-[#D4BC96]/70 dark:border-[#3D2518] bg-[#F3E7D3]/70 dark:bg-[#160D09] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Lock className="w-4 h-4 text-[#9A5B13] dark:text-[#E3B463]" />
                <h3 className="font-serif font-bold text-base text-[#2B170E] dark:text-[#FAF3E6]">Bảo Mật</h3>
              </div>
              {!showPwForm && (
                <button onClick={() => setShowPwForm(true)} className="text-xs bg-[#A82A1D] hover:bg-[#8E2217] text-[#FAF3E6] px-3.5 py-1.5 rounded-lg font-bold transition-all cursor-pointer flex items-center gap-1.5">
                  <Lock className="w-3.5 h-3.5" /> Đổi Mật Khẩu
                </button>
              )}
            </div>
            <div className="p-6">
              {!showPwForm ? (
                <div className="flex items-center gap-3 p-4 rounded-xl bg-white/80 dark:bg-[#160D09] border border-[#E2CFAF] dark:border-[#3D2518] text-xs text-[#6B503B] dark:text-[#CDBB9E]">
                  <Lock className="w-5 h-5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                  <span>Mật khẩu của bạn được bảo vệ an toàn. Nên đổi mật khẩu định kỳ để tăng cường bảo mật.</span>
                </div>
              ) : (
                <form onSubmit={handleChangePassword} className="space-y-4 w-full">
                  <div>
                    <label className={labelClass}>Mật Khẩu Hiện Tại</label>
                    <input type="password" required value={pwForm.oldPassword} onChange={e => setPwForm(p => ({ ...p, oldPassword: e.target.value }))} placeholder="••••••••" className={inputClass} />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label className={labelClass}>Mật Khẩu Mới</label>
                      <input type="password" required minLength={6} value={pwForm.newPassword} onChange={e => setPwForm(p => ({ ...p, newPassword: e.target.value }))} placeholder="Tối thiểu 6 ký tự" className={inputClass} />
                    </div>
                    <div>
                      <label className={labelClass}>Xác Nhận Lại</label>
                      <input type="password" required minLength={6} value={pwForm.confirmPassword} onChange={e => setPwForm(p => ({ ...p, confirmPassword: e.target.value }))} placeholder="Nhập lại mật khẩu mới" className={`${inputClass} ${pwForm.confirmPassword && pwForm.confirmPassword !== pwForm.newPassword ? 'ring-2 ring-red-400 border-red-400' : ''}`} />
                    </div>
                  </div>
                  {pwForm.confirmPassword && pwForm.confirmPassword !== pwForm.newPassword && (
                    <p className="text-xs text-red-600 font-bold flex items-center gap-1">Mật khẩu không khớp</p>
                  )}
                  <div className="flex gap-3 pt-2">
                    <button type="button" onClick={() => { setShowPwForm(false); setPwForm({ oldPassword: '', newPassword: '', confirmPassword: '' }); }} className="px-5 py-2.5 rounded-lg border border-[#D4BC96] dark:border-[#4A2E1E] text-xs font-bold text-[#3B2518] dark:text-[#EADBC7] hover:bg-[#EFE3CE] dark:hover:bg-[#2A1810] transition-colors cursor-pointer">Hủy</button>
                    <button type="submit" disabled={saving} className="px-5 py-2.5 rounded-lg bg-[#2B170E] dark:bg-[#E3B463] text-[#FAF3E6] dark:text-[#1D0F0A] text-xs font-bold hover:opacity-90 disabled:opacity-50 transition-all cursor-pointer shadow-sm flex items-center gap-1.5">
                      <Lock className="w-3.5 h-3.5" /> {saving ? 'Đang xử lý...' : 'Cập Nhật Mật Khẩu'}
                    </button>
                  </div>
                </form>
              )}
            </div>
          </div>
        </div>

        {/* RIGHT COLUMN (5 cols): STATS + HẠNG THÀNH VIÊN & VOUCHER */}
        <div className="lg:col-span-5 space-y-6">
          {/* STATS ROW */}
          <div className="grid grid-cols-3 gap-3">
            <div className={statCardClass}>
              <ShoppingBag className="w-4 h-4 text-[#9A5B13] dark:text-[#E3B463] mx-auto mb-1.5" />
              <p className="text-xl font-black text-[#2B170E] dark:text-[#FAF3E6]">{orderCount}</p>
              <p className="text-[10px] text-[#6B503B] dark:text-[#B89D7A] uppercase font-bold tracking-wider mt-0.5">Đơn hàng</p>
            </div>
            <div className={statCardClass}>
              <Award className="w-4 h-4 text-[#9A5B13] dark:text-[#E3B463] mx-auto mb-1.5" />
              <p className="text-xl font-black text-[#2B170E] dark:text-[#FAF3E6]">{getUserTier(user.total_spent || 0, user.total_orders || 0).displayName}</p>
              <p className="text-[10px] text-[#6B503B] dark:text-[#B89D7A] uppercase font-bold tracking-wider mt-0.5">Hạng thành viên</p>
            </div>
            <div className={statCardClass}>
              <Calendar className="w-4 h-4 text-[#9A5B13] dark:text-[#E3B463] mx-auto mb-1.5" />
              <p className="text-xl font-black text-[#2B170E] dark:text-[#FAF3E6]">{new Date().getFullYear()}</p>
              <p className="text-[10px] text-[#6B503B] dark:text-[#B89D7A] uppercase font-bold tracking-wider mt-0.5">Năm tham gia</p>
            </div>
          </div>

          {/* HẠNG THÀNH VIÊN */}
          <div className="bg-[#FDF8EF] dark:bg-[#1E120C] rounded-2xl border border-[#D4BC96] dark:border-[#3D2518] shadow-sm overflow-hidden">
            <div className="px-6 py-4 border-b border-[#D4BC96]/70 dark:border-[#3D2518] bg-[#F3E7D3]/70 dark:bg-[#160D09] flex items-center gap-2">
              <Gift className="w-4 h-4 text-[#9A5B13] dark:text-[#E3B463]" />
              <h3 className="font-serif font-bold text-base text-[#2B170E] dark:text-[#FAF3E6]">Ưu Đãi Hạng Thành Viên</h3>
            </div>
            <div className="p-5">
              <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-1 xl:grid-cols-3 gap-3">
                {MEMBERSHIP_TIERS.map(tier => {
                  const isCurrentTier = getUserTier(user.total_spent || 0, user.total_orders || 0).id === tier.id;
                  const isUnlocked = tier.id <= getUserTier(user.total_spent || 0, user.total_orders || 0).id;
                  return (
                    <div key={tier.id} className={`relative p-4 rounded-xl border text-center transition-all ${
                      isCurrentTier
                        ? 'bg-gradient-to-br from-[#F7E7C6] to-[#FDF8EF] dark:from-[#3A2214] dark:to-[#1E120C] border-[#C88A2E] ring-1 ring-[#C88A2E]/35'
                        : isUnlocked
                        ? 'bg-emerald-50/50 dark:bg-emerald-950/10 border-emerald-200 dark:border-emerald-900/30'
                        : 'bg-white/70 dark:bg-[#160D09] border-[#E2CFAF] dark:border-[#3D2518] opacity-70'
                    }`}>
                      {isCurrentTier && (
                        <span className="absolute -top-2 -right-2 bg-[#A82A1D] text-[#FAF3E6] text-[9px] font-bold px-2 py-0.5 rounded-full shadow-sm">
                          Hiện tại
                        </span>
                      )}
                      <div className="w-9 h-9 rounded-full bg-[#9A5B13]/12 text-[#9A5B13] dark:text-[#E3B463] flex items-center justify-center mx-auto mb-2">
                        <Award className="w-4 h-4" />
                      </div>
                      <h4 className="font-black text-sm text-[#2B170E] dark:text-[#FAF3E6]">{tier.displayName}</h4>
                      <p className="text-[10px] text-[#6B503B] dark:text-[#B89D7A] mt-1 leading-relaxed">
                        {tier.name === 'member' ? 'Hạng cơ bản cho mọi khách hàng' :
                         `Từ ${formatVND(tier.minTotalSpent)} & ${tier.minTotalOrders} đơn`}
                      </p>
                      {tier.autoDiscountPercent > 0 && (
                        <p className="mt-2 text-xs font-bold text-[#9A5B13] dark:text-[#E3B463]">Giảm {tier.autoDiscountPercent}% hóa đơn</p>
                      )}
                      {tier.voucherCount > 0 && (
                        <p className="text-[10px] text-[#3B2518] dark:text-[#EADBC7] mt-0.5">
                          + {tier.voucherCount} voucher giảm {tier.voucherDiscountPercent}%
                        </p>
                      )}
                    </div>
                  );
                })}
              </div>

              {/* Voucher claim section */}
              {profileTier.voucherCount > 0 && (
                <div className="mt-4 p-4 bg-[#F3E7D3]/70 dark:bg-[#160D09] rounded-xl border border-[#D4BC96] dark:border-[#3D2518]">
                  <div className="flex items-center justify-between mb-3">
                    <div className="flex items-center gap-2">
                      <Ticket className="w-4 h-4 text-[#9A5B13] dark:text-[#E3B463]" />
                      <h4 className="font-bold text-xs text-[#2B170E] dark:text-[#FAF3E6]">Voucher {profileTier.displayName}</h4>
                    </div>
                    <span className="text-[10px] text-[#6B503B] dark:text-[#B89D7A] bg-white/70 dark:bg-black/25 px-2 py-0.5 rounded-full">
                      {profileVouchers.filter(v => !v.usedAt && new Date(v.expiredAt) > new Date()).length}/{profileTier.voucherCount} còn lại
                    </span>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {profileVouchers.filter(v => !v.usedAt && new Date(v.expiredAt) > new Date()).map(v => (
                      <div key={v.id} className="flex items-center gap-2 bg-white dark:bg-[#1E120C] px-3 py-1.5 rounded-lg border border-[#D4BC96] dark:border-[#3D2518]">
                        <span className="text-xs font-bold text-[#A82A1D] dark:text-[#E3B463]">{v.discountPercent}%</span>
                        <span className="text-[10px] font-mono text-[#6B503B] dark:text-[#B89D7A] max-w-[110px] truncate">{v.code}</span>
                        <span className="text-[10px] font-mono text-[#6B503B] dark:text-[#B89D7A]">HSD: {new Date(v.expiredAt).toLocaleDateString('vi-VN')}</span>
                      </div>
                    ))}
                    {profileTier.voucherCount > profileVouchers.length && (
                      <button onClick={async () => {
                        setClaiming(true);
                        try {
                          const userIdNum = Number(user.id);
                          const v = await claimVoucher(profileTier, isBackendConnected && !isNaN(userIdNum) ? userIdNum : undefined);
                          if (v) {
                            setVoucherMsg(`Đã nhận voucher ${v.discountPercent}% - Mã: ${v.code}`);
                            setTimeout(() => setVoucherMsg(''), 4000);
                            const userIdNum2 = Number(user.id);
                            const fresh = await getVouchersForTier(profileTier, isBackendConnected && !isNaN(userIdNum2) ? userIdNum2 : undefined);
                            setProfileVouchers(fresh);
                          }
                        } finally {
                          setClaiming(false);
                        }
                      }}
                        disabled={claiming}
                        className="px-3 py-1.5 rounded-lg bg-[#A82A1D] hover:bg-[#8E2217] disabled:bg-[#8B7E74]/50 text-[#FAF3E6] text-[10px] font-bold cursor-pointer transition-all">
                        {claiming ? 'Đang nhận...' : '+ Nhận voucher'}
                      </button>
                    )}
                  </div>
                  {voucherMsg && <p className="mt-2 text-[10px] text-emerald-700 dark:text-emerald-400 font-bold">{voucherMsg}</p>}
                </div>
              )}

              {user.role !== 'admin' && user.role !== 'super_admin' && (
                <div className="mt-4 p-3.5 bg-white/80 dark:bg-[#160D09] rounded-xl border border-[#E2CFAF] dark:border-[#3D2518] text-xs text-[#6B503B] dark:text-[#CDBB9E] flex items-start gap-2.5">
                  <TrendingUp className="w-4 h-4 text-[#9A5B13] dark:text-[#E3B463] shrink-0 mt-0.5" />
                  <span>Đặt hàng thường xuyên để nâng hạng thành viên và nhận nhiều ưu đãi hơn!</span>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
