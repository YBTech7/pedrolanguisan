import React, { useEffect, useState } from 'react';
import { X, ShieldCheck, KeyRound, MailCheck } from 'lucide-react';
import { apiRequest, setSessionToken } from '../lib/api.ts';
import type { AuthUser } from '../shared/types.ts';
import { PplaEmblem } from './BrandElements.tsx';

interface AuthModalProps {
  open: boolean;
  initialMode?: 'login' | 'register' | 'bootstrap' | 'reset';
  onClose: () => void;
  onAuthenticated: (user: AuthUser) => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  open,
  initialMode = 'login',
  onClose,
  onAuthenticated,
}) => {
  const [mode, setMode] = useState<'login' | 'register' | 'bootstrap' | 'reset' | 'verify'>(initialMode);
  const [bootstrapRequired, setBootstrapRequired] = useState(false);
  const [passcodeRequired, setPasscodeRequired] = useState(false);

  // Form states
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [totpCode, setTotpCode] = useState('');
  const [mfaPrompt, setMfaPrompt] = useState(false);
  const [firstName, setFirstName] = useState('');
  const [middleName, setMiddleName] = useState('');
  const [lastName, setLastName] = useState('');
  const [phone, setPhone] = useState('');
  const [municipality, setMunicipality] = useState('');
  const [province, setProvince] = useState('');
  const [privacyConsent, setPrivacyConsent] = useState(false);
  const [adminPasscode, setAdminPasscode] = useState('');

  // Verify / Reset states
  const [verifyCode, setVerifyCode] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [needsVerifySwitch, setNeedsVerifySwitch] = useState(false);

  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');

  useEffect(() => {
    if (!open) return;
    setError('');
    setNotice('');
    setMfaPrompt(false);
    apiRequest<{ bootstrapRequired: boolean; adminPasscodeConfigured: boolean }>('/auth/bootstrap-status')
      .then((res) => {
        setBootstrapRequired(res.bootstrapRequired);
        setPasscodeRequired(res.adminPasscodeConfigured);
        if (res.bootstrapRequired && initialMode === 'login') {
          setMode('bootstrap');
        } else {
          setMode(initialMode);
        }
      })
      .catch(() => setMode(initialMode));
  }, [open, initialMode]);

  if (!open) return null;

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setNeedsVerifySwitch(false);
    setBusy(true);
    try {
      const trimmedCode = totpCode.trim();
      const isRecoveryCode = trimmedCode.toUpperCase().startsWith('PPLA-');
      const res = await apiRequest<{ token?: string; user?: AuthUser; mfaRequired?: boolean; message?: string }>(
        '/auth/login',
        {
          method: 'POST',
          body: {
            email,
            password,
            totpCode: mfaPrompt && !isRecoveryCode ? trimmedCode : undefined,
            recoveryCode: mfaPrompt && isRecoveryCode ? trimmedCode : undefined,
          },
        }
      );
      if (res.mfaRequired) {
        setMfaPrompt(true);
        setNotice(res.message || 'Enter your 6-digit authenticator code or a single-use recovery code.');
      } else if (res.token && res.user) {
        setSessionToken(res.token);
        onAuthenticated(res.user);
        onClose();
      }
    } catch (err: any) {
      setError(err.message || 'Sign in failed.');
      if (err.code === 'EMAIL_VERIFICATION_REQUIRED') {
        setNeedsVerifySwitch(true);
      }
    } finally {
      setBusy(false);
    }
  };

  const handleRegister = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const res = await apiRequest<{
        verificationRequired: boolean;
        user: AuthUser;
        verificationCodePreview?: string;
      }>('/auth/register', {
        method: 'POST',
        body: {
          email,
          password,
          firstName,
          middleName,
          lastName,
          phone,
          municipality,
          province,
          privacyConsent,
        },
      });
      if (res.verificationCodePreview) {
        setVerifyCode(res.verificationCodePreview);
        setNotice(
          'Account created. Verify your email below to activate your session. External email delivery (Resend) is not yet configured in environment secrets, so your verification code is pre-populated below.'
        );
      } else {
        setNotice('Account created. Check your email inbox for your verification code to activate your session.');
      }
      setMode('verify');
    } catch (err: any) {
      setError(err.message || 'Registration failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleResendVerification = async () => {
    if (!email.trim()) {
      setError('Enter your registered email address first.');
      return;
    }
    setError('');
    setBusy(true);
    try {
      const res = await apiRequest<{ message: string; verificationCodePreview?: string }>(
        '/auth/resend-verification',
        { method: 'POST', body: { email } }
      );
      setNotice(res.message);
      if (res.verificationCodePreview) {
        setVerifyCode(res.verificationCodePreview);
      }
    } catch (err: any) {
      setError(err.message || 'Unable to resend verification code.');
    } finally {
      setBusy(false);
    }
  };

  const handleVerifyEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const res = await apiRequest<{ verified: boolean; token?: string; user: AuthUser }>('/auth/verify-email', {
        method: 'POST',
        body: { code: verifyCode.trim() },
      });
      if (res.token) {
        setSessionToken(res.token);
      }
      onAuthenticated(res.user);
      onClose();
    } catch (err: any) {
      setError(err.message || 'Verification failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleBootstrap = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const res = await apiRequest<{ token: string; user: AuthUser }>('/auth/bootstrap', {
        method: 'POST',
        body: { email, password, firstName, lastName, adminPasscode: adminPasscode || undefined },
      });
      setSessionToken(res.token);
      onAuthenticated(res.user);
      onClose();
    } catch (err: any) {
      setError(err.message || 'Institutional setup failed.');
    } finally {
      setBusy(false);
    }
  };

  const handleRequestReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const res = await apiRequest<{ message: string; resetTokenPreview?: string }>('/auth/password-reset/request', {
        method: 'POST',
        body: { email },
      });
      setNotice(res.message);
      if (res.resetTokenPreview) setResetToken(res.resetTokenPreview);
    } catch (err: any) {
      setError(err.message || 'Unable to request password recovery.');
    } finally {
      setBusy(false);
    }
  };

  const handleConfirmReset = async (e: React.FormEvent) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      const res = await apiRequest<{ message: string }>('/auth/password-reset/confirm', {
        method: 'POST',
        body: { token: resetToken, newPassword },
      });
      setNotice(res.message);
      setMode('login');
      setPassword('');
    } catch (err: any) {
      setError(err.message || 'Unable to reset password.');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#242020]/70 p-4 overflow-y-auto"
      role="dialog"
      aria-modal="true"
      aria-label="PPLA Institutional Access"
    >
      <div className="w-full max-w-lg bg-[#FAF6EE] border border-[#C6A15B]/55 shadow-2xl overflow-hidden my-8">
        <div className="h-[3px] w-full ppla-weave-border opacity-85" aria-hidden="true" />
        <div className="relative bg-[#390B19] text-[#F2E8D5] px-6 py-5 flex items-center justify-between border-b border-[#C6A15B]/45 overflow-hidden">
          <div className="ppla-brand-container relative">
            <PplaEmblem size="md" surface="dark" priority />
            <div className="ppla-brand-text">
              <h2 className="font-display text-base tracking-wide text-[#F2E8D5]">
                PPLA Institutional Portal
              </h2>
              <p className="text-xs text-[#DFC389]">Unified Identity &amp; Access Control</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close access dialog"
            className="relative p-2 text-[#F2E8D5]/80 hover:text-[#DFC389] transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Mode Switch Tabs */}
        <div className="flex border-b border-[#79533C]/20 bg-[#F2E8D5]/70 px-6 pt-3 gap-4 text-xs font-medium">
          <button
            type="button"
            onClick={() => { setMode('login'); setError(''); setNotice(''); }}
            className={`pb-2.5 border-b-2 transition-colors whitespace-nowrap ${
              mode === 'login' ? 'border-[#5A1026] text-[#5A1026]' : 'border-transparent text-[#79533C] hover:text-[#242020]'
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => { setMode('register'); setError(''); setNotice(''); }}
            className={`pb-2.5 border-b-2 transition-colors whitespace-nowrap ${
              mode === 'register' ? 'border-[#5A1026] text-[#5A1026]' : 'border-transparent text-[#79533C] hover:text-[#242020]'
            }`}
          >
            Applicant Registration
          </button>
          <button
            type="button"
            onClick={() => { setMode('reset'); setError(''); setNotice(''); }}
            className={`pb-2.5 border-b-2 transition-colors whitespace-nowrap ${
              mode === 'reset' ? 'border-[#5A1026] text-[#5A1026]' : 'border-transparent text-[#79533C] hover:text-[#242020]'
            }`}
          >
            Password Recovery
          </button>
          {(bootstrapRequired || passcodeRequired) && (
            <button
              type="button"
              onClick={() => { setMode('bootstrap'); setError(''); setNotice(''); }}
              className={`pb-2.5 border-b-2 transition-colors whitespace-nowrap ${
                mode === 'bootstrap' ? 'border-[#5A1026] text-[#5A1026]' : 'border-transparent text-[#79533C] hover:text-[#242020]'
              }`}
            >
              First-Run Setup
            </button>
          )}
        </div>

        <div className="p-6">
          {error && (
            <div className="mb-4 p-3 bg-[#991B1B]/10 border border-[#991B1B]/30 text-xs text-[#991B1B]">
              {error}
            </div>
          )}
          {notice && (
            <div className="mb-4 p-3 bg-[#C6A15B]/15 border border-[#C6A15B]/45 text-xs text-[#390B19]">
              {notice}
            </div>
          )}

          {mode === 'bootstrap' && (
            <form onSubmit={handleBootstrap} className="space-y-4">
              <div className="p-3.5 bg-[#F2E8D5] border border-[#C6A15B]/40 text-xs text-[#242020] space-y-1">
                <p className="font-semibold text-[#5A1026] flex items-center gap-1.5">
                  <ShieldCheck className="w-4 h-4 text-[#C6A15B]" />
                  Initial Institutional Commissioning
                </p>
                <p className="leading-relaxed">
                  No officer accounts exist yet in this database. Create the founding commissioning officer account below to configure PPLA&apos;s Board seats, Bylaws deadlines, and assign separated institutional roles. This one-time claim locks automatically upon completion.
                </p>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#242020] mb-1">First Name</label>
                  <input required value={firstName} onChange={(e) => setFirstName(e.target.value)} className="w-full px-3 py-2 text-sm bg-white border border-[#79533C]/30" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#242020] mb-1">Last Name</label>
                  <input required value={lastName} onChange={(e) => setLastName(e.target.value)} className="w-full px-3 py-2 text-sm bg-white border border-[#79533C]/30" />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#242020] mb-1">Official Email</label>
                <input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="w-full px-3 py-2 text-sm bg-white border border-[#79533C]/30" />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#242020] mb-1">Strong Password (min. 10 characters)</label>
                <input required minLength={10} type="password" value={password} onChange={(e) => setPassword(e.target.value)} className="w-full px-3 py-2 text-sm bg-white border border-[#79533C]/30" />
              </div>
              {passcodeRequired && (
                <div>
                  <label className="block text-xs font-medium text-[#242020] mb-1">Configured Admin Passcode</label>
                  <input required type="password" value={adminPasscode} onChange={(e) => setAdminPasscode(e.target.value)} className="w-full px-3 py-2 text-sm bg-white border border-[#79533C]/30" />
                </div>
              )}
              <button
                type="submit"
                disabled={busy}
                className="w-full py-2.5 px-4 bg-[#5A1026] hover:bg-[#390B19] text-[#F2E8D5] text-sm font-medium transition-colors disabled:opacity-60"
              >
                {busy ? 'Commissioning Account...' : 'Create Initial Officer Account'}
              </button>
            </form>
          )}

          {mode === 'login' && (
            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-[#242020] mb-1">Email Address</label>
                <input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="w-full px-3 py-2 text-sm bg-white border border-[#79533C]/30" />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#242020] mb-1">Password</label>
                <input required type="password" value={password} onChange={(e) => setPassword(e.target.value)} className="w-full px-3 py-2 text-sm bg-white border border-[#79533C]/30" />
              </div>
              {mfaPrompt && (
                <div>
                  <label className="block text-xs font-medium text-[#5A1026] mb-1">
                    6-Digit Authenticator Code or Recovery Code
                  </label>
                  <input
                    required
                    maxLength={24}
                    value={totpCode}
                    onChange={(e) => setTotpCode(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono tracking-wider bg-white border border-[#C6A15B]"
                    placeholder="000000 or PPLA-XXXX-XXXX"
                  />
                </div>
              )}
              {needsVerifySwitch && (
                <button
                  type="button"
                  onClick={() => {
                    setNeedsVerifySwitch(false);
                    setError('');
                    setMode('verify');
                  }}
                  className="w-full py-2 px-4 border border-[#C6A15B] bg-[#F2E8D5] text-[#390B19] text-xs font-medium"
                >
                  Enter or Resend Email Verification Code
                </button>
              )}
              <button
                type="submit"
                disabled={busy}
                className="w-full py-2.5 px-4 bg-[#5A1026] hover:bg-[#390B19] text-[#F2E8D5] text-sm font-medium transition-colors disabled:opacity-60"
              >
                {busy ? 'Verifying Credentials...' : 'Sign In to Portal'}
              </button>
            </form>
          )}

          {mode === 'register' && (
            <form onSubmit={handleRegister} className="space-y-3.5">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#242020] mb-1">First Name</label>
                  <input required value={firstName} onChange={(e) => setFirstName(e.target.value)} className="w-full px-3 py-2 text-sm bg-white border border-[#79533C]/30" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#242020] mb-1">Middle Name (Optional)</label>
                  <input value={middleName} onChange={(e) => setMiddleName(e.target.value)} className="w-full px-3 py-2 text-sm bg-white border border-[#79533C]/30" />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#242020] mb-1">Last Name</label>
                  <input required value={lastName} onChange={(e) => setLastName(e.target.value)} className="w-full px-3 py-2 text-sm bg-white border border-[#79533C]/30" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#242020] mb-1">Contact Phone</label>
                  <input value={phone} onChange={(e) => setPhone(e.target.value)} className="w-full px-3 py-2 text-sm bg-white border border-[#79533C]/30" />
                </div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-[#242020] mb-1">Municipality / City</label>
                  <input value={municipality} onChange={(e) => setMunicipality(e.target.value)} className="w-full px-3 py-2 text-sm bg-white border border-[#79533C]/30" placeholder="e.g., Nueva Era" />
                </div>
                <div>
                  <label className="block text-xs font-medium text-[#242020] mb-1">Province</label>
                  <input value={province} onChange={(e) => setProvince(e.target.value)} className="w-full px-3 py-2 text-sm bg-white border border-[#79533C]/30" placeholder="e.g., Ilocos Norte" />
                </div>
              </div>
              <div>
                <label className="block text-xs font-medium text-[#242020] mb-1">Email Address</label>
                <input required type="email" value={email} onChange={(e) => setEmail(e.target.value)} className="w-full px-3 py-2 text-sm bg-white border border-[#79533C]/30" />
              </div>
              <div>
                <label className="block text-xs font-medium text-[#242020] mb-1">Password (min. 8 characters)</label>
                <input required minLength={8} type="password" value={password} onChange={(e) => setPassword(e.target.value)} className="w-full px-3 py-2 text-sm bg-white border border-[#79533C]/30" />
              </div>
              <label className="flex items-start gap-2.5 text-xs text-[#242020] pt-1 cursor-pointer">
                <input
                  type="checkbox"
                  checked={privacyConsent}
                  onChange={(e) => setPrivacyConsent(e.target.checked)}
                  className="mt-0.5 accent-[#5A1026]"
                />
                <span>
                  I consent to the collection and processing of my personal data by PPLA for membership verification and governance records in accordance with Republic Act No. 10173 (Philippine Data Privacy Act of 2012).
                </span>
              </label>
              <button
                type="submit"
                disabled={busy}
                className="w-full py-2.5 px-4 bg-[#5A1026] hover:bg-[#390B19] text-[#F2E8D5] text-sm font-medium transition-colors disabled:opacity-60"
              >
                {busy ? 'Creating Account...' : 'Register Applicant Account'}
              </button>
            </form>
          )}

          {mode === 'verify' && (
            <form onSubmit={handleVerifyEmail} className="space-y-4">
              <div className="flex items-center gap-2 text-sm font-medium text-[#5A1026]">
                <MailCheck className="w-4 h-4 text-[#C6A15B]" />
                Verify Your Email Address
              </div>
              <p className="text-xs text-[#79533C] leading-relaxed">
                Email verification is required before your PPLA portal session is activated.
              </p>
              <div>
                <label className="block text-xs font-medium text-[#242020] mb-1">Verification Code</label>
                <input required value={verifyCode} onChange={(e) => setVerifyCode(e.target.value)} className="w-full px-3 py-2 text-xs font-mono bg-white border border-[#79533C]/30" />
              </div>
              <div className="flex items-center gap-3">
                <button
                  type="submit"
                  disabled={busy}
                  className="flex-1 py-2.5 px-4 bg-[#5A1026] hover:bg-[#390B19] text-[#F2E8D5] text-sm font-medium transition-colors disabled:opacity-60"
                >
                  {busy ? 'Verifying...' : 'Confirm Email & Activate'}
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={handleResendVerification}
                  className="py-2.5 px-4 border border-[#79533C]/30 text-xs text-[#242020] hover:bg-[#F2E8D5] disabled:opacity-60"
                >
                  Resend Code
                </button>
              </div>
            </form>
          )}

          {mode === 'reset' && (
            <div className="space-y-5">
              <form onSubmit={handleRequestReset} className="space-y-3">
                <div className="flex items-center gap-2 text-xs font-medium text-[#5A1026]">
                  <KeyRound className="w-4 h-4 text-[#C6A15B]" />
                  Step 1: Request Recovery Token
                </div>
                <input
                  required
                  type="email"
                  placeholder="Registered email address"
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white border border-[#79533C]/30"
                />
                <button
                  type="submit"
                  disabled={busy}
                  className="py-2 px-4 bg-[#76243B] hover:bg-[#5A1026] text-[#F2E8D5] text-xs font-medium transition-colors"
                >
                  Generate Recovery Token
                </button>
              </form>

              <form onSubmit={handleConfirmReset} className="space-y-3 pt-4 border-t border-[#79533C]/20">
                <div className="text-xs font-medium text-[#5A1026]">Step 2: Apply New Password</div>
                <input
                  required
                  placeholder="Recovery token"
                  value={resetToken}
                  onChange={(e) => setResetToken(e.target.value)}
                  className="w-full px-3 py-2 text-xs font-mono bg-white border border-[#79533C]/30"
                />
                <input
                  required
                  minLength={8}
                  type="password"
                  placeholder="New password (min. 8 characters)"
                  value={newPassword}
                  onChange={(e) => setNewPassword(e.target.value)}
                  className="w-full px-3 py-2 text-sm bg-white border border-[#79533C]/30"
                />
                <button
                  type="submit"
                  disabled={busy}
                  className="w-full py-2.5 px-4 bg-[#5A1026] hover:bg-[#390B19] text-[#F2E8D5] text-sm font-medium transition-colors"
                >
                  Update Password
                </button>
              </form>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
