import { useNavigate } from 'react-router-dom'

// TODO(4주차): 콜렉트북
// - photocards를 position 순으로 불러와 페이지 플립 UI로 표시
// - 플립 구현: CSS 3D transform 직접 구현 또는 react-pageflip 라이브러리
// - 일기 상세에서 "포카로 만들기" → photocards insert (entry_id, pet_id, position)
export default function CollectBook() {
  const navigate = useNavigate()
  return (
    <div className="mx-auto max-w-md bg-white px-5 py-6">
      <button onClick={() => navigate(-1)} className="mb-4 text-sm text-stone-400">
        ← 돌아가기
      </button>
      <h1 className="text-xl font-bold">콜렉트북</h1>
      <p className="mt-6 rounded-xl bg-stone-50 p-6 text-center text-sm text-stone-500">
        책처럼 넘기는 포카북이 들어올 자리예요 (4주차 목표)
      </p>
    </div>
  )
}
