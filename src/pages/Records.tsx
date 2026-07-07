import { useEffect, useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../contexts/AuthContext'
import { statusBadge } from '../lib/constants'
import type { Entry, Pet } from '../lib/types'

// ---------- 날짜 유틸 (라이브러리 없이 충분) ----------
// month는 JS Date 규약대로 0~11을 사용합니다
function daysInMonth(year: number, month: number) {
  // "다음 달의 0일" = 이번 달의 마지막 날
  return new Date(year, month + 1, 0).getDate()
}
function toDateStr(year: number, month: number, day: number) {
  // DB의 entry_date와 같은 'YYYY-MM-DD' 포맷으로 통일
  return `${year}-${String(month + 1).padStart(2, '0')}-${String(day).padStart(2, '0')}`
}

// 월간 캘린더: 선택한 펫의 한 달치 일기를 달력 위에 상태 색으로 표시
export default function Records() {
  const { session } = useAuth()
  const navigate = useNavigate()
  const [pets, setPets] = useState<Pet[]>([])
  const [petId, setPetId] = useState<string | null>(null)
  const [cursor, setCursor] = useState(() => {
    const now = new Date()
    return { year: now.getFullYear(), month: now.getMonth() }
  })
  const [entries, setEntries] = useState<Entry[]>([])
  const [selected, setSelected] = useState<string | null>(null) // 'YYYY-MM-DD'

  // 1) 내 펫 목록 로드 → 첫 펫을 기본 선택
  useEffect(() => {
    supabase
      .from('pets')
      .select('*')
      .eq('owner_id', session!.user.id)
      .order('created_at')
      .then(({ data }) => {
        setPets(data ?? [])
        if (data && data.length > 0) setPetId((prev) => prev ?? data[0].id)
      })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // 2) 펫/월이 바뀔 때마다 그 달의 일기만 범위 조회
  //    (RLS가 알아서 권한 검사를 하므로 프론트는 조건만 쓰면 됨)
  useEffect(() => {
    if (!petId) return
    const first = toDateStr(cursor.year, cursor.month, 1)
    const last = toDateStr(cursor.year, cursor.month, daysInMonth(cursor.year, cursor.month))
    supabase
      .from('entries')
      .select('*')
      .eq('pet_id', petId)
      .gte('entry_date', first)
      .lte('entry_date', last)
      .then(({ data }) => {
        setEntries(data ?? [])
        setSelected(null)
      })
  }, [petId, cursor])

  // 날짜 → 일기 매핑 (하루 1건 제약 덕분에 값이 배열이 아니라 단건)
  const byDate = useMemo(() => {
    const map: Record<string, Entry> = {}
    for (const e of entries) map[e.entry_date] = e
    return map
  }, [entries])

  const moveMonth = (delta: number) => {
    setCursor(({ year, month }) => {
      const d = new Date(year, month + delta, 1)
      return { year: d.getFullYear(), month: d.getMonth() }
    })
  }

  // 앞쪽 빈 칸(1일의 요일만큼) + 날짜 칸
  const firstWeekday = new Date(cursor.year, cursor.month, 1).getDay()
  const cells: (number | null)[] = [
    ...Array<null>(firstWeekday).fill(null),
    ...Array.from({ length: daysInMonth(cursor.year, cursor.month) }, (_, i) => i + 1),
  ]

  const selectedEntry = selected ? byDate[selected] : null

  // 사진 있는 일기를 콜렉트북 포카로 승격
  // 새 업로드가 아니라 기존 일기(entry)를 참조만 하므로 저장소 중복이 없음
  const makePhotocard = async () => {
    if (!selectedEntry?.photo_url || !petId) return
    const caption = window.prompt('포카에 넣을 한 줄 캡션 (비워도 돼요)')
    if (caption === null) return // 취소

    // 다음 꽂을 위치 = 현재 마지막 position + 1
    const { data: maxRows } = await supabase
      .from('photocards')
      .select('position')
      .eq('pet_id', petId)
      .order('position', { ascending: false })
      .limit(1)
    const nextPosition = (maxRows?.[0]?.position ?? 0) + 1

    const { error } = await supabase.from('photocards').insert({
      entry_id: selectedEntry.id,
      pet_id: petId,
      caption: caption.trim() || null,
      position: nextPosition,
    })
    if (error) {
      if (error.code === '23505') return alert('이 일기는 이미 포카로 만들었어요!')
      return alert(error.message)
    }
    alert('콜렉트북에 꽂았어요!')
  }

  if (pets.length === 0) {
    return (
      <div>
        <h1 className="text-xl font-bold">기록</h1>
        <p className="mt-6 rounded-xl bg-stone-50 p-6 text-center text-sm text-stone-500">
          먼저 홈에서 반려동물을 등록해 주세요!
        </p>
      </div>
    )
  }

  return (
    <div className="flex flex-col gap-5">
      <h1 className="text-xl font-bold">기록</h1>

      {/* 펫 선택 (여러 마리 대응) */}
      <div className="flex gap-2 overflow-x-auto">
        {pets.map((p) => (
          <button
            key={p.id}
            onClick={() => setPetId(p.id)}
            className={`shrink-0 rounded-full px-4 py-1.5 text-sm ${
              petId === p.id
                ? 'bg-stone-900 font-medium text-white'
                : 'bg-stone-100 text-stone-500'
            }`}
          >
            {p.name}
          </button>
        ))}
      </div>

      {/* 월 이동 */}
      <div className="flex items-center justify-between">
        <button onClick={() => moveMonth(-1)} className="px-3 py-1 text-stone-400">
          ◀
        </button>
        <p className="text-sm font-semibold">
          {cursor.year}년 {cursor.month + 1}월
          <span className="ml-2 font-normal text-stone-400">기록 {entries.length}일</span>
        </p>
        <button onClick={() => moveMonth(1)} className="px-3 py-1 text-stone-400">
          ▶
        </button>
      </div>

      {/* 달력 */}
      <div className="grid grid-cols-7 gap-y-2 text-center">
        {['일', '월', '화', '수', '목', '금', '토'].map((d) => (
          <span key={d} className="text-xs text-stone-400">
            {d}
          </span>
        ))}
        {cells.map((day, i) => {
          if (day === null) return <span key={`blank-${i}`} />
          const dateStr = toDateStr(cursor.year, cursor.month, day)
          const entry = byDate[dateStr]
          return (
            <div key={dateStr} className="flex justify-center">
              <button
                onClick={() => entry && setSelected(dateStr)}
                disabled={!entry}
                className={`flex h-9 w-9 items-center justify-center rounded-full text-sm ${
                  entry ? `${statusBadge(entry.status)} font-medium` : 'text-stone-400'
                } ${selected === dateStr ? 'ring-2 ring-stone-900' : ''}`}
              >
                {day}
              </button>
            </div>
          )
        })}
      </div>

      {/* 선택한 날의 일기 상세 */}
      {selectedEntry && (
        <div className="rounded-2xl border border-stone-200 p-4">
          <div className="flex items-center justify-between">
            <p className="text-sm font-semibold">{selectedEntry.entry_date}</p>
            <span
              className={`rounded-full px-3 py-1 text-xs font-medium ${statusBadge(selectedEntry.status)}`}
            >
              {selectedEntry.status}
            </span>
          </div>
          <p className="mt-3 text-sm">{selectedEntry.content}</p>
          {selectedEntry.photo_url && (
            <>
              <img
                src={selectedEntry.photo_url}
                alt="그날의 사진"
                className="mt-3 w-full rounded-xl object-cover"
              />
              <button
                onClick={makePhotocard}
                className="mt-3 w-full rounded-lg border border-stone-300 py-2 text-xs font-medium"
              >
                이 사진 포카로 만들기
              </button>
            </>
          )}
          <button
            onClick={() => navigate(`/entries/${selectedEntry.id}/edit`)}
            className="mt-2 w-full rounded-lg bg-stone-100 py-2 text-xs font-medium text-stone-600"
          >
            이 일기 수정하기
          </button>
        </div>
      )}
      {!selectedEntry && entries.length > 0 && (
        <p className="text-center text-xs text-stone-400">
          색이 칠해진 날짜를 누르면 그날의 일기가 보여요
        </p>
      )}
    </div>
  )
}
