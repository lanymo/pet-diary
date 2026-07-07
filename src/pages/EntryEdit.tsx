import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../contexts/AuthContext'
import { STATUSES } from '../lib/constants'
import type { StatusKey } from '../lib/constants'
import type { Entry } from '../lib/types'

// 일기 수정: 상태/내용 변경, 사진 추가·교체, 삭제
// 상태를 바꾸면 홈의 "현재 상태"도 자동으로 따라 바뀝니다
// (상태를 저장하지 않고 최신 일기에서 파생시키는 설계 덕분)
export default function EntryEdit() {
  const { entryId } = useParams()
  const { session } = useAuth()
  const navigate = useNavigate()
  const [entry, setEntry] = useState<Entry | null>(null)
  const [status, setStatus] = useState<StatusKey | null>(null)
  const [content, setContent] = useState('')
  const [file, setFile] = useState<File | null>(null)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    supabase
      .from('entries')
      .select('*')
      .eq('id', entryId)
      .single()
      .then(({ data, error }) => {
        if (error || !data) {
          alert('일기를 불러오지 못했어요')
          return navigate(-1)
        }
        setEntry(data)
        setStatus(data.status as StatusKey)
        setContent(data.content)
      })
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [entryId])

  const save = async () => {
    if (!entry || !status) return
    if (!content.trim()) return alert('한 줄 일기를 적어주세요')
    setSaving(true)
    try {
      let photoUrl = entry.photo_url
      if (file) {
        // 새 사진은 새 경로에 올리고 URL만 교체
        // (기존 파일은 남지만 개인 앱 규모에선 허용 가능한 단순화)
        const path = `${session!.user.id}/${crypto.randomUUID()}`
        const { error: upErr } = await supabase.storage.from('photos').upload(path, file)
        if (upErr) throw upErr
        photoUrl = supabase.storage.from('photos').getPublicUrl(path).data.publicUrl
      }
      const { error } = await supabase
        .from('entries')
        .update({ status, content: content.trim(), photo_url: photoUrl })
        .eq('id', entry.id)
      if (error) throw error
      navigate(-1)
    } catch (e) {
      alert(e instanceof Error ? e.message : '저장에 실패했어요')
    } finally {
      setSaving(false)
    }
  }

  const removeEntry = async () => {
    if (!entry) return
    // photocards.entry_id가 on delete cascade라 포카도 같이 지워짐 → 미리 경고
    if (!confirm('이 일기를 삭제할까요? 이 일기로 만든 포카도 함께 사라져요.')) return
    const { error } = await supabase.from('entries').delete().eq('id', entry.id)
    if (error) return alert(error.message)
    navigate(-1)
  }

  if (!entry) {
    return <p className="p-10 text-center text-sm text-stone-400">불러오는 중…</p>
  }

  return (
    <div className="mx-auto max-w-md bg-white px-5 py-6">
      <button onClick={() => navigate(-1)} className="mb-4 text-sm text-stone-400">
        ← 돌아가기
      </button>
      <h1 className="mb-6 text-xl font-bold">{entry.entry_date} 일기 수정</h1>

      <p className="mb-2 text-sm font-semibold">상태이상</p>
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
        className="mb-1 w-full rounded-lg border border-stone-300 px-3 py-2 text-sm"
      />
      <p className="mb-6 text-right text-xs text-stone-400">{content.length}/100</p>

      <p className="mb-2 text-sm font-semibold">사진</p>
      {entry.photo_url && !file && (
        <img src={entry.photo_url} alt="현재 사진" className="mb-2 w-full rounded-xl object-cover" />
      )}
      <input
        type="file"
        accept="image/*"
        onChange={(e) => setFile(e.target.files?.[0] ?? null)}
        className="mb-2 w-full text-sm"
      />
      <p className="mb-8 text-xs text-stone-400">
        {entry.photo_url ? '새 파일을 고르면 사진이 교체돼요' : '사진을 나중에 추가할 수 있어요'}
      </p>

      <button
        onClick={save}
        disabled={saving}
        className="w-full rounded-xl bg-stone-900 py-3 text-sm font-medium text-white disabled:opacity-50"
      >
        {saving ? '저장 중…' : '수정 저장'}
      </button>
      <button onClick={removeEntry} className="mt-4 w-full text-center text-xs text-rose-400 underline">
        이 일기 삭제하기
      </button>
    </div>
  )
}
