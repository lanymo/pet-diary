import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../contexts/AuthContext'
import { STATUSES } from '../lib/constants'
import type { StatusKey } from '../lib/constants'

// 오늘 날짜를 "내 폰 기준(로컬 시간)"으로 계산
// DB 기본값 current_date는 UTC라서 한국 오전 9시 전에 쓰면 어제로 저장되는
// 버그가 있었음 → 클라이언트가 날짜를 명시해서 해결
function localToday() {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

// 받침 유무에 따라 조사 선택 (한글 음절 = 0xAC00부터 28개 단위로 종성 순환)
function josa(word: string, withFinal: string, without: string) {
  const code = word.charCodeAt(word.length - 1)
  if (code < 0xac00 || code > 0xd7a3) return `${withFinal}(${without})`
  return (code - 0xac00) % 28 > 0 ? withFinal : without
}

// 일기 작성: 상태 선택 + 한 줄 + 사진 (하루 1건은 DB unique 제약이 강제)
export default function DiaryNew() {
  const { petId } = useParams()
  const { session } = useAuth()
  const navigate = useNavigate()

  const [petName, setPetName] = useState('')
  const [status, setStatus] = useState<StatusKey | null>(null)
  const [content, setContent] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const [saving, setSaving] = useState(false)

  // 게임 로그 연출: 저장 성공 시 메시지가 한 글자씩 타이핑됨
  const [logMsg, setLogMsg] = useState<string | null>(null)
  const [typed, setTyped] = useState('')

  useEffect(() => {
    supabase
      .from('pets')
      .select('name')
      .eq('id', petId)
      .single()
      .then(({ data }) => data && setPetName(data.name))
  }, [petId])

  useEffect(() => {
    if (!logMsg) return
    setTyped('')
    let i = 0
    const timer = setInterval(() => {
      i++
      setTyped(logMsg.slice(0, i))
      if (i >= logMsg.length) clearInterval(timer)
    }, 45)
    return () => clearInterval(timer)
  }, [logMsg])
  const typingDone = logMsg !== null && typed.length === logMsg.length

  const save = async () => {
    if (!status) return alert('오늘의 상태이상을 골라주세요')
    if (!content.trim()) return alert('한 줄 일기를 적어주세요')
    setSaving(true)
    try {
      let photoUrl: string | null = null

      if (file) {
        // Storage 정책상 반드시 "내 uid 폴더" 아래에만 업로드 가능
        const path = `${session!.user.id}/${crypto.randomUUID()}`
        const { error: uploadError } = await supabase.storage
          .from('photos')
          .upload(path, file)
        if (uploadError) throw uploadError
        photoUrl = supabase.storage.from('photos').getPublicUrl(path).data.publicUrl
      }

      const { error } = await supabase.from('entries').insert({
        pet_id: petId,
        status,
        content: content.trim(),
        photo_url: photoUrl,
        entry_date: localToday(),
      })
      if (error) {
        // 23505 = unique 위반 → 이미 오늘 일기를 쓴 경우 → 수정으로 안내
        if (error.code === '23505') {
          const { data: existing } = await supabase
            .from('entries')
            .select('id')
            .eq('pet_id', petId)
            .eq('entry_date', localToday())
            .single()
          if (existing && confirm('오늘 일기는 이미 작성했어요. 수정하러 갈까요?')) {
            return navigate(`/entries/${existing.id}/edit`)
          }
          return
        }
        throw error
      }
      // 저장 성공 → 게임 로그 연출
      const name = petName || '우리 애기'
      setLogMsg(`${name}${josa(name, '은', '는')} 상태이상 [${status}]에 걸렸다!`)
    } catch (e) {
      alert(e instanceof Error ? e.message : '저장에 실패했어요')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="mx-auto max-w-md bg-white px-5 py-6">
      <button onClick={() => navigate(-1)} className="mb-4 text-sm text-stone-400">
        ← 돌아가기
      </button>
      <h1 className="mb-6 text-xl font-bold">오늘의 관찰일지</h1>

      <p className="mb-2 text-sm font-semibold">오늘의 상태이상</p>
      <div className="mb-6 grid grid-cols-3 gap-2">
        {STATUSES.map((s) => (
          <button
            key={s.key}
            onClick={() => setStatus(s.key)}
            className={`rounded-xl py-3 text-sm font-medium ${s.badge} ${
              status === s.key ? 'ring-2 ring-stone-900' : 'opacity-70'
            }`}
          >
            {s.key}
          </button>
        ))}
      </div>

      <p className="mb-2 text-sm font-semibold">한 줄 일기</p>
      <input
        value={content}
        onChange={(e) => setContent(e.target.value)}
        maxLength={100}
        placeholder="예: 간식 봉지 소리에 벌떡 일어남"
        className="mb-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
      />
      <p className="mb-6 text-right text-xs text-stone-400">{content.length}/100</p>

      <p className="mb-2 text-sm font-semibold">오늘의 사진</p>
      <input
        type="file"
        accept="image/*"
        onChange={(e) => setFile(e.target.files?.[0] ?? null)}
        className="mb-8 w-full text-sm"
      />

      <button
        onClick={save}
        disabled={saving}
        className="w-full rounded-xl bg-stone-900 py-3 text-sm font-medium text-white disabled:opacity-50"
      >
        {saving ? '저장 중…' : '기록하기'}
      </button>

      {/* RPG 대화창 오버레이: 탭하면 홈으로 */}
      {logMsg && (
        <button
          onClick={() => typingDone && navigate('/')}
          className="fixed inset-0 z-50 flex items-end justify-center bg-black/40 p-6"
          aria-label="계속하기"
        >
          <span className="block w-full max-w-md rounded-xl border-4 border-stone-900 bg-white p-5 text-left shadow-xl">
            <span className="block min-h-12 text-sm font-medium leading-relaxed text-stone-900">
              {typed}
            </span>
            {typingDone && (
              <span className="mt-1 block animate-bounce text-right text-stone-900">▼</span>
            )}
          </span>
        </button>
      )}
    </div>
  )
}
