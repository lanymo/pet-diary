import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { statusBadge } from '../lib/constants'
import type { Entry, Pet, Profile } from '../lib/types'

// 친구의 펫 구경 (읽기 전용)
// 백엔드 변경이 전혀 없는 이유: "친구면 SELECT 허용"이 이미 RLS 정책에
// 선언되어 있어서, 그냥 조회하면 DB가 알아서 허용/차단을 판단합니다.
// 친구가 아닌 사람의 id로 이 페이지에 들어와도 RLS가 빈 결과를 돌려줘요.
export default function FriendPets() {
  const { friendId } = useParams()
  const navigate = useNavigate()
  const [friend, setFriend] = useState<Profile | null>(null)
  const [pets, setPets] = useState<Pet[]>([])
  const [statuses, setStatuses] = useState<Record<string, string>>({})
  const [openPetId, setOpenPetId] = useState<string | null>(null)
  const [entries, setEntries] = useState<Entry[]>([])

  useEffect(() => {
    if (!friendId) return

    supabase
      .from('profiles')
      .select('*')
      .eq('id', friendId)
      .single()
      .then(({ data }) => setFriend(data))

    supabase
      .from('pets')
      .select('*')
      .eq('owner_id', friendId)
      .order('created_at')
      .then(async ({ data }) => {
        setPets(data ?? [])
        const ids = (data ?? []).map((p) => p.id)
        if (ids.length === 0) return
        const { data: statusRows } = await supabase
          .from('pet_latest_status')
          .select('*')
          .in('pet_id', ids)
        const map: Record<string, string> = {}
        for (const row of statusRows ?? []) map[row.pet_id] = row.status
        setStatuses(map)
      })
  }, [friendId])

  // 펫 카드를 누르면 최근 일기 5건을 펼쳐서 보여줌
  const togglePet = async (petId: string) => {
    if (openPetId === petId) return setOpenPetId(null)
    setOpenPetId(petId)
    setEntries([])
    const { data } = await supabase
      .from('entries')
      .select('*')
      .eq('pet_id', petId)
      .order('entry_date', { ascending: false })
      .limit(5)
    setEntries(data ?? [])
  }

  return (
    <div className="flex flex-col gap-5">
      <button onClick={() => navigate(-1)} className="self-start text-sm text-stone-400">
        ← 친구 목록
      </button>
      <h1 className="text-xl font-bold">{friend ? `${friend.nickname}네 애기들` : '…'}</h1>

      {pets.length === 0 && (
        <p className="rounded-xl bg-stone-50 p-6 text-center text-sm text-stone-500">
          아직 등록된 반려동물이 없어요
        </p>
      )}

      <ul className="flex flex-col gap-3">
        {pets.map((pet) => (
          <li key={pet.id} className="rounded-2xl border border-stone-200 p-4">
            <button onClick={() => togglePet(pet.id)} className="flex w-full items-center justify-between">
              <span className="text-left">
                <span className="block font-semibold">{pet.name}</span>
                <span className="block text-xs text-stone-400">{pet.species}</span>
              </span>
              {statuses[pet.id] ? (
                <span
                  className={`rounded-full px-3 py-1 text-xs font-medium ${statusBadge(statuses[pet.id])}`}
                >
                  {statuses[pet.id]}
                </span>
              ) : (
                <span className="rounded-full bg-stone-100 px-3 py-1 text-xs text-stone-400">
                  기록 없음
                </span>
              )}
            </button>

            {/* 펼쳐진 최근 일기 (읽기 전용 피드) */}
            {openPetId === pet.id && (
              <ul className="mt-4 flex flex-col gap-3 border-t border-stone-100 pt-4">
                {entries.map((e) => (
                  <li key={e.id} className="flex flex-col gap-2">
                    <div className="flex items-center gap-2">
                      <span className="text-xs text-stone-400">{e.entry_date}</span>
                      <span
                        className={`rounded-full px-2 py-0.5 text-xs font-medium ${statusBadge(e.status)}`}
                      >
                        {e.status}
                      </span>
                    </div>
                    <p className="text-sm">{e.content}</p>
                    {e.photo_url && (
                      <img
                        src={e.photo_url}
                        alt="일기 사진"
                        className="w-full rounded-xl object-cover"
                      />
                    )}
                  </li>
                ))}
                {entries.length === 0 && (
                  <p className="text-center text-xs text-stone-400">아직 일기가 없어요</p>
                )}
              </ul>
            )}
          </li>
        ))}
      </ul>
    </div>
  )
}
