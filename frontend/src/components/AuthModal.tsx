import React, { useState, useEffect } from 'react';
import { motion } from 'motion/react';
import { X, ShieldAlert, CheckCircle2, UserCheck, Wifi, WifiOff, Eye, EyeOff, Loader2 } from 'lucide-react';
import { ApiService, setAuthToken } from '../services/api';
import { demoUsername, getCsrfDemoMode } from '../services/csrf-demo';
import { BowlSteamEmblem, CarvedCorner } from './CraftIcons';
import { SPRING_MODAL } from './MotionPrimitives';

interface AuthModalProps {
  isOpen: boolean;
  onClose: () => void;
  onLoginSuccess: (user: {
    id: string;
    username: string;
    email: string;
    role: 'customer' | 'admin' | 'super_admin' | 'driver';
    fullName?: string;
    phone?: string;
    address?: string;
    avatarUrl?: string;
    isActive?: boolean;
  }) => void;
}

export function AuthModal({ isOpen, onClose, onLoginSuccess }: AuthModalProps) {
  const [isRegisterStep, setIsRegisterStep] = useState(false);
  const [isForgotStep, setIsForgotStep] = useState(false);
  const [isResetStep, setIsResetStep] = useState(false);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [email, setEmail] = useState('');
  const [fullName, setFullName] = useState('');
  const [phone, setPhone] = useState('');
  const [address, setAddress] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [errorMsg, setErrorMsg] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [isBackendConnected, setIsBackendConnected] = useState(false);
  const [checkingConn, setCheckingConn] = useState(true);

  const triggerConnectionCheck = async () => {
    setCheckingConn(true);
    setErrorMsg('');
    try {
      const isOnline = await ApiService.checkConnection();
      setIsBackendConnected(isOnline);
      if (isOnline) {
        setSuccessMsg('Kết nối thành công tới máy chủ quán!');
      } else {
        setErrorMsg('Không thể kết nối đến máy chủ API. Vui lòng thử lại sau!');
      }
    } catch {
      setIsBackendConnected(false);
      setErrorMsg('Lỗi khi kiểm tra kết nối máy chủ API.');
    } finally {
      setCheckingConn(false);
    }
  };

  useEffect(() => {
    if (!isOpen) return;
    let active = true;
    const checkConn = async () => {
      setCheckingConn(true);
      try {
        const isOnline = await ApiService.checkConnection();
        if (active) setIsBackendConnected(isOnline);
      } catch {
        if (active) setIsBackendConnected(false);
      } finally {
        if (active) setCheckingConn(false);
      }
    };
    checkConn();

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => {
      active = false;
      window.removeEventListener('keydown', onKeyDown);
    };
  }, [isOpen, onClose]);

  if (!isOpen) return null;

  const switchMode = (register: boolean) => {
    setIsRegisterStep(register);
    setIsForgotStep(false);
    setIsResetStep(false);
    setErrorMsg('');
    setSuccessMsg('');
    if (!register) {
      setFullName('');
      setPhone('');
      setAddress('');
    }
  };

  const fillQuickAccount = (u: string, p: string) => {
    setIsRegisterStep(false);
    setIsForgotStep(false);
    setIsResetStep(false);
    setUsername(u);
    setPassword(p);
    setErrorMsg('');
    setSuccessMsg('');
  };

  const handleForgotPasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');
    const trimmedEmail = email.trim();
    if (!trimmedEmail) {
      setErrorMsg('Vui lòng nhập email đã đăng ký');
      return;
    }
    setIsSubmitting(true);
    try {
      const res = await ApiService.forgotPassword(trimmedEmail);
      setResetToken(res.resetToken || '');
      setSuccessMsg(res.message || 'Mã OTP đã được gửi đến email của bạn.');
      setIsResetStep(true);
      setIsForgotStep(false);
    } catch (err: any) {
      setErrorMsg(err.message || 'Không thể gửi yêu cầu');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleResetPasswordSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');
    const token = resetToken.trim();
    const newPw = newPassword.trim();
    const confirmPw = confirmPassword.trim();
    if (!token || !newPw) {
      setErrorMsg('Vui lòng nhập mã token và mật khẩu mới');
      return;
    }
    if (newPw.length < 6) {
      setErrorMsg('Mật khẩu phải có ít nhất 6 ký tự');
      return;
    }
    if (newPw !== confirmPw) {
      setErrorMsg('Mật khẩu xác nhận không khớp');
      return;
    }
    setIsSubmitting(true);
    try {
      await ApiService.resetPassword(token, newPw);
      setSuccessMsg('Mật khẩu đã được đặt lại thành công! Vui lòng đăng nhập.');
      setIsResetStep(false);
      setIsForgotStep(false);
      setNewPassword('');
      setConfirmPassword('');
      setResetToken('');
    } catch (err: any) {
      setErrorMsg(err.message || 'Không thể đặt lại mật khẩu');
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setErrorMsg('');
    setSuccessMsg('');
    if (getCsrfDemoMode() && !isBackendConnected) {
      setErrorMsg('Cần khởi động máy chủ trình diễn. Không dùng tài khoản ngoại tuyến cho demo CSRF.');
      return;
    }

    const trimmedUsername = username.trim();
    const trimmedPassword = password.trim();

    if (!trimmedUsername || !trimmedPassword) {
      setErrorMsg('Vui lòng nhập đầy đủ thông tin tài khoản!');
      return;
    }

    setIsSubmitting(true);
    try {
      if (isBackendConnected) {
        try {
          if (isRegisterStep) {
            if (!email.trim()) {
              setErrorMsg('Vui lòng cung cấp địa chỉ email!');
              return;
            }
            const payload = {
              username: trimmedUsername,
              password: trimmedPassword,
              email: email.trim(),
              role: 'customer',
              fullName: fullName.trim() || undefined,
              phone: phone.trim() || undefined,
              address: address.trim() || undefined,
            };

            const regRes = await ApiService.register(payload);
            setSuccessMsg(
              `Đăng ký tài khoản Khách hàng [${regRes.username || trimmedUsername}] thành công! Bạn có thể đăng nhập ngay.`
            );
            setIsRegisterStep(false);
            return;
          } else {
            const payload = { username: trimmedUsername, password: trimmedPassword };
            const response = await ApiService.login(payload);

            if (response && response.id) {
              if (response.token) setAuthToken(response.token);
              const u = {
                id: String(response.id),
                username: response.username,
                email: response.email,
                role: response.role as 'customer' | 'admin' | 'super_admin' | 'driver',
                fullName: response.fullName,
                phone: response.phone,
                address: response.address,
                avatarUrl: response.avatarUrl,
              };
              onLoginSuccess(u);
              onClose();
              return;
            } else {
              setErrorMsg('Đăng nhập thất bại: Không lấy được thông tin người dùng hợp lệ!');
            }
          }
        } catch (err: any) {
          const msg = err.message || '';
          setErrorMsg(msg ? msg : 'Lỗi kết nối máy chủ API. Vui lòng thử lại sau!');
        }
      } else {
        const savedUsersStr = localStorage.getItem('banhcanh_registered_users');
        const registeredUsers = savedUsersStr ? JSON.parse(savedUsersStr) : [];

        if (isRegisterStep) {
          if (!email.trim()) {
            setErrorMsg('Vui lòng cung cấp địa chỉ email!');
            return;
          }
          const usernameExists = registeredUsers.some(
            (u: any) => u.username.toLowerCase() === trimmedUsername.toLowerCase()
          );
          const emailExists = registeredUsers.some(
            (u: any) => u.email.toLowerCase() === email.trim().toLowerCase()
          );
          if (usernameExists) {
            setErrorMsg('Tên đăng nhập đã tồn tại trong bộ lưu trữ giả lập!');
            return;
          }
          if (emailExists) {
            setErrorMsg('Địa chỉ Email đã được đăng ký tài khoản giả lập!');
            return;
          }
          const newUser = {
            id: 'cust-' + Date.now(),
            username: trimmedUsername,
            email: email.trim(),
            password: trimmedPassword,
            role: 'customer' as const,
            fullName: fullName.trim() || undefined,
            phone: phone.trim() || undefined,
            address: address.trim() || undefined,
          };
          registeredUsers.push(newUser);
          localStorage.setItem('banhcanh_registered_users', JSON.stringify(registeredUsers));
          setSuccessMsg(`Đăng ký thành công tài khoản Khách hàng [${trimmedUsername}]!`);
          setIsRegisterStep(false);
        } else {
          if (trimmedUsername === 'superadmin' && trimmedPassword === 'superadmin') {
            onLoginSuccess({ id: 'superadmin-user', username: 'Super Admin', email: 'superadmin@banhcanh.com', role: 'super_admin' });
            onClose();
            return;
          }
          if (trimmedUsername === 'admin' && trimmedPassword === 'admin') {
            onLoginSuccess({ id: 'admin-user', username: 'Chủ Quán (admin)', email: 'admin@banhcanhcaloc.com', role: 'admin' });
            onClose();
            return;
          }
          if (trimmedUsername === 'driver' && trimmedPassword === 'driver') {
            onLoginSuccess({ id: 'driver-user', username: 'Tài xế Nguyễn Hải', email: 'haiship@gmail.com', role: 'driver' });
            onClose();
            return;
          }

          const matchedUser = registeredUsers.find(
            (u: any) => u.username.toLowerCase() === trimmedUsername.toLowerCase()
          );
          if (matchedUser) {
            if (matchedUser.password === trimmedPassword) {
              onLoginSuccess({
                id: matchedUser.id,
                username: matchedUser.username,
                email: matchedUser.email,
                role: matchedUser.role,
                fullName: matchedUser.fullName,
                phone: matchedUser.phone,
                address: matchedUser.address,
              });
              onClose();
            } else {
              setErrorMsg('Mật khẩu không chính xác! Vui lòng kiểm tra lại.');
            }
            return;
          }
          setErrorMsg('Tài khoản không tồn tại hoặc sai thông tin mật khẩu!');
        }
      }
    } finally {
      setIsSubmitting(false);
    }
  };

  const inputClass =
    'w-full text-sm px-3.5 py-2.5 rounded-lg border border-[#D4BC96] dark:border-[#3A2419] bg-white dark:bg-[#150C08] text-[#2B170E] dark:text-[#FAF3E6] placeholder:text-[#8A715B] focus:border-[#A82A1D] transition-colors';
  const labelClass =
    'block text-[11px] font-bold text-[#4A3224] dark:text-[#DFCBB2] uppercase tracking-wider mb-1';

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <motion.div
        initial={{ opacity: 0 }}
        animate={{ opacity: 1 }}
        className="absolute inset-0 bg-[#140A05]/65 backdrop-blur-xs"
        onClick={onClose}
      />

      <motion.div
        role="dialog"
        aria-modal="true"
        aria-labelledby="auth-modal-title"
        initial={{ opacity: 0, scale: 0.95, y: 14 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        transition={SPRING_MODAL}
        className="relative bg-[#FDF8EF] dark:bg-[#1E120C] text-[#3B2518] dark:text-[#EADBC7] rounded-xl border-2 border-[#C88A2E]/55 shadow-2xl max-w-md w-full max-h-[92vh] flex flex-col overflow-hidden z-10 font-sans"
      >
        {/* Đầu hộp gỗ gụ chạm đồng */}
        <div className="surface-wood-dark relative px-6 py-5 border-b-2 border-[#C88A2E]/45 text-[#FAF3E6] shrink-0">
          <CarvedCorner className="w-4 h-4 text-[#D4A55A]/65 absolute top-2 left-2 pointer-events-none" />
          <CarvedCorner className="w-4 h-4 text-[#D4A55A]/65 absolute top-2 right-2 rotate-90 pointer-events-none" />

          <div className="flex items-center justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="inline-flex items-center justify-center w-10 h-10 rounded-lg bg-[#1A0D07]/70 border border-[#D4A55A]/50 text-[#E3B463] shrink-0">
                <BowlSteamEmblem className="w-7 h-7" />
              </span>
              <div>
                <p className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#E3B463]">
                  Bánh Canh Cá Lóc Miền Trung
                </p>
                <h3 id="auth-modal-title" className="text-lg font-serif font-bold text-[#FAF3E6] leading-tight mt-0.5">
                  {isResetStep
                    ? 'Đặt Lại Mật Khẩu'
                    : isForgotStep
                      ? 'Quên Mật Khẩu'
                      : isRegisterStep
                        ? 'Đăng Ký Thành Viên'
                        : 'Đăng Nhập Tài Khoản'}
                </h3>
              </div>
            </div>
            <button
              type="button"
              aria-label="Đóng hộp đăng nhập"
              onClick={onClose}
              className="p-1.5 rounded-lg hover:bg-white/10 text-[#DFCBB2] hover:text-[#FAF3E6] transition-colors cursor-pointer"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Nội dung cuộn gọn gàng */}
        <div className="p-6 overflow-y-auto space-y-4 flex-1">
          {/* Thanh chuyển tab Đăng Nhập / Đăng Ký */}
          {!isForgotStep && !isResetStep && (
            <div className="grid grid-cols-2 p-1 rounded-lg bg-[#EFE3CE] dark:bg-[#150C08] border border-[#D9C6A5] dark:border-[#3A2419]">
              <button
                type="button"
                onClick={() => switchMode(false)}
                className={`py-2 text-xs font-bold rounded-md transition-colors cursor-pointer ${
                  !isRegisterStep
                    ? 'bg-[#2A1810] text-[#FAF3E6] shadow-xs'
                    : 'text-[#5C4332] dark:text-[#C8B49D] hover:text-[#2B170E]'
                }`}
              >
                Đăng Nhập
              </button>
              <button
                type="button"
                onClick={() => switchMode(true)}
                className={`py-2 text-xs font-bold rounded-md transition-colors cursor-pointer ${
                  isRegisterStep
                    ? 'bg-[#2A1810] text-[#FAF3E6] shadow-xs'
                    : 'text-[#5C4332] dark:text-[#C8B49D] hover:text-[#2B170E]'
                }`}
              >
                Đăng Ký Mới
              </button>
            </div>
          )}

          {/* Thanh trạng thái kết nối gọn nhẹ */}
          <div
            className={`px-3 py-2 rounded-lg text-[11px] border flex items-center justify-between gap-2 ${
              isBackendConnected
                ? 'bg-emerald-50/80 dark:bg-emerald-950/20 border-emerald-200 dark:border-emerald-900/40 text-emerald-800 dark:text-emerald-300'
                : 'bg-amber-50/80 dark:bg-amber-950/20 border-amber-200 dark:border-amber-900/40 text-amber-900 dark:text-amber-300'
            }`}
          >
            <div className="flex items-center gap-1.5 font-semibold min-w-0">
              {isBackendConnected ? (
                <>
                  <Wifi className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                  <span className="truncate">CHẾ ĐỘ TRỰC TUYẾN (MÁY CHỦ SẴN SÀNG)</span>
                </>
              ) : (
                <>
                  <WifiOff className="w-3.5 h-3.5 text-amber-600 shrink-0" />
                  <span className="truncate">CHẾ ĐỘ OFFLINE (DÙNG THỬ CỤC BỘ)</span>
                </>
              )}
            </div>
            <button
              type="button"
              onClick={triggerConnectionCheck}
              disabled={checkingConn}
              className="text-[10px] px-2 py-0.5 rounded bg-[#2A1810] hover:bg-[#3E2216] text-[#FAF3E6] font-semibold cursor-pointer shrink-0 disabled:opacity-50"
            >
              {checkingConn ? 'Đang kiểm tra...' : 'Kiểm tra lại'}
            </button>
          </div>

          {errorMsg && (
            <div
              role="alert"
              className="p-3 bg-red-50 dark:bg-red-950/40 border border-red-200 dark:border-red-900/50 text-red-700 dark:text-red-300 text-xs font-medium rounded-lg flex items-center gap-2"
            >
              <ShieldAlert className="w-4 h-4 shrink-0" />
              <span>{errorMsg}</span>
            </div>
          )}

          {successMsg && (
            <div
              role="status"
              className="p-3 bg-emerald-50 dark:bg-emerald-950/40 border border-emerald-200 dark:border-emerald-900/40 text-emerald-800 dark:text-emerald-300 text-xs font-medium rounded-lg flex items-center gap-2"
            >
              <CheckCircle2 className="w-4 h-4 shrink-0" />
              <span>{successMsg}</span>
            </div>
          )}

          {/* Quên mật khẩu */}
          {isForgotStep && (
            <form onSubmit={handleForgotPasswordSubmit} className="space-y-4">
              <div>
                <label htmlFor="auth-forgot-email" className={labelClass}>Email Đã Đăng Ký</label>
                <input
                  id="auth-forgot-email"
                  type="email"
                  placeholder="sales@banhcanhcaloc.com"
                  value={email}
                  onChange={e => setEmail(e.target.value)}
                  className={inputClass}
                  required
                />
              </div>
              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full bg-[#A82A1D] hover:bg-[#8E2015] text-[#FAF3E6] font-bold py-3 rounded-lg text-xs border border-[#E3B463]/40 transition-colors cursor-pointer disabled:opacity-60"
              >
                {isSubmitting ? 'ĐANG GỬI...' : 'GỬI YÊU CẦU ĐẶT LẠI MẬT KHẨU'}
              </button>
              <button
                type="button"
                onClick={() => { setIsForgotStep(false); setErrorMsg(''); setSuccessMsg(''); }}
                className="w-full text-center text-xs font-bold text-[#6B5440] hover:text-[#A82A1D] py-1 cursor-pointer"
              >
                ← Quay lại đăng nhập
              </button>
            </form>
          )}

          {/* Đặt lại mật khẩu */}
          {isResetStep && (
            <form onSubmit={handleResetPasswordSubmit} className="space-y-3.5">
              {resetToken && (
                <div className="p-3 bg-amber-50 dark:bg-amber-950/20 border border-amber-200 dark:border-amber-900/40 rounded-lg">
                  <p className="text-[10px] text-amber-800 dark:text-amber-300 font-bold mb-1">Mã đặt lại mật khẩu:</p>
                  <p className="text-xs font-mono font-bold break-all select-all">{resetToken}</p>
                </div>
              )}
              <div>
                <label htmlFor="auth-reset-token" className={labelClass}>Mã Xác Nhận (OTP)</label>
                <input
                  id="auth-reset-token"
                  type="text"
                  placeholder="Nhập mã OTP từ email"
                  value={resetToken}
                  onChange={e => setResetToken(e.target.value)}
                  className={inputClass}
                  required
                />
              </div>
              <div>
                <label htmlFor="auth-new-pw" className={labelClass}>Mật Khẩu Mới</label>
                <input
                  id="auth-new-pw"
                  type="password"
                  placeholder="Tối thiểu 6 ký tự"
                  value={newPassword}
                  onChange={e => setNewPassword(e.target.value)}
                  className={inputClass}
                  required
                  minLength={6}
                />
              </div>
              <div>
                <label htmlFor="auth-confirm-pw" className={labelClass}>Xác Nhận Mật Khẩu</label>
                <input
                  id="auth-confirm-pw"
                  type="password"
                  placeholder="Nhập lại mật khẩu mới"
                  value={confirmPassword}
                  onChange={e => setConfirmPassword(e.target.value)}
                  className={inputClass}
                  required
                  minLength={6}
                />
              </div>
              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full bg-[#A82A1D] hover:bg-[#8E2015] text-[#FAF3E6] font-bold py-3 rounded-lg text-xs border border-[#E3B463]/40 transition-colors cursor-pointer disabled:opacity-60"
              >
                {isSubmitting ? 'ĐANG XỬ LÝ...' : 'ĐẶT LẠI MẬT KHẨU'}
              </button>
              <button
                type="button"
                onClick={() => {
                  setIsResetStep(false);
                  setIsForgotStep(false);
                  setErrorMsg('');
                  setSuccessMsg('');
                  setResetToken('');
                  setNewPassword('');
                  setConfirmPassword('');
                }}
                className="w-full text-center text-xs font-bold text-[#6B5440] hover:text-[#A82A1D] py-1 cursor-pointer"
              >
                ← Quay lại đăng nhập
              </button>
            </form>
          )}

          {/* Form Đăng Nhập / Đăng Ký */}
          {!isForgotStep && !isResetStep && (
            <form onSubmit={handleSubmit} className="space-y-3.5">
              {getCsrfDemoMode() && <p className="rounded-lg bg-[#F3E7D3] p-3 text-xs text-[#6B503B]">Tài khoản thử nghiệm: <strong>{demoUsername()} / demo-only</strong>.</p>}
              <div>
                <label htmlFor="auth-username" className={labelClass}>Tên Đăng Nhập</label>
                <input
                  id="auth-username"
                  type="text"
                  autoComplete="username"
                  placeholder={isRegisterStep ? 'NghiaBanhCanh' : 'Nhập admin, driver hoặc tên bất kỳ'}
                  value={username}
                  onChange={e => setUsername(e.target.value)}
                  className={inputClass}
                  required
                />
              </div>

              {isRegisterStep && (
                <>
                  <div>
                    <label htmlFor="auth-email" className={labelClass}>Địa Chỉ Email</label>
                    <input
                      id="auth-email"
                      type="email"
                      autoComplete="email"
                      placeholder="sales@banhcanhcaloc.com"
                      value={email}
                      onChange={e => setEmail(e.target.value)}
                      className={inputClass}
                    />
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label htmlFor="auth-fullname" className={labelClass}>Họ Và Tên</label>
                      <input
                        id="auth-fullname"
                        type="text"
                        autoComplete="name"
                        placeholder="Nguyễn Văn A"
                        value={fullName}
                        onChange={e => setFullName(e.target.value)}
                        className={inputClass}
                      />
                    </div>
                    <div>
                      <label htmlFor="auth-phone" className={labelClass}>Số Điện Thoại</label>
                      <input
                        id="auth-phone"
                        type="tel"
                        autoComplete="tel"
                        placeholder="0912 345 678"
                        value={phone}
                        onChange={e => setPhone(e.target.value)}
                        className={inputClass}
                      />
                    </div>
                  </div>
                  <div>
                    <label htmlFor="auth-address" className={labelClass}>Địa Chỉ Giao Hàng</label>
                    <textarea
                      id="auth-address"
                      placeholder="Số nhà, đường, phường/xã, quận/huyện, TP. Hồ Chí Minh"
                      value={address}
                      onChange={e => setAddress(e.target.value)}
                      rows={2}
                      className={`${inputClass} resize-none`}
                    />
                  </div>
                </>
              )}

              <div>
                <div className="flex items-center justify-between mb-1">
                  <label htmlFor="auth-password" className={`${labelClass} mb-0`}>Mật Khẩu</label>
                  {!isRegisterStep && (
                    <button
                      type="button"
                      onClick={() => { setIsForgotStep(true); setErrorMsg(''); setSuccessMsg(''); }}
                      className="text-[11px] font-semibold text-[#9A5B13] dark:text-[#E3B463] hover:underline cursor-pointer"
                    >
                      Quên mật khẩu?
                    </button>
                  )}
                </div>
                <div className="relative">
                  <input
                    id="auth-password"
                    type={showPassword ? 'text' : 'password'}
                    autoComplete={isRegisterStep ? 'new-password' : 'current-password'}
                    placeholder={isRegisterStep ? 'Tối thiểu 6 ký tự' : 'Nhập mật khẩu (admin/driver hoặc tùy ý)'}
                    value={password}
                    onChange={e => setPassword(e.target.value)}
                    className={`${inputClass} pr-10`}
                    required
                  />
                  <button
                    type="button"
                    aria-label={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                    onClick={() => setShowPassword(prev => !prev)}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-[#6B5440] hover:text-[#2B170E] dark:hover:text-[#FAF3E6] cursor-pointer"
                  >
                    {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={isSubmitting}
                className="w-full bg-[#A82A1D] hover:bg-[#8E2015] text-[#FAF3E6] font-bold py-3 rounded-lg text-xs sm:text-sm border border-[#E3B463]/45 shadow-sm transition-colors flex items-center justify-center gap-2 cursor-pointer disabled:opacity-60"
              >
                {isSubmitting ? <Loader2 className="w-4 h-4 animate-spin" /> : <UserCheck className="w-4 h-4" />}
                <span>{isRegisterStep ? 'ĐĂNG KÝ NGAY' : 'ĐĂNG NHẬP HỆ THỐNG'}</span>
              </button>
            </form>
          )}

          {/* Chuyển bước + Tài khoản trải nghiệm nhanh 1-click */}
          {!isForgotStep && !isResetStep && (
            <div className="border-t border-[#E0CFAF] dark:border-[#3A2419] pt-4 text-center space-y-3">
              <button
                type="button"
                onClick={() => switchMode(!isRegisterStep)}
                className="text-xs font-bold text-[#9A5B13] dark:text-[#E3B463] hover:underline cursor-pointer"
              >
                {isRegisterStep ? 'Đã là thành viên? Đăng nhập ngay' : 'Trở thành thành viên mới? Đăng ký ngay'}
              </button>

              {getCsrfDemoMode() ? (
                <button type="button" onClick={() => fillQuickAccount(demoUsername(), 'demo-only')} className="p-3 rounded-lg border border-[#DECBA9] text-xs text-[#6B503B] dark:text-[#C8B49D] cursor-pointer">Điền tài khoản thử nghiệm</button>
              ) : <div className="p-3 bg-[#F4EBDC] dark:bg-[#150C08] rounded-lg border border-[#DECBA9] dark:border-[#3A2419] text-[11px] text-[#5C4332] dark:text-[#C8B49D] text-left">
                <p className="font-bold text-[#2B170E] dark:text-[#FAF3E6] mb-1.5">Mẹo trải nghiệm nhanh (nhấn để điền):</p>
                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => fillQuickAccount('khachhang', '123456')}
                    className="px-2 py-1 rounded bg-white dark:bg-[#24140D] border border-[#D4BC96] dark:border-[#3A2419] hover:border-[#A82A1D] text-[10px] font-mono cursor-pointer"
                  >
                    Khách: <strong className="text-[#A82A1D] dark:text-[#E3B463]">khachhang</strong> / 123456
                  </button>
                  <button
                    type="button"
                    onClick={() => fillQuickAccount('admin', 'admin')}
                    className="px-2 py-1 rounded bg-white dark:bg-[#24140D] border border-[#D4BC96] dark:border-[#3A2419] hover:border-[#A82A1D] text-[10px] font-mono cursor-pointer"
                  >
                    Chủ quán: <strong className="text-[#A82A1D] dark:text-[#E3B463]">admin</strong> / admin
                  </button>
                  <button
                    type="button"
                    onClick={() => fillQuickAccount('driver1', 'driver123')}
                    className="px-2 py-1 rounded bg-white dark:bg-[#24140D] border border-[#D4BC96] dark:border-[#3A2419] hover:border-[#A82A1D] text-[10px] font-mono cursor-pointer"
                  >
                    Tài xế: <strong className="text-[#A82A1D] dark:text-[#E3B463]">driver1</strong> / driver123
                  </button>
                </div>
              </div>}
            </div>
          )}
        </div>
      </motion.div>
    </div>
  );
}
