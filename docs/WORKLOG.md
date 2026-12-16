# WORKLOG (`wow-augment-chess`)

## 2026-12-16 — 아제로스 갬빗(WoW 증강 체스) MVP 구축 및 배포 준비

### 결론
- **컨셉 및 스택 확정**: React + TypeScript + Vite 기반 PvE 로그라이크 증강 체스 웹 앱 생성.
- **게임 콘텐츠 구현**:
  - 진영 2종: 얼라이언스(`빛의 축복` 패시브 보호막), 호드(`피의 욕망` 액티브 추가 이동)
  - 4단계 레이드 보스: 라그나로스(용암 분출) → 일리단(2칸 돌진·보호막) → 리치 왕(구울 소환) → 데스윙(대격변)
  - WoW 등급별(고급·희귀·영웅·전설) 증강 19종 및 리롤 드래프트 구현
- **아키텍처**: 순수 함수형 헤드리스 엔진(`src/game/`) + 2-ply 보스 AI + 단방향 React UI(`src/components/`).
- **검증 및 배포 준비**: Vitest 단위 테스트 7건 통과, 프로덕션 빌드 확인, GitHub Pages 배포 워크플로우(`.github/workflows/deploy.yml`) 및 `base: '/wow-augment-chess/'` 설정 완료.

### 주요 파일
- `src/game/types.ts`, `src/game/data.ts`, `src/game/engine.ts`, `src/game/ai.ts`, `src/game/engine.test.ts`
- `src/App.tsx`, `src/styles.css`, `src/components/*`
- `vite.config.ts`, `.github/workflows/deploy.yml`, `.gitignore`

### 다음 할 일
- Phase 1 단기 로드맵([docs/ROADMAP.md](./ROADMAP.md)) 우선 구현 (Web Audio 효과음, 모바일 액티브 스킬 고정 바, 보스 이동 궤적 강조).
- 플레이 테스트 기반 밸런스 조정 및 추가 보스·시너지 확장.

---

## 2026-12-16 (2차) — GitHub Pages 배포, 모바일 UX 전면 개선 및 자동 저장 구현

### 결론
- **웹 배포 완료**: [`redsunset/wow-augment-chess`](https://github.com/redsunset/wow-augment-chess) 저장소 생성 및 GitHub Pages 라이브 배포(`https://redsunset.github.io/wow-augment-chess/`), `redsunset.github.io` 허브 연결 및 양쪽 `README.md` 작성.
- **모바일 UX & 템포 개선**:
  - 보스 AI 응수 딜레이를 `450ms → 1050ms`로 조정해 전투 흐름 가독성 향상.
  - 모바일(`≤ 780px`)에서 증강 카드 3장과 리롤 버튼이 한 화면에 모두 들어오도록 가로형 컴팩트 카드로 개편.
  - 보스전 시작 전 **보스 조우 브리핑 모달(`BossIntroModal`)** 및 상단 **`보스 정보`** 빠른 확인 버튼 추가.
  - 터치 기기 기물 탭 인스펙터 연동, `touch-action: manipulation` 적용.
- **새로고침 복구**: 버전 관리되는 `localStorage` 자동 저장·복원(`src/game/storage.ts`) 구현.
- **로드맵 수립**: 단기/중기/장기 업데이트 계획을 [docs/ROADMAP.md](./ROADMAP.md)에 정리.

### 주요 변경 파일
- `src/components/BossIntroModal.tsx`, `src/components/AugmentModal.tsx`, `src/components/ChessBoard.tsx`
- `src/game/storage.ts`, `src/App.tsx`, `src/styles.css`, `index.html`
- `README.md`, `docs/ROADMAP.md`, `docs/WORKLOG.md`

---

## 2026-12-16 (3차) — Phase 1 손맛 · 모바일 액티브 스킬 바 구현

### 결론
- **Web Audio 합성 효과음 & 음소거 토글**: 외부 음원 없이 8종 효과음 합성(`src/game/sound.ts`) 및 상단 음소거 토글 반영.
- **모바일 액티브 스킬 고정 바**: `≤ 1180px` 화면에서 호드 `피의 욕망`과 `시간 왜곡` 액티브 스킬을 체스판 바로 아래 스티키 원탭 바(`.mobile-skill-bar`)로 배치하고 우측 패널 중복 버튼 숨김 처리.
- **검증**: `npm test`(7/7) 및 `npm run build` 통과.

### 주요 변경 파일
- `src/App.tsx`, `src/styles.css`, `src/game/sound.ts`
- `docs/ROADMAP.md`, `docs/WORKLOG.md`

### 다음 할 일
- [docs/ROADMAP.md](./ROADMAP.md) 다음 미완료 항목(보스 이동 궤적 강조 → 직업 시너지 → 보스/난이도 확장) 순차 구현.

---

## 2026-12-16 (4차) — 보스 이동 궤적 강조 (Phase 1 완료)

### 결론
- **보스 이동 궤적 강조**: 보스 직전 이동(`lastMove.side === 'boss'`)의 출발 칸(`.sq-boss-move-from`)·도착 칸(`.sq-boss-move-to`)을 각 보스 테마 색상으로 구분 강조하고, 출발→도착을 잇는 반투명 SVG 화살표 궤적(`.boss-move-trail-svg`)과 착지 하이라이트 애니메이션을 추가해 응수 시인성 개선.
- **Phase 1 완료**: 단기 UX 로드맵 3종(Web Audio 효과음, 모바일 액티브 스킬 고정 바, 보스 이동 궤적 강조) 모두 구현 완료.
- **검증**: `npm test`(7/7) 및 `npm run build` 통과.

### 주요 변경 파일
- `src/components/ChessBoard.tsx`, `src/styles.css`
- `docs/ROADMAP.md`, `docs/WORKLOG.md`

### 다음 할 일
- Phase 2 로드맵([docs/ROADMAP.md](./ROADMAP.md)) 진입: **직업 시너지 (세트 효과)** → **보스 & 난이도 확장** → **증강 플러그인 아키텍처 리팩토링**.

---

## 2026-12-16 (5차) — 직업 시너지 (세트 효과) 구현

### 결론
- **직업 시너지 5종 (2세트 효과)**: 동일 직업군 증강 2개 이상 보유 시 자동 발동하는 세트 효과(`마법사: 비전 공명`, `전사: 전투의 외침`, `성기사: 성스러운 빛`, `도적: 그림자 연격`, `전설 유물: 티탄의 권능`)를 엔진(`engine.ts`)과 데이터(`data.ts`)에 구현.
- **드래프트 & 사이드 패널 UI**: `AugmentModal` 카드에 시너지 진행도 및 2세트 완성 예고 배지를 추가하고, 우측 `보유 증강` 패널 상단에 활성/진행 중 시너지 요약 영역을 배치.
- **검증**: 시너지 단위 테스트 5건 추가 후 `npm test`(12/12) 및 `npm run build` 통과.

### 주요 변경 파일
- `src/game/types.ts`, `src/game/data.ts`, `src/game/engine.ts`, `src/game/engine.test.ts`
- `src/components/AugmentModal.tsx`, `src/App.tsx`, `src/styles.css`
- `docs/ROADMAP.md`, `docs/WORKLOG.md`

### 다음 할 일
- Phase 2 다음 항목([docs/ROADMAP.md](./ROADMAP.md)): **5단계 히든 보스 추가** → **신화+(Mythic+) 난이도 확장** → **증강 플러그인 아키텍처 리팩토링**.

---

## 2026-12-16 (6차) — 5단계 히든 보스(요그사론) 추가

### 결론
- **5단계 히든 보스 `요그사론` (울두아르) 구현**: 4단계 데스윙 격파 시 해금되는 공허 테마(`#b85dff`) 히든 스테이지 및 진 엔딩 연출 추가.
- **고유 보스 기믹 (`광기의 속삭임`)**: 상시 2칸 돌진 + 공허 보호막 보유, 매 2턴마다 보라색 공허 균열(`madness`) 2곳 예고 및 우선 아군 비-킹 기물 1기를 1턴간 광기(빙결) 상태로 봉쇄.
- **UI & 연출**: 레이드 진행도 목록에서 4단계 클리어 전까지 `??? (히든 보스)`로 마스킹, 데스윙 격파 시 히든 보스 해금 모달, 요그사론 격파 시 활성 시너지·증강이 포함된 진 엔딩(`TRUE ENDING`) 모달 구현.
- **검증**: 히든 보스 해금·기믹 단위 테스트 2건 추가 후 `npm test`(14/14) 및 `npm run build` 통과.

### 주요 변경 파일
- `src/game/types.ts`, `src/game/data.ts`, `src/game/engine.ts`, `src/game/engine.test.ts`
- `src/components/ChessBoard.tsx`, `src/components/BossIntroModal.tsx`, `src/components/AugmentModal.tsx`, `src/App.tsx`, `src/styles.css`
- `docs/ROADMAP.md`, `docs/WORKLOG.md`

### 다음 할 일
- Phase 2 다음 항목([docs/ROADMAP.md](./ROADMAP.md)): **신화+(Mythic+) 난이도 확장** → **증강 플러그인 아키텍처 리팩토링**.

---

## 2026-12-17 (7차) — 신화+(Mythic+) 난이도 & 어픽스 시스템 구현

### 결론
- **신화+ 3단계 쐐기돌 & 어픽스 3종 구현**: 4단계(데스윙) 이상 클리어 시 해금되어 `localStorage`(`wow-augment-chess-meta-v1`)에 영속 저장되며, 신화+ 클리어 시 다음 단계(+1 → +2 → +3)가 순차 해금.
  - **신화 +1 (`폭군`)**: 보스 킹 + 미보호 보스 주요 기물 2기에 시작 보호막 부여
  - **신화 +2 (`폭군·화산`)**: 매 2턴 아군 기물 발밑 1곳에 화산(용암) 예고 추가
  - **신화 +3 (`폭군·화산·경화`)**: 매 3턴 보스 진영에 강화 폰 1기 증원 추가
- **보상 & 밸런스**: 신화+ 도전 시 드래프트 리롤 +1회(총 2회) 및 영웅/전설 증강 출현 가중치 상승.
- **UI 연동**: 진영 선택 화면(`FactionSelect`)에 난이도/어픽스 선택 패널 추가, 전투 상단 `신화 +N` 배지 및 보스 카드 활성 어픽스 목록 표시.
- **검증**: 신화+ 어픽스 단위 테스트 추가 후 `npm test`(15/15) 및 `npm run build` 통과.

### 주요 변경 파일
- `src/game/types.ts`, `src/game/data.ts`, `src/game/engine.ts`, `src/game/storage.ts`, `src/game/engine.test.ts`
- `src/components/FactionSelect.tsx`, `src/App.tsx`, `src/styles.css`
- `docs/ROADMAP.md`, `docs/WORKLOG.md`

### 다음 할 일
- Phase 2 다음 항목([docs/ROADMAP.md](./ROADMAP.md)): **증강 플러그인 아키텍처 리팩토링 (코어 전환)** → **증강 플러그인 확장 검증 & 학습 기록**.

---

## 2026-12-17 (8차) — 증강 플러그인 아키텍처 리팩토링 (코어 훅 레지스트리 전환)

### 결론
- **훅 레지스트리 도입 (`src/game/augmentRegistry.ts`)**: `engine.ts` 전반에 흩어져 있던 19종 증강 `if (hasAugment(...))` 분기를 7개 라이프사이클 훅(`onBattleStart`, `getExtraMoves`, `getPromotionRow`, `onMove`, `onCapture`, `onPieceDestroyed`, `onTurnStart`) 기반 `Record<AugmentId, AugmentPlugin>` 레지스트리로 완전 분리.
- **엔진 슬림화 (`src/game/engine.ts`)**: `getOwnedAugmentPlugins(state)` 순회 디스패치로 전환해 `engine.ts`에서 증강 조건 분기 ~140줄 제거, 새 증강 추가 시 엔진 코어 수정 없이 레지스트리 등록만으로 확장 가능.
- **회귀 테스트 강화 (`src/game/engine.test.ts`)**: 레지스트리 전수 등록 검증 및 각 라이프사이클 훅 단위 테스트 3건 추가 후 `npm test`(18/18) 및 `npm run build` 통과.

### 주요 변경 파일
- `src/game/augmentRegistry.ts` (신규)
- `src/game/engine.ts`, `src/game/engine.test.ts`
- `docs/ROADMAP.md`, `docs/WORKLOG.md`

### 다음 할 일
- Phase 2 마지막 항목([docs/ROADMAP.md](./ROADMAP.md)): **증강 플러그인 확장 검증 & 학습 기록** (새 훅 구조 기반 신규 증강 추가·검증 및 `dev-study-log` 기술 문서 정리).

---

## 2026-12-17 (9차) — 증강 플러그인 확장 검증 & 학습 기록 (Phase 2 완료)

### 결론
- **엔진 무수정(Zero-core-edit) 신규 증강 3종 추가 (총 22종)**: `engine.ts`를 1줄도 수정하지 않고 `types.ts` + `data.ts` + `augmentRegistry.ts` 등록만으로 신규 증강 3종 구현.
  - `소멸(Vanish · 도적 희귀)`: 나이트 처치 시 보호막 획득 (`onCapture`)
  - `영웅의 도약(Heroic Leap · 전사 영웅)`: 룩이 기물을 넘어 상하좌우 2칸 도약 (`getExtraMoves`)
  - `신의 축복(Lay on Hands · 성기사 영웅)`: 매 4턴 시작 시 아군 킹·퀸 보호막 부여 (`onTurnStart`)
- **학습 기록 작성**: 훅 레지스트리 리팩토링 배경·구조·검증 결과를 `dev-study-log/src/posts/2026-12-17-augment-plugin-hook-registry.md`에 기록하고 빌드 확인 완료.
- **Phase 2 완료**: 중기 로드맵 5개 항목(직업 시너지, 5단계 히든 보스, 신화+ 난이도, 증강 플러그인 코어 전환, 확장 검증 및 학습 기록) 모두 완료.
- **검증**: 신규 증강 단위 테스트 추가 후 `npm test`(19/19) 및 `npm run build` 통과.

### 주요 변경 파일
- `src/game/types.ts`, `src/game/data.ts`, `src/game/augmentRegistry.ts`, `src/game/engine.test.ts`
- `docs/ROADMAP.md`, `docs/WORKLOG.md`
- `/root/projects/dev-study-log/src/posts/2026-12-17-augment-plugin-hook-registry.md`

### 다음 할 일
- Phase 3 로드맵([docs/ROADMAP.md](./ROADMAP.md)) 진입: **증강 도감 & 전적 대시보드** → **일일 레이드 (Daily Seed)**.

---

## 2026-12-17 (10차) — 증강 도감·전적 대시보드 & 일일 레이드 구현 (Phase 3 완료)

### 결론
- **증강 도감 & 전적 대시보드 (`CodexModal.tsx`, `storage.ts`)**: `MetaProgress`를 확장해 발견한 증강 목록(`discoveredAugments`), 진영별 출정·클리어·진 엔딩·최단 턴 기록, 누적 처치 보스 수를 `localStorage`에 영속 저장하고, 등급·발견 필터 및 미발견 마스킹(`???`)을 지원하는 도감/전적 모달 구현.
- **일일 레이드 Daily Seed (`daily.ts`, `engine.ts`)**: 날짜(`YYYY-MM-DD`) 기반 결정적 Mulberry32 PRNG를 도입해 매일 고정된 진영·시작 증강·어픽스·증강 드래프트·보스 위험 지대 조건을 제공하고, 일일 클리어 기록 저장 및 결과 요약 클립보드 복사 기능 구현.
- **Phase 3 완료**: [docs/ROADMAP.md](./ROADMAP.md)의 장기 로드맵(Phase 3) 2개 항목 모두 구현 완료.
- **검증**: `storage.test.ts`(2건), `daily.test.ts`(3건) 단위 테스트 추가 후 `npm test`(24/24) 및 `npm run build` 통과.

### 주요 변경 파일
- `src/game/daily.ts`, `src/game/daily.test.ts`, `src/game/storage.ts`, `src/game/storage.test.ts` (신규/확장)
- `src/game/types.ts`, `src/game/engine.ts`
- `src/components/CodexModal.tsx` (신규), `src/components/FactionSelect.tsx`, `src/App.tsx`, `src/styles.css`
- `docs/ROADMAP.md`, `docs/WORKLOG.md`

### 다음 할 일
- GitHub Pages 배포 반영 확인 및 플레이 테스트 기반 밸런스·UX 폴리싱.
