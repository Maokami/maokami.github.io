# PL · Lean 4 · Compiler OpenCourseWare Series Hub

공개 주소: **<https://maokami.github.io/>** (`main` 브랜치의 `/docs` 배포)

6개 저장소에 걸쳐 발간된 **7권의 프로그래밍 언어 · 형식 검증 · 시스템 컴파일러 오픈코스웨어 교재**를 하나의 편집 디자인 체제, 선수 학습 의존성 그래프(SVG v2), 통합 검색 팔레트(`⌘K` / `/`), 그리고 **45권의 2-Pass 조판 A4 PDF 서가**로 연결하는 통합 포털입니다.

## 수록 교재 (7 Textbooks across 6 Repositories)

1. **[프로그래밍 언어 이론 / Programming Languages](https://maokami.github.io/programming-languages/)** (`Maokami/programming-languages`) — 실행·표시·공리적 의미론, 타입 시스템, 계산 효과, 논리 관계, PCF와 Lean 4 기계화 (한/영, A4 PDF 10권)
2. **[프로그램을 읽는 수학 / PL Deep Book](https://maokami.github.io/pl-deep-book/)** (`Maokami/pl-deep-book`) — 대학원·연구 심화 PL 이론 3부 9모듈 43장 + 별책 43권 · 137개 Lean 4 모듈 (한/영, A4 PDF 8권)
3. **[프로그래밍 언어의 수학 / Mathematics of Programming Languages](https://maokami.github.io/ctic-lean/pl/)** (`Maokami/ctic-lean`) — Reynolds 의미론의 초기 대수·도메인 이론(Kleene 고정점) 기초와 Lean 4 형식화 (한국어, A4 PDF 1권)
4. **[맥락 속의 범주론 / Category Theory in Context](https://maokami.github.io/ctic-lean/)** (`Maokami/ctic-lean`) — Emily Riehl 원전 절 구성을 따르는 공유 `CTiC/` Lean 4 동반 교재 (한국어, A4 PDF 1권)
5. **[만들며 배우는 의존 타입 / Dependent Types in Lean 4](https://maokami.github.io/lean4-dependent-types/)** (`Maokami/lean4-dependent-types`) — Martin-Löf 의존 타입 이론, `Id-J`, NbE 양방향 타입 검사기, 합류성 + 44개 워크북 (한/영, A4 PDF 10권)
6. **[Lean 4와 컴파일러 검증 / Compiler Verification in Lean 4](https://maokami.github.io/lean4-compiler-verification/)** (`Maokami/lean4-compiler-verification`) — 원천 평가기·최적화기부터 스택 기계 코드 생성과 전방·후방 시뮬레이션까지 (한/영, A4 PDF 8권)
7. **[VLIW 및 가속기 컴파일러 아키텍처 / VLIW & Accelerator Compiler Architecture](https://maokami.github.io/vliw-compiler-book/)** (`Maokami/vliw-compiler-book`) — 리스트·모듈로 스케줄링, 클러스터 VLIW, AI 타일 파이프라인, 번역 검증과 인터랙티브 사이클 위젯 (한국어, A4 PDF 7권)

## 로컬 빌드 및 검증 (Strict TypeScript)

```sh
tsc --noEmit
node --experimental-strip-types ts/build.ts
node --experimental-strip-types ts/build.ts --check
node --experimental-strip-types --test tests/portal.test.ts
```

## 과거 링크 영구 전달 (Historical Seminar Redirects)

저장소 이름 변경 이전에 공유된 [`/pl-semantics-seminar/…`](https://maokami.github.io/pl-semantics-seminar/) 경로(`docs/pl-semantics-seminar/**`)는 쿼리 문자열과 프래그먼트를 그대로 유지한 채 현행 [Programming Languages](https://maokami.github.io/programming-languages/) 교재(기준 리비전 `13b9be469daf79e0645d76c1a6d4c3f186055d95`)로 전달됩니다.

## 라이선스

- 포털 편집 문안 및 도해: **CC BY 4.0**
- 포털 소스 코드 및 빌드/검증 도구(`ts/**`, `tests/**`): **Apache-2.0**
- 자체 호스팅 오픈소스 웹폰트(`Pretendard`, `JuliaMono`): **SIL Open Font License 1.1** ([`docs/assets/THIRD-PARTY-NOTICES.txt`](docs/assets/THIRD-PARTY-NOTICES.txt))
