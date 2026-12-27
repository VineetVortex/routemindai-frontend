import { useState } from 'react'
import { exportCSV } from '../../utils/exportCSV'
import { matches } from '../../utils/network'
import { Panel, SearchBar, DataTable } from './UI'
const sources = {
  A: 'https://www.icegate.gov.in/sites/default/files/2022-12/ICEGATE%202.0%20live%20locations%20%281%29.pdf',
  B: 'https://www.icegate.gov.in/sites/default/files/2022-02/ICES%201%205%20Customs%20-%20DGFT%20Message%20Formats%20Version%201%209%20%2821%2007%2008%29.pdf#page=62',
  C: 'https://shipmin.gov.in/sites/default/files/Annual%20Report%202024-25%20-%20English.pdf',
}
const rows = [
  ['INTKD6', 'ICD Tughlakabad', 'New Delhi', 'Delhi', 'ICD', 'A'],
  ['INPPG6', 'ICD Patparganj', 'Delhi', 'Delhi', 'ICD', 'A'],
  ['INDEL4', 'Delhi Air Cargo', 'New Delhi', 'Delhi', 'Air', 'B'],
  ['INDER6', 'ICD Dadri', 'Dadri', 'Uttar Pradesh', 'ICD', 'A'],
  ['INGHR6', 'ICD Garhi Harsaru', 'Gurugram', 'Haryana', 'ICD', 'A'],
  ['INBFR6', 'GRFL ICD Piyala', 'Faridabad', 'Haryana', 'ICD', 'A'],
  ['INMUN1', 'Mundra SEZ Port', 'Mundra', 'Gujarat', 'Sea', 'A'],
  ['INIXY1', 'Kandla customs area', 'Kandla', 'Gujarat', 'Sea', 'A'],
  ['INPAV1', 'Pipavav GPPL', 'Rajula', 'Gujarat', 'Sea', 'A'],
  ['INHZA1', 'Hazira Port', 'Surat', 'Gujarat', 'Sea', 'A'],
  ['INNSA1', 'Nhava Sheva', 'Navi Mumbai', 'Maharashtra', 'Sea', 'B'],
  ['INBOM1', 'Mumbai customs area', 'Mumbai', 'Maharashtra', 'Sea', 'A'],
  ['INJAI6', 'Sanganer ICD', 'Jaipur', 'Rajasthan', 'ICD', 'A'],
  ['INJUX6', 'RAJSICO Basni ICD', 'Jodhpur', 'Rajasthan', 'ICD', 'A'],
  ['INDDL6', 'PSWC Dhandari Kalan ICD', 'Ludhiana', 'Punjab', 'ICD', 'A'],
  ['INMAA1', 'Chennai Sea', 'Chennai', 'Tamil Nadu', 'Sea', 'B'],
  ['INENR1', 'Kamarajar Port', 'Ennore', 'Tamil Nadu', 'Sea', 'A'],
  ['INCCU1', 'Kolkata customs area', 'Kolkata', 'West Bengal', 'Sea', 'A'],
  ['', 'Haldia Dock Complex', 'Haldia', 'West Bengal', 'Sea', 'C'],
  ['INVTZ1', 'Visakhapatnam customs area', 'Visakhapatnam', 'Andhra Pradesh', 'Sea', 'A'],
  ['INCOK1', 'Cochin customs area', 'Kochi', 'Kerala', 'Sea', 'A'],
].map(([code, facility, city, state, type, ref]) => ({
  code,
  facility,
  city,
  state,
  type,
  country: 'India',
  system: 'Indian Customs',
  source: sources[ref],
  review: '2026-12-27',
  status: 'Terminal coordinate, modes and operation pending',
}))
export default function HubReview() {
  const [query, search] = useState('')
  const visible = rows.filter((r) => matches(query, r.code, r.facility, r.city, r.state))
  return (
    <Panel>
      <details className="pad">
        <summary>India hub research · 21 candidate locations</summary>
        <div className="stack">
          <p>
            Customs identity review · 27 Dec 2026. Listings include customs offices and multiple possible
            terminals. Current operations, rail permission and exact facility coordinates require
            confirmation. These records do not change the active network.
          </p>
          <div className="actions">
            <SearchBar value={query} onChange={search} placeholder="Find a customs code or facility" />
            <button
              disabled={!visible.length}
              className="btn"
              onClick={() => exportCSV('hub-review', visible)}
            >
              Export review
            </button>
          </div>
          <DataTable
            rows={visible}
            rowKey="facility"
            columns={[
              { header: 'Facility', sort: (r) => r.facility },
              { header: 'Customs', render: (r) => r.code || 'Pending' },
              { header: 'Category', sort: (r) => r.type },
              { header: 'Area', render: (r) => r.city + ', ' + r.state },
              {
                header: 'Source',
                render: (r) => (
                  <a className="text-link" href={r.source} target="_blank" rel="noreferrer">
                    {r.code ? 'ICEGATE' : 'Ministry'} ↗
                  </a>
                ),
              },
            ]}
          />
        </div>
      </details>
    </Panel>
  )
}
