# Changelog

이 프로젝트(Hanja Study) 변경 내역.

형식: Keep a Changelog 스타일(간단 버전).

## [Unreleased]

### Added
- 하단 탭 (홈·급수 도전·진도). 학습·퀴즈·시험 중에는 숨김
- 보호자 화면 `/parents`: 학습 기록, 자주 틀리는 한자, 주간 리포트, 내보내기, 초기화
- **5급Ⅱ 100자** (총 1000자): 학습, 퀴즈, 급수 도전, 반대어·유의어·사자성어 포함
- `check:data`: 예시의 한글·한자 짝, 자동 문구, 호환용 한자 코드, 원본과 앱 데이터의 일치 검사

### Changed
- 홈: 시작 버튼을 하나로 줄이고 오늘 배울 한자를 미리 보여 줌. 급수를 고르면 바로 학습으로 가지 않고 미션이 바뀜
- 학습 카드: 한자를 공책 칸 안에 크게 표시, 뜻을 봐도 버튼 위치가 움직이지 않음
- 진도: 복습 시작을 맨 위로, 뱃지를 홈에서 옮겨 옴, 관리용 내용은 보호자 화면으로 분리
- 오늘 공부할 카드를 무작위가 아니라 날짜와 기록으로 정함 (홈에 보이는 한자와 실제 카드가 같음)
- 누르는 곳의 높이를 44px 이상으로, 밝은 화면의 버튼 색을 진하게 (대비 4.5 이상)
- 급수 순서: 쉬운 급수부터 8급 → 7급Ⅱ → 7급 → … → 4급Ⅱ → 4급
- 4급 예시 250개를 실제 한자어로 다시 씀
- 데이터를 다시 빌드해도 손본 예시와 헷갈리는 한자가 지워지지 않음
- **마스터 기준**: 복습일이 된 한자를 맞혔을 때만 단계가 오름 (같은 날 반복 정답으로 바로 마스터되지 않음)
- 복습일을 로컬 날짜 기준으로 계산 (공부 시각이 달라도 밀리지 않음)
- 복습/약점 모드: 카드마다 `기억나`/`헷갈려`로 채점
- 퀴즈 `이전`: 이미 답한 문제는 해설만 다시 보기
- 퀴즈/급수 도전: 틀리면 해설이 남고 `다음`을 눌러야 넘어감 (정답은 그대로 자동 진행)
- 퀴즈에서 고른 보기는 ✅ 대신 파란 테두리와 `선택`으로 표시
- 화면 색을 `globals.css` 토큰으로 통일 (다크모드 색을 한 곳에서 관리)
- Next.js 16.1.6 → 16.5.3 (`npm audit --omit=dev` 0건)
- 1000자 예시 전체를 AI로 교차 검수해 175개를 고침 (사람 검수 전)

### Fixed
- 급수 도전에서 카드로 배운 적 없는 한자와 사자성어 문제가 기록에 남지 않던 문제, 오전 9시 전 기록이 전날로 들어가던 문제
- 짝짓기를 한 문제 풀면 이어지는 짝짓기 문제가 저절로 정답 처리되던 문제
- 퀴즈 결과에 나온 XP가 실제로 쌓이지 않던 문제. 결과 화면에 레벨도 표시
- 유형 훈련만 해도 합격으로 처리되어 급수 뱃지와 보너스 XP를 받던 문제
- 홈·진도·리포트·설정이 저장된 기록이 있을 때 서버 화면과 어긋나던 문제 (hydration #418)
- 홈에 적힌 미션 구성이 실제 카드와 다르던 문제
- 한 번도 틀리지 않은 한자가 약점으로 나오던 문제
- 긴 화면을 내리면 위쪽 배경이 반복되던 문제
- 차트 맨 위 숫자가 잘리던 문제, 주간 리포트가 처음에 비어 보이던 문제
- 설치 안내 배너가 학습·퀴즈 버튼을 가릴 수 있던 문제
- 급수 도전에서 아직 배우지 않은 한자의 반대어·유의어·사자성어가 나오던 문제 (급수를 글자에서 계산)
- 반대어·유의어 문제의 보기에 다른 정답이 함께 나올 수 있던 문제
- 유의어로 잘못 들어간 `公-私` 등 시험 어휘 8개
- 8급~4급Ⅱ에서 단어와 한자가 맞지 않던 예시 (예: `방학(放假)`, `육월(六月)`, `등산(登山)`에 背)
- 占의 뜻에 음이 섞여 "점령할 점 점"으로 보이던 문제
- 없는 사자성어 2개 교체·삭제 (`水魚交歡`, `入山入水`)
- 金·車·不·樂이 다른 문자 코드로 저장돼 같은 한자로 인식되지 않던 문제
- 복습을 끝내도 복습 대기가 줄지 않던 문제
- 마스터한 한자가 30일 뒤에도 복습에 나오지 않던 문제
- 퀴즈에서 `이전`으로 다시 답하면 점수가 총 문항을 넘던 문제 (예: 13/10)
- 퀴즈를 이어하면 앞에서 맞힌 점수가 사라지고, 새 탭에서는 이어할 수 없던 문제
- 복습할 한자가 없을 때 "로딩중…"에서 멈추던 문제
- 다크모드에서 보기, 입력칸, 급수 버튼 등의 글자가 배경에 묻히던 문제
- 설정에서 고른 테마가 홈/진도/리포트에서 풀리던 문제
- 퀴즈 끝부분에서 틀린 문제가 재출제되지 않고 끝나던 경우

## [Week 8] — 2026-02-17

### Added — 급수 도전 (기출유형 학습)
- **시험 문제 자동 생성 엔진** (`lib/exam/generator.ts`): 7종 유형 지원
  - P0: 독음 / 훈음 / 한자 쓰기 / 부수·획수 (4종)
  - P1: 반대어·유의어 / 사자성어 / 짝짓기 (3종)
- **급수별 블루프린트**: 8급~4급Ⅱ 유형 비율·난이도·합격선(70%) 정의
- **시험 데이터 큐레이션** (`data/examLexicon.ts`): 반대어 50쌍 + 유의어 20쌍 + 사자성어 45개
- **급수 도전 페이지** (`/exam`): 급수·모드(빠른/실전/유형) 선택 + 하단 CTA
- **시험 풀이 화면** (`/exam/session`): 진행바 + 즉시 피드백 + SRS 연동
- **짝짓기 UI** (`MatchingQuestion`): tap-tap 방식 한자↔뜻 4쌍 매칭
- **시험 결과 화면** (`/exam/result`): 합격/불합격 + 유형별 차트 + 오답 노트
- **결과 공유**: Canvas API 이미지 생성 + Web Share API
- **XP·레벨 시스템**: 정답 ×2XP + 합격 보너스 30XP, Lv = XP÷100
- **급수 뱃지**: 합격 급수별 🏅 자동 부여
- **시험 이력** (`/exam/history`): 레벨·XP바·합격/불합격 기록 리스트
- **홈 화면 레벨·뱃지 표시**: ⭐ Lv.N + 🏅 N급수 pill
- **AppState v3 마이그레이션**: gamification + examHistory 필드 추가

### Changed
- 블루프린트 6급 이상: 7종 유형 혼합 (P0 4종 + P1 3종)
- 홈 페이지 헤더에 급수 도전 링크 추가

### Fixed
- lint: `require()` → ESM import (`examLexicon.json` → `.ts`)
- lint: 미사용 import 5개 제거 (Button, Link, Card, readFileSync 등)
- 짝짓기 UI: 양쪽 버튼 높이 통일 (`min-height: 4.5rem`)
- storage.fallback 테스트: AppState v3 기대값 업데이트

### Tests
- 유닛: 34건 (exam generator 11건 + XP/이력 4건)
- E2E: 21건 (exam 3건 추가)
- 총 55건 전부 통과

## [Week 7] — 2026-02-17

### Added
- **Daily Mission 2.0**: 복습(40%)+약점(30%)+신규 혼합 맞춤 미션 알고리즘 (`dailyMissionItems`)
- **학습 요약 통합 모듈** (`lib/learningSummary.ts`): due/weak/streak/periodSummary/gradeStats 중복 로직 통합
- **학습 통계 시각화**: MiniBarChart SVG 컴포넌트, 진도 페이지에 일별 문제 수 + 정답률 차트
- **결과 감정 UX**: 정답률 기반 4단계 피드백 (만점/80%+/50%+/기타) + 어제 대비 정답률 향상 표시
- **주간 리포트 카드** (`/progress/report`): Canvas API 이미지 생성 + Web Share API 공유 + PNG 다운로드
- **모바일 하단 고정 CTA**: 홈 페이지 엄지 영역에 미션 시작 버튼 고정
- **오답 이유 태깅**: 자동 분류 (음 혼동/뜻 혼동/형태 혼동) + 결과 화면 코칭 메시지
- **개인화 카피**: streak/마스터 기반 홈 인사, 학습 완료 메시지 다양화 (`homeGreeting`, `studyDoneMessage`)
- **번들 사이즈 예산 체크** (`scripts/check-bundle.mjs`): JS/chunk/빌드 디렉토리 예산 검증
- **E2E 확장**: 온보딩/설정/주간 리포트 5건 추가 → 총 18 E2E
- **유닛 테스트**: learningSummary 7건 추가 → 총 19 유닛
- 진도 페이지에 '📊 주간 리포트' 링크

### Changed
- README 정합화: "8급~5급" → "8급~4급Ⅱ" (900자)
- 진도 페이지: 개발자용 텍스트를 아동 친화적 문구로 변경
- QuizResultPayload에 `wrongDetails` 필드 추가 (오답 이유 + 선택 기록)
- QuizClient answers에 `chosenId` 필드 추가

## [Week 6] — 2026-02-17

### Added
- **Vercel 프로덕션 배포**: https://hanja-study.vercel.app/ 라이브
- **빌드 타임 SW 생성** (`scripts/build-sw.mjs`): Vercel 서버리스 환경에서 esbuild 런타임 실행 불가 → 빌드 시 `public/sw.js` 생성
- `vercel.json` 설정 (framework/buildCommand/installCommand)
- `metadataBase` 설정 → OG 태그 정상 동작 확인

### Fixed
- Service Worker 500 에러: Vercel 서버리스에 git CLI 없음 → VERCEL_GIT_COMMIT_SHA + 빌드 타임 생성으로 해결
- `/quiz/page.tsx` searchParams Promise: Next.js 16 async API 대응
- `@serwist/turbopack` dev 서버 에러: `string[]` → `string` 래퍼

## [Week 5] — 2026-02-15

### Added
- **PWA Service Worker + 오프라인 캐시**: `@serwist/turbopack` 기반, 프리캐시+런타임캐시+`/~offline` 폴백
- **Playwright E2E Top5**: 13 테스트 (홈→학습→퀴즈→결과→진도 + 가드 + a11y)
- **predeploy 파이프라인**: lint → test → check:top5 → check:data → build-sw → build
- **스와이프 제스처**: `useSwipe` 훅, 학습 카드 좌우 넘기기
- **다크모드**: `useTheme` 훅 + ThemeScript FOUC 방지 + 설정 토글 (system/light/dark)
- **OG 이미지 자동 생성**: next/og 1200×630
- **접근성 점검**: axe-core WCAG 2.0 AA, 심각 위반 0건
- **학습 세션 만료 정책**: 4시간 TTL
- **효과음 + 햅틱 피드백**: Web Audio API + Vibration API, 음소거 토글
- **confusables 3차 품질 개선**: 동음 기반 +65개, 미보유 81→55

## [Week 4] — 2026-02-14

### Added
- 퀴즈 결과 localStorage fallback + TTL(24h)
- 설정: 학습 기록 초기화 2단 안전장치 (동의 체크 + `RESET` 입력)
- 설정: 저장 상태 요약 (학습 기록 수/최근 학습일/퀴즈 결과 캐시)
- /progress 레거시 안내 전환 UX (백업 CTA, 다시 보지 않기)
- /quiz/result 하단 고정 Primary CTA
- 공통 StateCard 컴포넌트
- 퀴즈 힌트 버튼 상태 명확화
- QE: 실기기 QA 게이트 v1 + D+1~D+10 실행표
- QE: storage fallback 안전성 테스트
- QE: iOS Safari known issues 문서
- QE: RC 운영 템플릿

## [Week 3] — 2026-02-12

### Added
- 급수 확장: 4급 + 4급Ⅱ (총 900자)
- 퀴즈 "틀린 것만 다시" 미니 복습

## [Week 2] — 2026-02-10

### Added
- confusables 자동 보강 (급수 내 동음/부수/획수 휴리스틱)
- PWA manifest/아이콘 기반
- 오프라인 상태 안내 배너
- /quiz/result 결과 요약 화면 개선
- /quiz/result 직접 진입 가드 UI

## [Week 1] — 2026-02-08

### Added
- 프로젝트 초기 구조 (Next.js App Router + React 19)
- 학습 카드 (한자/뜻/음/예시)
- 퀴즈 (4지선다 + 함정문제 confusables)
- SRS 간격반복 알고리즘
- 진도/스트릭/XP/레벨 시스템
- 온보딩 (닉네임/목표/시작 급수)
- localStorage 기반 상태 관리
- override 스키마 표준화 + check:data 검증
- 데이터 manifest + checksum 검증
