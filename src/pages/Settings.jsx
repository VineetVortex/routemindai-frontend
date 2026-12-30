import { useState } from 'react'
import { useApp } from '../context/useApp'
import { Details, Heading, Panel } from '../components/common/UI'
import { timestamp } from '../utils/network'

export default function Settings() {
  const { ops,ai,prefs, update, health, refreshed, refresh, loading, storageError } = useApp()
  const [name, setName] = useState(prefs.profile)
  const [saved, setSaved] = useState(false)
  return <>
    <Heading title="Settings" subtitle="Manage this browser’s preferences and check the Java service connection." />
    <div className="two-col">
      <Panel title="Workspace preferences">
        <form className="stack pad" onSubmit={e => { e.preventDefault(); update({ profile: name.trim() }); setSaved(true) }}>
          <label>Local demo profile<input value={name} required maxLength={50} onChange={e => { setName(e.target.value); setSaved(false) }} /></label>
          <p>This display name is local. Your operations account is separate.</p>
          <label>Appearance<select value={prefs.theme} onChange={e => update({ theme: e.target.value })}><option value="dark">Dark</option><option value="light">Light</option></select></label>
          <label className="check"><input type="checkbox" checked={prefs.collapsed} onChange={e => update({ collapsed: e.target.checked })} />Collapse sidebar</label>
          <button className="btn primary" disabled={!name.trim()}>Save profile</button>
          {saved && <p role="status">{storageError ? 'Updated for this session.' : 'Profile saved in this browser.'}</p>}
        </form>
      </Panel>
      <Panel title="System connection">
        <div className="stack pad">
          <Details entries={[['User',ops.profile.username],['Role',ops.profile.role],['AI analysis',ai.analyze||'Integration pending verification'],['Application', health?.application], ['Backend', health?.backend], ['PostgreSQL', health?.database],
            ['Database name', health?.databaseName], ['System health', health?.status], ['Last complete refresh', timestamp(refreshed)]]} />
          <button className="btn" disabled={loading} onClick={refresh}>Refresh data</button>
        </div>
      </Panel>
    </div>
  </>
}
