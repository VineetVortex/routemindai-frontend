import { useEffect, useId, useRef, useState } from 'react'
import { ArrowDown, ArrowUp, ArrowUpDown, Inbox, Search, X } from 'lucide-react'
import { useApp } from '../../context/useApp'

export function IconButton({ icon: Icon, label, className = '', ...props }) {
  return <button type="button" className={'icon-btn ' + className} aria-label={label} title={label} {...props}><Icon size={18} /></button>
}

export function Heading({ title, subtitle, children, badge }) {
  return <div className="heading">
    <div><div className="flex items-center flex-wrap gap-3"><h1>{title}</h1>{badge}</div><p>{subtitle}</p></div>
    {children && <div className="actions">{children}</div>}
  </div>
}

export function Badge({ tone = 'blue', children }) {
  return <span className={'badge ' + tone}>{children}</span>
}

export function Panel({ title, icon: Icon, action, className = '', children }) {
  return <section className={'panel ' + className}>
    {title && <div className="panel-head"><h2>{Icon && <Icon size={18} />}{title}</h2>{action}</div>}
    {children}
  </section>
}

export function SearchBar({ value, onChange, placeholder = 'Search', ...props }) {
  return <div className="search-field">
    <Search size={16} />
    <input type="search" aria-label={placeholder} placeholder={placeholder} value={value} onChange={e => onChange(e.target.value)} {...props} />
  </div>
}

export function Select({ label, options, value, onChange, ...props }) {
  return <select aria-label={label} value={value} onChange={e => onChange(e.target.value)} {...props}>
    <option value="">{label}</option>
    {options.map(o => typeof o === 'object' ? <option key={o.value} value={o.value}>{o.label}</option> : <option key={o}>{o}</option>)}
  </select>
}

export function Modal({ title, close, children, variant = '' }) {
  const ref = useRef(null)
  const id = useId()
  useEffect(() => {
    const dialog = ref.current
    dialog.showModal()
    return () => dialog.close()
  }, [])
  return <dialog ref={ref} aria-labelledby={id} className={variant} onCancel={close}
    onClick={e => { if (e.target === ref.current) close() }}>
    <div>
      <div className="panel-head"><h2 id={id}>{title}</h2><IconButton icon={X} label="Close" onClick={close} /></div>
      <div className="dialog-body">{children}</div>
    </div>
  </dialog>
}

export function Empty({ title = 'No matching records', children }) {
  return <div className="empty"><Inbox size={28} /><strong>{title}</strong>{children}</div>
}

export function Resource({ names, children }) {
  const { requests, refresh } = useApp()
  if (names.some(n => !requests[n].data && requests[n].loading)) return <div className="skeleton" role="status">Loading network data…</div>
  const failed = names.filter(n => requests[n].error)
  if (failed.length) return <Empty title={'Unable to load ' + failed.join(' and ')}><button className="btn" onClick={refresh}>Retry</button></Empty>
  return children
}

export function Details({ entries }) {
  return <dl>{entries.map(([key, value]) => <div key={key}><dt>{key}</dt><dd>{value ?? 'Not available'}</dd></div>)}</dl>
}

export function DataTable({ rows, rowKey, columns, empty, page }) {
  const [sort, setSort] = useState({})
  const sorted = [...rows]
  const column = columns.find(c => c.header === sort.header)
  if (column?.sort) sorted.sort((a, b) => {
    const x = column.sort(a)
    const y = column.sort(b)
    if (x == null || y == null) return Number(x == null) - Number(y == null)
    return sort.direction * (typeof x === 'number' ? x - y : String(x).localeCompare(String(y), 'en', { numeric: true }))
  })
  if (!rows.length) return <Empty title={empty} />
  return <div className="table-wrap"><table>
    <thead><tr>{columns.map(c => {
      const selected = c.header === sort.header
      const Icon = !selected ? ArrowUpDown : sort.direction === 1 ? ArrowUp : ArrowDown
      return <th key={c.header} aria-sort={selected ? sort.direction === 1 ? 'ascending' : 'descending' : undefined}>
        {c.sort ? <button onClick={() => setSort({ header: c.header, direction: selected ? -sort.direction : 1 })}>{c.header}<Icon size={13} /></button> : c.header}
      </th>
    })}</tr></thead>
    <tbody>{(page==null?sorted:sorted.slice(page*10,page*10+10)).map(row => <tr key={row[rowKey]}>{columns.map(c =>
      <td key={c.header} data-label={c.header}>{c.render ? c.render(row) : c.sort(row) ?? 'Not available'}</td>)}</tr>)}</tbody>
  </table></div>
}
