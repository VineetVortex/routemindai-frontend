import { useState, useEffect, useRef } from 'react'
import Markdown from 'react-markdown'
import { useSearchParams } from 'react-router-dom'
import { CheckCircle2, CircleAlert, Copy, Network, Sparkles } from 'lucide-react'
import { Heading, Panel } from '../components/common/UI'
import { useApp } from '../context/useApp'
import { requestError } from '../services/api'
import { alternative, analysisError, freeRouter, pickModel } from '../utils/aiModels'
import { contextFor } from '../utils/aiContext'
import { discover, analyze } from '../services/intelligence'
import { refCode, stamp } from '../context/operations'

const prompts = [
  'Which shipments are currently at risk?',
  'Suggest alternative transportation routes.',
  'Analyze warehouse inventory and replenishment needs.',
  'How can we reduce transportation costs?',
  'Identify potential supply chain bottlenecks.',
  'Suggest a disruption recovery strategy.',
]
const risk =
  'Assess potential risks, operational impact, mitigation, alternative transport options and missing information.'
function Answer({ text }) {
  const [label, set] = useState('Copy')
  return (
    <div className="answer">
      <Markdown skipHtml disallowedElements={['img', 'a']} unwrapDisallowed>
        {text}
      </Markdown>
      <button
        type="button"
        className="btn"
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(text)
            set('Copied')
          } catch {
            set('Select text to copy')
          }
        }}
      >
        <Copy />
        {label}
      </button>
    </div>
  )
}
const modes = [
  ['quick', 'Quick'],
  ['multi', 'Multi-Agent'],
  ['deep', 'Deep'],
]
function AgentNetwork({ models, model, result, busy, choose }) {
  const selected = models.findIndex((m) => m.id === model?.id)
  const points = models.map((item, i) => {
    const angle = (2 * Math.PI * i) / models.length
    return {
      item,
      x: 320 + 255 * Math.cos(angle),
      y: 320 + 255 * Math.sin(angle),
      agent: result?.agents.find((a) => a.model === item.id),
    }
  })
  const radius = Math.min(36, 510 / Math.max(1, models.length))
  return (
    <Panel title="Agent Network">
      <figure className="pad model-ring">
        {!models.length && <p className="text-center">Waiting for the model catalog.</p>}
        {!!models.length && (
          <>
            <svg
              viewBox="0 0 640 640"
              width="100%"
              role="group"
              aria-label="Choose a model by number"
              style={{ display: 'block', maxWidth: 640, margin: 'auto' }}
            >
              <circle
                cx="320"
                cy="320"
                r="255"
                fill="none"
                stroke="var(--link)"
                strokeOpacity=".2"
                strokeWidth="2"
              />
              <g className="model-orbit">
                {points.map(({ item, x, y }, i) => (
                  <line
                    key={item.id}
                    x1="320"
                    y1="320"
                    x2={x}
                    y2={y}
                    stroke="var(--link)"
                    strokeWidth={selected === i ? 6 : 3}
                    strokeOpacity={selected === i ? 1 : 0.32}
                    strokeDasharray="11 10"
                    className={selected === i ? 'model-flow' : undefined}
                  />
                ))}
                {points.map(({ item, x, y, agent }, i) => {
                  const active = selected === i
                  const color = agent ? (agent.ok ? 'var(--green)' : 'var(--red)') : '#ff8a32'
                  const label =
                    '#' + (i + 1) + ' · ' + (item.name || item.id) + (agent ? ' · ' + agent.status : '')
                  const activate = () => {
                    if (!busy) choose(item.id)
                  }
                  return (
                    <g
                      key={item.id}
                      transform={'translate(' + x + ' ' + y + ')'}
                      role="button"
                      aria-label={label}
                      aria-pressed={active}
                      aria-disabled={busy}
                      tabIndex={busy ? -1 : 0}
                      style={{ cursor: busy ? 'wait' : 'pointer' }}
                      onClick={activate}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === ' ') {
                          e.preventDefault()
                          activate()
                        }
                      }}
                    >
                      <title>{label}</title>
                      {active && (
                        <circle
                          className="model-wave"
                          r={radius + 6}
                          stroke="var(--link)"
                          strokeWidth="3"
                          fill="none"
                        />
                      )}
                      <circle
                        r={radius}
                        fill={active ? '#b34c08' : 'var(--surface)'}
                        stroke={color}
                        strokeWidth={agent ? 6 : 3.5}
                      />
                      <text
                        textAnchor="middle"
                        dy=".35em"
                        fontSize={radius * 0.74}
                        fill={active ? 'white' : 'var(--text)'}
                      >
                        {i + 1}
                      </text>
                    </g>
                  )
                })}
              </g>
              <circle cx="320" cy="320" r="91" fill="#b34c08" stroke="#ffac66" strokeWidth="4" />
              <text textAnchor="middle" fontSize="30" fill="white">
                <tspan x="320" y="313">
                  RouteMind
                </tspan>
                <tspan x="320" y="352">
                  AI
                </tspan>
              </text>
            </svg>
            <div className="text-center">
              <small>
                Choose a numbered node to change the preferred model.{' '}
                {result && 'Last run: green outlines indicate success, red indicates failure.'}
              </small>
            </div>
          </>
        )}
      </figure>
    </Panel>
  )
}
function Overview({ count }) {
  return (
    <div className="grid grid-cols-3 gap-2 sm:gap-4">
      {[
        [count ?? '—', 'Models'],
        [count == null ? '—' : Math.min(5, count), 'Multi-agent'],
        [modes.length, 'Modes'],
      ].map(([value, label]) => (
        <div
          className="panel flex flex-col gap-3 p-3 sm:p-5"
          key={label}
          title={label === 'Multi-agent' ? 'Maximum models per multi-agent request' : label}
        >
          <strong className="text-2xl sm:text-3xl" style={{ color: 'var(--link)' }}>
            {value}
          </strong>
          <span className="text-xs sm:text-sm">{label}</span>
        </div>
      ))}
    </div>
  )
}

function Results({ result, models }) {
  return (
    <section className="stack" aria-label="Agent results">
      <div className="ai-summary panel">
        <Network />
        <strong>{result.status}</strong>
        <span>
          {result.mode} · {result.modelsUsed ?? result.agents.length} models
        </span>
        <span className="green">{result.successfulAgents} successful</span>
        <span className={result.failedAgents ? 'red' : ''}>{result.failedAgents} failed</span>
        <span>{result.totalResponseTimeMs} ms</span>
      </div>
      <div className="agent-grid agent-branches">
        {result.agents.map((a, i) => (
          <details className="panel" key={i} open={result.agents.length === 1}>
            <summary>
              {a.ok ? <CheckCircle2 className="green" /> : <CircleAlert className="red" />}
              <strong>
                {models.some((m) => m.id === a.model)
                  ? '#' + (models.findIndex((m) => m.id === a.model) + 1) + ' · '
                  : ''}
                {a.agent}
              </strong>
              <small>
                {models.find((m) => m.id === a.model)?.name || a.model} · {a.status} ·{' '}
                {a.responseTimeMs != null ? a.responseTimeMs + ' ms' : 'Time unavailable'}
              </small>
            </summary>
            <div className="pad">
              <small>{a.model}</small>
              {a.ok ? <Answer text={a.analysis} /> : <p>{analysisError(a.errorCode)}</p>}
            </div>
          </details>
        ))}
      </div>
    </section>
  )
}
export default function Intelligence() {
  const { ops, routes, ai, setAi } = useApp()
  const [params] = useSearchParams()
  const legs = params.get('route')?.split(',').filter(Boolean) || []
  const [id, select] = useState(params.get('shipment') || '')
  const [draft, type] = useState(id || legs.length ? risk : '')
  const [mode, change] = useState('quick')
  const [chat, toggleChat] = useState(false)
  const thread = JSON.stringify([id, legs, ops.demo])
  const messages = ai.threads?.[thread] || []
  function saveMessages(rows) {
    setAi((old) => ({ ...old, threads: { ...old.threads, [thread]: rows } }))
  }
  function switchView(next) {
    if (chat === next) return
    toggleChat(next)
    change('quick')
    warn('')
    show(null)
    type('')
  }
  const [query, search] = useState('')
  const [busy, wait] = useState(false)
  const [error, warn] = useState('')
  const [refresh, reload] = useState(0)
  const [loading, setLoading] = useState(false)
  const [failure, fail] = useState('')
  const [result, show] = useState(null)
  const controller = useRef(null)
  const models = (ai.catalog?.models || []).filter((m) => mode === 'quick' || m.id !== freeRouter)
  const filtered = models.filter((m) =>
    [m.name, m.id, m.provider].join(' ').toLowerCase().includes(query.trim().toLowerCase()),
  )
  const model = pickModel(filtered, ai.model)
  const [failed, setFailed] = useState(null)
  const fallback = error && mode === 'quick' && failed?.model === model?.id
    ? alternative(models, model?.id, failed?.code)
    : null
  const shipment = ops.jobs.find((s) => String(s.id) === id)
  const invalid = (!!id && !shipment) || legs.some((k) => !routes.some((r) => String(r.routeId) === k))
  const context = contextFor(ops, routes, id, legs)
  function choose(value) {
    search('')
    setAi((old) => ({ ...old, model: value }))
    warn('')
  }
  useEffect(() => {
    if (ai.catalog && Date.now() - ai.catalog.at < 300000) return
    const c = new AbortController()
    const timer = setTimeout(() => {
      setLoading(true)
      fail('')
      discover(c.signal)
        .then((catalog) => {
          if (!c.signal.aborted) setAi((old) => ({ ...old, catalog }))
        })
        .catch((e) => {
          if (!c.signal.aborted) fail(requestError(e))
        })
        .finally(() => {
          if (!c.signal.aborted) setLoading(false)
        })
    }, 0)
    return () => {
      clearTimeout(timer)
      c.abort()
    }
  }, [ai.catalog, refresh, setAi])
  useEffect(() => () => controller.current?.abort(), [])
  async function send(e, selected = model) {
    e.preventDefault()
    const message = draft.trim()
    if (controller.current || !message || !model || invalid || loading || failure) return
    if (
      mode === 'deep' &&
      !window.confirm(
        'Deep analysis uses up to 14 models. It may take longer and consume more API quota. Continue?',
      )
    )
      return

    const data = [
      'Use only supplied operational evidence. Samples may be incomplete. Identify missing information. Separate estimates from observations. Never imply live tracking.',
      JSON.stringify(context),
      ...(chat ? [JSON.stringify(messages.slice(-4).map((m) => [m.role, m.text.slice(0, 500)]))] : []),

      message,
    ].join('\n')
    if (data.length > 12000) {
      warn('Request too large. Shorten the question or select one shipment.')
      return
    }
    const c = new AbortController()
    const started = performance.now()
    controller.current = c
    setFailed(null)
    wait(true)
    warn('')
    show(null)
    try {
      const res = await analyze({ mode, data, model: selected.id }, ops.profile.csrf, c.signal)
      if (c.signal.aborted) return
      const entry = {
        time: Date.now(),
        mode,
        status: res.status,
        model: selected.id,
        ms: res.totalResponseTimeMs,
      }
      setAi((old) => ({
        ...old,
        analyze: res.status + ' · ' + stamp(entry.time),
        runs: [entry, ...(old.runs || [])].slice(0, 30),
      }))
      if (!chat) show(res)
      const answer = res.agents.find((a) => a.ok)
      if (res.status === 'ERROR' || !answer) {
        const code = res.agents[0]?.errorCode || 'UNAVAILABLE'
        setFailed({ model: selected.id, code })
        warn(analysisError(code))
        return
      }
      if (chat) {
        saveMessages([
          ...messages,
          { role: 'You', text: message },
          { role: 'Copilot', text: answer.analysis, model: answer.model, ms: entry.ms },
        ])
        type('')
      }
    } catch (e) {
      if (!c.signal.aborted) {
        warn(requestError(e))
        const entry = {
          time: Date.now(),
          mode,
          status: 'ERROR',
          model: selected.id,
          ms: Math.round(performance.now() - started),
        }
        setAi((old) => ({
          ...old,
          analyze: 'ERROR · ' + stamp(entry.time),
          runs: [entry, ...(old.runs || [])].slice(0, 30),
        }))
      }
    } finally {
      controller.current = null
      if (!c.signal.aborted) wait(false)
    }
  }
  const modelSelect = (
    <label>
      Select AI model
      <select value={model?.id || ''} onChange={(e) => choose(e.target.value)}>
        {!model && <option value="">No matching models</option>}
        {filtered.map((m) => (
          <option key={m.id} value={m.id}>
            #{models.indexOf(m) + 1} · {m.name || m.id}
          </option>
        ))}
      </select>
    </label>
  )
  const controls = (
    <>
      <div className="ai-summary">
        <Sparkles />
        <strong>{ai.catalog?.provider || 'Model discovery'}</strong>
        <span>{models.length} listed · generation availability varies</span>
        <span>{context.dataset}</span>
        <button
          type="button"
          className="text-link"
          disabled={busy || loading}
          onClick={() => {
            setAi((old) => ({ ...old, catalog: null }))
            reload((n) => n + 1)
          }}
        >
          Refresh models
        </button>
      </div>
      <fieldset disabled={busy} className="ai-options">
        <label>
          Search models
          <input
            type="search"
            value={query}
            onChange={(e) => search(e.target.value)}
            placeholder="Name or model ID"
          />
        </label>

        {!legs.length && (
          <label>
            Shipment
            <select
              value={id}
              onChange={(e) => {
                select(e.target.value)
                show(null)
                warn('')
                type('')
              }}
            >
              <option value="">Network overview</option>
              {id && !shipment && <option value={id}>Shipment unavailable</option>}
              {ops.jobs.map((s) => (
                <option key={s.id} value={s.id}>
                  {refCode(s)} · {s.status}
                </option>
              ))}
            </select>
          </label>
        )}
      </fieldset>
      {model && (
        <details>
          <summary>
            {model.name || model.id} · {model.provider || ai.catalog.provider}
          </summary>
          <pre>{JSON.stringify(model, null, 2)}</pre>
        </details>
      )}
      {ops.error && (
        <button type="button" className="btn" onClick={ops.reload}>
          {ops.error} Retry data
        </button>
      )}

      <details>
        <summary>
          Review data sent to OpenRouter · {legs.length ? 'Selected services' : context.dataset}
        </summary>
        <pre>{JSON.stringify(context, null, 2)}</pre>
        <small>
          {chat
            ? 'Includes your question and up to four previous messages.'
            : 'Your analysis brief accompanies the request.'}
        </small>
      </details>
    </>
  )
  const ideas = (
    <div className="ai-ideas">
      {prompts.map((q) => (
        <button key={q} className="btn" disabled={busy} type="button" onClick={() => type(q)}>
          {q}
        </button>
      ))}
    </div>
  )
  return (
    <div className="stack ai-room">
      <Heading title="AI Intelligence Center" subtitle="Multi-agent supply chain analysis" />
      <Overview count={ai.catalog?.models.length} />
      <Panel
        title={chat ? 'AI Copilot' : 'AI Analysis Workspace'}
        action={
          <div className="actions">
            {['Analysis', 'Copilot'].map((name, i) => (
              <button
                key={name}
                className="btn small"
                aria-pressed={chat === Boolean(i)}
                disabled={busy}
                onClick={() => switchView(Boolean(i))}
              >
                {name}
              </button>
            ))}
          </div>
        }
      >
        <form className="pad stack" onSubmit={send}>
          <fieldset disabled={busy}> {modelSelect}</fieldset>
          {model?.id === freeRouter && <small>OpenRouter will choose a free model for this request.</small>}
          {!chat && (
            <div className="grid grid-cols-3 gap-2" role="group" aria-label="Analysis mode">
              {modes.map(([key, label]) => (
                <button
                  key={key}
                  style={{ paddingInline: 4 }}
                  className={mode === key ? 'btn primary' : 'btn'}
                  type="button"
                  aria-pressed={mode === key}
                  disabled={busy}
                  onClick={() => change(key)}
                >
                  {label}
                </button>
              ))}
            </div>
          )}
          {chat && messages.length > 0 && (
            <>
              <div role="log" className="stack">
                {messages.map((m, i) => (
                  <article key={i} className={m.model ? 'reply' : 'question'}>
                    <strong>{m.role}</strong>
                    {m.model ? (
                      <>
                        <small>
                          {' '}
                          · {m.model} · {m.ms} ms
                        </small>
                        <Answer text={m.text} />
                      </>
                    ) : (
                      <p>{m.text}</p>
                    )}
                  </article>
                ))}
              </div>
              <button className="btn small" type="button" disabled={busy} onClick={() => saveMessages([])}>
                Clear conversation
              </button>
            </>
          )}
          {mode === 'deep' && (
            <p className="amber">
              Up to 14 models · Higher quota use and longer response times. Confirmation required.
            </p>
          )}
          {failure && <p role="alert">{failure} Refresh models under options.</p>}
          {loading && <p role="status">Loading models…</p>}
          {invalid && <p role="alert">Selected context is unavailable in this dataset.</p>}
          <label>
            <span className="sr-only">{chat?'Ask Copilot':'Analysis brief'}</span>
            <textarea
              rows={3}
              disabled={busy}
              maxLength={2500}
              value={draft}
              onChange={(e) => {
                type(e.target.value)
                warn('')
              }}
              placeholder={
                chat ? 'Ask Copilot about your supply chain…' : 'Describe your supply chain problem…'
              }
            />
          </label>

          <details open={(!!query && !model) || undefined}>
            <summary>
              Search models, shipment &amp; prompts ·{' '}
              {id
                ? shipment
                  ? refCode(shipment)
                  : 'Unavailable'
                : legs.length
                  ? 'Selected services'
                  : context.dataset}
            </summary>
            <div className="stack pt-3">
              {controls}
              {ideas}
            </div>
          </details>

          <small>Exclude credentials, personal information and confidential details.</small>
          {fallback && !busy && (
            <button type="button" className="btn" disabled={!draft.trim() || invalid || loading || !!failure}
              onClick={(e) => {
                choose(fallback.id)
                send(e, fallback)
              }}>
              Retry with {fallback.name || fallback.id}
            </button>
          )}
          {error && (
            <p role="alert" className="amber">
              {error}
            </p>
          )}
          {busy ? (
            <p role="status" className="skeleton">
              {chat ? 'Copilot is responding…' : 'Analysis in progress…'}
            </p>
          ) : (
            <button
              className="btn primary w-full"
              disabled={!draft.trim() || !model || loading || !!failure || invalid}
            >
              <Sparkles />
              {error ? 'Retry' : chat ? 'Send message' : 'Run AI Analysis'}
            </button>
          )}
        </form>
      </Panel>
      {!chat && <AgentNetwork result={result} models={models} model={model} choose={choose} busy={busy} />}
      {result && <Results result={result} models={models} />}
    </div>
  )
}
