import { useState, useEffect, useRef } from 'react'
import { Eye, EyeOff, ArrowRight } from 'lucide-react'
import { useLocation, useNavigate } from 'react-router-dom'
import { api, requestError } from './services/api'
import { session, login, signOut } from './services/session'
import AppProvider from './context/AppProvider'
import './workspace.css'
import './intelligence.css'

function Brand() {
  return (
    <div className="identity">
      <img src="/favicon.svg" width="44" alt="" />
      RouteMind<span>AI</span>
    </div>
  )
}
export default function Access({ children }) {
  const [start, starting] = useState(true),
    [user, set] = useState(null),
    [busy, wait] = useState(true),
    [error, warn] = useState(''),
    [show, toggle] = useState(false)
  const location = useLocation(),
    navigate = useNavigate(),
    pending = useRef(false)
  const allowed = user?.username && user.csrf && !['GUEST', 'LOCAL'].includes(user.role)
  async function check(body) {
    if (pending.current) return
    pending.current = true
    wait(true)
    warn('')
    try {
      if (body) await login(body)
      const next = await session()
      set(next)
      if (next.role === 'LOCAL')
        warn(
          'Authentication setup pending. Tomcat reports LOCAL mode with no account. An authenticated account is required.',
        )
      else if (body && next.role === 'GUEST')
        warn('Sign-in did not establish a session. Check your credentials and cookies.')
    } catch (e) {
      warn(body && e.response?.status === 401 ? 'Invalid username or password.' : requestError(e))
    } finally {
      wait(false)
      pending.current = false
    }
  }
  useEffect(() => {
    const timer = setTimeout(() => starting(false), 2050),
      init = setTimeout(() => check(), 0)
    return () => {
      clearTimeout(timer)
      clearTimeout(init)
    }
  }, [])
  useEffect(() => {
    if (start || busy) return
    if (!allowed && location.pathname !== '/login')
      navigate('/login', {
        replace: true,
        state: { from: location.pathname + location.search + location.hash },
      })
    if (allowed && location.pathname === '/login')
      navigate(user?.role === 'ADMIN' ? '/' : location.state?.from || '/', { replace: true })
  }, [allowed, start, busy, location, navigate, user?.role])
  useEffect(() => {
    if (!allowed) return
    let checking = false,
      active = true
    function expire() {
      if (active) {
        set(null)
        warn('Session expired. Sign in again.')
      }
    }
    const id = api.interceptors.response.use(undefined, (e) => {
      if (e.response?.status === 401) expire()
      return Promise.reject(e)
    })
    async function validate() {
      if (checking) return
      checking = true
      try {
        const next = await session()
        if (next.username !== user.username || next.role !== user.role) expire()
        else if (active && next.csrf !== user.csrf) set(next)
      } catch (e) {
        if (active) {
          set(null)
          warn(requestError(e))
        }
      } finally {
        checking = false
      }
    }
    window.addEventListener('focus', validate)
    let idle
    function activity() {
      clearTimeout(idle)
      idle = setTimeout(expire, 30 * 60 * 1000)
    }
    activity()
    window.addEventListener('pointerdown', activity)
    window.addEventListener('keydown', activity)
    return () => {
      active = false
      clearTimeout(idle)
      window.removeEventListener('pointerdown', activity)
      window.removeEventListener('keydown', activity)
      window.removeEventListener('focus', validate)
      api.interceptors.response.eject(id)
    }
  }, [allowed, user])
  async function logout() {
    if (pending.current) return
    pending.current = true
    try {
      await signOut(user)
      set(null)
      warn('')
    } catch (e) {
      set(null)
      warn('Workspace locked. Server logout could not be confirmed. ' + requestError(e))
    } finally {
      pending.current = false
    }
  }
  if (start)
    return (
      <div className="startup" role="status">
        <Brand />
        <svg viewBox="0 0 300 90" aria-hidden="true">
          <path d="M10 65 L88 22 L176 66 L288 18 M88 22 L288 18 M10 65 L176 66" />
          {[
            [10, 65],
            [88, 22],
            [176, 66],
            [288, 18],
          ].map(([x, y]) => (
            <circle key={x} cx={x} cy={y} r="6" />
          ))}
        </svg>
        <strong>Initializing RouteMindAI</strong>
        <span>Connecting supply chain intelligence</span>
        <div className="boot-progress" />
      </div>
    )
  if (allowed)
    return (
      <AppProvider user={user} logout={logout}>
        {children}
      </AppProvider>
    )
  return (
    <div className="access">
      <form
        className="panel stack"
        onSubmit={(e) => {
          e.preventDefault()
          const body = Object.fromEntries(new FormData(e.currentTarget))
          body.username = body.username.trim()
          if (!body.username || !body.password.trim()) return warn('Enter your username and password.')
          check(body)
        }}
      >
        <Brand />
        <p>Supply chain intelligence</p>
        <h1>Sign in to your workspace</h1>
        <label>
          Email or username
          <input name="username" autoComplete="username" required maxLength={254} />
        </label>
        <label>
          Password
          <div className="secret">
            <input
              name="password"
              type={show ? 'text' : 'password'}
              autoComplete="current-password"
              required
            />
            <button
              type="button"
              className="icon-btn"
              aria-label={show ? 'Hide password' : 'Show password'}
              onClick={() => toggle(!show)}
            >
              {show ? <EyeOff /> : <Eye />}
            </button>
          </div>
        </label>
        {error && (
          <div className="notice" role="alert">
            {error}
          </div>
        )}
        <button disabled={busy} className="btn primary">
          {busy ? 'Checking session…' : 'Sign in'}
          <ArrowRight />
        </button>
        <button type="button" className="text-link" disabled={busy} onClick={() => check()}>
          Retry session check
        </button>
      </form>
    </div>
  )
}
