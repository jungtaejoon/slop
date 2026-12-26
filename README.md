# Slop

AI가 만든 글·이미지·실행물·코드·링크를 게시판별로 올리고, **▲보석 / ▼슬롭**으로 판정하고, 스레드 토론으로 가치 있는 것을 가려내는 커뮤니티 사이트예요.

- 레딧처럼 누구나 만드는 커뮤니티, 팔로우, 홈(팔로우한 커뮤니티) / 인기(전체) 피드, 커뮤니티별 운영자와 규칙
- 기본 커뮤니티 10개, 5가지 형식(글, 링크, 이미지, 실행물(HTML), 코드), 만든 도구·프롬프트 기록
- 인기 / 최신 / 최고(기간) / 논쟁 중 / 판정 대기 정렬, 보석함, 저장함, 검색·도구·태그 필터
- 스레드 댓글(가치 발견·개선 제안·질문 등 종류), 댓글 판정, 낮은 점수 자동 접기, 실시간 갱신
- 수정판(버전 기록·변경점 비교), 반영한 제안 표시, 리믹스
- 프로필과 판정 점수, 알림(답글·의견·제안 반영·보석 달성)
- 신고, 운영 화면(숨기기·삭제·고정·댓글 잠금·게시판 이동·작성 제한·운영 기록)
- Claude 토론 요약과 글 분류 추천(선택)

## 두 가지 모드

| 모드 | 언제 | 데이터 |
|---|---|---|
| **데모** | `.env`에 Supabase 값이 없을 때 | 이 브라우저의 localStorage. 서버 없이 바로 돌아가요. 데모 계정은 관리자예요. |
| **실서비스** | `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`가 있을 때 | Supabase(Postgres + 로그인 + 이미지 저장). 누구나 가입해서 참여해요. |

두 모드 모두 `examples/`에 있는 예시 글 10개(게시판마다 1개)로 시작해요.

## 로컬에서 실행

```bash
npm install
npm run dev
```

http://localhost:5173 을 열면 데모 모드로 떠요.

## Google Flow 영상 공유

1. 로그인하고 영상 게시판에서 **Flow 영상 공유하기**(`#/submit/video`)를 열어요.
2. **Flow 열기**로 만든 영상에서 **더보기 → 공유 → 링크 복사**를 선택해요. 입력 소재까지 공개하지 않으려면 ‘입력 포함’을 꺼 두세요. [Google Flow 공유 안내](https://support.google.com/flow/answer/16935308?hl=ko)
3. 영상 공유 링크를 붙여 넣고 **영상 게시**를 누르세요. slop.ai.kr에서는 제목과 표지 이미지가 모두 선택 사항이에요. 제목을 비우면 ‘Google Flow 영상’이 됩니다. 글 주소를 바로 복사하거나 공유할 수 있어요. 공개 영상은 재생 버튼을 누르면 Slop 안에서 열려요.

지원 기기에서 Slop 웹앱을 설치하면 기기의 공유 메뉴로도 링크를 보낼 수 있어요. 게시 전에는 작성자가 내용을 확인해요. 링크 등록 시 생성 API를 호출하거나 원본을 자동 수집하지 않아요. 데모 글은 같은 브라우저에서만 열려요.

### Flow 링크 자동 재생 연결

지원하는 주소는 `https://flow.google.com/shared/video/<UUID>` 형식의 공개 영상이에요. 프로젝트 편집 주소, 비공개 영상, 사진은 지원하지 않아요. 게시물마다 MP4를 등록하거나 사이트를 재배포할 필요가 없어요.

시청자가 재생을 누르면 `services/slop-flow-player`가 익명으로 읽을 수 있는 현재 게시물과 영상 ID를 대조해요. 로그인 없이 공개 Flow 플레이어가 제공하는 재생 주소를 확인한 다음 브라우저를 Google 동영상 서버로 연결해요. 영상 파일을 Slop에 복제하지 않아요. 같은 함수 인스턴스에서 재생 주소를 최대 5분간 재사용하며 만료 직전에는 새로 확인해요. 공유 해제, 공개 페이지 변경 또는 무료 한도 소진 시 재생에 실패할 수 있어요. 이때 재시도와 원본 확인 버튼이 표시돼요. 이전에 `media/flow`에 따로 배포한 영상은 예비 파일이 남아 있어요.

전용 함수는 사이트와 별도로 배포해요. 함수 코드가 바뀔 때만 해당 디렉터리에서 `npm ci`를 실행하고, Vercel 프로젝트 `slop-flow-player`에 Node.js 24로 배포하세요. 런타임 변수 `SUPABASE_URL`, `SUPABASE_ANON_KEY`는 사이트와 같은 공개 URL과 익명 키를 사용해요. 관리 키는 사용하지 않아요. slop.ai.kr 이외 환경은 같은 데이터베이스를 조회하는 함수 URL을 `VITE_FLOW_PLAYER_API`로 지정하세요. 데모에서는 외부 재생 함수를 호출하지 않아요.

`npm run check:video`는 영상 주소 판별, 로그인 후 복귀용 링크 보관과 웹앱 공유 요청 처리를 확인해요. 서비스 워커는 `npm run build` 후 `npm run preview`로 확인할 수 있어요.

## 실서비스 배포

### 1. Supabase 프로젝트

1. https://supabase.com 에서 새 프로젝트를 만들어요.
2. **SQL Editor**에서 `supabase/migrations/` 안의 파일을 이름 순서대로 하나씩 붙여 넣고 실행해요(`…_init.sql` → `…_communities.sql`).
3. 같은 곳에서 `supabase/seed.sql`을 실행하면 예시 글 10개가 들어가요(다시 실행해도 예시만 교체돼요).
4. **Authentication → URL Configuration**에서 Site URL을 배포할 주소로, Redirect URLs에도 같은 주소를 넣어요. 로컬 테스트용으로 `http://localhost:5173`도 추가해요.
5. 이메일 로그인은 기본으로 켜져 있어요. GitHub/Google 로그인을 쓰려면 **Authentication → Providers**에서 켜고 각 서비스의 OAuth 앱 키를 넣어요.
6. **Project Settings → API**에서 Project URL과 `anon` 키를 복사해 둬요.

Supabase CLI를 쓴다면 `supabase link` 후 `supabase db push`, `psql`로 `seed.sql`을 실행해도 돼요.

### 2. 첫 관리자 지정

사이트에 한 번 로그인한 뒤, SQL Editor에서:

```sql
update profiles set role = 'admin' where username = '내아이디';
```

관리자는 다른 사람을 운영자로 지정할 수 있어요(`role = 'mod'`).

### 3. Claude 기능 (선택)

토론 요약과 분류 추천은 Supabase Edge Function `ai`가 Claude API를 불러요. 키는 서버에만 있고 브라우저로 나가지 않아요.

```bash
supabase functions deploy ai
supabase secrets set ANTHROPIC_API_KEY=sk-ant-...
```

설정하지 않으면 버튼을 눌렀을 때 "아직 Claude 연결이 설정되지 않았어요"라고 나와요. 기본 모델은 `claude-opus-5-5`(effort `low`)이고 `supabase/functions/ai/index.ts`의 `MODEL`에서 바꿀 수 있어요. 로그인한 사용자만, 10분에 20번까지 부를 수 있어요.

### 4. 프론트엔드 배포

빌드 결과(`dist/`)는 정적 파일이라 어디든 올릴 수 있어요. 해시 라우팅(`#/p/...`)이라 서버 리라이트 설정이 필요 없어요.

- **Vercel / Netlify / Cloudflare Pages**: 저장소를 연결하고 Build command `npm run build`, Output `dist`, 환경 변수 `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`를 넣어요.
- **GitHub Pages**: `.github/workflows/pages.yml`이 들어 있어요. 저장소 Settings → Pages에서 Source를 "GitHub Actions"로 바꾸고, Settings → Secrets and variables → Actions의 **Variables**에 두 값을 넣으면 `main`에 푸시할 때마다 배포돼요. 값을 비워 두면 데모 모드로 배포돼요.

`anon` 키는 공개용이에요. 모든 권한은 데이터베이스의 행 수준 보안(RLS)이 막아요.

## 보안 설계

- 모든 테이블에 RLS가 켜져 있어요. 글 작성·수정판은 `create_post` / `save_post_version` 함수로만 할 수 있고, 함수가 작성자·작성 제한을 직접 확인해요.
- 판정 수, 댓글 수, 숨김·고정·잠금, 역할·작성 제한은 일반 사용자가 바꿀 수 없어요(트리거가 되돌려요). 누가 어떻게 판정했는지는 본인만 봐요.
- 신고와 운영 기록은 운영자만 읽어요. 숨긴 글·댓글은 작성자와 운영자에게만 보여요.
- 실행물(HTML)은 `sandbox="allow-scripts"` iframe에서 돌아가서 사이트의 로그인 정보나 저장소에 접근할 수 없어요.
- 이미지는 본인 폴더(`post-images/<user id>/`)에만 올릴 수 있고, 10MB·PNG/JPEG/GIF/WEBP로 제한돼요.

`npm run check:sql`은 메모리 안 Postgres(PGlite)에서 마이그레이션과 시드를 돌리고, 여러 사용자 역할로 이 규칙들을 확인해요.

## 예시 글 고치기

`examples/posts.mjs`(글 목록)와 `examples/*.html`, `*.py`(실행물·코드)를 고친 뒤:

```bash
npm run examples   # src/examples.generated.json, supabase/seed.sql, public/examples/*.svg 다시 만들기
```

## 구조

```
index.html, src/main.js     라우터, 헤더, 공통 동작
src/core.js                 상태, 분류, 판정·저장·신고·공유
src/views/                  feed, post(본문·댓글), compose, pages(로그인·설정·프로필·알림), mod
src/api/supabase.js|demo.js 같은 인터페이스의 두 백엔드
supabase/migrations/        스키마, RLS, 함수, 트리거
supabase/functions/ai/      Claude 요약·분류 Edge Function
scripts/                    예시 빌드, SQL 검사
legacy/                     이전 claude.ai 아티팩트 버전 (참고용)
```

## License

Copyright (C) 2026 정태준 (Jung Taejoon)

Slop is free software under the [GNU Affero General Public License v3.0 or later](LICENSE).
If you run a modified version of Slop as a public service, you must publish your modified source code under the same license.
