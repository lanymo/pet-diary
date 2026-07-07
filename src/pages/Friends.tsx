import { useEffect, useState } from 'react'
import { Link } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../contexts/AuthContext'
import type { Profile } from '../lib/types'

// 친구: 내 코드 표시 + 코드로 추가(rpc) + 친구 목록
export default function Friends() {
  const { session } = useAuth()
  const [me, setMe] = useState<Profile | null>(null)
  const [friends, setFriends] = useState<Profile[]>([])
  const [code, setCode] = useState('')

  const load = async () => {
  const uid = session!.user.id
  console.log('내 uid:', uid)

  const { data: myProfile, error: e1 } = await supabase
    .from('profiles').select('*').eq('id', uid).single()
  if (e1) console.error('내 프로필 에러:', e1)
  setMe(myProfile)

  const { data: rows, error: e2 } = await supabase
    .from('friendships').select('user_id, friend_id')
  if (e2) console.error('friendships 에러:', e2)
  console.log('friendships 응답:', rows)

  const otherIds = (rows ?? []).map((r) => (r.user_id === uid ? r.friend_id : r.user_id))
  if (otherIds.length === 0) return setFriends([])

  const { data: friendProfiles, error: e3 } = await supabase
    .from('profiles').select('*').in('id', otherIds)
  if (e3) console.error('친구 프로필 에러:', e3)
  console.log('친구 프로필 응답:', friendProfiles)
  setFriends(friendProfiles ?? [])
}

  useEffect(() => {
    load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  const addFriend = async () => {
    if (!code.trim()) return
    // 직접 insert는 RLS가 막고, 이 rpc 함수로만 추가 가능
    const { error } = await supabase.rpc('add_friend_by_code', { code: code.trim() })
    if (error) return alert(error.message)
    setCode('')
    load()
  }

  return (
    <div className="flex flex-col gap-6">
      <h1 className="text-xl font-bold">친구</h1>

      <section className="rounded-2xl bg-stone-50 p-4 text-center">
        <p className="text-xs text-stone-500">내 친구 코드</p>
        <p className="mt-1 text-2xl font-bold tracking-widest">
          {me?.friend_code ?? '········'}
        </p>
        <p className="mt-1 text-xs text-stone-400">친구에게 알려주면 서로 펫을 구경할 수 있어요</p>
      </section>

      <section className="flex gap-2">
        <input
          value={code}
          onChange={(e) => setCode(e.target.value.toUpperCase())}
          placeholder="친구 코드 입력"
          maxLength={8}
          className="flex-1 rounded-lg border border-stone-300 px-3 py-2 text-sm tracking-widest"
        />
        <button
          onClick={addFriend}
          className="rounded-lg bg-stone-900 px-4 text-sm font-medium text-white"
        >
          추가
        </button>
      </section>

      <ul className="flex flex-col gap-2">
        {friends.map((f) => (
          <li key={f.id}>
            <Link
              to={`/friends/${f.id}`}
              className="flex items-center justify-between rounded-xl border border-stone-200 p-4"
            >
              <span className="text-sm font-medium">{f.nickname}</span>
              <span className="text-xs text-stone-400">펫 구경 →</span>
            </Link>
          </li>
        ))}
        {friends.length === 0 && (
          <p className="rounded-xl bg-stone-50 p-6 text-center text-sm text-stone-500">
            아직 친구가 없어요. 코드를 공유해 보세요!
          </p>
        )}
      </ul>
    </div>
  )
}
