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
3. 링크와 제목을 넣고 **영상 게시**를 누르면 Slop 글 주소를 바로 복사하거나 공유할 수 있어요. 운영자가 MP4를 등록한 영상은 글과 피드에서 바로 재생돼요. 나머지 Flow 링크는 새 탭에서 열려요. 외부 재생을 허용한 YouTube 영상도 글에서 볼 수 있어요. 일부 공개 주소도 게시하면 누구나 볼 수 있어요.

지원 기기에서 Slop 웹앱을 설치하면 기기의 공유 메뉴로도 링크를 보낼 수 있어요. 게시 전에는 작성자가 내용을 확인해요. 링크 등록 시 생성 API를 호출하거나 원본을 자동 수집하지 않아요. 데모 글은 같은 브라우저에서만 열려요.

### 운영자가 Flow 영상 직접 재생을 추가할 때

공개 배포할 수 있는 영상만 Flow 프로젝트에서 MP4로 내보내세요. 공유 주소 `https://flow.google.com/shared/video/<UUID>`의 UUID를 소문자 파일명으로 사용해 세로형은 `media/flow/portrait/<UUID>.mp4`, 가로형은 `media/flow/landscape/<UUID>.mp4`에 넣고 한 번 배포하면 돼요. 영상 글을 다시 쓸 필요는 없어요. 첫 번째 스크린샷을 재생 전 표지로 쓰고, 재생할 때 사이트에서 MP4를 전송해요.

Flow 원본이나 글을 삭제해도 MP4 사본은 별도로 남아요. 사이트에서 사본을 내리려면 해당 파일을 제거하고 다시 배포하세요. 이전 Git 이력에는 파일이 남을 수 있어요. 영상도 [GitHub Pages 용량과 전송량 한도](https://docs.github.com/en/pages/getting-started-with-github-pages/github-pages-limits)에 포함돼요.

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
