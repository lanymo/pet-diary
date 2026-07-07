// 상태이상 6종 — DB의 CHECK 제약(supabase_schema_v1.sql)과 반드시 일치해야 합니다
export const STATUSES = [
  { key: '신남', badge: 'bg-teal-100 text-teal-800' },
  { key: '뻗음', badge: 'bg-purple-100 text-purple-800' },
  { key: '뾰로통', badge: 'bg-rose-100 text-rose-800' },
  { key: '혼란', badge: 'bg-amber-100 text-amber-800' },
  { key: '식탐', badge: 'bg-orange-100 text-orange-800' },
  { key: '평온', badge: 'bg-sky-100 text-sky-800' },
] as const

export type StatusKey = (typeof STATUSES)[number]['key']

export function statusBadge(key: string) {
  return STATUSES.find((s) => s.key === key)?.badge ?? 'bg-stone-100 text-stone-600'
}
