import { Navigate, Outlet } from 'react-router-dom'
import { useAuth } from '../contexts/AuthContext'

// 로그인이 필요한 라우트를 감싸는 가드.
// 세션이 없으면 /login으로 보냅니다.
export default function ProtectedRoute() {
  const { session, loading } = useAuth()

  if (loading) {
    return <p className="p-10 text-center text-sm text-stone-400">불러오는 중…</p>
  }
  return session ? <Outlet /> : <Navigate to="/login" replace />
}
