import { BarChart, Bar, CartesianGrid, Pie, PieChart, Tooltip, XAxis, YAxis } from 'recharts'
import { Empty } from '../common/UI'

const palette = ['#4287ff', '#a178fa', '#24c9e3', '#22c89b', '#f8ae49', '#f47791']
const colors = {
  Seaport: '#4287ff', 'Sea Port': '#4287ff', 'Dry Port': '#a178fa', 'Air Cargo': '#24c9e3', 'River Port': '#22c89b',
  Active: '#29c48c', Inactive: '#8c9eb7', Mapped: '#4287ff', Pending: '#f8ae49', Connected: '#24c9e3', Unconnected: '#8c9eb7',
  Rail: '#4287ff', Road: '#a178fa', Sea: '#22c89b', Air: '#24c9e3',
}
function tip({ active, payload, label }) {
  if (!active || !payload?.length) return null
  return <div className="chart-tip">{label ?? payload[0].name} · <b>{payload[0].value}</b></div>
}

export function Distribution({ data, unit, compact, bars }) {
  if (!data.length) return <Empty title="No records available" />
  const total = data.reduce((sum, item) => sum + item.value, 0)
  const series = data.map((d, i) => ({ ...d, fill: colors[d.name] || palette[i % palette.length] }))
  const description = data.map(d => d.name + ' ' + d.value).join(', ')
  if (bars) return <div role="group" aria-label={description} className="chart-bars" style={{ height: Math.max(208, data.length * 43) }}>
    <BarChart responsive width="100%" height="100%" data={series} layout="vertical" margin={{ left: 0, right: 26, bottom: 0 }}>
      <CartesianGrid stroke="var(--border)" horizontal={false} />
      <XAxis type="number" allowDecimals={false} tickLine={false} axisLine={false} tick={{ fill: 'var(--muted)', fontSize: 11 }} />
      <YAxis width={108} dataKey="name" type="category" axisLine={false} tickLine={false} interval={0} tick={{ fill: 'var(--muted)', fontSize: 11 }} />
      <Tooltip content={tip} cursor={{ fill: 'var(--hover)' }} />
      <Bar dataKey="value" radius={[0, 4, 4, 0]} barSize={15} isAnimationActive={false} label={{ position: 'right', fill: 'var(--text)', fontSize: 12 }} />
    </BarChart>
  </div>
  return <div className={'distribution' + (compact ? ' mode-dist' : '')} aria-label={description} role="group">
    {compact ? <div className="bar-track">{series.map(d =>
      <i key={d.name} style={{ width: d.value / total * 100 + '%', backgroundColor: d.fill }} title={d.name + ' · ' + d.value} />)}</div> :
      <div className="donut">
        <PieChart responsive width="100%" height="100%">
          <Pie data={series} dataKey="value" nameKey="name" innerRadius="71%" outerRadius="97%" startAngle={90} endAngle={-270}
            stroke="none" paddingAngle={series.length > 1 ? 3 : 0} cornerRadius={3} isAnimationActive={false} />
          <Tooltip content={tip} />
        </PieChart>
        <div><strong>{total}</strong>{unit}</div>
      </div>}
    <div className="chart-legend">{series.map(d => <div key={d.name}>
      <i style={{ backgroundColor: d.fill }} />{d.name}<b>{d.value}</b><span>{Math.round(d.value * 100 / total)}%</span>
    </div>)}</div>
  </div>
}
