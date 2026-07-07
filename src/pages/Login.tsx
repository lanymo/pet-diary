import { Navigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../contexts/AuthContext'

export default function Login() {
  const { session } = useAuth()
  if (session) return <Navigate to="/" replace />

  // 소셜 로그인: Supabase 대시보드 > Authentication > Providers에서
  // 해당 provider를 켜고 클라이언트 ID/Secret을 등록해야 동작합니다.
  const signIn = (provider: 'kakao') =>
    supabase.auth.signInWithOAuth({
      provider,
      options: { redirectTo: window.location.origin },
    })

  return (
    <div className="mx-auto flex min-h-screen max-w-md flex-col items-center justify-center gap-8 bg-white px-8">
      <div className="text-center">
        <h1 className="text-2xl font-bold">반려동물 관찰일지</h1>
        <p className="mt-2 text-sm text-stone-500">
          오늘 우리 애기 감정 일기, 한 줄로 남겨요
        </p>
      </div>
      <div className="flex w-full flex-col gap-3">
        <button
          onClick={() => signIn('kakao')}
          className="w-full rounded-xl bg-yellow-300 py-3 text-sm font-medium hover:bg-yellow-400"
        >
          카카오로 시작하기
        </button>
      </div>
    </div>
  )
}
