import { useEffect, useState } from 'react'
import { useNavigate, useParams } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { statusBadge } from '../lib/constants'
import type { Entry, Photocard } from '../lib/types'

// photocards 행 + FK(entry_id)로 딸려오는 원본 일기
// select('*, entries(*)') 한 번이면 PostgREST가 조인까지 해서 내려줍니다
type Card = Photocard & { entries: Entry }

// 콜렉트북: 포카를 책처럼 한 장씩 넘겨보는 페이지
// 플립 원리 = CSS 3D. 모든 카드를 같은 자리에 겹쳐두고(absolute),
// "넘긴 장수(flipped)"보다 앞 순번인 카드만 rotateY(-180deg)로 젖힙니다.
export default function CollectBook() {
  const { petId } = useParams()
  const navigate = useNavigate()
  const [petName, setPetName] = useState('')
  const [cards, setCards] = useState<Card[]>([])
  const [flipped, setFlipped] = useState(0) // 넘긴 페이지 수 = 현재 카드 인덱스
  const [touchX, setTouchX] = useState<number | null>(null)

  const load = async () => {
    const { data: pet } = await supabase.from('pets').select('name').eq('id', petId).single()
    setPetName(pet?.name ?? '')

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
    setFlipped((f) => Math.min(Math.max(f + delta, 0), Math.max(cards.length - 1, 0)))

  const removeCurrent = async () => {
    const cur = cards[flipped]
    if (!cur) return
    if (!confirm('이 포카를 콜렉트북에서 뺄까요? (일기는 그대로 남아요)')) return
    const { error } = await supabase.from('photocards').delete().eq('id', cur.id)
    if (error) return alert(error.message)
    setFlipped((f) => Math.max(f - 1, 0))
    load()
  }

  return (
    <div className="mx-auto flex min-h-screen max-w-md flex-col bg-white px-5 py-6">
      <button onClick={() => navigate(-1)} className="self-start text-sm text-stone-400">
        ← 돌아가기
      </button>
      <h1 className="mt-2 text-xl font-bold">{petName}의 콜렉트북</h1>

      {cards.length === 0 ? (
        <p className="mt-10 rounded-xl bg-stone-50 p-6 text-center text-sm text-stone-500">
          아직 꽂힌 포카가 없어요.
          <br />
          기록 탭에서 사진 있는 일기를 고르고
          <br />
          "이 사진 포카로 만들기"를 눌러보세요!
        </p>
      ) : (
        <div className="mt-6 flex flex-col items-center gap-5">
          <div className="flex items-center gap-2">
            {/* 링바인더 링 장식 */}
            <div className="flex h-[400px] flex-col justify-evenly">
              {Array.from({ length: 6 }).map((_, i) => (
                <span key={i} className="h-2 w-2 rounded-full border-2 border-stone-300" />
              ))}
            </div>

            {/* 책 영역: 스와이프로도 넘길 수 있음 */}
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
              {cards.map((card, i) => (
                <div
                  key={card.id}
                  className="absolute inset-0"
                  style={{
                    transformOrigin: 'left center',
                    transition: 'transform .6s cubic-bezier(.4,.1,.2,1)',
                    transformStyle: 'preserve-3d',
                    transform: i < flipped ? 'rotateY(-180deg)' : 'rotateY(0deg)',
                    // 안 넘긴 카드는 앞 순번이 위로, 넘긴 카드는 뒤 순번이 위로
                    zIndex: i < flipped ? i + 1 : cards.length * 2 - i,
                  }}
                >
                  {/* 앞면 = 포카 */}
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
                    <span className="absolute right-4 top-3 text-xs text-stone-300">{i + 1}</span>
                  </div>
                  {/* 뒷면 (넘어간 종이의 뒤) */}
                  <div
                    className="absolute inset-0 rounded-l-2xl rounded-r-md border border-stone-200 bg-stone-50"
                    style={{ backfaceVisibility: 'hidden', transform: 'rotateY(180deg)' }}
                  />
                </div>
              ))}
            </div>
          </div>

          <div className="flex items-center gap-6">
            <button onClick={() => flip(-1)} className="px-3 py-1 text-stone-400">
              ◀
            </button>
            <span className="min-w-12 text-center text-sm text-stone-500">
              {flipped + 1} / {cards.length}
            </span>
            <button onClick={() => flip(1)} className="px-3 py-1 text-stone-400">
              ▶
            </button>
          </div>

          <button onClick={removeCurrent} className="text-xs text-stone-400 underline">
            이 포카 빼기
          </button>
        </div>
      )}
    </div>
  )
}
