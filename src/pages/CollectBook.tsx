import { useEffect, useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { statusBadge } from '../lib/constants'
import type { CoverData, Entry, Photocard } from '../lib/types'

type Card = Photocard & { entries: Entry }

const DEFAULT_COVER: CoverData = { bg: '#FBEAF0', title: '', stickers: [] }

// 콜렉트북: 0번 페이지 = 꾸민 표지, 1번부터 = 포카
// 플립 원리: 모든 페이지를 겹쳐두고, 넘긴 장수(flipped)보다
// 앞 순번인 페이지만 rotateY(-180deg)로 젖힘
export default function CollectBook() {
  const { petId } = useParams()
  const navigate = useNavigate()
  const [petName, setPetName] = useState('')
  const [cover, setCover] = useState<CoverData>(DEFAULT_COVER)
  const [cards, setCards] = useState<Card[]>([])
  const [flipped, setFlipped] = useState(0)
  const [touchX, setTouchX] = useState<number | null>(null)

  const totalPages = cards.length + 1 // 표지 포함

  const load = async () => {
    const { data: pet } = await supabase
      .from('pets')
      .select('name, cover')
      .eq('id', petId)
      .single()
    setPetName(pet?.name ?? '')
    setCover((pet?.cover as CoverData) ?? { ...DEFAULT_COVER, title: `${pet?.name ?? ''}의 콜렉트북` })

    const { data, error } = await supabase
      .from('photocards')
      .select('*, entries(*)')
      .eq('pet_id', petId)
      .order('position')
    if (error) console.error('포카 로드 에러:', error)
    setCards((data as Card[]) ?? [])
  }

  useEffect(() => {
    load()
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [petId])

  const flip = (delta: number) =>
    setFlipped((f) => Math.min(Math.max(f + delta, 0), totalPages - 1))

  const removeCurrent = async () => {
    const cur = cards[flipped - 1] // 0번은 표지
    if (!cur) return
    if (!confirm('이 포카를 콜렉트북에서 뺄까요? (일기는 그대로 남아요)')) return
    const { error } = await supabase.from('photocards').delete().eq('id', cur.id)
    if (error) return alert(error.message)
    setFlipped((f) => Math.max(f - 1, 0))
    load()
  }

  // 페이지 공통 스타일 계산
  const pageStyle = (i: number): React.CSSProperties => ({
    transformOrigin: 'left center',
    transition: 'transform .6s cubic-bezier(.4,.1,.2,1)',
    transformStyle: 'preserve-3d',
    transform: i < flipped ? 'rotateY(-180deg)' : 'rotateY(0deg)',
    zIndex: i < flipped ? i + 1 : totalPages * 2 - i,
  })

  return (
    <div className="mx-auto flex min-h-screen max-w-md flex-col bg-white px-5 py-6">
      <button onClick={() => navigate(-1)} className="self-start text-sm text-stone-400">
        ← 돌아가기
      </button>
      <h1 className="mt-2 text-xl font-bold">{petName}의 콜렉트북</h1>

      <div className="mt-6 flex flex-col items-center gap-5">
        <div className="flex items-center gap-2">
          {/* 링바인더 링 장식 */}
          <div className="flex h-[400px] flex-col justify-evenly">
            {Array.from({ length: 6 }).map((_, i) => (
              <span key={i} className="h-2 w-2 rounded-full border-2 border-stone-300" />
            ))}
          </div>

          {/* 책 영역 */}
          <div
            className="relative"
            style={{ width: 260, height: 400, perspective: '1600px' }}
            onTouchStart={(e) => setTouchX(e.touches[0].clientX)}
            onTouchEnd={(e) => {
              if (touchX === null) return
              const dx = e.changedTouches[0].clientX - touchX
              if (dx < -40) flip(1)
              if (dx > 40) flip(-1)
              setTouchX(null)
            }}
          >
            {/* 0번 페이지: 표지 */}
            <div className="absolute inset-0" style={pageStyle(0)}>
              <div
                className="absolute inset-0 overflow-hidden rounded-l-md rounded-r-2xl border border-stone-200"
                style={{ backfaceVisibility: 'hidden', background: cover.bg }}
              >
                <p className="mt-8 px-4 text-center text-base font-bold text-stone-700">
                  {cover.title}
                </p>
                {cover.stickers.map((s) => (
                  <span
                    key={s.id}
                    className="absolute select-none"
                    style={{
                      left: s.x,
                      top: s.y,
                      transform: `translate(-50%, -50%) rotate(${s.rot}deg)`,
                    }}
                  >
                    {s.type === 'emoji' ? (
                      <span style={{ fontSize: s.size, lineHeight: 1, display: 'block' }}>
                        {s.value}
                      </span>
                    ) : (
                      <img src={s.value} alt="스티커" draggable={false} style={{ width: s.size }} />
                    )}
                  </span>
                ))}
                <Link
                  to={`/pets/${petId}/book/cover`}
                  className="absolute bottom-3 right-3 rounded-full bg-white/80 px-3 py-1.5 text-xs font-medium text-stone-600 shadow-sm"
                >
                  표지 꾸미기
                </Link>
              </div>
              <div
                className="absolute inset-0 rounded-l-2xl rounded-r-md border border-stone-200 bg-stone-50"
                style={{ backfaceVisibility: 'hidden', transform: 'rotateY(180deg)' }}
              />
            </div>

            {/* 1번~ 페이지: 포카 */}
            {cards.map((card, idx) => {
              const i = idx + 1
              return (
                <div key={card.id} className="absolute inset-0" style={pageStyle(i)}>
                  <div
                    className="absolute inset-0 flex flex-col items-center justify-center gap-3 rounded-l-md rounded-r-2xl border border-stone-200 bg-white p-4"
                    style={{ backfaceVisibility: 'hidden' }}
                  >
                    <div className="overflow-hidden rounded-xl border border-stone-200">
                      <img
                        src={card.entries.photo_url ?? ''}
                        alt={card.caption ?? '포토카드'}
                        className="h-64 w-48 object-cover"
                      />
                      <div className="flex items-center justify-between px-3 py-2">
                        <span className="text-xs font-medium text-stone-500">
                          {card.entries.entry_date.slice(5).replace('-', '.')}
                        </span>
                        <span
                          className={`rounded-full px-2 py-0.5 text-xs font-medium ${statusBadge(card.entries.status)}`}
                        >
                          {card.entries.status}
                        </span>
                      </div>
                    </div>
                    {card.caption && (
                      <p className="text-center text-sm text-stone-500">{card.caption}</p>
                    )}
                    <span className="absolute right-4 top-3 text-xs text-stone-300">{i}</span>
                  </div>
                  <div
                    className="absolute inset-0 rounded-l-2xl rounded-r-md border border-stone-200 bg-stone-50"
                    style={{ backfaceVisibility: 'hidden', transform: 'rotateY(180deg)' }}
                  />
                </div>
              )
            })}
          </div>
        </div>

        <div className="flex items-center gap-6">
          <button onClick={() => flip(-1)} className="px-3 py-1 text-stone-400">◀</button>
          <span className="min-w-14 text-center text-sm text-stone-500">
            {flipped === 0 ? '표지' : `${flipped} / ${cards.length}`}
          </span>
          <button onClick={() => flip(1)} className="px-3 py-1 text-stone-400">▶</button>
        </div>

        {flipped === 0 && cards.length === 0 && (
          <p className="text-center text-xs text-stone-400">
            아직 꽂힌 포카가 없어요 — 기록 탭에서 사진 있는 일기를 골라
            <br />
            "이 사진 포카로 만들기"를 눌러보세요!
          </p>
        )}
        {flipped > 0 && (
          <button onClick={removeCurrent} className="text-xs text-stone-400 underline">
            이 포카 빼기
          </button>
        )}
      </div>
    </div>
  )
}
