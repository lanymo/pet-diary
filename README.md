# 🐾 펫켓몬 — 반려동물 관찰일지

> 반려동물의 상태를 게임 상태이상처럼 기록하는 한 줄 관찰일지.
> "콩이는 상태이상 [뾰로통]에 걸렸다!"

**👉 [배포링크](https://pet-diary-beige.vercel.app/)** · 모바일 홈 화면 지원


<p align="center"><img src="docs/home.png" width="240">
<img src="docs/calendar.png" width="240"> 
<img src="docs/collectbook.png" width="240">
<img src="docs/collectbook2.png" width="240"></p>

## 소개

산책 코스가 마음에 안 든다고 입을 꽉 다문 강아지를 보다가 `상태 이상: 분노`라는 키워드가 떠올라 시작한 프로젝트입니다. 감정을 직접 쓰는 일기 대신, 반려동물의 오늘을 **상태이상 6종(신남 · 뻗음 · 뾰로통 · 혼란 · 식탐 · 평온) + 한 줄 + 사진**으로 남깁니다. 하루 1건 제한으로 달력이 채워지는 재미를 주고, 친구 코드로 서로의 반려동물을 구경할 수 있습니다.

## 주요 기능

- **관찰일지** — 상태이상 선택 + 한 줄(100자) + 사진, 펫당 하루 1건(DB unique 제약), 수정/삭제
- **게임 로그 연출** — 저장 시 RPG 대화창에 타자기 효과로 결과 출력, 받침에 따른 조사(은/는) 자동 처리
- **월간 캘린더** — 날짜마다 그날의 상태이상 색으로 채워지는 기록 뷰
- **친구** — 8자리 친구 코드로 즉시 연결, 친구의 펫과 최근 일기를 읽기 전용으로 구경
- **콜렉트북** — 일기 사진을 포토카드로 승격해 책처럼 넘겨보는 수집 페이지(CSS 3D flip + 스와이프), 표지는 이모지/누끼 PNG 스티커를 드래그 배치해 꾸미기(JSONB 저장)
- **PWA** — manifest + 아이콘 구성으로 홈 화면 추가 시 standalone 앱처럼 실행

## 기술 스택

| 영역 | 선택 |
|---|---|
| Frontend | React + Vite + TypeScript, Tailwind CSS, React Router |
| Backend | Supabase (Postgres · Auth · Storage · PostgREST) |
| Auth | Kakao OAuth (Supabase Auth 연동) |
| Deploy | Vercel (GitHub 연동 자동 배포) |

## 아키텍처

전통적인 Controller–Service 레이어 없이, 프론트엔드가 Supabase의 자동 생성 REST API(PostgREST)를 통해 Postgres에 직접 질의합니다. 이 구조가 안전한 이유는 **권한 검사를 애플리케이션 코드가 아니라 DB의 RLS(Row Level Security) 정책이 수행**하기 때문입니다. 모든 요청에 실리는 JWT의 사용자 id(`auth.uid()`)를 기준으로 행 단위 접근을 검사하므로, 클라이언트에 노출되는 anon key만으로는 정책 밖의 데이터에 접근할 수 없습니다.

설계에서 신경 쓴 결정들:

- **파생 상태** — 펫의 "현재 상태"를 저장하지 않고 최신 일기에서 뷰로 파생합니다. 상태 동기화를 고려 없이 수정이 가능합니다.
- **제약은 DB에** — "하루 1건"은 `UNIQUE(pet_id, entry_date)`, 포카 중복은 `UNIQUE(entry_id)`로 강제하였습니다.
- **친구 기능 = 백엔드 코드 0줄** — "친구면 읽기 허용"을 RLS 정책으로 선언해 두어, 친구 펫 구경 화면은 프론트에서 조회만 하면 동작합니다. 친구 추가는 `security definer` DB 함수(RPC)로만 가능하게 막아 검증 로직을 신뢰 경계 안쪽에 두었습니다.
- **가입 훅은 트리거로** — 가입 경로(카카오/대시보드/이후 추가될 방식)와 무관하게 `auth.users` insert 트리거가 프로필과 친구 코드를 생성합니다.

## 로컬 실행

```bash
cp .env.example .env   # Supabase URL/anon key 입력
npm install
npm run dev            # http://localhost:5173
```

Supabase 셋업(스키마 SQL, Kakao OAuth 설정)은 [`supabase_schema_v1.sql`](./supabase_schema_v1.sql)과 저장소 내 주석을 참고하세요.

## 트러블슈팅 기록

- Kakao OAuth 에러 체인 정복기: **[velog](https://velog.io/@hyolagi/%EC%9A%B0%EB%8B%B9%ED%83%95%ED%83%95-supabase-%EC%82%AC%EC%9A%A9%EA%B8%B0)**
- UTC `current_date` 때문에 오전 9시 전 일기가 어제로 저장되던 버그 → 클라이언트 로컬 날짜 명시로 해결

## 추가 구현 계획 

- [ ] 관찰 도감(상태이상 수집 현황) + 연속 기록 스트릭
- [ ] 포토카드 프레임 선택 / 이미지로 저장·공유(Canvas 합성)
- [ ] 하루 여러 건 기록(제약 완화 + 캘린더 재설계)