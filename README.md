# 아제로스 갬빗 (`wow-augment-chess`)

월드 오브 워크래프트(World of Warcraft) 컨셉의 **PvE 로그라이크 증강 체스** 웹 게임입니다.

- **라이브 플레이**: https://redsunset.github.io/wow-augment-chess/
- **메인 허브**: https://redsunset.github.io/
- **작업 기록 (Worklog)**: [docs/WORKLOG.md](./docs/WORKLOG.md)

## 주요 특징

- **진영 선택 및 고유 능력**
  - **얼라이언스 (`빛의 축복`)**: 매 전투 시작 시 아군 퀸·룩에게 1회 피격 방어용 천상의 보호막 부여
  - **호드 (`피의 욕망`)**: 전투당 1회 액티브 발동으로 해당 턴 아군 기물 2회 연속 이동
- **4단계 아제로스 레이드 보스 원정**
  1. **라그나로스** (화산 심장부) — 주기적 용암 지대 예고 및 폭발
  2. **일리단 스톰레이지** (검은 사원) — 상시 2칸 돌진 및 시작 보호막
  3. **리치 왕** (얼음왕관 성채) — 주기적 스컬지 구울(폰) 소환 및 룩·보스 보호막
  4. **데스윙** (용의 영혼) — 광역 대격변 예고·폭발 및 엘레멘티움 보호막
- **WoW 등급별 증강 19종 & 리롤 시스템**
  - 고급(초록) / 희귀(파랑) / 영웅(보라) / 전설(주황) 등급별 증강(점멸, 돌진, 그림자 밟기, 얼음 회오리, 회전베기, 영혼석, 서리한의 메아리, 바람의 격노, 설퍼라스, 아지노스의 전투검, 시간 왜곡 등)

## 아키텍처

React + TypeScript + Vite 기반의 **헤드리스 게임 엔진 + 단방향 UI** 구조로 작성되었습니다.

```text
src/
├── game/          # React 비의존 순수 TS 엔진 (types, data, engine, ai, unit tests)
├── components/    # ChessBoard, ChessPieceSvg, AugmentModal, FactionSelect
├── App.tsx        # 단일 상태 컨테이너 및 게임 흐름(FSM) 제어
└── styles.css     # 다크 판타지 UI 스타일
```

## 로컬 실행 및 테스트

```bash
npm install
npm run dev      # 로컬 개발 서버 (http://localhost:5173)
npm test         # Vitest 엔진/AI 단위 테스트
npm run build    # 프로덕션 빌드
```
