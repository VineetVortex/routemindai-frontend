import { api } from '../services/api'
const database = {
  async list() {
    const { data } = await api.get('/inventory')
    if (!Array.isArray(data)) throw Error()
    return data
  },
  async save(item) {
    await api[item.version == null ? 'post' : 'put']('/inventory', item)
    return this.list()
  },
}
import ShipmentDesk from './ShipmentDesk'
import { useEffect, useState } from 'react'
import { Pencil, Plus, Trash2 } from 'lucide-react'
import { shipments, inventory } from '../services/demoStorage'
import { useApp } from '../context/useApp'
import { matches, money, routeName, unique } from '../utils/network'
import {
  Badge,
  DataTable,
  Details,
  Heading,
  IconButton,
  Modal,
  Panel,
  SearchBar,
  Select,
} from '../components/common/UI'

const statuses = ['Planned', 'Dispatched', 'In transit', 'Delayed', 'Delivered', 'Cancelled']
const priorities = ['Standard', 'High', 'Urgent']
const stockStatus = (r) => (r.stock <= r.reorder ? 'Low stock' : 'In stock')
const message = 'Cannot access local demo records. Check browser storage permissions and available space.'

function Editor({ remote, shipment, row, rows, close, save }) {
  const { ports, routes } = useApp()
  const [draft, setDraft] = useState(
    row || (shipment ? { priority: priorities[0], status: statuses[0] } : {}),
  )
  const [error, setError] = useState('')
  const [saving, setSaving] = useState(false)
  const change = (patch) => {
    setError('')
    setDraft((prev) => ({ ...prev, ...patch }))
  }
  const available = routes.filter(
    (r) => r.isActive && r.sourceCode === draft.source && r.destinationCode === draft.destination,
  )
  const selected = available.find((r) => String(r.routeId) === draft.routeId)
  const hubChoices = ports.map((p) => ({ label: p.portName + ' · ' + p.portCode, value: p.portCode }))
  function field(key, text, type = 'text', extra = {}) {
    return (
      <label>
        {text}
        <input
          type={type}
          value={draft[key] ?? ''}
          required
          maxLength={100}
          onChange={(e) => change({ [key]: e.target.value })}
          {...extra}
        />
      </label>
    )
  }
  function dropdown(key, text, options, reset = {}) {
    return (
      <label>
        {text}
        <Select
          label={'Select ' + text.toLowerCase()}
          value={draft[key] || ''}
          onChange={(v) => change({ [key]: v, ...reset })}
          required
          options={options}
        />
      </label>
    )
  }
  async function submit(e) {
    e.preventDefault()
    const item = Object.fromEntries(
      Object.entries(draft).map(([k, v]) => [k, typeof v === 'string' ? v.trim() : v]),
    )
    if (!item.product || (!shipment && (!item.sku || !item.warehouse)))
      return setError('Please enter text in all required fields.')
    if (shipment) {
      if (!selected || draft.source === draft.destination)
        return setError('Choose different hubs and an active route between them.')
      if (item.delivery < item.dispatch) return setError('Delivery cannot precede dispatch.')
      item.quantity = Number(item.quantity)
      item.weight = Number(item.weight)
      item.connection = routeName(selected) + ' · ' + selected.transportMode
    } else {
      if (
        rows.some(
          (r) =>
            r.id !== item.id &&
            r.sku.toLowerCase() === item.sku.toLowerCase() &&
            r.warehouse.toLowerCase() === item.warehouse.toLowerCase(),
        )
      ) {
        return setError('That SKU already exists in this warehouse.')
      }
      for (const key of ['stock', 'reorder', 'price']) item[key] = Number(item[key])
    }
    item.id ||= (shipment ? 'SHP-' : 'INV-') + crypto.randomUUID().slice(0, 8).toUpperCase()
    setSaving(true)
    try {
      await save(item)
      close()
    } catch {
      setError(remote ? 'Check SKU uniqueness and values, or reload the record.' : message)
      setSaving(false)
    }
  }
  return (
    <Modal
      title={(row ? 'Edit ' : 'Add ') + (shipment ? 'shipment' : 'inventory item')}
      close={close}
      variant="editor"
    >
      <Badge tone="amber">{remote ? 'PostgreSQL inventory' : 'Local demo · This browser only'}</Badge>
      <form className="form-grid" onSubmit={submit}>
        {field('product', 'Product name')}
        {shipment ? (
          <>
            {dropdown('priority', 'Priority', priorities)}
            {dropdown('source', 'Source port', hubChoices, { destination: '', routeId: '' })}
            {dropdown(
              'destination',
              'Destination port',
              hubChoices.filter((p) => p.value !== draft.source),
              { routeId: '' },
            )}
            {dropdown(
              'routeId',
              'Route',
              available.map((r) => ({
                value: String(r.routeId),
                label: '#' + r.routeId + ' · ' + r.transportMode,
              })),
            )}
            {dropdown('status', 'Shipment status', statuses)}
            {draft.source && draft.destination && !available.length && (
              <p className="span-all amber">
                No active route connects these ports. Choose a different pair.
              </p>
            )}
            {field('quantity', 'Quantity', 'number', { min: 1, step: 1 })}
            {field('weight', 'Weight (kg)', 'number', { min: 0.001, step: 0.001 })}
            {field('dispatch', 'Dispatch date', 'date')}
            {field('delivery', 'Expected delivery date', 'date', { min: draft.dispatch })}
          </>
        ) : (
          <>
            {field('sku', 'SKU')}
            {field('warehouse', 'Warehouse')}
            {field('stock', 'Available stock', 'number', { min: 0, step: 1 })}
            {field('reorder', 'Reorder level', 'number', { min: 0, step: 1 })}
            {field('price', 'Unit price (INR)', 'number', { min: 0, step: 0.01 })}
          </>
        )}
        {error && (
          <p className="span-all red" role="alert">
            {error}
          </p>
        )}
        <div className="actions span-all justify-end">
          <button type="button" className="btn" onClick={close}>
            Cancel
          </button>
          <button className="btn primary" disabled={saving}>
            Save {shipment ? 'shipment' : 'item'}
          </button>
        </div>
      </form>
    </Modal>
  )
}

export default function DemoPage({ shipment = false }) {
  const [remote, switchStore] = useState(false)
  const service = shipment ? shipments : remote ? database : inventory
  const { ports, routes, requests } = useApp()
  const [rows, setRows] = useState([])
  const [error, setError] = useState('')
  const [query, setQuery] = useState('')
  const [filter, setFilter] = useState('')
  const [other, setOther] = useState('')
  const [modal, setModal] = useState(null)
  const row = modal?.row
  const close = () => setModal(null)
  useEffect(() => {
    let mounted = true

    service
      .list()
      .then((data) => {
        if (mounted) setRows(data)
      })
      .catch(() => {
        if (mounted) setError(remote ? 'Check Tomcat and migration V003.' : message)
      })
    return () => {
      mounted = false
    }
  }, [service, remote])

  const status = (r) => (shipment ? r.status : stockStatus(r))
  const filtered = rows.filter(
    (r) =>
      matches(query, ...Object.values(r)) &&
      (!filter || status(r) === filter) &&
      (!other || other === (shipment ? r.priority : r.warehouse)),
  )
  const canShip = !shipment || (ports.length > 0 && routes.some((r) => r.isActive))
  const fields = shipment
    ? [
        ['Shipment ID', (r) => r.id],
        ['Route', (r) => '#' + r.routeId + ' · ' + r.connection],
        ['Source code', (r) => r.source],
        ['Destination code', (r) => r.destination],
        ['Quantity', (r) => r.quantity],
        ['Weight', (r) => r.weight + ' kg'],
        ['Priority', (r) => r.priority],
        ['Dispatch', (r) => r.dispatch],
        ['Expected delivery', (r) => r.delivery],
      ]
    : [
        ['SKU', (r) => r.sku],
        ['Warehouse', (r) => r.warehouse],
        ['Available stock', (r) => r.stock],
        ['Reorder level', (r) => r.reorder],
        ['Unit price', (r) => money(r.price)],
      ]
  const name = shipment ? 'shipment' : 'inventory item'
  return (
    <>
      <Heading
        title={shipment ? 'Shipments' : 'Inventory'}
        badge={<Badge tone="amber">{remote ? 'PostgreSQL' : 'Local demo'}</Badge>}
        subtitle={
          remote
            ? 'Stock records from the inventory API. Local items remain in this browser.'
            : 'Local demo records stay in this browser. Database records are separate.'
        }
      >
        {!shipment && (
          <button
            className="btn"
            onClick={() => {
              setQuery('')
              setFilter('')
              setOther('')
              setRows([])
              setError('')
              switchStore(!remote)
            }}
          >
            {remote ? 'Use local demo' : 'Connect PostgreSQL'}
          </button>
        )}
        <button
          className="btn primary"
          disabled={!canShip || !!error}
          onClick={() => setModal({ type: 'edit' })}
        >
          <Plus />
          Add {name}
        </button>
      </Heading>
      {shipment && <ShipmentDesk />}
      {error && (
        <p className="notice" role="alert">
          {error}
        </p>
      )}
      {!canShip && (
        <p className="notice">
          {requests.routes.loading || requests.ports.loading
            ? 'Loading port and route choices…'
            : 'Creating shipments requires ports and an active route from the API. Existing local shipments remain accessible.'}
        </p>
      )}
      <Panel>
        <div className="toolbar">
          <SearchBar
            value={query}
            onChange={setQuery}
            placeholder={shipment ? 'Search shipments' : 'Search inventory'}
          />
          <Select
            label="All statuses"
            options={shipment ? statuses : ['Low stock', 'In stock']}
            value={filter}
            onChange={setFilter}
          />
          <Select
            label={shipment ? 'All priorities' : 'All warehouses'}
            value={other}
            onChange={setOther}
            options={shipment ? priorities : unique(rows.map((r) => r.warehouse))}
          />
          <button
            className="text-link"
            onClick={() => {
              setFilter('')
              setOther('')
              setQuery('')
            }}
          >
            Clear filters
          </button>
        </div>
        <DataTable
          rows={filtered}
          rowKey="id"
          empty={
            rows.length ? 'No matching records' : (remote ? 'No database ' : 'No local ') + name + 's yet'
          }
          columns={[
            {
              header: 'Product',
              sort: (r) => r.product,
              render: (r) => (
                <button className="cell-title" onClick={() => setModal({ type: 'details', row: r })}>
                  {r.product}
                  <small>{shipment ? r.id : r.sku}</small>
                </button>
              ),
            },
            ...fields
              .slice(1)
              .filter(([key]) => !['Source code', 'Destination code', 'Dispatch', 'Weight'].includes(key))
              .map(([header, sort]) => ({ header, sort })),
            {
              header: 'Status',
              sort: status,
              render: (r) => (
                <Badge
                  tone={
                    ['Low stock', 'Delayed'].includes(status(r)) ? 'amber' : shipment ? 'blue' : 'green'
                  }
                >
                  {status(r)}
                </Badge>
              ),
            },
            {
              header: 'Actions',
              render: (r) => (
                <div className="actions">
                  <IconButton
                    icon={Pencil}
                    disabled={!canShip}
                    label={'Edit ' + r.product}
                    onClick={() => setModal({ type: 'edit', row: r })}
                  />
                  {!remote && (
                    <IconButton
                      icon={Trash2}
                      label={'Delete ' + r.product}
                      onClick={() => setModal({ type: 'delete', row: r })}
                    />
                  )}
                </div>
              ),
            },
          ]}
        />
      </Panel>
      {modal?.type === 'edit' && (
        <Editor
          {...{ remote, shipment, row, rows, close }}
          save={async (item) => setRows(await service.save(item))}
        />
      )}
      {modal?.type === 'details' && (
        <Modal title={row.product} variant="drawer" close={close}>
          <Badge tone="amber">{remote ? 'PostgreSQL' : 'Local demo'}</Badge>
          <Details entries={[...fields.map(([key, fn]) => [key, fn(row)]), ['Status', status(row)]]} />
          <button className="btn" disabled={!canShip} onClick={() => setModal({ type: 'edit', row })}>
            Edit {name}
          </button>
        </Modal>
      )}
      {modal?.type === 'delete' && (
        <Modal title={'Delete ' + name + '?'} close={close} variant="compact">
          <p>
            This permanently removes {row.product} ({row.id}) from this browser.
          </p>
          <div className="actions">
            <button className="btn" onClick={close}>
              Cancel
            </button>
            <button
              className="btn danger"
              onClick={async () => {
                try {
                  setRows(await service.remove(row.id))
                } catch {
                  setError(message)
                }
                close()
              }}
            >
              Confirm delete
            </button>
          </div>
        </Modal>
      )}
    </>
  )
}
