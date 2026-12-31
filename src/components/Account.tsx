import { sensitive as verifyEmail } from '../storage/verify'
import { t } from './Language'
import { supportsGoogle, linkGoogle } from '../storage/google'
import { Security, RecoverAccount } from './Security'
import { useEffect, lazy, Suspense, useMemo, useState } from 'react'
import {
  ArrowRight,
  Check,
  CloudCheck,
  CloudOff,
  Download,
  KeyRound,
  LogOut,
  RefreshCw,
  Trash2,
} from 'lucide-react'
import { vaultBytes, MiB } from '../domain/capacity'
import { itemCount } from '../domain/model'
import { useApp } from './controller'
import { api, configureServer, native, server } from '../storage/api'
import { exportVault } from '../storage/backup'
import { Chips, ErrorText, getError, Row, SheetFrame, Switch, useNetwork } from './common'

const Merchant = lazy(() => import('./Merchant'))
export function Account() {
  const { session, v, go, notify, open } = useApp()
  const { sync, cache, message } = session
  const signed = cache?.key !== 'guest'
  const online = useNetwork()
  const offline = !online || sync === 'offline'
  const [changing, togglePassword] = useState(false),
    [next, password2] = useState('')
  const [mode, choose] = useState<'login' | 'register'>('login')
  const [login, name] = useState(cache?.login || ''),
    [password, secret] = useState(''),
    [move, carry] = useState(false)
  const [busy, set] = useState(false),
    [error, warn] = useState('')
  const [deleting, show] = useState(false),
    [endpoint, edit] = useState(server)
  const [ready, connected] = useState(!native || !!server())
  const hasData = !!(
    v.items.length ||
    v.saved.length ||
    v.diary.length ||
    v.profile.name ||
    v.profile.size ||
    v.profile.gender ||
    v.profile.weight ||
    v.profile.height
  )
  const volume = useMemo(() => {
    if (!hasData || signed) return ''
    const bytes = vaultBytes(v)
    return bytes < 0.1 * MiB
      ? Math.ceil(bytes / 1024) + ' KB'
      : (bytes / MiB).toLocaleString('en-US', { maximumFractionDigits: 1 }) + ' MB'
  }, [hasData, signed, v])
  const [googlePassword, enterGooglePassword] = useState('')
  const [invite, enterInvite] = useState('')
  const [email, address] = useState(''),
    [repeat, confirmPassword] = useState(''),
    [token, code] = useState(''),
    [sent, sentTo] = useState(''),
    [reset, recover] = useState(false)
  const [emailCodes, available] = useState(false)
  const [allowUsername, allow] = useState(false),
    [usernameOnly, standalone] = useState(false)
  useEffect(() => {
    if (!ready || signed || import.meta.env.VITE_STATIC_PREVIEW === '1') return
    let active = true
    api<{ emailCodes: boolean; usernameSignup?: boolean }>('identity')
      .then((info) => {
        if (active) {
          available(info.emailCodes)
          allow(!!info.usernameSignup)
          standalone(false)
        }
      })
      .catch(() => {})
    return () => {
      active = false
    }
  }, [ready, signed])
  const registering = mode === 'register'
  const needsCode = emailCodes && (reset || (registering && !(allowUsername && usernameOnly)))
  async function googleAction(action: 'login' | 'link' | 'remove') {
    set(true)
    warn('')
    try {
      if (action === 'login') {
        await session.authenticate('google/login', login, '', move)
        go('profile')
      } else {
        await linkGoogle(cache!.key, googlePassword, action === 'remove')
        enterGooglePassword('')
        notify(action === 'link' ? 'Google connected' : 'Google disconnected')
      }
    } catch (e) {
      warn(getError(e))
    } finally {
      set(false)
    }
  }
  async function authenticate() {
    set(true)
    warn('')
    try {
      if ((registering || reset) && repeat !== password) throw Error('Passwords do not match.')
      if (needsCode) {
        if (sent !== email) {
          await api('identity/send', 'POST', { email, purpose: reset ? 'reset' : 'signup' })
          sentTo(email)
          return
        }
        if (reset) {
          await api('identity/reset', 'POST', { email, password, token })
          recover(false)
          secret('')
          confirmPassword('')
          code('')
          sentTo('')
          notify('Password updated. Sign in again.')
          return
        }
      }
      if (!/^[a-z0-9_.-]{3,36}$/i.test(login.trim()))
        throw Error('Use 3–36 letters (A–Z), numbers, periods, underscores or hyphens.')
      await session.authenticate(
        mode,
        login.trim().toLowerCase(),
        password,
        move,
        invite,
        registering && emailCodes ? (needsCode ? { email, token } : { usernameOnly: true }) : undefined,
      )
      go('profile')
      notify(registering ? 'Account created' : 'Signed in')
    } catch (e) {
      warn(getError(e))
    } finally {
      set(false)
    }
  }
  async function changePassword() {
    set(true)
    warn('')
    try {
      await (
        await import('../storage/verify')
      ).sensitive('password', 'POST', { password, next }, cache?.key)
      secret('')
      password2('')
      go('profile')
      notify('Password changed. Sign in again on your other devices.')
    } catch (e) {
      warn(getError(e))
    } finally {
      set(false)
    }
  }
  async function logout(remove = false) {
    await session.signOut(remove ? password : undefined, offline && !remove)
    go('profile')
    notify(remove ? 'Account deleted' : 'Signed out')
  }
  if (import.meta.env.VITE_STATIC_PREVIEW === '1')
    return (
      <SheetFrame title="On this device">
        <div className="drawer-body">
          <p>
            This preview keeps your wardrobe in this browser. Account sync and community require a shared
            Dress Code server.
          </p>
          <button className="outline" onClick={() => open({ kind: 'data' })}>
            Data and privacy
          </button>
        </div>
      </SheetFrame>
    )
  return (
    <SheetFrame title={signed ? 'Account' : 'Sign in or register'}>
      <div className="drawer-body">
        {native && !signed && !import.meta.env.VITE_API_URL && (
          <details className="server-config" open={!ready}>
            <summary>Sync server</summary>
            <p className="intro">
              This version stores your wardrobe on your device. Enter your DRESSCODE site address to sign
              in. Only use a server you trust, as it will store your account data.
            </p>
            <label className="field">
              Site address
              <input
                value={endpoint}
                type="url"
                disabled={busy}
                autoCapitalize="none"
                placeholder="https://…"
                onChange={(e) => {
                  edit(e.target.value)
                  connected(false)
                  name('')
                  secret('')
                  warn('')
                }}
              />
            </label>
            <button
              className="outline"
              disabled={busy}
              onClick={async () => {
                set(true)
                try {
                  await configureServer(endpoint.trim())
                  connected(!!server())
                  edit(server())
                  warn('')
                  notify(server() ? 'Connected to the DRESSCODE server' : 'Server address removed')
                } catch (e) {
                  warn(getError(e))
                } finally {
                  set(false)
                }
              }}
            >
              {busy ? 'Please wait…' : 'Save address'}
            </button>
          </details>
        )}
        {signed && (
          <>
            <div className="account-title">
              {sync === 'idle' ? <CloudCheck /> : <CloudOff />}
              <div>
                <b>{cache?.login}</b>
                <small>
                  {cache?.dirty
                    ? 'Changes on this device'
                    : sync === 'idle'
                      ? 'Sync is on'
                      : 'Check sync'}
                </small>
              </div>
            </div>
            {cache && sync !== 'expired' && (
              <details className="more-fields">
                <summary>Security and devices</summary>
                <Security owner={cache.key} />
                <RecoveryEmail owner={cache.key} />
                {supportsGoogle() && (
                  <details>
                    <summary>Google sign-in</summary>
                    <p>
                      Confirm your account password to connect Google. Your password still works after
                      linking.
                    </p>
                    <label className="field">
                      Current account password
                      <input
                        type="password"
                        autoComplete="current-password"
                        value={googlePassword}
                        onChange={(e) => enterGooglePassword(e.target.value)}
                      />
                    </label>
                    <button
                      className="outline"
                      disabled={busy || !googlePassword}
                      onClick={() => void googleAction('link')}
                    >
                      Connect Google
                    </button>
                    <button
                      className="outline"
                      disabled={busy || !googlePassword}
                      onClick={() => void googleAction('remove')}
                    >
                      Disconnect Google
                    </button>
                  </details>
                )}
              </details>
            )}
            {cache && sync !== 'expired' && (
              <Suspense fallback={null}>
                <Merchant key={cache.key} owner={cache.key} />
              </Suspense>
            )}
            {message && (
              <p role="status" className="error">
                {message}
              </p>
            )}
            {sync === 'conflict' && (
              <>
                <p className="intro">
                  Your wardrobe changed on two devices. Download a backup before choosing a version. You
                  can import it later to merge your changes.
                </p>
                <Row
                  title="Download local backup"
                  icon={Download}
                  action={() => void exportVault(v).catch((e) => warn(getError(e)))}
                />
                {cache?.edits && !cache.missingPhotos?.length && (
                  <Row
                    title="Merge changes"
                    subtitle="Keep edits and deletions from both devices"
                    action={() =>
                      open({
                        kind: 'confirm',
                        title: 'Merge changes?',
                        text: 'We’ll combine new items, outfits and diary entries from both devices. Deleted entries will stay deleted. If the same item, day or setting changed on both devices, we’ll use this device’s version. If you opted out of the pilot, you’ll stay opted out.',
                        button: 'Merge',
                        action: () => session.synchronize('merge'),
                      })
                    }
                  />
                )}
                <Row
                  title="Load server version"
                  action={() =>
                    open({
                      kind: 'confirm',
                      title: 'Use the server version?',
                      text: 'You’ll lose any changes made only on this device.',
                      button: 'Load',
                      action: () => session.synchronize('server'),
                    })
                  }
                />
                {!cache?.missingPhotos?.length && (
                  <Row
                    title="Keep local version"
                    action={() =>
                      open({
                        kind: 'confirm',
                        title: 'Replace the server backup?',
                        text: 'This will overwrite changes from other devices.',
                        button: 'Overwrite',
                        action: () => session.synchronize('local'),
                      })
                    }
                  />
                )}
              </>
            )}
            {sync !== 'conflict' && sync !== 'expired' && (
              <button
                className="outline full mt"
                disabled={busy || sync === 'sending'}
                onClick={() => void session.synchronize()}
              >
                <RefreshCw size={18} />
                {sync === 'sending' ? 'Updating…' : 'Sync now'}
              </button>
            )}
          </>
        )}
        {(!signed || sync === 'expired') && ready && (
          <>
            {!signed && (
              <Chips
                label="Account access"
                value={mode}
                change={(m) => {
                  recover(false)
                  code('')
                  sentTo('')
                  secret('')
                  confirmPassword('')
                  choose(m)
                  warn('')
                }}
                options={{ login: 'Sign in', register: 'Register' }}
              />
            )}
            <p className="intro mt">
              Use one wardrobe across devices. Sync your items, photos, profile, favorites and diary.
            </p>
            <form
              onSubmit={(e) => {
                e.preventDefault()
                void authenticate()
              }}
            >
              {registering && (
                <details>
                  <summary>Have an invitation?</summary>
                  <label className="field">
                    Invitation code
                    <input value={invite} onChange={(e) => enterInvite(e.target.value)} />
                  </label>
                </details>
              )}
              {!reset && (
                <label className="field">
                  {t('Username')}
                  <input
                    required
                    autoComplete="username"
                    autoCapitalize="none"
                    spellCheck="false"
                    value={login}
                    minLength={3}
                    maxLength={36}
                    disabled={signed || busy}
                    onChange={(e) => name(e.target.value)}
                    placeholder="Letters (A–Z) and numbers"
                  />
                </label>
              )}
              {registering && emailCodes && allowUsername && (
                <label className="dc-username">
                  <input
                    type="checkbox"
                    checked={usernameOnly}
                    onChange={(e) => {
                      standalone(e.target.checked)
                      sentTo('')
                      code('')
                      warn('')
                    }}
                  />{' '}
                  Create without email recovery
                </label>
              )}
              {registering && emailCodes && usernameOnly && (
                <small>
                  Save a recovery code in Security and devices. No email will be linked to this account.
                </small>
              )}
              {needsCode && (
                <label className="field">
                  Email
                  <input
                    required
                    type="email"
                    maxLength={254}
                    autoComplete="email"
                    value={email}
                    onChange={(e) => {
                      address(e.target.value.trim())
                      sentTo('')
                      code('')
                    }}
                  />
                </label>
              )}
              <label className="field">
                {t('Password')}
                <input
                  required
                  type="password"
                  autoComplete={registering || reset ? 'new-password' : 'current-password'}
                  value={password}
                  minLength={10}
                  maxLength={160}
                  onChange={(e) => secret(e.target.value)}
                  placeholder="At least 10 characters"
                />
              </label>
              {(registering || reset) && (
                <label className="field">
                  Confirm password
                  <input
                    required
                    type="password"
                    autoComplete="new-password"
                    minLength={10}
                    maxLength={160}
                    value={repeat}
                    onChange={(e) => confirmPassword(e.target.value)}
                  />
                </label>
              )}
              {sent && (
                <>
                  <label className="field">
                    Email code
                    <input
                      inputMode="numeric"
                      autoComplete="one-time-code"
                      required
                      pattern="[0-9]{6,10}"
                      value={token}
                      onChange={(e) => code(e.target.value)}
                    />
                  </label>
                  <small>
                    Check {sent} for a one-time code. For password resets, only registered addresses
                    receive a code.
                  </small>
                  <button
                    type="button"
                    className="text-link"
                    onClick={() => {
                      sentTo('')
                      code('')
                    }}
                  >
                    Request another code
                  </button>
                </>
              )}
              {registering && !emailCodes && (
                <small>
                  This server uses username and password only. Save a recovery code after signing up.
                </small>
              )}
              {!reset && !signed && hasData && (
                <Switch
                  title="Transfer guest wardrobe"
                  subtitle={
                    itemCount(v.items.length) +
                    ' · ' +
                    volume +
                    '. We’ll add your guest items to your account. For duplicates, we’ll keep the account version. Leave this off to keep your guest wardrobe on this device.'
                  }
                  on={move}
                  change={carry}
                />
              )}
              <button
                className="primary mt full"
                disabled={busy || (!reset && !login.trim()) || !password}
              >
                {busy
                  ? 'Please wait…'
                  : needsCode && !sent
                    ? 'Send verification code'
                    : reset
                      ? 'Reset password'
                      : registering
                        ? 'Create account'
                        : 'Sign in'}{' '}
                <ArrowRight size={19} />
              </button>
            </form>
            {emailCodes && !registering && (
              <button
                className="text-link"
                onClick={() => {
                  recover(!reset)
                  sentTo('')
                  code('')
                  secret('')
                  confirmPassword('')
                  warn('')
                }}
              >
                {reset ? 'Back to sign in' : 'Forgot password?'}
              </button>
            )}
            {!registering && !reset && supportsGoogle() && (
              <>
                <button className="outline" disabled={busy} onClick={() => void googleAction('login')}>
                  Sign in with Google
                </button>
                <p>First register with a password and connect Google in Security and devices.</p>
              </>
            )}
            {!registering && <RecoverAccount />}
          </>
        )}
        {signed && (
          <div className="row-list mt">
            <Row
              title="Sign out of account"
              icon={LogOut}
              action={() =>
                open({
                  kind: 'confirm',
                  title: 'Sign out of your account?',
                  text:
                    (cache?.dirty
                      ? 'You have unsaved changes. Download a backup or wait for sync to finish before signing out. This will delete your local copy.'
                      : 'This will delete the local copy of your account. Your data will stay on the server.') +
                    (offline
                      ? ' We’ll end your server session the next time you open the app online.'
                      : ''),
                  button: 'Sign out',
                  action: () => logout(),
                })
              }
            />
            {sync !== 'expired' && (
              <Row
                title="Change password"
                icon={KeyRound}
                action={() => {
                  togglePassword(!changing)
                  show(false)
                  warn('')
                  secret('')
                  password2('')
                }}
              />
            )}
            {changing && (
              <form
                className="mt"
                onSubmit={(e) => {
                  e.preventDefault()
                  void changePassword()
                }}
              >
                <p className="intro">
                  You’ll need to sign in again on other devices. Save your new password in a password
                  manager.
                </p>
                <input hidden readOnly autoComplete="username" value={login} />
                <label className="field">
                  Current password
                  <input
                    required
                    minLength={10}
                    maxLength={160}
                    type="password"
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => secret(e.target.value)}
                  />
                </label>
                <label className="field">
                  New password
                  <input
                    required
                    minLength={10}
                    maxLength={160}
                    type="password"
                    autoComplete="new-password"
                    value={next}
                    onChange={(e) => password2(e.target.value)}
                  />
                </label>
                <button className="primary" disabled={busy || password.length < 10 || next.length < 10}>
                  Save password <Check size={18} />
                </button>
              </form>
            )}
            <Row
              title="Delete account"
              icon={Trash2}
              action={() => {
                show(!deleting)
                secret('')
                warn('')
                password2('')
                togglePassword(false)
              }}
            />
            {deleting && (
              <div className="mt">
                <p className="intro">
                  This will delete your profile, items, photos, outfits and diary from this server and
                  end sessions on other devices. Sign out on those devices too to remove their local
                  copies.
                </p>
                <label className="field">
                  Enter password to confirm
                  <input
                    type="password"
                    value={password}
                    autoComplete="current-password"
                    onChange={(e) => secret(e.target.value)}
                  />
                </label>
                <button
                  className="primary danger"
                  disabled={password.length < 10}
                  onClick={() =>
                    open({
                      kind: 'confirm',
                      title: 'Permanently delete account?',
                      text: 'You can’t undo this.',
                      button: 'Delete',
                      danger: true,
                      action: () => logout(true),
                    })
                  }
                >
                  Delete permanently <Check size={18} />
                </button>
              </div>
            )}
          </div>
        )}
        <ErrorText message={error} />
      </div>
    </SheetFrame>
  )
}

function RecoveryEmail({ owner }: { owner: string }) {
  const [state, set] = useState<{ verified: boolean; available: boolean }>()
  const [email, address] = useState(''),
    [token, code] = useState(''),
    [password, secret] = useState(''),
    [sent, mark] = useState(false),
    [busy, wait] = useState(false),
    [error, warn] = useState('')
  useEffect(() => {
    api<NonNullable<typeof state>>('identity/link', 'GET', undefined, owner)
      .then(set)
      .catch(() => {})
  }, [owner])
  if (!state?.available) return null
  if (state.verified) return <p>Recovery email verified</p>
  async function submit() {
    wait(true)
    warn('')
    try {
      if (!sent) {
        await api('identity/send', 'POST', { email, purpose: 'signup' }, owner)
        mark(true)
      } else {
        await verifyEmail('identity/link', 'POST', { email, token, password }, owner)
        secret('')
        code('')
        set({ available: true, verified: true })
      }
    } catch (e) {
      warn(getError(e))
    } finally {
      wait(false)
    }
  }
  return (
    <details>
      <summary>Add a recovery email</summary>
      <label className="field">
        Email
        <input
          type="email"
          autoComplete="email"
          disabled={busy}
          value={email}
          onChange={(e) => {
            address(e.target.value.trim())
            mark(false)
            code('')
          }}
        />
      </label>
      {sent && (
        <>
          <label className="field">
            Verification code
            <input
              autoComplete="one-time-code"
              inputMode="numeric"
              value={token}
              onChange={(e) => code(e.target.value.trim())}
            />
          </label>
          <label className="field">
            Current password
            <input
              type="password"
              autoComplete="current-password"
              value={password}
              onChange={(e) => secret(e.target.value)}
            />
          </label>
          <button
            type="button"
            className="text-link"
            disabled={busy}
            onClick={() => {
              mark(false)
              code('')
            }}
          >
            Request another code
          </button>
        </>
      )}
      <button
        type="button"
        className="outline"
        onClick={() => void submit()}
        disabled={busy || !email || (sent && (!token || !password))}
      >
        {sent ? 'Verify recovery email' : 'Send verification code'}
      </button>
      {error && <p role="alert">{error}</p>}
    </details>
  )
}
