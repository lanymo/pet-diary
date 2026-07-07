import { useEffect, useRef, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useAuth } from '../contexts/AuthContext'
import type { CoverData, CoverSticker } from '../lib/types'

const PALETTE = ['#FBEAF0', '#EEEDFE', '#E1F5EE', '#FFF4D6', '#FDE8E0', '#F5F5F4']
const EMOJIS = ['🐶', '🐱', '🐾', '❤️', '⭐', '🌸', '🎀', '✨', '🍖', '🐟']
const DEFAULT_COVER: CoverData = { bg: '#FBEAF0', title: '', stickers: [] }

// 콜렉트북 표지 에디터
// 스티커를 드래그로 배치하고, 결과를 pets.cover(JSONB)에 통째로 저장합니다.
// 좌표는 표지 크기(260x400 px) 기준이라 콜렉트북에서 그대로 재현됩니다.
export default function CoverEditor() {
  const { petId } = useParams()
  const { session } = useAuth()
  const navigate = useNavigate()
  const [cover, setCover] = useState<CoverData>(DEFAULT_COVER)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const boardRef = useRef<HTMLDivElement>(null)
  // 드래그 중인 스티커와 "잡은 지점" 오프셋 (리렌더 없이 추적하려고 ref 사용)
  const dragRef = useRef<{ id: string; dx: number; dy: number } | null>(null)

  useEffect(() => {
    supabase
      .from('pets')
      .select('name, cover')
      .eq('id', petId)
      .single()
      .then(({ data }) => {
        if (data?.cover) setCover(data.cover as CoverData)
        else if (data) setCover({ ...DEFAULT_COVER, title: `${data.name}의 콜렉트북` })
      })
  }, [petId])

  const addSticker = (type: 'emoji' | 'image', value: string) => {
    const s: CoverSticker = {
      id: crypto.randomUUID(),
      type,
      value,
      x: 130,
      y: 200,
      size: type === 'emoji' ? 40 : 90,
      rot: 0,
    }
    setCover((c) => ({ ...c, stickers: [...c.stickers, s] }))
    setSelectedId(s.id)
  }

  // 누끼 딴 PNG(투명 배경)를 올리면 진짜 스티커처럼 보여요
  const uploadSticker = async (file: File) => {
    const path = `${session!.user.id}/sticker-${crypto.randomUUID()}`
    const { error } = await supabase.storage.from('photos').upload(path, file)
    if (error) return alert(error.message)
    addSticker('image', supabase.storage.from('photos').getPublicUrl(path).data.publicUrl)
  }

  const selected = cover.stickers.find((s) => s.id === selectedId) ?? null
  const patchSelected = (patch: Partial<CoverSticker>) => {
    if (!selectedId) return
    setCover((c) => ({
      ...c,
      stickers: c.stickers.map((s) => (s.id === selectedId ? { ...s, ...patch } : s)),
    }))
  }
  const removeSelected = () => {
    if (!selectedId) return
    setCover((c) => ({ ...c, stickers: c.stickers.filter((s) => s.id !== selectedId) }))
    setSelectedId(null)
  }

  // Pointer 이벤트는 마우스와 터치를 한 API로 처리해 줍니다
  const onPointerDown = (e: React.PointerEvent, s: CoverSticker) => {
    e.stopPropagation()
    setSelectedId(s.id)
    const rect = boardRef.current!.getBoundingClientRect()
    dragRef.current = { id: s.id, dx: e.clientX - rect.left - s.x, dy: e.clientY - rect.top - s.y }
    ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
  }
  const onPointerMove = (e: React.PointerEvent) => {
    const drag = dragRef.current
    if (!drag) return
    const rect = boardRef.current!.getBoundingClientRect()
    const x = Math.min(Math.max(e.clientX - rect.left - drag.dx, 0), 260)
    const y = Math.min(Math.max(e.clientY - rect.top - drag.dy, 0), 400)
    setCover((c) => ({
      ...c,
      stickers: c.stickers.map((s) => (s.id === drag.id ? { ...s, x, y } : s)),
    }))
  }
  const onPointerUp = () => {
    dragRef.current = null
  }

  const save = async () => {
    setSaving(true)
    const { error } = await supabase.from('pets').update({ cover }).eq('id', petId)
    setSaving(false)
    if (error) return alert(error.message)
    navigate(`/pets/${petId}/book`)
  }

  return (
    <div className="mx-auto flex min-h-screen max-w-md flex-col gap-5 bg-white px-5 py-6">
      <button onClick={() => navigate(-1)} className="self-start text-sm text-stone-400">
        ← 돌아가기
      </button>
      <h1 className="text-xl font-bold">표지 꾸미기</h1>

      {/* 표지 캔버스 */}
      <div
        ref={boardRef}
        onClick={() => setSelectedId(null)}
        className="relative mx-auto overflow-hidden rounded-l-md rounded-r-2xl border border-stone-200"
        style={{ width: 260, height: 400, background: cover.bg }}
      >
        <p className="pointer-events-none mt-8 px-4 text-center text-base font-bold text-stone-700">
          {cover.title || '표지 제목'}
        </p>
        {cover.stickers.map((s) => (
          <button
            key={s.id}
            onPointerDown={(e) => onPointerDown(e, s)}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
            onClick={(e) => e.stopPropagation()}
            className="absolute select-none"
            style={{
              left: s.x,
              top: s.y,
              transform: `translate(-50%, -50%) rotate(${s.rot}deg)`,
              touchAction: 'none', // 드래그 중 화면 스크롤 방지
              outline: selectedId === s.id ? '2px dashed #a8a29e' : 'none',
              borderRadius: 8,
            }}
          >
            {s.type === 'emoji' ? (
              <span style={{ fontSize: s.size, lineHeight: 1, display: 'block' }}>{s.value}</span>
            ) : (
              <img
                src={s.value}
                alt="스티커"
                draggable={false}
                className="pointer-events-none"
                style={{ width: s.size }}
              />
            )}
          </button>
        ))}
      </div>

      {/* 선택된 스티커 조작 */}
      {selected && (
        <div className="flex justify-center gap-2">
          <button onClick={() => patchSelected({ size: selected.size + 8 })} className="rounded-lg bg-stone-100 px-3 py-1.5 text-xs">크게</button>
          <button onClick={() => patchSelected({ size: Math.max(selected.size - 8, 16) })} className="rounded-lg bg-stone-100 px-3 py-1.5 text-xs">작게</button>
          <button onClick={() => patchSelected({ rot: selected.rot + 15 })} className="rounded-lg bg-stone-100 px-3 py-1.5 text-xs">회전</button>
          <button onClick={removeSelected} className="rounded-lg bg-rose-100 px-3 py-1.5 text-xs text-rose-700">삭제</button>
        </div>
      )}

      {/* 제목 */}
      <input
        value={cover.title}
        onChange={(e) => setCover((c) => ({ ...c, title: e.target.value }))}
        maxLength={20}
        placeholder="표지 제목"
        className="rounded-lg border border-stone-300 px-3 py-2 text-sm"
      />

      {/* 배경색 */}
      <div className="flex gap-2">
        {PALETTE.map((color) => (
          <button
            key={color}
            onClick={() => setCover((c) => ({ ...c, bg: color }))}
            className={`h-8 w-8 rounded-full border ${cover.bg === color ? 'ring-2 ring-stone-900' : 'border-stone-200'}`}
            style={{ background: color }}
            aria-label={`배경색 ${color}`}
          />
        ))}
      </div>

      {/* 스티커 추가 */}
      <div>
        <p className="mb-2 text-sm font-semibold">스티커</p>
        <div className="flex flex-wrap gap-2">
          {EMOJIS.map((emoji) => (
            <button key={emoji} onClick={() => addSticker('emoji', emoji)} className="rounded-lg bg-stone-50 px-2 py-1 text-2xl">
              {emoji}
            </button>
          ))}
        </div>
        <label className="mt-3 block">
          <span className="text-xs text-stone-500">
            사진 스티커 추가 — 갤러리에서 피사체를 길게 눌러 누끼를 딴 뒤 저장한 PNG를 올리면 스티커처럼 붙어요
          </span>
          <input
            type="file"
            accept="image/*"
            className="mt-1 w-full text-sm"
            onChange={(e) => {
              const f = e.target.files?.[0]
              if (f) uploadSticker(f)
              e.target.value = ''
            }}
          />
        </label>
      </div>

      <button
        onClick={save}
        disabled={saving}
        className="rounded-xl bg-stone-900 py-3 text-sm font-medium text-white disabled:opacity-50"
      >
        {saving ? '저장 중…' : '표지 저장'}
      </button>
    </div>
  )
}
