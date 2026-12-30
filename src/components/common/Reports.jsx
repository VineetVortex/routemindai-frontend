import { exportCSV } from '../../utils/exportCSV'
import { stamp } from '../../context/operations'
export function Reports({ title, rows, source = 'PostgreSQL', description }) {
  if (!rows.length) return null
  function generate(print) {
    const meta = {
      report: 'RouteMindAI · ' + title,
      reportId: crypto.randomUUID(),
      generated: stamp(Date.now()),
      source,
      summary: description || rows.length + ' records in selection',
      limits:
        'Costs and times are estimates. Computed OSM tracks do not confirm freight service. Terminal gaps excluded.',
    }
    const records = rows.map((row) =>
      Object.fromEntries(
        Object.entries({ ...meta, ...row }).map(([k, v]) => [
          k,
          v == null || Number.isNaN(v) ? 'Unavailable' : v,
        ]),
      ),
    )
    if (!print) return exportCSV(title, records)
    const win = window.open('', '_blank')
    if (!win) return window.alert('Allow pop-ups for print preview.')
    const d = win.document
    d.title = meta.report
    const add = (tag, text, parent = d.body) => {
      const n = d.createElement(tag)
      n.textContent = text
      parent.append(n)
      return n
    }
    add(
      'style',
      'body{font:14px/1.5 system-ui;color:#172b46;margin:6%}h1{border-bottom:4px solid #007d75}p{display:grid;grid-template-columns:30% 1fr;overflow-wrap:anywhere;border-bottom:1px solid #ddd;break-inside:avoid;margin:5px}h2{break-after:avoid;color:#007d75}',
      d.head,
    )
    const field = ([k, v]) => {
      const p = add('p', '')
      add('b', k, p)
      add('span', v, p)
    }
    add('h1', meta.report)
    Object.entries(meta).slice(1).forEach(field)
    records.forEach((r, i) => {
      add('h2', r.reference || 'Record ' + (i + 1))
      Object.entries(r)
        .filter(([k]) => !(k in meta))
        .forEach(field)
    })
    win.print()
  }
  return (
    <div className="actions">
      <button className="btn" onClick={() => generate(false)}>
        {title} CSV
      </button>
      <button className="btn" onClick={() => generate(true)}>
        Print / PDF · {title}
      </button>
    </div>
  )
}
