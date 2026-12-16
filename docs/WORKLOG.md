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
- GitHub 저장소(`wow-augment-chess`) 생성 후 `main` 브랜치 푸시 및 GitHub Pages 활성화(`https://redsunset.github.io/wow-augment-chess/`).
- `redsunset.github.io` 메인 허브에 프로젝트 카드/링크 추가.
- 플레이 테스트 후 밸런스 조정, 효과음/애니메이션, 추가 보스·증강 확장 검토.
