# IronSpot

파나타, 해머 스트렝스처럼 특정 운동 머신을 찾는 사람에게 헬스장이 실제로 보유한 머신과 실물 사진을 보여 주는 모바일 앱입니다.

**상태:** Phase 1~4 구현 완료, App Store 제출 준비 중 (Apple Developer 등록 후 Apple 로그인 연동만 남음)

**규모:** PR 405개 머지 · ADR 28개 · 테스트 파일 189개 (앱 130 · API 59)

## 데모

<div align="center">
  <video src="https://github.com/user-attachments/assets/cf30965a-13f9-44c0-9e3c-b1654f1a9999" controls width="300"></video>
</div>

<p align="center"><sub>지도 검색 → 브랜드·부위 필터 → 머신 상세 → 커뮤니티 사진 갤러리 → 길찾기 → 관리자 콘솔까지 실제 사용 흐름입니다.</sub></p>

## 주요 기능

- **지도 기반 검색:** 주변 헬스장을 지도에서 찾고 브랜드·부위·머신 템플릿으로 필터링합니다.
- **자연어·음성 검색:** "강남역 1km 안에 파나타 5대 이상"처럼 말하거나 입력하면 조건에 맞는 헬스장을 지도에 표시합니다.
- **커뮤니티 사진:** 소셜 로그인(Google·Kakao·네이버, iOS는 Apple 추가) 후 머신 사진을 올리면 OCR로 머신을 자동 인식합니다.
- **헬스장 오너 기능:** 사업자등록증으로 매장 소유를 인증한 오너가 머신 목록을 관리하고 사진을 검증하며 신고를 처리합니다.
- **운영자 콘솔:** 신고 큐 처리, 사진 검수, 반복 위반자 자동 차단을 모두 앱 안에서 할 수 있습니다.

## 주요 기술 과제

### 자연어 검색을 비용 0원으로 운영하기

RAG 대신 text-to-query 방식을 택했습니다([ADR 0011](./docs/adrs/0011-text-to-query-over-rag.md)). 브랜드, 부위, 거리, 수량처럼 데이터가 잘 정형화되어 있어 LLM은 질문을 정해진 DSL로 바꾸는 일만 맡고, 실제 검색은 PostGIS SQL이 결정론적으로 수행합니다. Groq가 rate limit이나 타임아웃, 5xx로 실패하면 Gemini로 자동 전환됩니다. 장소 이름의 좌표는 Naver 지역 검색으로 찾습니다. 프롬프트가 바뀌면 GitHub Actions의 eval workflow가 핵심 질문 6개로 회귀 여부를 확인합니다. LLM, 음성 인식, 지오코딩, 모니터링을 모두 무료 한도 안에서 운영합니다.

### 업로드 사진의 얼굴(개인정보) 자동 거부

이미 보내던 Google Vision 요청에 `FACE_DETECTION`을 추가해 네트워크 요청을 늘리지 않고도 얼굴이 찍힌 사진을 저장 전에 거부합니다. 판정 기준은 "신뢰도 0.7 이상 **그리고** 얼굴 면적이 이미지의 1% 이상"입니다. 한 가지 기준만 쓰면 너무 느슨하거나 너무 엄격했습니다. 배경에 작게 찍힌 사람은 식별할 수 없으므로 통과시킵니다.

### 사업자등록증 기반 오너 인증

오너가 올린 사업자등록증을 OCR로 읽은 뒤 국세청 진위확인 API와 Naver Place 상호 매칭으로 즉시 권한을 부여합니다([ADR 0023](./docs/adrs/0023-gym-owner-workflow.md)). 매칭에 실패한 경우에만 운영자 큐로 넘어갑니다. 사진은 메모리에서만 처리하고 디스크에 저장하지 않습니다. 사업자번호는 SHA-256 해시로만 보관합니다.

### Spring Boot 4 업그레이드 중 운영 DB 마이그레이션 누락

Spring Boot 4부터는 `flyway-core`가 classpath에 있어도 Flyway가 자동 실행되지 않습니다. 로그도 에러도 없이 운영 환경에서 마이그레이션 두 건이 적용되지 않았습니다. Flyway CLI로 수동 복구한 뒤 `spring-boot-starter-flyway`로 의존성을 바꿔 재발을 막았습니다.

## 기술 스택

| 영역        | 기술                                                                                                          |
| ----------- | ------------------------------------------------------------------------------------------------------------- |
| 앱          | React Native (Expo SDK 58) · Expo Router · TanStack Query · NativeWind v4 · Reanimated 4 · Zod                |
| API         | Spring Boot 4 · Java 25 · jOOQ · Flyway · Spring Security (OAuth2 Resource Server) · Caffeine                 |
| 데이터      | Supabase (PostgreSQL + PostGIS · Auth · Storage)                                                              |
| API 계약    | OpenAPI → Orval로 클라이언트와 타입 자동 생성                                                                 |
| AI·외부 API | Google Vision (OCR · SafeSearch · 얼굴 검출) · Groq + Gemini · Naver Maps · Naver 지역 검색 · 국세청 진위확인 |
| 테스트      | Jest · Testcontainers · Maestro (E2E)                                                                         |
| 운영        | Render · Docker · GitHub Actions · Sentry · Slack 알림 · UptimeRobot                                          |

## Harness Engineering

AI 코딩 에이전트(Claude Code)가 매번 일정한 품질로 작업하도록 문서, 자동화, 가드레일을 갖춰 개발했습니다([ADR 0017](./docs/adrs/0017-harness-engineering.md)).

- **결정 기록:** 모든 기술 결정의 근거를 ADR 28개로 남깁니다. 결정을 뒤집을 때도 새 ADR로 대체 관계를 기록합니다.
- **자동 품질 게이트:** 파일을 수정할 때마다 Prettier, TypeScript 검사, 관련 Jest 테스트가 자동으로 실행됩니다. `npm install`과 네이티브 폴더 수정은 훅이 차단합니다.
- **슬래시 커맨드:** `/next-task`로 다음 작업을 고르고 `/verify`로 검증한 뒤 `/commit-task`로 커밋하면서 진행 상황을 갱신합니다.
- **교훈 누적:** lint, 타입, 테스트로 잡히지 않는 함정은 `lessons.md`에 기록해 두고 작업을 시작할 때마다 다시 확인합니다.
- **진행 추적:** Phase별 `PROGRESS.md`에 작업 단위별 진행 상황과 PR을 기록합니다.

자세한 내용: [`docs/harness/README.md`](./docs/harness/README.md)

## 문서

| 문서                                                 | 설명                                         |
| ---------------------------------------------------- | -------------------------------------------- |
| [아키텍처 설계](./docs/plans/architecture-design.md) | 시스템 구조, DB 설계, Phase 전략             |
| [UI 디자인](./docs/plans/ui-design.md)               | 디자인 토큰, 와이어프레임, 애니메이션        |
| [Phase별 구현 계획](./docs/plans/)                   | Phase 1~4 작업 계획과 진행 기록              |
| [ADR 목록](./docs/adrs/README.md)                    | 기술 결정 기록 28개                          |
| [Harness](./docs/harness/README.md)                  | AI 에이전트 협업 환경, E2E 전략, 운영 가이드 |

## 개발 환경

- **Node.js:** 20+
- **패키지 매니저:** pnpm
- **Java:** 25 (API 서버)
- **빌드:** Expo EAS Build

```bash
pnpm install              # 의존성 설치
pnpm start                # 개발 서버
pnpm test                 # 테스트
pnpm lint                 # 린트
pnpm exec tsc --noEmit    # 타입 체크
```

## 라이선스

All rights reserved. 포트폴리오 공개용이며 실서비스 출시를 준비하고 있습니다.
