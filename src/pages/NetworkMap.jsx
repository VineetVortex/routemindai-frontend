import { useSearchParams } from 'react-router-dom'
import LogisticsMap from '../components/map/LogisticsMap'
import { Heading } from '../components/common/UI'

export default function NetworkMap() {
  const [params] = useSearchParams()
  return <>
    <Heading title="Network Map" subtitle="Computed paths follow mapped tracks. Dotted terminal gaps are approximate. Freight permissions and schedules are unverified." />
    <LogisticsMap expanded searchId={params.get("search")} legs={params.get("legs")} key={params.toString()} focusPort={params.get('port')} focusRoute={params.get('route')} />
  </>
}
