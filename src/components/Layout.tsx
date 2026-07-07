import { NavLink, Outlet } from 'react-router-dom'

// 모바일 우선 레이아웃: 가운데 max-w-md 컬럼 + 하단 탭바 (투두메이트 스타일)
export default function Layout() {
  const tabs = [
    { to: '/', label: '홈' },
    { to: '/records', label: '기록' },
    { to: '/friends', label: '친구' },
  ]

  return (
    <div className="mx-auto min-h-screen max-w-md bg-white shadow-sm">
      <main className="px-5 pb-24 pt-6">
        <Outlet />
      </main>
      <nav className="fixed bottom-0 left-1/2 flex w-full max-w-md -translate-x-1/2 border-t border-stone-200 bg-white">
        {tabs.map((t) => (
          <NavLink
            key={t.to}
            to={t.to}
            end={t.to === '/'}
            className={({ isActive }) =>
              `flex-1 py-4 text-center text-sm ${
                isActive ? 'font-semibold text-stone-900' : 'text-stone-400'
              }`
            }
          >
            {t.label}
          </NavLink>
        ))}
      </nav>
    </div>
  )
}
