import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../contexts/AuthContext'
import { statusBadge } from '../lib/constants'
import type { Pet } from '../lib/types'

function localToday() {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

// 홈 = 내 반려동물 카드 목록 + 각자의 "오늘 상태"
// 상태는 pet_latest_status 뷰(최신 일기에서 파생)에서 가져옵니다.
export default function Home() {
  const { session } = useAuth()
  const [pets, setPets] = useState<Pet[]>([])
  const [statuses, setStatuses] = useState<Record<string, string>>({})
  const [todayEntry, setTodayEntry] = useState<Record<string, string>>({}) // pet_id -> entry_id
  const [name, setName] = useState('')
  const [species, setSpecies] = useState('')

  const load = async () => {
    // RLS 덕분에 "내 펫 + 친구 펫"만 내려오지만, 홈에서는 내 것만 필터
    const { data: petRows } = await supabase
      .from('pets')
      .select('*')
      .eq('owner_id', session!.user.id)
      .order('created_at')
    setPets(petRows ?? [])

    const { data: statusRows } = await supabase.from('pet_latest_status').select('*')
    const map: Record<string, string> = {}
    for (const row of statusRows ?? []) map[row.pet_id] = row.status
    setStatuses(map)

    // 오늘 일기가 이미 있는 펫은 "쓰기" 대신 "수정"으로 안내
    const ids = (petRows ?? []).map((p) => p.id)
    if (ids.length > 0) {
      const { data: todayRows } = await supabase
        .from('entries')
        .select('id, pet_id')
        .eq('entry_date', localToday())
        .in('pet_id', ids)
      const tmap: Record<string, string> = {}
      for (const row of todayRows ?? []) tmap[row.pet_id] = row.id
      setTodayEntry(tmap)
    }
  }

  useEffect(() => {
    load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const addPet = async () => {
    if (!name.trim() || !species.trim()) return
    const { error } = await supabase
      .from('pets')
      .insert({ owner_id: session!.user.id, name: name.trim(), species: species.trim() })
    if (error) return alert(error.message)
    setName('')
    setSpecies('')
    load()
  }

  return (
    <div className="flex flex-col gap-6">
      <header className="flex items-center justify-between">
        <h1 className="text-xl font-bold">우리 애기들</h1>
        <button
          onClick={() => supabase.auth.signOut()}
          className="text-xs text-stone-400 underline"
        >
          로그아웃
        </button>
      </header>

      {pets.length === 0 && (
        <p className="rounded-xl bg-stone-50 p-6 text-center text-sm text-stone-500">
          아직 등록된 반려동물이 없어요. 아래에서 첫 아이를 등록해 주세요!
        </p>
      )}

      <ul className="flex flex-col gap-3">
        {pets.map((pet) => (
          <li key={pet.id} className="rounded-2xl border border-stone-200 p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="font-semibold">{pet.name}</p>
                <p className="text-xs text-stone-400">{pet.species}</p>
              </div>
              {statuses[pet.id] ? (
                <span
                  className={`rounded-full px-3 py-1 text-xs font-medium ${statusBadge(statuses[pet.id])}`}
                >
                  상태이상: {statuses[pet.id]}
                </span>
              ) : (
                <span className="rounded-full bg-stone-100 px-3 py-1 text-xs text-stone-400">
                  상태이상: ???
                </span>
              )}
            </div>
            <div className="mt-3 flex gap-2">
              <Link
                to={
                  todayEntry[pet.id]
                    ? `/entries/${todayEntry[pet.id]}/edit`
                    : `/pets/${pet.id}/diary/new`
                }
                className="flex-1 rounded-lg bg-stone-900 py-2 text-center text-xs font-medium text-white"
              >
                {todayEntry[pet.id] ? '오늘 일기 수정' : '오늘 일기 쓰기'}
              </Link>
              <Link
                to={`/pets/${pet.id}/book`}
                className="flex-1 rounded-lg border border-stone-300 py-2 text-center text-xs font-medium"
              >
                콜렉트북
              </Link>
            </div>
          </li>
        ))}
      </ul>

      <section className="rounded-2xl bg-stone-50 p-4">
        <p className="mb-3 text-sm font-semibold">반려동물 등록</p>
        <div className="flex flex-col gap-2">
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="이름 (예: 콩이)"
            className="rounded-lg border border-stone-300 px-3 py-2 text-sm"
          />
          <input
            value={species}
            onChange={(e) => setSpecies(e.target.value)}
            placeholder="종 (예: 강아지)"
            className="rounded-lg border border-stone-300 px-3 py-2 text-sm"
          />
          <button
            onClick={addPet}
            className="rounded-lg bg-stone-900 py-2 text-sm font-medium text-white"
          >
            등록하기
          </button>
        </div>
      </section>
    </div>
  )
}
