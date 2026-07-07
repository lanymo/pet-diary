# 반려동물 관찰일지 (가칭)

반려동물의 오늘 상태를 게임 상태이상처럼 기록하는 한 줄 관찰일지.
React + Vite + TypeScript + Tailwind + Supabase.

## 1. Supabase 셋업 (최초 1회)

1. https://supabase.com 가입 → **New Project** (Region: Northeast Asia (Seoul))
2. 좌측 **SQL Editor** → `supabase_schema_v1.sql` 전체 붙여넣기 → **Run**
3. **Authentication > Providers**에서 Google 활성화
   - Google Cloud Console에서 OAuth 클라이언트 생성 후 ID/Secret 입력
   - Kakao도 쓰려면 Kakao Developers에서 앱 생성 후 동일하게 등록
4. **Settings > API**에서 `Project URL`과 `anon public` 키 복사

## 2. 로컬 실행

```bash
cp .env.example .env   # 복사 후 4번에서 복사한 값 채우기
npm install
npm run dev            # http://localhost:5173
```

## 3. 구조

```
src/
  lib/        supabase 클라이언트, 상태이상 상수, DB 타입
  contexts/   AuthContext (세션 전역 관리)
  components/ ProtectedRoute (로그인 가드), Layout (하단 탭)
  pages/      Login, Home, DiaryNew, Records(2주차), Friends, CollectBook(4주차)
```

## 4. 로드맵

- 1주차: 로그인 + 펫 등록 + 일기 CRUD ← **이 뼈대가 여기까지 커버**
- 2주차: 사진 업로드 다듬기 + 월간 캘린더(Records) + 상태 파생 로직
- 3주차: 친구 펫 구경 화면 + PWA(manifest, 서비스 워커) + 배포
- 4주차: 콜렉트북 (페이지 플립, 포카 승격, 캡션)
