import { useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../contexts/AuthContext'
import { STATUSES } from '../lib/constants'
import type { StatusKey } from '../lib/constants'

// 오늘 날짜를 "내 폰 기준(로컬 시간)"으로 계산
// DB 기본값 current_date는 UTC라서, 한국 시간 오전 9시 전에 쓰면
// 어제 날짜로 저장되는 버그가 있었음 → 클라이언트가 날짜를 명시해서 해결
function localToday() {
  const d = new Date()
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

// 일기 작성: 상태 선택 + 한 줄 + 사진 (하루 1건은 DB unique 제약이 강제)
export default function DiaryNew() {
  const { petId } = useParams()
  const { session } = useAuth()
  const navigate = useNavigate()

  const [status, setStatus] = useState<StatusKey | null>(null)
  const [content, setContent] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const [saving, setSaving] = useState(false)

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
      navigate('/')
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
    </div>
  )
}
