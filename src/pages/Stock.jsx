import { useState } from 'react'
import { Link } from 'react-router-dom'
import { useApp } from '../context/useApp'
import { DataTable, Heading, Panel } from '../components/common/UI'
import { Reports } from '../components/common/Reports'
import { stamp } from '../context/operations'
export function DataBar({ page }) {
  const { ops } = useApp()
  if (ops.ready && !ops.error && !ops.demo && !page) return null
  return (
    <div className="stack pad">
      {ops.demo && <strong className="amber">Demo data</strong>}
      {page && (
        <Link className="text-link" to={'/local/' + page}>
          Browser demo only
        </Link>
      )}
      {!ops.ready && !ops.error && <div className="skeleton">Loading operations…</div>}
      {ops.error && (
        <p className="notice" role="alert">
          {ops.error}
        </p>
      )}
    </div>
  )
}
export default function Stock() {
  const { ports, ops } = useApp(),
    [edit, set] = useState(null),
    [query, q] = useState(''),
    [warehouse, w] = useState(''),
    [status, filter] = useState('')
  const rows = ops.stock.filter(
    (i) =>
      (!warehouse || i.warehouse === warehouse) &&
      (!status || (i.stock <= i.reorder ? 'Low' : 'Available') === status) &&
      [i.product, i.sku].join(' ').toLowerCase().includes(query.toLowerCase()),
  )
  async function submit(e) {
    e.preventDefault()
    const form = e.currentTarget
    if (!window.confirm('Save inventory changes?')) return
    const fields = Object.fromEntries(new FormData(form))
    const result = await ops.save(
      'inventory',
      {
        ...fields,
        stock: Number(fields.stock),
        reorder: Number(fields.reorder),
        price: Number(fields.price),
        unit: edit?.unit || 't',
        id: edit?.id,
        version: edit?.version,
      },
      edit ? 'put' : 'post',
    )
    if (result) {
      form.reset()
      set(null)
    }
  }
  return (
    <div className="stack">
      <Heading title="Inventory" subtitle="Available and reserved quantities are tracked separately." />
      <DataBar page="inventory" />
      {ops.ready && ops.inventory && (
        <Panel title={edit ? 'Adjust available stock' : 'Receive stock · tonnes'}>
          <form key={edit?.id || 'new'} className="form-grid pad" onSubmit={submit}>
            {['product', 'sku', 'warehouse', 'stock', 'reorder', 'price'].map((k, i) => (
              <label key={k}>
                {
                  [
                    'Product',
                    'SKU',
                    'Warehouse · use port code for shipping',
                    'Available (' + (edit?.unit || 't') + ')',
                    'Low stock threshold',
                    'Unit price (INR)',
                  ][i]
                }
                <input
                  name={k}
                  list={i === 2 ? 'places' : undefined}
                  required
                  maxLength={95}
                  type={i >= 3 ? 'number' : 'text'}
                  step={i === 3 ? 0.001 : i === 5 ? 0.01 : 1}
                  min={0}
                  defaultValue={edit?.[k] ?? (i >= 4 ? 0 : '')}
                />
              </label>
            ))}
            <datalist id="places">
              {ports.map((p) => (
                <option key={p.portCode} value={p.portCode}>
                  {p.portName}
                </option>
              ))}
            </datalist>
            <button disabled={ops.busy} className="btn primary">
              {edit ? 'Save changes' : 'Add inventory item'}
            </button>
            {edit && (
              <button className="btn" type="button" onClick={() => set(null)}>
                Cancel
              </button>
            )}
          </form>
        </Panel>
      )}
      <div className="form-grid">
        <input
          aria-label="Search product or SKU"
          placeholder="Search product or SKU"
          onChange={(e) => q(e.target.value)}
        />
        <select aria-label="Warehouse" onChange={(e) => w(e.target.value)}>
          <option value="">All warehouses</option>
          {[...new Set(ops.stock.map((i) => i.warehouse))].map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
        <select aria-label="Stock status" onChange={(e) => filter(e.target.value)}>
          <option value="">All stock</option>
          <option>Low</option>
          <option>Available</option>
        </select>
      </div>
      <Reports
        title="Inventory"
        rows={rows.map(({ movements, ...item }) => ({
          ...item,
          history: movements
            ?.map((m) => stamp(m.recorded_at) + ' ' + m.reason + ' ' + m.available_delta)
            .join(' / '),
        }))}
      />
      {!rows.length && ops.ready && ops.profile.role !== 'CUSTOMER' && <p>No matching stock.</p>}
      {ops.profile.role === 'CUSTOMER' && <p>Inventory access requires an operations account.</p>}
      {!!rows.length && (
        <Panel>
          <DataTable
            rows={rows}
            rowKey="id"
            columns={[
              ...['product', 'sku', 'warehouse', 'unit', 'stock', 'reserved', 'reorder'].map((k) => ({
                header: k === 'stock' ? 'Available' : k,
                sort: (i) => i[k],
              })),
              {
                header: 'Status',
                render: (i) => (i.stock <= i.reorder ? <b className="amber">Low stock</b> : 'Available'),
              },
              {
                header: 'Details',
                render: (i) => (
                  <a className="text-link" href={'#stock-' + i.id}>
                    History
                  </a>
                ),
              },
            ]}
          />
        </Panel>
      )}
      {rows.map((i) => (
        <Panel
          key={i.id}
          title={i.product + ' · ' + i.warehouse}
          action={
            ops.inventory && (
              <button
                className="btn"
                onClick={() => {
                  set(i)
                  window.scrollTo(0, 0)
                }}
              >
                Edit
              </button>
            )
          }
        >
          <div className="pad stack">
            <strong id={'stock-' + i.id}>
              {i.sku} · Available {i.stock} {i.unit} · Reserved {i.reserved} {i.unit} · Threshold {i.reorder}{' '}
              {i.stock <= i.reorder ? ' · Low stock' : ''}
            </strong>
            <details>
              <summary>Movement history</summary>
              {i.movements?.map((m) => (
                <p key={m.id}>
                  {stamp(m.recorded_at)} · {m.reason} · Available Δ {m.available_delta} · Reserved Δ{' '}
                  {m.reserved_delta}{' '}
                  {m.shipment_id && (
                    <Link className="text-link" to={'/track/' + m.shipment_id}>
                      Shipment #{m.shipment_id}
                    </Link>
                  )}
                </p>
              ))}
            </details>
          </div>
        </Panel>
      ))}
    </div>
  )
}
