import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

if (!url || !anonKey) {
  throw new Error(
    '.env 파일이 없거나 비어 있습니다. .env.example을 복사해 .env를 만들고 Supabase 키를 채우세요.'
  )
}

// 앱 전체에서 이 인스턴스 하나만 사용합니다.
// anon key는 공개되어도 안전합니다 — 실제 권한 통제는 DB의 RLS 정책이 담당해요.
export const supabase = createClient(url, anonKey)
