/* What the building's plan gives. The server enforces it; this only says so before anyone tries. */
import { Link, useParams } from 'react-router-dom'
import { Lock } from 'lucide-react'

/** True while the building is not loaded yet, so nothing flashes as locked. */
export const has = (building, feature) => !building?.features || building.features.includes(feature)

/** The managers are offered the plans; residents are told who can open it. */
export function PlanNote({ children, className = 'mb-3' }) {
  const { buildingId } = useParams()
  return (
    <div className={`plan-note ${className}`}>
      <span className="menu-window"><Lock size={18} /></span>
      <div>
        <p className="mb-0">{children}</p>
        {buildingId
          ? <Link to={`/buildings/${buildingId}/subscription`} className="fw-bold">دیدن پلن‌ها</Link>
          : <span className="small muted">برای فعال‌شدن، به مدیر ساختمان بگویید.</span>}
      </div>
    </div>
  )
}
