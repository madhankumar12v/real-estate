import { Navigate } from 'react-router-dom'

export default function Protected({ user, children, admin = false, staff = false, partner = false, profile, ready = true }) {
  // Wait for the initial Supabase session/profile lookup before applying role guards.
  // Without this, a direct visit or refresh of an admin route can see profile=null
  // for a moment and incorrectly redirect a valid admin to /dashboard.
  if (!ready) return <div className="section" role="status" aria-live="polite">Loading account permissions…</div>
  if (!user) return <Navigate to="/login" replace />
  if (admin && profile?.role !== 'admin') return <Navigate to="/dashboard" replace />
  if (staff && !['admin', 'agent'].includes(profile?.role)) return <Navigate to="/dashboard" replace />
  if (partner && !['admin', 'partner'].includes(profile?.role)) return <Navigate to="/dashboard" replace />
  return children
}
