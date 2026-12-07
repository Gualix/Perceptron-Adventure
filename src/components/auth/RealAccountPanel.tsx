import { useEffect, useMemo, useState } from 'react';
import { KeyRound, LogOut, ShieldCheck } from 'lucide-react';
import type { LocaleCode } from '../../core/i18n';
import {
  createApiAuthService,
  type AuthFlowKind,
  type MfaSetupPayload,
  type RealAuthUser,
} from '../../adapters/authService';
import { clearPrivateLocalCache } from '../../adapters/saveRepository';
import { TactileButton } from '../ui/TactileFrame';

interface RealAccountPanelProps {
  readonly apiBaseUrl: string;
  readonly locale: LocaleCode;
}

/**
 * E10 Real Account & TOTP MFA panel.
 * Rendered ONLY when VITE_API_BASE_URL is configured; never stores passwords,
 * session tokens, or CSRF tokens in localStorage.
 */
export function RealAccountPanel({ apiBaseUrl, locale }: RealAccountPanelProps) {
  const authApi = useMemo(() => createApiAuthService(apiBaseUrl), [apiBaseUrl]);
  const [activeTab, setActiveTab] = useState<AuthFlowKind>('login');
  const [user, setUser] = useState<RealAuthUser | null>(null);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [recoveryEmail, setRecoveryEmail] = useState('');
  const [recoveryToken, setRecoveryToken] = useState('');
  const [mfaSetup, setMfaSetup] = useState<MfaSetupPayload | null>(null);
  const [mfaCode, setMfaCode] = useState('');
  const [busy, setBusy] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    void authApi.getSession().then((res) => {
      if (active && res.ok && res.data) {
        setUser(res.data);
      }
    });
    return () => {
      active = false;
    };
  }, [authApi]);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setErrorMessage(null);
    setStatusMessage(null);

    try {
      if (activeTab === 'login') {
        const res = await authApi.login({ username, password });
        if (!res.ok || !res.data) {
          setErrorMessage(res.errorMessage ?? 'Credenciales inválidas.');
          return;
        }
        setUser(res.data);
        setPassword('');
        setStatusMessage(`Sesión iniciada como ${res.data.username}.`);
      } else if (activeTab === 'register') {
        const res = await authApi.register({
          username,
          password,
          recoveryEmail: recoveryEmail || undefined,
          locale,
        });
        if (!res.ok || !res.data) {
          setErrorMessage(res.errorMessage ?? 'No se pudo completar el registro.');
          return;
        }
        setUser(res.data);
        setPassword('');
        setStatusMessage(`Cuenta creada y sesión iniciada como ${res.data.username}.`);
      } else if (recoveryToken.trim().length > 0) {
        const res = await authApi.confirmRecovery(recoveryToken.trim(), password);
        if (!res.ok) {
          setErrorMessage(
            res.errorMessage ?? 'Token de recuperación inválido o caducado.'
          );
          return;
        }
        setPassword('');
        setRecoveryToken('');
        setStatusMessage('Contraseña actualizada y sesiones previas revocadas.');
      } else {
        const res = await authApi.requestRecovery(recoveryEmail || username);
        if (!res.ok) {
          setErrorMessage(res.errorMessage ?? 'No se pudo procesar la solicitud.');
          return;
        }
        setStatusMessage(
          'Si existe un correo de recuperación asociado, se emitieron instrucciones.'
        );
      }
    } finally {
      setBusy(false);
    }
  };

  const handleLogout = async () => {
    setBusy(true);
    setErrorMessage(null);
    const res = await authApi.logout();
    if (res.ok) {
      await clearPrivateLocalCache();
      setUser(null);
      setMfaSetup(null);
      setStatusMessage('Sesión cerrada, revocada en servidor y caché local limpiada.');
    } else {
      setErrorMessage(res.errorMessage ?? 'Error al cerrar sesión.');
    }
    setBusy(false);
  };

  const handleSetupMfa = async () => {
    setBusy(true);
    setErrorMessage(null);
    const res = await authApi.setupMfa();
    setBusy(false);
    if (res.ok && res.data) {
      setMfaSetup(res.data);
      setStatusMessage(
        'TOTP generado. Escanea el secreto y valida un código de 6 dígitos.'
      );
    } else {
      setErrorMessage(res.errorMessage ?? 'No se pudo inicializar TOTP MFA.');
    }
  };

  const handleVerifyMfa = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setErrorMessage(null);
    const res = await authApi.verifyMfa(mfaCode);
    setBusy(false);
    if (res.ok && res.data) {
      setUser(res.data);
      setMfaCode('');
      setStatusMessage('Sesión verificada con MFA (TOTP).');
    } else {
      setErrorMessage(res.errorMessage ?? 'Código MFA inválido.');
    }
  };

  if (user) {
    return (
      <div className="space-y-5">
        <div className="glass-status-ok p-4 flex items-start justify-between gap-3">
          <div className="space-y-1">
            <p className="text-sm font-bold text-[var(--ink-primary)] flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-[var(--accent-emerald-deep)]" />
              <span>
                {user.username} ({user.role})
              </span>
            </p>
            <p className="text-xs text-[var(--ink-secondary)]">
              MFA:{' '}
              {user.mfaEnabled
                ? user.mfaVerified
                  ? 'Verificado en sesión'
                  : 'Habilitado (requiere código)'
                : 'No configurado'}{' '}
              · Correo de recuperación:{' '}
              {user.recoveryEmailVerified ? 'Verificado' : 'Sin verificar'}
            </p>
          </div>
          <TactileButton variant="stone" onClick={handleLogout} disabled={busy}>
            <LogOut className="h-4 w-4" aria-hidden="true" />
            <span>Cerrar sesión</span>
          </TactileButton>
        </div>

        <div className="space-y-3 border-t glass-divider pt-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-sm font-bold text-[var(--ink-primary)] flex items-center gap-2">
              <KeyRound className="h-4 w-4 text-[var(--accent-sky)]" aria-hidden="true" />
              <span>Verificación en dos pasos (TOTP MFA)</span>
            </p>
            <TactileButton variant="wood" onClick={handleSetupMfa} disabled={busy}>
              <span>Configurar TOTP</span>
            </TactileButton>
          </div>

          {mfaSetup ? (
            <div className="glass-subcard p-4 space-y-2 text-xs">
              <p className="font-bold text-[var(--ink-primary)]">
                Secreto manual Base32:{' '}
                <code className="text-[var(--accent-gold)]">{mfaSetup.manualSecret}</code>
              </p>
              <p className="break-all text-[var(--ink-muted)]">
                URI TOTP: <code>{mfaSetup.otpauthUri}</code>
              </p>
              <p className="font-semibold text-[var(--ink-primary)]">
                Códigos de respaldo de un solo uso (guardar fuera del navegador):
              </p>
              <div className="grid grid-cols-2 gap-1 font-mono text-[var(--accent-sky)]">
                {mfaSetup.recoveryCodes.map((code) => (
                  <span key={code}>{code}</span>
                ))}
              </div>
            </div>
          ) : null}

          <form onSubmit={handleVerifyMfa} className="flex flex-wrap gap-2 items-end">
            <div className="flex-1 min-w-[200px]">
              <label
                htmlFor="e10-mfa-code"
                className="block text-xs font-bold uppercase tracking-[0.08em] text-[var(--accent-sky)] mb-1.5"
              >
                Código TOTP (6 dígitos) o código de respaldo
              </label>
              <input
                id="e10-mfa-code"
                type="text"
                autoComplete="one-time-code"
                value={mfaCode}
                onChange={(e) => setMfaCode(e.target.value)}
                className="glass-input w-full min-h-[44px] px-3.5 py-2 text-sm font-semibold"
              />
            </div>
            <TactileButton type="submit" variant="primary" disabled={busy}>
              <span>Verificar MFA</span>
            </TactileButton>
          </form>
        </div>

        {errorMessage ? (
          <p
            role="alert"
            className="text-xs sm:text-sm font-bold text-[var(--accent-terracotta)]"
          >
            {errorMessage}
          </p>
        ) : null}
        {statusMessage ? (
          <p
            role="status"
            aria-live="polite"
            className="text-xs sm:text-sm font-semibold text-[var(--accent-emerald-deep)]"
          >
            {statusMessage}
          </p>
        ) : null}
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="glass-status-ok p-3.5 text-xs font-semibold">
        API conectada ({apiBaseUrl}) · Sesiones revocables en cookie HttpOnly + protección
        CSRF en memoria.
      </div>

      <div role="tablist" className="segmented-track grid grid-cols-3 gap-1">
        {(['login', 'register', 'recovery'] as const).map((tab) => {
          const selected = activeTab === tab;
          return (
            <button
              key={tab}
              type="button"
              role="tab"
              aria-selected={selected}
              onClick={() => {
                setActiveTab(tab);
                setErrorMessage(null);
                setStatusMessage(null);
              }}
              className={`btn-tactile segmented-item min-h-[40px] px-3 py-2 text-xs sm:text-sm font-bold cursor-pointer ${
                selected ? 'segmented-item-active' : 'segmented-item-idle'
              }`}
            >
              {tab === 'login'
                ? 'Iniciar sesión'
                : tab === 'register'
                  ? 'Crear cuenta'
                  : 'Recuperar'}
            </button>
          );
        })}
      </div>

      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label
            htmlFor="e10-username"
            className="block text-xs font-bold uppercase tracking-[0.1em] text-[var(--accent-sky)] mb-1.5"
          >
            {activeTab === 'recovery' ? 'Usuario o correo de recuperación' : 'Usuario'}
          </label>
          <input
            id="e10-username"
            type="text"
            autoComplete="username"
            value={activeTab === 'recovery' ? recoveryEmail : username}
            onChange={(e) =>
              activeTab === 'recovery'
                ? setRecoveryEmail(e.target.value)
                : setUsername(e.target.value)
            }
            className="glass-input w-full min-h-[46px] px-4 py-2.5 text-sm font-medium"
          />
        </div>

        {activeTab === 'register' ? (
          <div>
            <label
              htmlFor="e10-recovery-email"
              className="block text-xs font-bold uppercase tracking-[0.1em] text-[var(--accent-sky)] mb-1.5"
            >
              Correo de recuperación (opcional)
            </label>
            <input
              id="e10-recovery-email"
              type="email"
              autoComplete="email"
              value={recoveryEmail}
              onChange={(e) => setRecoveryEmail(e.target.value)}
              className="glass-input w-full min-h-[46px] px-4 py-2.5 text-sm font-medium"
            />
          </div>
        ) : null}

        {activeTab === 'recovery' ? (
          <div>
            <label
              htmlFor="e10-recovery-token"
              className="block text-xs font-bold uppercase tracking-[0.1em] text-[var(--accent-sky)] mb-1.5"
            >
              Token de recuperación (opcional para confirmar cambio)
            </label>
            <input
              id="e10-recovery-token"
              type="text"
              value={recoveryToken}
              onChange={(e) => setRecoveryToken(e.target.value)}
              className="glass-input w-full min-h-[46px] px-4 py-2.5 text-sm font-medium"
            />
          </div>
        ) : null}

        {activeTab !== 'recovery' || recoveryToken.trim().length > 0 ? (
          <div>
            <label
              htmlFor="e10-password"
              className="block text-xs font-bold uppercase tracking-[0.1em] text-[var(--accent-sky)] mb-1.5"
            >
              {activeTab === 'recovery'
                ? 'Nueva contraseña (mín. 12 caracteres)'
                : 'Contraseña (mín. 12 caracteres al registrar)'}
            </label>
            <input
              id="e10-password"
              type="password"
              autoComplete={activeTab === 'login' ? 'current-password' : 'new-password'}
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="glass-input w-full min-h-[46px] px-4 py-2.5 text-sm font-medium"
            />
          </div>
        ) : null}

        {errorMessage ? (
          <p
            role="alert"
            className="text-xs sm:text-sm font-bold text-[var(--accent-terracotta)]"
          >
            {errorMessage}
          </p>
        ) : null}

        <TactileButton type="submit" variant="primary" disabled={busy} className="w-full">
          <span>
            {activeTab === 'login'
              ? 'Entrar'
              : activeTab === 'register'
                ? 'Registrar cuenta'
                : recoveryToken.trim().length > 0
                  ? 'Confirmar nueva contraseña'
                  : 'Solicitar recuperación'}
          </span>
        </TactileButton>

        {statusMessage ? (
          <p
            role="status"
            aria-live="polite"
            className="text-xs sm:text-sm font-semibold text-[var(--accent-emerald-deep)]"
          >
            {statusMessage}
          </p>
        ) : null}
      </form>
    </div>
  );
}
