"use strict";
(() => {
  // ts/search-engine.ts
  function escapeHtml(text) {
    return text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&#39;");
  }
  function highlightQuery(text, tokens) {
    if (tokens.length === 0) {
      return escapeHtml(text);
    }
    const escapedTokens = tokens.filter((t) => t.length > 0).map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
    if (escapedTokens.length === 0) {
      return escapeHtml(text);
    }
    const pattern = new RegExp(`(${escapedTokens.join("|")})`, "gi");
    const parts = text.split(pattern);
    return parts.map(
      (part, idx) => idx % 2 === 1 ? `<mark class="palette-hit">${escapeHtml(part)}</mark>` : escapeHtml(part)
    ).join("");
  }
  function matchesSearchCategory(kind, category) {
    switch (category) {
      case "all":
        return true;
      case "chapter":
        return kind === "book" || kind === "part" || kind === "chapter";
      case "lean":
        return kind === "lean-source" || kind === "workbook";
      case "glossary":
        return kind === "glossary";
      case "pdf":
        return kind === "pdf";
    }
  }
  function scoreEntry(entry, tokens, lang) {
    if (tokens.length === 0) {
      const kindPriority = {
        book: 100,
        "lean-source": 85,
        glossary: 75,
        part: 65,
        workbook: 55,
        chapter: 45,
        pdf: 35
      };
      return kindPriority[entry.kind];
    }
    const primaryTitle = (lang === "ko" ? entry.titleKo : entry.titleEn).toLowerCase();
    const secondaryTitle = (lang === "ko" ? entry.titleEn : entry.titleKo).toLowerCase();
    const code = entry.code.toLowerCase();
    const subKo = entry.subtitleKo.toLowerCase();
    const subEn = entry.subtitleEn.toLowerCase();
    const kwJoined = entry.keywords.join(" ").toLowerCase();
    const haystack = `${code} ${primaryTitle} ${secondaryTitle} ${subKo} ${subEn} ${kwJoined}`;
    let score = 0;
    for (const tok of tokens) {
      if (!haystack.includes(tok)) {
        return -1;
      }
      if (code === tok) {
        score += 120;
      } else if (code.startsWith(tok)) {
        score += 80;
      }
      if (primaryTitle.startsWith(tok)) {
        score += 90;
      } else if (primaryTitle.includes(tok)) {
        score += 55;
      }
      if (secondaryTitle.includes(tok)) {
        score += 42;
      }
      if (kwJoined.includes(tok)) {
        score += 36;
      }
      if (subKo.includes(tok) || subEn.includes(tok)) {
        score += 16;
      }
    }
    if (entry.kind === "book") {
      score += 24;
    } else if (entry.kind === "chapter") {
      score += 12;
    }
    return score;
  }
  function searchSeriesEntries(entries, rawQuery, category, lang) {
    const tokens = rawQuery.trim().toLowerCase().split(/\s+/).filter((t) => t.length > 0);
    const scored = [];
    for (const entry of entries) {
      if (!matchesSearchCategory(entry.kind, category)) {
        continue;
      }
      const s = scoreEntry(entry, tokens, lang);
      if (s >= 0) {
        scored.push({ entry, score: s });
      }
    }
    scored.sort((a, b) => b.score - a.score);
    return scored.map((x) => x.entry);
  }

  // ts/series-catalog.ts
  var SERIES_BOOKS = [
    {
      id: "programming-languages",
      order: 1,
      code: "PL-CORE",
      repo: "programming-languages",
      repoUrl: "https://github.com/Maokami/programming-languages",
      siteUrlKo: "https://maokami.github.io/programming-languages/ko/",
      siteUrlEn: "https://maokami.github.io/programming-languages/",
      releaseJsonUrl: "https://maokami.github.io/programming-languages/release.json",
      languages: ["ko", "en"],
      title: {
        ko: "프로그래밍 언어 이론",
        en: "Programming Languages"
      },
      subtitle: {
        ko: "실행·표시·공리적 의미론, 타입 시스템, 계산 효과, 논리 관계와 Lean 4 기계화",
        en: "Operational, Denotational & Axiomatic Semantics, Type Systems, Effects, Logical Relations & Lean 4"
      },
      statsBadge: {
        ko: "38장 규모 + 부록 A (A.1–A.7) · 한/영 대역 · A4 PDF 10권",
        en: "38-Session Scale + Appendix A (A.1–A.7) · EN & KO · 10 A4 PDFs"
      },
      summary: {
        ko: "작은 명령형 언어 IMP의 세 가지 의미론 동치에서 출발해 람다 계산·단순 타입·서브타이핑·상태와 예외·논리 관계·PCF 완전 추상화, 그리고 부록 A의 검증된 스택 기계 컴파일러와 정적 분석까지 한 호흡으로 관통하는 시리즈의 중심 기초 교재입니다.",
        en: "The foundational spine of the series: from the equivalence of operational, denotational, and Hoare semantics on IMP through typed lambda-calculi, subtyping, mutable references, logical relations, PCF adequacy, and Appendix A’s verified stack-machine compiler and static analysis."
      },
      highlights: [
        {
          ko: "IMP · 스택 기계 · 람다 언어 참조 카드 3종 및 영한 대역 용어집 수록",
          en: "Includes 3 formal language reference cards (IMP, Stack Machine, Lambda) & bilingual glossary"
        },
        {
          ko: "브라우저 내장 Lean 4 플레이그라운드 워크북 및 기계 검증된 의미론 모듈 연동",
          en: "Integrated browser Lean 4 Playground workbooks & mechanized semantics source viewer"
        }
      ],
      quickLinks: [
        {
          kind: "read",
          label: { ko: "웹 교재 읽기", en: "Read Online" },
          urlKo: "https://maokami.github.io/programming-languages/ko/",
          urlEn: "https://maokami.github.io/programming-languages/"
        },
        {
          kind: "lean",
          label: { ko: "Lean 4 소스", en: "Lean 4 Sources" },
          urlKo: "https://maokami.github.io/programming-languages/lean/",
          urlEn: "https://maokami.github.io/programming-languages/lean/"
        },
        {
          kind: "glossary",
          label: { ko: "영한 용어집", en: "Glossary" },
          urlKo: "https://maokami.github.io/programming-languages/ko/glossary/",
          urlEn: "https://maokami.github.io/programming-languages/glossary/"
        },
        {
          kind: "repo",
          label: { ko: "GitHub", en: "GitHub" },
          urlKo: "https://github.com/Maokami/programming-languages",
          urlEn: "https://github.com/Maokami/programming-languages"
        }
      ],
      pdfCount: 10,
      tracks: ["track-1", "track-2", "track-3", "track-4"]
    },
    {
      id: "pl-deep-book",
      order: 2,
      code: "PL-DEEP",
      repo: "pl-deep-book",
      repoUrl: "https://github.com/Maokami/pl-deep-book",
      siteUrlKo: "https://maokami.github.io/pl-deep-book/ko/",
      siteUrlEn: "https://maokami.github.io/pl-deep-book/",
      releaseJsonUrl: "https://maokami.github.io/pl-deep-book/release.json",
      languages: ["ko", "en"],
      title: {
        ko: "프로그램을 읽는 수학 (PL Deep Book)",
        en: "The Mathematics of Reading Programs (PL Deep Book)"
      },
      subtitle: {
        ko: "대학원·연구 심화 PL 이론 3부 9모듈 43장 + 별책 344문항 · 137개 Lean 4 모듈",
        en: "Graduate & Research-Depth PL Theory across 3 Parts / 9 Modules / 43 Chapters · 137 Lean 4 Modules"
      },
      statsBadge: {
        ko: "3부 9모듈 43장 + 별책 43권 · 한/영 대역 · A4 PDF 8권",
        en: "3 Parts · 9 Modules · 43 Chapters + 43 Workbooks · KO & EN · 8 A4 PDFs"
      },
      summary: {
        ko: "수리논리와 귀납 구조(Part I)에서 출발해 System F·양방향 추론·논리적 관계·의존 타입 커널·도메인 의미론·분리 논리·요약 해석·세션 타입(Part II), 그리고 약한 메모리 모형과 다단계 검증 컴파일러 연구 트랙(Part III)까지 완주하는 연구 수준 종합서입니다.",
        en: "Graduate synthesis spanning mathematical logic and induction (Part I), System F, bidirectional inference, logical relations, dependent kernels, domain semantics, separation logic, abstract interpretation, and session types (Part II), to weak memory and multi-pass verified compilation (Part III)."
      },
      highlights: [
        {
          ko: "137개 Lean 4 형식화 모듈과 장별 추가 연습 워크북 43권(344문항) 완전 수록",
          en: "Mechanized across 137 Lean 4 modules with 43 companion exercise workbooks (344 problems)"
        },
        {
          ko: "120주 학습 로드맵, 증명 전 자가 진단, 기초 PL 강의 연결 브리지 제공",
          en: "Includes 120-week study schedule, pre-proof diagnostic, and PL course bridge guide"
        }
      ],
      quickLinks: [
        {
          kind: "read",
          label: { ko: "웹 교재 읽기", en: "Read Online" },
          urlKo: "https://maokami.github.io/pl-deep-book/ko/",
          urlEn: "https://maokami.github.io/pl-deep-book/"
        },
        {
          kind: "lean",
          label: { ko: "Lean 4 소스 (137)", en: "Lean 4 Sources (137)" },
          urlKo: "https://maokami.github.io/pl-deep-book/lean/",
          urlEn: "https://maokami.github.io/pl-deep-book/lean/"
        },
        {
          kind: "workbook",
          label: { ko: "첫 수업 · 진단", en: "First Lesson" },
          urlKo: "https://maokami.github.io/pl-deep-book/ko/first-lesson/",
          urlEn: "https://maokami.github.io/pl-deep-book/first-lesson/"
        },
        {
          kind: "glossary",
          label: { ko: "용어집", en: "Glossary" },
          urlKo: "https://maokami.github.io/pl-deep-book/ko/glossary/",
          urlEn: "https://maokami.github.io/pl-deep-book/glossary/"
        }
      ],
      pdfCount: 8,
      tracks: ["track-1", "track-2", "track-3", "track-4"]
    },
    {
      id: "ctic-lean-pl",
      order: 3,
      code: "CTiC-PL",
      repo: "ctic-lean",
      repoUrl: "https://github.com/Maokami/ctic-lean",
      siteUrlKo: "https://maokami.github.io/ctic-lean/pl/",
      siteUrlEn: "https://maokami.github.io/ctic-lean/pl/",
      releaseJsonUrl: "https://maokami.github.io/ctic-lean/pl/release.json",
      languages: ["ko"],
      title: {
        ko: "프로그래밍 언어의 수학",
        en: "Mathematics of Programming Languages"
      },
      subtitle: {
        ko: "Reynolds 《Theories of Programming Languages》의 범주론·도메인 이론 기초와 Lean 4 형식화",
        en: "Categorical & Domain-Theoretic Foundations of Reynolds’s Theories of Programming Languages in Lean 4"
      },
      statsBadge: {
        ko: "준비 + 1장(§1.1–1.7) + PL 연결 A(A.1–A.3) · 한국어 · A4 PDF 1권",
        en: "Preliminaries + Ch 1 (§1.1–1.7) + PL Interlude A · Korean · 1 A4 PDF"
      },
      summary: {
        ko: "“추상 구문은 initial algebra이고 의미 방정식은 유일한 catamorphism이다”라는 Reynolds 1.2절의 통찰부터, 왜 while 루프는 구문의 초기성만으로 닫히지 않고 ω-cpo 위의 Kleene 최소 고정점을 요구하는지까지 자체 구축한 CTiC/ 및 Dom/ 라이브러리로 증명합니다.",
        en: "Formalizes Reynolds’s insight that abstract syntax is an initial algebra and denotational equations define a unique catamorphism, up to the exact boundary where while-loops require ω-cpos and Kleene least fixed points in Lean 4."
      },
      highlights: [
        {
          ko: "Mathlib 범주론에 의존하지 않고 처음부터 직접 구축한 CTiC/ · Dom/ · PL/ 검증 코드",
          en: "Built from scratch on custom CTiC/, Dom/, and PL/ Lean 4 libraries with 10 browser workbooks"
        },
        {
          ko: "자매 교재 《맥락 속의 범주론》과 절 단위로 1:1 교차 전환 가능한 이중 트랙 설계",
          en: "Section-by-section cross-switcher linking abstract category theory directly to PL semantics"
        }
      ],
      quickLinks: [
        {
          kind: "read",
          label: { ko: "웹 교재 읽기", en: "Read Online (KO)" },
          urlKo: "https://maokami.github.io/ctic-lean/pl/",
          urlEn: "https://maokami.github.io/ctic-lean/pl/"
        },
        {
          kind: "lean",
          label: { ko: "Lean 4 소스", en: "Lean 4 Sources" },
          urlKo: "https://maokami.github.io/ctic-lean/pl/lean/",
          urlEn: "https://maokami.github.io/ctic-lean/pl/lean/"
        },
        {
          kind: "glossary",
          label: { ko: "용어집", en: "Glossary" },
          urlKo: "https://maokami.github.io/ctic-lean/pl/glossary/",
          urlEn: "https://maokami.github.io/ctic-lean/pl/glossary/"
        },
        {
          kind: "repo",
          label: { ko: "GitHub", en: "GitHub" },
          urlKo: "https://github.com/Maokami/ctic-lean",
          urlEn: "https://github.com/Maokami/ctic-lean"
        }
      ],
      pdfCount: 1,
      tracks: ["track-1", "track-4"]
    },
    {
      id: "ctic-lean",
      order: 4,
      code: "CTiC",
      repo: "ctic-lean",
      repoUrl: "https://github.com/Maokami/ctic-lean",
      siteUrlKo: "https://maokami.github.io/ctic-lean/",
      siteUrlEn: "https://maokami.github.io/ctic-lean/",
      releaseJsonUrl: "https://maokami.github.io/ctic-lean/release.json",
      languages: ["ko"],
      title: {
        ko: "맥락 속의 범주론",
        en: "Category Theory in Context (Lean 4 Companion)"
      },
      subtitle: {
        ko: "Emily Riehl 《Category Theory in Context》 원전 절 구성 그대로 읽는 Lean 4 형식화 강의 노트",
        en: "Section-by-Section Lean 4 Formalization Companion to Emily Riehl’s Category Theory in Context"
      },
      statsBadge: {
        ko: "Lean 입문 + 1장(§1.1–1.7) + 공유 CTiC/ · 한국어 · A4 PDF 1권",
        en: "Reading Lean + Ch 1 (§1.1–1.7) + Shared CTiC/ · Korean · 1 A4 PDF"
      },
      summary: {
        ko: "군·환·가군·위상공간·순서에서 출발해 범주, 쌍대성, 함자, 자연변환, 범주의 동치(정리 1.5.9), 다이어그램 추적, 2-범주까지 원전의 정의·정리 번호를 그대로 보존하며 생략된 증명 단계를 채우고 Lean 4 커널로 검증합니다.",
        en: "Follows Emily Riehl’s numbering theorem-for-theorem—categories, duality, functoriality, naturality, equivalence of categories, diagram chasing, and the 2-category Cat—filling in implicit proof steps and checking them in Lean 4."
      },
      highlights: [
        {
          ko: "Lean을 처음 접하는 수학 독자를 위한 「Lean을 읽는 법」 입문 장 수록",
          en: "Includes a self-contained “How to Read Lean 4” primer for mathematical readers"
        },
        {
          ko: "《프로그래밍 언어의 수학》과 단일 CTiC/ 범주론 라이브러리를 공유하여 순수 수학과 PL을 연결",
          en: "Shares the exact CTiC/ Lean 4 formalization library with Mathematics of Programming Languages"
        }
      ],
      quickLinks: [
        {
          kind: "read",
          label: { ko: "웹 교재 읽기", en: "Read Online (KO)" },
          urlKo: "https://maokami.github.io/ctic-lean/",
          urlEn: "https://maokami.github.io/ctic-lean/"
        },
        {
          kind: "lean",
          label: { ko: "Lean 4 소스", en: "Lean 4 Sources" },
          urlKo: "https://maokami.github.io/ctic-lean/lean/",
          urlEn: "https://maokami.github.io/ctic-lean/lean/"
        },
        {
          kind: "glossary",
          label: { ko: "용어집", en: "Glossary" },
          urlKo: "https://maokami.github.io/ctic-lean/glossary/",
          urlEn: "https://maokami.github.io/ctic-lean/glossary/"
        },
        {
          kind: "repo",
          label: { ko: "GitHub", en: "GitHub" },
          urlKo: "https://github.com/Maokami/ctic-lean",
          urlEn: "https://github.com/Maokami/ctic-lean"
        }
      ],
      pdfCount: 1,
      tracks: ["track-4"]
    },
    {
      id: "lean4-dependent-types",
      order: 5,
      code: "DT-LEAN4",
      repo: "lean4-dependent-types",
      repoUrl: "https://github.com/Maokami/lean4-dependent-types",
      siteUrlKo: "https://maokami.github.io/lean4-dependent-types/ko/",
      siteUrlEn: "https://maokami.github.io/lean4-dependent-types/",
      releaseJsonUrl: "https://maokami.github.io/lean4-dependent-types/release.json",
      languages: ["ko", "en"],
      title: {
        ko: "만들며 배우는 의존 타입",
        en: "Dependent Types in Lean 4 (By Construction)"
      },
      subtitle: {
        ko: "Martin-Löf 의존 타입 이론, Π/Σ·Id-J, NbE 정규화, 양방향 타입 검사기, 합류성과 커널 안전성",
        en: "Martin-Löf Dependent Type Theory, Π/Σ, Id-J, NbE, Bidirectional Checking, Confluence & Kernel Safety"
      },
      statsBadge: {
        ko: "4부 11장 + 워크북 44개 · 한/영 대역 · A4 PDF 10권",
        en: "4 Parts · 11 Chapters + 44 Interactive Workbooks · EN & KO · 10 A4 PDFs"
      },
      summary: {
        ko: "단순 타입 언어의 논리 관계 정규화(1부)에서 출발해 Π·Σ·정체성 타입 Id-J와 계층적 우주(2부), 평가에 의한 정규화(NbE) 기반의 검증된 양방향 타입 검사기(3부), 색인 귀납 가족과 병렬 환원 합류성·실행 안전성(4부)을 Lean 4 안에서 직접 구현하고 증명합니다.",
        en: "Constructs a verified dependent type checker from the ground up in Lean 4: normalization by logical relations (Part 1), Π/Σ/Id-J and universes (Part 2), NbE-powered bidirectional checking and soundness (Part 3), and indexed inductives, confluence, and execution safety (Part 4)."
      },
      highlights: [
        {
          ko: "11개 전 장마다 연습(Exercise) + 과제(Homework) 한·영 인터랙티브 Lean 워크북 총 44개 제공",
          en: "44 interactive Lean 4 workbooks (Exercise & Homework sheets in both EN and KO across all 11 chapters)"
        },
        {
          ko: "검사기 구현과 메타이론 건전성 증명이 단일 Lean 4 코드베이스에서 1:1로 맞물림",
          en: "Implementation and metatheoretic soundness proofs interlock module-by-module in Lean 4"
        }
      ],
      quickLinks: [
        {
          kind: "read",
          label: { ko: "웹 교재 읽기", en: "Read Online" },
          urlKo: "https://maokami.github.io/lean4-dependent-types/ko/",
          urlEn: "https://maokami.github.io/lean4-dependent-types/"
        },
        {
          kind: "lean",
          label: { ko: "Lean 4 소스", en: "Lean 4 Sources" },
          urlKo: "https://maokami.github.io/lean4-dependent-types/lean/ko/",
          urlEn: "https://maokami.github.io/lean4-dependent-types/lean/"
        },
        {
          kind: "glossary",
          label: { ko: "영한 용어집", en: "Glossary" },
          urlKo: "https://maokami.github.io/lean4-dependent-types/ko/glossary/",
          urlEn: "https://maokami.github.io/lean4-dependent-types/glossary/"
        },
        {
          kind: "repo",
          label: { ko: "GitHub", en: "GitHub" },
          urlKo: "https://github.com/Maokami/lean4-dependent-types",
          urlEn: "https://github.com/Maokami/lean4-dependent-types"
        }
      ],
      pdfCount: 10,
      tracks: ["track-2"]
    },
    {
      id: "lean4-compiler-verification",
      order: 6,
      code: "CV-LEAN4",
      repo: "lean4-compiler-verification",
      repoUrl: "https://github.com/Maokami/lean4-compiler-verification",
      siteUrlKo: "https://maokami.github.io/lean4-compiler-verification/ko/",
      siteUrlEn: "https://maokami.github.io/lean4-compiler-verification/",
      releaseJsonUrl: "https://maokami.github.io/lean4-compiler-verification/release.json",
      languages: ["ko", "en"],
      title: {
        ko: "Lean 4와 컴파일러 검증",
        en: "Compiler Verification in Lean 4"
      },
      subtitle: {
        ko: "원천 평가기·대수적 최적화기부터 스택 기계 코드 생성, 모양 안전성, 전방·후방 시뮬레이션까지",
        en: "End-to-End Verified Compiler Pipeline from Source Evaluator & Optimizer to Stack Machine & Simulation"
      },
      statsBadge: {
        ko: "3부 11장 (0–10장) · 67개 실습 · 한/영 대역 · A4 PDF 8권",
        en: "3 Parts · 11 Chapters (Ch 00–10) · 67 Exercises · EN & KO · 8 A4 PDFs"
      },
      summary: {
        ko: "오류가 있는 텐서·행렬 식 언어를 대상으로 큰걸음 규칙 귀납과 대수적 최적화기 정확성(1부), 스택 기계 평탄화와 코드 생성 불변식(2부), 정적 모양 검사 안전성과 작은걸음 전방·후방 시뮬레이션 사슬(3부)을 끝까지 기계 검증합니다.",
        en: "Builds and proves a complete matrix-expression compiler in Lean 4: left-to-right error semantics and verified algebraic optimization (Part 1), stack-machine flattening and codegen invariants (Part 2), and shape safety with forward/backward small-step simulation (Part 3)."
      },
      highlights: [
        {
          ko: "Lean 4 입문 도구 상자(0장)와 다운로드 가능한 67개 실습 프로젝트(practice.zip) 포함",
          en: "Starts with a zero-prerequisite Chapter 0 Lean 4 toolkit plus 67 downloadable practice sheets"
        },
        {
          ko: "정상 값 보존뿐 아니라 첫 동적 오류 보존까지 끝에서 끝(end-to-end) 정리 사슬로 연결",
          en: "Proves preservation of both normal values and exact first runtime errors end to end"
        }
      ],
      quickLinks: [
        {
          kind: "read",
          label: { ko: "웹 교재 읽기", en: "Read Online" },
          urlKo: "https://maokami.github.io/lean4-compiler-verification/ko/",
          urlEn: "https://maokami.github.io/lean4-compiler-verification/"
        },
        {
          kind: "workbook",
          label: { ko: "실습 파일", en: "Practice Files" },
          urlKo: "https://maokami.github.io/lean4-compiler-verification/ko/practice/",
          urlEn: "https://maokami.github.io/lean4-compiler-verification/practice/"
        },
        {
          kind: "lean",
          label: { ko: "Lean 4 소스", en: "Lean 4 Sources" },
          urlKo: "https://maokami.github.io/lean4-compiler-verification/lean/",
          urlEn: "https://maokami.github.io/lean4-compiler-verification/lean/"
        },
        {
          kind: "glossary",
          label: { ko: "영한 용어집", en: "Glossary" },
          urlKo: "https://maokami.github.io/lean4-compiler-verification/ko/glossary/",
          urlEn: "https://maokami.github.io/lean4-compiler-verification/glossary/"
        }
      ],
      pdfCount: 8,
      tracks: ["track-2", "track-3"]
    },
    {
      id: "vliw-compiler-book",
      order: 7,
      code: "VLIW-ARCH",
      repo: "vliw-compiler-book",
      repoUrl: "https://github.com/Maokami/vliw-compiler-book",
      siteUrlKo: "https://maokami.github.io/vliw-compiler-book/",
      siteUrlEn: "https://maokami.github.io/vliw-compiler-book/",
      releaseJsonUrl: "https://maokami.github.io/vliw-compiler-book/release.json",
      languages: ["ko"],
      title: {
        ko: "VLIW 및 가속기 컴파일러 아키텍처",
        en: "VLIW & Accelerator Compiler Architecture"
      },
      subtitle: {
        ko: "예약표·리스트/모듈로 스케줄링·트레이스/하이퍼블록·클러스터·텐서 타일 파이프라인과 컴파일러 신뢰성",
        en: "List & Modulo Scheduling, Trace/Hyperblock Regions, Clustered VLIW, Tensor/Tile Lowering & Compiler Trust"
      },
      statsBadge: {
        ko: "5부 15장 + 부록 A·B · 인터랙티브 사이클 위젯 · 한국어 · A4 PDF 7권",
        en: "5 Parts · 15 Chapters + Appendices A & B · Cycle-Accurate Widgets · KO · 7 A4 PDFs"
      },
      summary: {
        ko: "하드웨어와 컴파일러 사이의 사이클 단위 계약(1부)에서 출발해 의존성 그래프·리스트/모듈로 스케줄링·레지스터 수명(2부), 분기 영역·클러스터·ISA(3부), AI 가속기 타일 더블 버퍼링과 비동기 큐(4부), 번역 검증(translation validation)과 공개 컴파일러 분석(5부)까지 다룹니다.",
        en: "Bridges hardware contracts and modern AI/DSP backend engineering: reservation tables (Part 1), dependence graphs, list/modulo scheduling, and register pressure (Part 2), hyperblocks and clustered VLIW (Part 3), async tile pipelines (Part 4), and schedule verification (Part 5)."
      },
      highlights: [
        {
          ko: "브라우저에서 지연·이슈 폭·버퍼 개수를 직접 조작하는 사이클 정확도 인터랙티브 스케줄러 내장",
          en: "Interactive cycle-accurate browser widgets for reservation tables, modulo II, and tile double-buffering"
        },
        {
          ko: "C 커널에서 Hexagon VLIW 패킷까지 끝까지 따라가는 부록 A·B 및 한 장 요약 시트 수록",
          en: "End-to-end C-to-Hexagon packet walkthroughs (Appendices A & B) plus a 1-page architecture cheatsheet"
        }
      ],
      quickLinks: [
        {
          kind: "read",
          label: { ko: "웹 교재 읽기", en: "Read Online (KO)" },
          urlKo: "https://maokami.github.io/vliw-compiler-book/",
          urlEn: "https://maokami.github.io/vliw-compiler-book/"
        },
        {
          kind: "workbook",
          label: { ko: "한 장 요약", en: "Cheatsheet" },
          urlKo: "https://maokami.github.io/vliw-compiler-book/course/cheatsheet.html",
          urlEn: "https://maokami.github.io/vliw-compiler-book/course/cheatsheet.html"
        },
        {
          kind: "glossary",
          label: { ko: "용어집", en: "Glossary" },
          urlKo: "https://maokami.github.io/vliw-compiler-book/course/glossary.html",
          urlEn: "https://maokami.github.io/vliw-compiler-book/course/glossary.html"
        },
        {
          kind: "repo",
          label: { ko: "GitHub", en: "GitHub" },
          urlKo: "https://github.com/Maokami/vliw-compiler-book",
          urlEn: "https://github.com/Maokami/vliw-compiler-book"
        }
      ],
      pdfCount: 7,
      tracks: ["track-3"]
    }
  ];
  var PREREQUISITE_EDGES = [
    {
      id: "edge-pl-to-ctic-pl",
      from: "programming-languages",
      to: "ctic-lean-pl",
      label: { ko: "구문 귀납 · 표시 의미론", en: "AST fold & denotation" },
      tracks: ["track-1", "track-4"]
    },
    {
      id: "edge-ctic-to-ctic-pl",
      from: "ctic-lean",
      to: "ctic-lean-pl",
      label: { ko: "공유 CTiC/ 보편성질", en: "Shared CTiC/ universal properties" },
      tracks: ["track-4"]
    },
    {
      id: "edge-pl-to-dt",
      from: "programming-languages",
      to: "lean4-dependent-types",
      label: { ko: "STLC · 논리 관계 정규화", en: "STLC & normalization" },
      tracks: ["track-2"]
    },
    {
      id: "edge-pl-to-cv",
      from: "programming-languages",
      to: "lean4-compiler-verification",
      label: { ko: "큰걸음/작은걸음 · 부록 A", en: "Big/small-step & App. A" },
      tracks: ["track-3"]
    },
    {
      id: "edge-dt-to-cv",
      from: "lean4-dependent-types",
      to: "lean4-compiler-verification",
      label: { ko: "Lean 4 귀납 증명 기법", en: "Lean 4 proof engineering" },
      tracks: ["track-2"]
    },
    {
      id: "edge-ctic-pl-to-deep",
      from: "ctic-lean-pl",
      to: "pl-deep-book",
      label: { ko: "ω-cpo · 고정점 → M6", en: "ω-cpo & Kleene lfp → M6" },
      tracks: ["track-1", "track-4"]
    },
    {
      id: "edge-pl-to-deep",
      from: "programming-languages",
      to: "pl-deep-book",
      label: { ko: "타입 · 효과 · PCF 기초", en: "Types, effects & PCF core" },
      tracks: ["track-1"]
    },
    {
      id: "edge-dt-to-deep",
      from: "lean4-dependent-types",
      to: "pl-deep-book",
      label: { ko: "의존 커널 · NbE → M5", en: "Dependent kernel → M5" },
      tracks: ["track-2"]
    },
    {
      id: "edge-cv-to-deep",
      from: "lean4-compiler-verification",
      to: "pl-deep-book",
      label: { ko: "시뮬레이션 → TB 검증 트랙", en: "Simulation → Part III TB" },
      tracks: ["track-2", "track-3"]
    },
    {
      id: "edge-cv-to-vliw",
      from: "lean4-compiler-verification",
      to: "vliw-compiler-book",
      label: { ko: "코드 생성 계약 → 14장 검증", en: "Compiler contract → Ch 14 trust" },
      tracks: ["track-3"]
    }
  ];
  var GUIDED_TRACKS = [
    {
      id: "track-1",
      number: "①",
      title: {
        ko: "PL 기초 → 연구 심화 트랙",
        en: "PL Foundations → Research Track"
      },
      shortLabel: {
        ko: "① PL 기초 → 연구 심화",
        en: "① PL Foundations → Research"
      },
      summary: {
        ko: "《프로그래밍 언어 이론》으로 실행·표시·공리적 의미론과 STLC·PCF를 다진 뒤, 《프로그래밍 언어의 수학》에서 초기 대수와 도메인 이론의 수학적 필연성을 확인하고, 《프로그램을 읽는 수학 (PL Deep Book)》의 분리 논리·세션 타입·약한 메모리 연구 주제로 진입합니다.",
        en: "Master operational, denotational, and axiomatic semantics in Programming Languages, uncover their initial-algebra and domain-theoretic foundations in Mathematics of PL, and advance to separation logic, session types, and weak memory in PL Deep Book."
      },
      sequence: ["programming-languages", "ctic-lean-pl", "pl-deep-book"],
      edgeIds: ["edge-pl-to-ctic-pl", "edge-pl-to-deep", "edge-ctic-pl-to-deep"]
    },
    {
      id: "track-2",
      number: "②",
      title: {
        ko: "Lean 4 기계화 · 타입 이론 트랙",
        en: "Lean 4 Mechanization & Type Theory Track"
      },
      shortLabel: {
        ko: "② Lean 4 기계화 · 타입 이론",
        en: "② Lean 4 & Type Theory"
      },
      summary: {
        ko: "단순 타입과 정규화(《프로그래밍 언어 이론》)에서 출발해 《만들며 배우는 의존 타입》의 44개 워크북으로 Π/Σ·Id-J·NbE 양방향 검사기를 직접 구현하고, 《Lean 4와 컴파일러 검증》과 《PL Deep Book》(137개 Lean 모듈)으로 대규모 기계화 증명 역량을 완성합니다.",
        en: "Progress from STLC mechanization in Programming Languages to building a verified NbE bidirectional dependent type checker across 44 workbooks, then scale up to end-to-end compiler proofs and PL Deep Book’s 137 Lean 4 modules."
      },
      sequence: [
        "programming-languages",
        "lean4-dependent-types",
        "lean4-compiler-verification",
        "pl-deep-book"
      ],
      edgeIds: ["edge-pl-to-dt", "edge-dt-to-cv", "edge-dt-to-deep", "edge-cv-to-deep"]
    },
    {
      id: "track-3",
      number: "③",
      title: {
        ko: "검증 · 시스템 컴파일러 트랙",
        en: "Verified & Systems Compiler Track"
      },
      shortLabel: {
        ko: "③ 검증 · 시스템 컴파일러",
        en: "③ Verified & Systems Compilers"
      },
      summary: {
        ko: "《프로그래밍 언어 이론》 1부·부록 A의 스택 기계 컴파일러와 정적 분석에서 시작해, 《Lean 4와 컴파일러 검증》에서 전방·후방 시뮬레이션 사슬을 증명하고, 《VLIW 및 가속기 컴파일러 아키텍처》에서 실제 패킷·타일 스케줄링과 번역 검증(Ch 14), 《PL Deep Book》 Part III 다단계 컴파일러 검증으로 확장합니다.",
        en: "Start from IMP compilation and static analysis (Appendix A), prove forward/backward simulation in Compiler Verification in Lean 4, engineer cycle-accurate VLIW & AI tile schedulers with translation validation, and cap off with multi-pass verified compilation."
      },
      sequence: [
        "programming-languages",
        "lean4-compiler-verification",
        "vliw-compiler-book",
        "pl-deep-book"
      ],
      edgeIds: ["edge-pl-to-cv", "edge-cv-to-vliw", "edge-cv-to-deep"]
    },
    {
      id: "track-4",
      number: "④",
      title: {
        ko: "수리 의미론 · 범주론 트랙",
        en: "Mathematical Semantics & Category Theory Track"
      },
      shortLabel: {
        ko: "④ 수리 의미론 · 범주론",
        en: "④ Mathematical Semantics & CT"
      },
      summary: {
        ko: "Emily Riehl 원전을 따르는 《맥락 속의 범주론》으로 사상·함자·자연변환·보편성질을 익히고, 공유 CTiC/ 라이브러리로 연결된 《프로그래밍 언어의 수학》에서 Reynolds의 초기 대수·Kleene 고정점 의미론을 구성한 뒤, 《프로그래밍 언어 이론》 3부(PCF)와 《PL Deep Book》 M6 표시 의미론으로 심화합니다.",
        en: "Learn categories, functors, naturality, and universal properties with Riehl’s Category Theory in Context, cross directly via the shared CTiC/ Lean 4 library into Reynolds’s initial-algebra and domain semantics, and connect to PCF full abstraction and domain theory."
      },
      sequence: ["ctic-lean", "ctic-lean-pl", "programming-languages", "pl-deep-book"],
      edgeIds: ["edge-ctic-to-ctic-pl", "edge-pl-to-ctic-pl", "edge-ctic-pl-to-deep"]
    }
  ];
  var GH_RELEASE = (repo, filename) => `https://github.com/Maokami/${repo}/releases/download/pdf-latest/${filename}`;
  var PDF_VOLUMES = [
    // 1. programming-languages (10 PDFs)
    {
      id: "pdf-pl-book-ko",
      bookId: "programming-languages",
      repo: "programming-languages",
      filename: "pl-book-ko.pdf",
      url: GH_RELEASE("programming-languages", "pl-book-ko.pdf"),
      lang: "ko",
      volumeKind: "full",
      label: { ko: "전체 합본 (한국어판)", en: "Complete Book (Korean Edition)" },
      scope: { ko: "표지 · 차례 · 1–3부(1–37장) · 부록 A(A.1–A.7) · 참조 카드", en: "Full Book: Parts 1–3, Appendix A & Reference Cards" }
    },
    {
      id: "pdf-pl-book-en",
      bookId: "programming-languages",
      repo: "programming-languages",
      filename: "pl-book-en.pdf",
      url: GH_RELEASE("programming-languages", "pl-book-en.pdf"),
      lang: "en",
      volumeKind: "full",
      label: { ko: "전체 합본 (영문판)", en: "Complete Book (English Edition)" },
      scope: { ko: "Full Book · Parts 1–3 (Sessions 1–37) · Appendix A · Cards", en: "Full Book: Parts 1–3 (Sessions 1–37), Appendix A & Cards" }
    },
    {
      id: "pdf-pl-part1-ko",
      bookId: "programming-languages",
      repo: "programming-languages",
      filename: "pl-part1-ko.pdf",
      url: GH_RELEASE("programming-languages", "pl-part1-ko.pdf"),
      lang: "ko",
      volumeKind: "part",
      label: { ko: "제1부 · IMP와 세 가지 의미론", en: "Part 1 · IMP and Three Semantics (KO)" },
      scope: { ko: "1–13장 · 실행·표시·Hoare 공리적 의미론과 동치", en: "Chapters 1–13 · Operational, Denotational & Hoare Semantics" }
    },
    {
      id: "pdf-pl-part1-en",
      bookId: "programming-languages",
      repo: "programming-languages",
      filename: "pl-part1-en.pdf",
      url: GH_RELEASE("programming-languages", "pl-part1-en.pdf"),
      lang: "en",
      volumeKind: "part",
      label: { ko: "Part 1 · IMP and Three Semantics (영문)", en: "Part 1 · IMP and Three Semantics (EN)" },
      scope: { ko: "Sessions 1–13 · IMP Language Card 포함", en: "Sessions 1–13 + IMP Language Card" }
    },
    {
      id: "pdf-pl-part2-ko",
      bookId: "programming-languages",
      repo: "programming-languages",
      filename: "pl-part2-ko.pdf",
      url: GH_RELEASE("programming-languages", "pl-part2-ko.pdf"),
      lang: "ko",
      volumeKind: "part",
      label: { ko: "제2부 · 함수와 타입", en: "Part 2 · Functions and Types (KO)" },
      scope: { ko: "14–29장 · λ-계산, STLC, 다형성, 서브타이핑, 참조와 예외", en: "Chapters 14–29 · Lambda Calculus, STLC, Subtyping & Effects" }
    },
    {
      id: "pdf-pl-part2-en",
      bookId: "programming-languages",
      repo: "programming-languages",
      filename: "pl-part2-en.pdf",
      url: GH_RELEASE("programming-languages", "pl-part2-en.pdf"),
      lang: "en",
      volumeKind: "part",
      label: { ko: "Part 2 · Functions and Types (영문)", en: "Part 2 · Functions and Types (EN)" },
      scope: { ko: "Sessions 14–29 · Lambda Language Card 포함", en: "Sessions 14–29 + Lambda Language Card" }
    },
    {
      id: "pdf-pl-part3-ko",
      bookId: "programming-languages",
      repo: "programming-languages",
      filename: "pl-part3-ko.pdf",
      url: GH_RELEASE("programming-languages", "pl-part3-ko.pdf"),
      lang: "ko",
      volumeKind: "part",
      label: { ko: "제3부 · 논리 관계와 PCF", en: "Part 3 · Logical Relations and PCF (KO)" },
      scope: { ko: "30–37장 · 정규화, 표현 독립성, 도메인, PCF 적절성·완전 추상화", en: "Chapters 30–37 · Logical Relations, Domains & PCF Adequacy" }
    },
    {
      id: "pdf-pl-part3-en",
      bookId: "programming-languages",
      repo: "programming-languages",
      filename: "pl-part3-en.pdf",
      url: GH_RELEASE("programming-languages", "pl-part3-en.pdf"),
      lang: "en",
      volumeKind: "part",
      label: { ko: "Part 3 · Logical Relations and PCF (영문)", en: "Part 3 · Logical Relations and PCF (EN)" },
      scope: { ko: "Sessions 30–37 · Logical Relations & PCF", en: "Sessions 30–37 · Logical Relations & PCF" }
    },
    {
      id: "pdf-pl-appendix-a-ko",
      bookId: "programming-languages",
      repo: "programming-languages",
      filename: "pl-appendix-a-ko.pdf",
      url: GH_RELEASE("programming-languages", "pl-appendix-a-ko.pdf"),
      lang: "ko",
      volumeKind: "appendix",
      label: { ko: "부록 A · IMP 컴파일러와 정적 분석", en: "Appendix A · IMP Compiler & Static Analysis (KO)" },
      scope: { ko: "부록 A.1–A.7 · 스택 기계 컴파일러 검증 및 요약 해석", en: "Appendix A.1–A.7 + Stack Machine Card" }
    },
    {
      id: "pdf-pl-appendix-a-en",
      bookId: "programming-languages",
      repo: "programming-languages",
      filename: "pl-appendix-a-en.pdf",
      url: GH_RELEASE("programming-languages", "pl-appendix-a-en.pdf"),
      lang: "en",
      volumeKind: "appendix",
      label: { ko: "Appendix A · IMP Compiler & Static Analysis (영문)", en: "Appendix A · IMP Compiler & Static Analysis (EN)" },
      scope: { ko: "Appendix A.1–A.7 · Stack Machine Card 포함", en: "Appendix A.1–A.7 + Stack Machine Card" }
    },
    // 2. pl-deep-book (8 PDFs)
    {
      id: "pdf-deep-book-ko",
      bookId: "pl-deep-book",
      repo: "pl-deep-book",
      filename: "deep-book-ko.pdf",
      url: GH_RELEASE("pl-deep-book", "deep-book-ko.pdf"),
      lang: "ko",
      volumeKind: "full",
      label: { ko: "전체 합본 (한국어판)", en: "Complete Book (Korean Edition)" },
      scope: { ko: "Part I–III 전 43장 (W01–W08, M2–M8, TB-1–TB-6)", en: "Complete Parts I–III (All 43 Core Chapters)" }
    },
    {
      id: "pdf-deep-book-en",
      bookId: "pl-deep-book",
      repo: "pl-deep-book",
      filename: "deep-book-en.pdf",
      url: GH_RELEASE("pl-deep-book", "deep-book-en.pdf"),
      lang: "en",
      volumeKind: "full",
      label: { ko: "전체 합본 (영문판)", en: "Complete Book (English Edition)" },
      scope: { ko: "Complete Parts I–III (W01–W08, M2–M8, TB-1–TB-6)", en: "Complete Parts I–III (All 43 Core Chapters)" }
    },
    {
      id: "pdf-deep-part1-ko",
      bookId: "pl-deep-book",
      repo: "pl-deep-book",
      filename: "deep-book-part1-ko.pdf",
      url: GH_RELEASE("pl-deep-book", "deep-book-part1-ko.pdf"),
      lang: "ko",
      volumeKind: "part",
      label: { ko: "Part I · 증명의 기초와 귀납 구조", en: "Part I · Foundations of Proof & Induction (KO)" },
      scope: { ko: "W01–W08 (8개 장) · 자연연역, 커리–하워드, 1차 논리, 결정 불가능성", en: "W01–W08 · Logic, Curry–Howard & Computability" }
    },
    {
      id: "pdf-deep-part1-en",
      bookId: "pl-deep-book",
      repo: "pl-deep-book",
      filename: "deep-book-part1-en.pdf",
      url: GH_RELEASE("pl-deep-book", "deep-book-part1-en.pdf"),
      lang: "en",
      volumeKind: "part",
      label: { ko: "Part I · Foundations of Proof & Inductive Structure (영문)", en: "Part I · Foundations of Proof & Inductive Structure (EN)" },
      scope: { ko: "W01–W08 · Natural Deduction, Curry–Howard & Undecidability", en: "W01–W08 · Natural Deduction, Curry–Howard & Undecidability" }
    },
    {
      id: "pdf-deep-part2-ko",
      bookId: "pl-deep-book",
      repo: "pl-deep-book",
      filename: "deep-book-part2-ko.pdf",
      url: GH_RELEASE("pl-deep-book", "deep-book-part2-ko.pdf"),
      lang: "ko",
      volumeKind: "part",
      label: { ko: "Part II · 핵심 프로그래밍 언어 이론", en: "Part II · Core Programming Language Theory (KO)" },
      scope: { ko: "M2–M8 (29개 장) · System F, 논리 관계, 의존 커널, 도메인, 분리 논리, 세션 타입", en: "M2–M8 (29 Chapters) · Types, Logical Relations, Domains & Separation Logic" }
    },
    {
      id: "pdf-deep-part2-en",
      bookId: "pl-deep-book",
      repo: "pl-deep-book",
      filename: "deep-book-part2-en.pdf",
      url: GH_RELEASE("pl-deep-book", "deep-book-part2-en.pdf"),
      lang: "en",
      volumeKind: "part",
      label: { ko: "Part II · Core Programming Language Theory (영문)", en: "Part II · Core Programming Language Theory (EN)" },
      scope: { ko: "M2–M8 (29 Chapters) · System F, Logical Relations, Domains, Separation Logic", en: "M2–M8 (29 Chapters) · System F, Logical Relations, Domains & Separation Logic" }
    },
    {
      id: "pdf-deep-part3-ko",
      bookId: "pl-deep-book",
      repo: "pl-deep-book",
      filename: "deep-book-part3-ko.pdf",
      url: GH_RELEASE("pl-deep-book", "deep-book-part3-ko.pdf"),
      lang: "ko",
      volumeKind: "part",
      label: { ko: "Part III · 심화 연구 트랙", en: "Part III · Advanced Semantics & Verified Compiler Track (KO)" },
      scope: { ko: "TB-1–TB-6 (6개 장) · 동시성·약한 메모리 모형·다단계 검증 컴파일러", en: "TB-1–TB-6 · Weak Memory & Multi-Pass Verified Compilation" }
    },
    {
      id: "pdf-deep-part3-en",
      bookId: "pl-deep-book",
      repo: "pl-deep-book",
      filename: "deep-book-part3-en.pdf",
      url: GH_RELEASE("pl-deep-book", "deep-book-part3-en.pdf"),
      lang: "en",
      volumeKind: "part",
      label: { ko: "Part III · Advanced Semantics & Verified Compiler Track (영문)", en: "Part III · Advanced Semantics & Verified Compiler Track (EN)" },
      scope: { ko: "TB-1–TB-6 · Concurrency, Weak Memory & Verified Compilers", en: "TB-1–TB-6 · Concurrency, Weak Memory & Verified Compilers" }
    },
    // 3. ctic-lean/pl/ (1 PDF)
    {
      id: "pdf-ctic-pl-book-ko",
      bookId: "ctic-lean-pl",
      repo: "ctic-lean",
      filename: "ctic-pl-book-ko.pdf",
      url: "https://maokami.github.io/ctic-lean/print/ctic-pl-book-ko.pdf",
      lang: "ko",
      volumeKind: "full",
      label: { ko: "전체 합본 · 프로그래밍 언어의 수학", en: "Complete Book · Mathematics of Programming Languages (KO)" },
      scope: { ko: "준비 장 · 1장(§1.1–1.7) · PL 연결 A(A.1–A.3) · 용어집", en: "Preliminaries, Ch 1 (§1.1–1.7), PL Interlude A & Glossary" }
    },
    // 4. ctic-lean/ (1 PDF)
    {
      id: "pdf-ctic-book-ko",
      bookId: "ctic-lean",
      repo: "ctic-lean",
      filename: "ctic-book-ko.pdf",
      url: "https://maokami.github.io/ctic-lean/print/ctic-book-ko.pdf",
      lang: "ko",
      volumeKind: "full",
      label: { ko: "전체 합본 · 맥락 속의 범주론", en: "Complete Book · Category Theory in Context (KO)" },
      scope: { ko: "Lean 입문 · 1장(§1.1–1.7) · 용어집 · 참고문헌", en: "Reading Lean, Ch 1 (§1.1–1.7), Glossary & Bibliography" }
    },
    // 5. lean4-dependent-types (10 PDFs)
    {
      id: "pdf-dt-book-ko",
      bookId: "lean4-dependent-types",
      repo: "lean4-dependent-types",
      filename: "dt-book-ko.pdf",
      url: GH_RELEASE("lean4-dependent-types", "dt-book-ko.pdf"),
      lang: "ko",
      volumeKind: "full",
      label: { ko: "전체 합본 (한국어판)", en: "Complete Book (Korean Edition)" },
      scope: { ko: "1–4부 전 11장 · 영한 용어집 · 출처와 라이선스", en: "Full Book: Parts 1–4 (Chapters 1–11), Glossary & Sources" }
    },
    {
      id: "pdf-dt-book-en",
      bookId: "lean4-dependent-types",
      repo: "lean4-dependent-types",
      filename: "dt-book-en.pdf",
      url: GH_RELEASE("lean4-dependent-types", "dt-book-en.pdf"),
      lang: "en",
      volumeKind: "full",
      label: { ko: "전체 합본 (영문판)", en: "Complete Book (English Edition)" },
      scope: { ko: "Full Book · Parts 1–4 (Chapters 1–11) · Glossary & Sources", en: "Full Book: Parts 1–4 (Chapters 1–11), Glossary & Sources" }
    },
    {
      id: "pdf-dt-part1-ko",
      bookId: "lean4-dependent-types",
      repo: "lean4-dependent-types",
      filename: "dt-part1-ko.pdf",
      url: GH_RELEASE("lean4-dependent-types", "dt-part1-ko.pdf"),
      lang: "ko",
      volumeKind: "part",
      label: { ko: "제1부 · 실행과 타입", en: "Part 1 · Execution and Types (KO)" },
      scope: { ko: "1–3장 · 단순 언어, 타입 안전성, 논리 관계 정규화", en: "Chapters 1–3 · Simple Language, Safety & Normalization" }
    },
    {
      id: "pdf-dt-part1-en",
      bookId: "lean4-dependent-types",
      repo: "lean4-dependent-types",
      filename: "dt-part1-en.pdf",
      url: GH_RELEASE("lean4-dependent-types", "dt-part1-en.pdf"),
      lang: "en",
      volumeKind: "part",
      label: { ko: "Part 1 · Execution and Types (영문)", en: "Part 1 · Execution and Types (EN)" },
      scope: { ko: "Chapters 1–3 · Execution, Type Safety & Normalization", en: "Chapters 1–3 · Execution, Type Safety & Normalization" }
    },
    {
      id: "pdf-dt-part2-ko",
      bookId: "lean4-dependent-types",
      repo: "lean4-dependent-types",
      filename: "dt-part2-ko.pdf",
      url: GH_RELEASE("lean4-dependent-types", "dt-part2-ko.pdf"),
      lang: "ko",
      volumeKind: "part",
      label: { ko: "제2부 · 값에 의존하는 타입", en: "Part 2 · Types That Depend on Values (KO)" },
      scope: { ko: "4–7장 · Π/Σ, 다형성, 정체성 타입 Id-J, 우주 계층", en: "Chapters 4–7 · Π/Σ Types, Polymorphism, Id-J & Universes" }
    },
    {
      id: "pdf-dt-part2-en",
      bookId: "lean4-dependent-types",
      repo: "lean4-dependent-types",
      filename: "dt-part2-en.pdf",
      url: GH_RELEASE("lean4-dependent-types", "dt-part2-en.pdf"),
      lang: "en",
      volumeKind: "part",
      label: { ko: "Part 2 · Types That Depend on Values (영문)", en: "Part 2 · Types That Depend on Values (EN)" },
      scope: { ko: "Chapters 4–7 · Π/Σ, Polymorphism, Id-J & Universes", en: "Chapters 4–7 · Π/Σ, Polymorphism, Id-J & Universes" }
    },
    {
      id: "pdf-dt-part3-ko",
      bookId: "lean4-dependent-types",
      repo: "lean4-dependent-types",
      filename: "dt-part3-ko.pdf",
      url: GH_RELEASE("lean4-dependent-types", "dt-part3-ko.pdf"),
      lang: "ko",
      volumeKind: "part",
      label: { ko: "제3부 · 검증된 양방향 타입 검사기", en: "Part 3 · A Verified Bidirectional Type Checker (KO)" },
      scope: { ko: "8–9장 · NbE 정규화와 양방향 타입 검사기 건전성 증명", en: "Chapters 8–9 · NbE & Bidirectional Type Checker Soundness" }
    },
    {
      id: "pdf-dt-part3-en",
      bookId: "lean4-dependent-types",
      repo: "lean4-dependent-types",
      filename: "dt-part3-en.pdf",
      url: GH_RELEASE("lean4-dependent-types", "dt-part3-en.pdf"),
      lang: "en",
      volumeKind: "part",
      label: { ko: "Part 3 · A Type Checker (영문)", en: "Part 3 · A Type Checker (EN)" },
      scope: { ko: "Chapters 8–9 · NbE & Bidirectional Checker Soundness", en: "Chapters 8–9 · NbE & Bidirectional Checker Soundness" }
    },
    {
      id: "pdf-dt-part4-ko",
      bookId: "lean4-dependent-types",
      repo: "lean4-dependent-types",
      filename: "dt-part4-ko.pdf",
      url: GH_RELEASE("lean4-dependent-types", "dt-part4-ko.pdf"),
      lang: "ko",
      volumeKind: "part",
      label: { ko: "제4부 · 귀납과 안전성", en: "Part 4 · Induction and Safety (KO)" },
      scope: { ko: "10–11장 · 색인 귀납 가족, 병렬 환원 합류성, 커널 실행 안전성", en: "Chapters 10–11 · Indexed Inductives, Confluence & Kernel Safety" }
    },
    {
      id: "pdf-dt-part4-en",
      bookId: "lean4-dependent-types",
      repo: "lean4-dependent-types",
      filename: "dt-part4-en.pdf",
      url: GH_RELEASE("lean4-dependent-types", "dt-part4-en.pdf"),
      lang: "en",
      volumeKind: "part",
      label: { ko: "Part 4 · Induction and Safety (영문)", en: "Part 4 · Induction and Safety (EN)" },
      scope: { ko: "Chapters 10–11 · Indexed Inductives, Confluence & Safety", en: "Chapters 10–11 · Indexed Inductives, Confluence & Safety" }
    },
    // 6. lean4-compiler-verification (8 PDFs)
    {
      id: "pdf-cv-book-ko",
      bookId: "lean4-compiler-verification",
      repo: "lean4-compiler-verification",
      filename: "cv-book-ko.pdf",
      url: GH_RELEASE("lean4-compiler-verification", "cv-book-ko.pdf"),
      lang: "ko",
      volumeKind: "full",
      label: { ko: "전체 합본 (한국어판)", en: "Complete Book (Korean Edition)" },
      scope: { ko: "서문 · 0장 · 제1–3부(1–10장) · 영한 용어집", en: "Full Book: Preface, Ch 00–10 & Glossary" }
    },
    {
      id: "pdf-cv-book-en",
      bookId: "lean4-compiler-verification",
      repo: "lean4-compiler-verification",
      filename: "cv-book-en.pdf",
      url: GH_RELEASE("lean4-compiler-verification", "cv-book-en.pdf"),
      lang: "en",
      volumeKind: "full",
      label: { ko: "전체 합본 (영문판)", en: "Complete Book (English Edition)" },
      scope: { ko: "Full Book · Preface, Chapters 0–10 & Glossary", en: "Full Book: Preface, Chapters 0–10 & Glossary" }
    },
    {
      id: "pdf-cv-part1-ko",
      bookId: "lean4-compiler-verification",
      repo: "lean4-compiler-verification",
      filename: "cv-part1-ko.pdf",
      url: GH_RELEASE("lean4-compiler-verification", "cv-part1-ko.pdf"),
      lang: "ko",
      volumeKind: "part",
      label: { ko: "제1부 · 식의 의미와 검증된 최적화기", en: "Part 1 · The Meaning of Expressions (KO)" },
      scope: { ko: "1–5장 · 행렬 식 평가, 첫 오류 의미론, 규칙 귀납, 대수적 최적화기", en: "Chapters 1–5 · Error Semantics, Rule Induction & Optimizer" }
    },
    {
      id: "pdf-cv-part1-en",
      bookId: "lean4-compiler-verification",
      repo: "lean4-compiler-verification",
      filename: "cv-part1-en.pdf",
      url: GH_RELEASE("lean4-compiler-verification", "cv-part1-en.pdf"),
      lang: "en",
      volumeKind: "part",
      label: { ko: "Part 1 · The Meaning of Expressions (영문)", en: "Part 1 · The Meaning of Expressions (EN)" },
      scope: { ko: "Chapters 1–5 · Big-Step Semantics & Verified Optimizer", en: "Chapters 1–5 · Big-Step Semantics & Verified Optimizer" }
    },
    {
      id: "pdf-cv-part2-ko",
      bookId: "lean4-compiler-verification",
      repo: "lean4-compiler-verification",
      filename: "cv-part2-ko.pdf",
      url: GH_RELEASE("lean4-compiler-verification", "cv-part2-ko.pdf"),
      lang: "ko",
      volumeKind: "part",
      label: { ko: "제2부 · 기계로 옮기기", en: "Part 2 · Translating to a Machine (KO)" },
      scope: { ko: "6–7장 · 스택 기계 순차 실행과 평탄화 코드 생성 정확성", en: "Chapters 6–7 · Stack Machine & Code Generation Correctness" }
    },
    {
      id: "pdf-cv-part2-en",
      bookId: "lean4-compiler-verification",
      repo: "lean4-compiler-verification",
      filename: "cv-part2-en.pdf",
      url: GH_RELEASE("lean4-compiler-verification", "cv-part2-en.pdf"),
      lang: "en",
      volumeKind: "part",
      label: { ko: "Part 2 · Translating to a Machine (영문)", en: "Part 2 · Translating to a Machine (EN)" },
      scope: { ko: "Chapters 6–7 · Stack Machine & Flattening Codegen", en: "Chapters 6–7 · Stack Machine & Flattening Codegen" }
    },
    {
      id: "pdf-cv-part3-ko",
      bookId: "lean4-compiler-verification",
      repo: "lean4-compiler-verification",
      filename: "cv-part3-ko.pdf",
      url: GH_RELEASE("lean4-compiler-verification", "cv-part3-ko.pdf"),
      lang: "ko",
      volumeKind: "part",
      label: { ko: "제3부 · 안전성과 시뮬레이션", en: "Part 3 · Safety and Simulation (KO)" },
      scope: { ko: "8–10장 · 정적 모양 검사, 작은걸음 기계 의미론, 전방·후방 시뮬레이션", en: "Chapters 8–10 · Shape Safety & Forward/Backward Simulation" }
    },
    {
      id: "pdf-cv-part3-en",
      bookId: "lean4-compiler-verification",
      repo: "lean4-compiler-verification",
      filename: "cv-part3-en.pdf",
      url: GH_RELEASE("lean4-compiler-verification", "cv-part3-en.pdf"),
      lang: "en",
      volumeKind: "part",
      label: { ko: "Part 3 · Safety and Simulation (영문)", en: "Part 3 · Safety and Simulation (EN)" },
      scope: { ko: "Chapters 8–10 · Shape Checking & Simulation Theorems", en: "Chapters 8–10 · Shape Checking & Simulation Theorems" }
    },
    // 7. vliw-compiler-book (7 PDFs)
    {
      id: "pdf-vliw-book-ko",
      bookId: "vliw-compiler-book",
      repo: "vliw-compiler-book",
      filename: "vliw-book-ko.pdf",
      url: GH_RELEASE("vliw-compiler-book", "vliw-book-ko.pdf"),
      lang: "ko",
      volumeKind: "full",
      label: { ko: "전체 합본 · VLIW 컴파일러 교재", en: "Complete Book · VLIW Compiler Architecture (KO)" },
      scope: { ko: "제1–5부(1–15장) · 부록 A·B · 한 장 요약 · 용어집 · 참고문헌", en: "Full Book: Parts 1–5 (Ch 1–15), Appendices A & B, Cheatsheet & Glossary" }
    },
    {
      id: "pdf-vliw-part1-ko",
      bookId: "vliw-compiler-book",
      repo: "vliw-compiler-book",
      filename: "vliw-part1-ko.pdf",
      url: GH_RELEASE("vliw-compiler-book", "vliw-part1-ko.pdf"),
      lang: "ko",
      volumeKind: "part",
      label: { ko: "제1부 · 기계와 계약", en: "Part 1 · The Machine & Contract (KO)" },
      scope: { ko: "1–3장 · ILP, 지연·점유·예약표, 하드웨어와 컴파일러의 계약", en: "Chapters 1–3 · ILP, Reservation Tables & Hardware Contracts" }
    },
    {
      id: "pdf-vliw-part2-ko",
      bookId: "vliw-compiler-book",
      repo: "vliw-compiler-book",
      filename: "vliw-part2-ko.pdf",
      url: GH_RELEASE("vliw-compiler-book", "vliw-part2-ko.pdf"),
      lang: "ko",
      volumeKind: "part",
      label: { ko: "제2부 · 블록과 루프 스케줄링", en: "Part 2 · Basic Blocks & Loop Scheduling (KO)" },
      scope: { ko: "4–7장 · 의존성 그래프, 리스트·모듈로 스케줄링, 레지스터 수명", en: "Chapters 4–7 · Dependence Graphs, List/Modulo Scheduling & Registers" }
    },
    {
      id: "pdf-vliw-part3-ko",
      bookId: "vliw-compiler-book",
      repo: "vliw-compiler-book",
      filename: "vliw-part3-ko.pdf",
      url: GH_RELEASE("vliw-compiler-book", "vliw-part3-ko.pdf"),
      lang: "ko",
      volumeKind: "part",
      label: { ko: "제3부 · 일반 VLIW 확장", en: "Part 3 · General VLIW Extensions (KO)" },
      scope: { ko: "8–11장 · 트레이스/하이퍼블록, 루프 메모리 의존, 클러스터, ISA", en: "Chapters 8–11 · Regions, Loop Aliasing, Clusters & ISA Support" }
    },
    {
      id: "pdf-vliw-part4-ko",
      bookId: "vliw-compiler-book",
      repo: "vliw-compiler-book",
      filename: "vliw-part4-ko.pdf",
      url: GH_RELEASE("vliw-compiler-book", "vliw-part4-ko.pdf"),
      lang: "ko",
      volumeKind: "part",
      label: { ko: "제4부 · AI · 텐서 가속기", en: "Part 4 · AI & Tensor Accelerators (KO)" },
      scope: { ko: "12–13장 · 타일 파이프라인·더블 버퍼링, 비동기 DMA와 완료 플래그", en: "Chapters 12–13 · Tile Pipelines, Double Buffering & Async Queues" }
    },
    {
      id: "pdf-vliw-part5-ko",
      bookId: "vliw-compiler-book",
      repo: "vliw-compiler-book",
      filename: "vliw-part5-ko.pdf",
      url: GH_RELEASE("vliw-compiler-book", "vliw-part5-ko.pdf"),
      lang: "ko",
      volumeKind: "part",
      label: { ko: "제5부 · 신뢰와 현재", en: "Part 5 · Compiler Trust & State of the Art (KO)" },
      scope: { ko: "14–15장 · 스케줄 번역 검증·최적성 탐색과 공개 구현/연구 지도", en: "Chapters 14–15 · Translation Validation, Optimality & Open Compilers" }
    },
    {
      id: "pdf-vliw-appendix-ko",
      bookId: "vliw-compiler-book",
      repo: "vliw-compiler-book",
      filename: "vliw-appendix-ko.pdf",
      url: GH_RELEASE("vliw-compiler-book", "vliw-appendix-ko.pdf"),
      lang: "ko",
      volumeKind: "appendix",
      label: { ko: "부록 A·B · 종합 워크스루와 용어집", en: "Appendices A & B · End-to-End Walkthroughs & Glossary (KO)" },
      scope: { ko: "부록 A(C에서 패킷까지) · 부록 B(Hexagon 실습) · 한 장 요약 · 용어집", en: "Appendix A, Appendix B (Hexagon), Cheatsheet & Glossary" }
    }
  ];

  // ts/portal.ts
  var STORAGE_THEME_KEY = "ocw-series:theme";
  var STORAGE_LANG_KEY = "ocw-series:lang";
  var STORAGE_TRACK_KEY = "ocw-series:track";
  function loadSeriesIndex(state, fetchFn) {
    if (state.indexPayload) {
      state.indexError = false;
      return Promise.resolve(state.indexPayload);
    }
    if (state.indexLoading) {
      return state.indexLoading;
    }
    state.indexError = false;
    const pending = (async () => {
      try {
        const res = await fetchFn("assets/series-index.json", {
          headers: { Accept: "application/json" }
        });
        if (!res.ok) {
          state.indexError = true;
          return null;
        }
        const data = await res.json();
        if (!data || !Array.isArray(data.entries)) {
          state.indexError = true;
          return null;
        }
        state.indexPayload = data;
        state.indexError = false;
        return data;
      } catch {
        state.indexError = true;
        return null;
      } finally {
        state.indexLoading = null;
      }
    })();
    state.indexLoading = pending;
    return pending;
  }
  var BOOK_MAP = new Map(
    SERIES_BOOKS.map((book) => [book.id, book])
  );
  function readStorage(key) {
    try {
      return window.localStorage.getItem(key);
    } catch {
      return null;
    }
  }
  function writeStorage(key, value) {
    try {
      window.localStorage.setItem(key, value);
    } catch {
    }
  }
  function parseTheme(raw) {
    return raw === "light" || raw === "dark" || raw === "system" ? raw : "system";
  }
  function parseLang(raw) {
    return raw === "en" || raw === "ko" ? raw : "ko";
  }
  function parseTrack(raw) {
    return raw === "track-1" || raw === "track-2" || raw === "track-3" || raw === "track-4" ? raw : "all";
  }
  function kindBadgeLabel(kind, lang) {
    switch (kind) {
      case "book":
        return lang === "ko" ? "교재" : "Book";
      case "part":
        return lang === "ko" ? "부 길잡이" : "Part";
      case "chapter":
        return lang === "ko" ? "장·절" : "Chapter";
      case "glossary":
        return lang === "ko" ? "용어집·카드" : "Reference";
      case "lean-source":
        return "Lean 4";
      case "workbook":
        return lang === "ko" ? "워크북" : "Workbook";
      case "pdf":
        return "A4 PDF";
    }
  }
  function initSeriesPortal() {
    const root = document.documentElement;
    const mediaDark = typeof window.matchMedia === "function" ? window.matchMedia("(prefers-color-scheme: dark)") : null;
    const state = {
      theme: parseTheme(root.getAttribute("data-theme-mode") ?? readStorage(STORAGE_THEME_KEY)),
      lang: parseLang(root.getAttribute("data-lang") ?? readStorage(STORAGE_LANG_KEY)),
      track: parseTrack(readStorage(STORAGE_TRACK_KEY)),
      hoveredBook: null,
      pdfLang: "all",
      pdfVolume: "all",
      searchQuery: "",
      searchCategory: "all",
      activeResultIndex: 0,
      indexPayload: null,
      indexLoading: null,
      indexError: false
    };
    function applyTheme(mode, persist) {
      state.theme = mode;
      root.setAttribute("data-theme-mode", mode);
      const systemPrefersDark = mediaDark ? mediaDark.matches : false;
      const isDark = mode === "dark" || mode === "system" && systemPrefersDark;
      if (isDark) {
        root.setAttribute("data-textbook-dark", "");
      } else {
        root.removeAttribute("data-textbook-dark");
      }
      if (persist) {
        writeStorage(STORAGE_THEME_KEY, mode);
      }
      const themeButtons = document.querySelectorAll("[data-set-theme]");
      themeButtons.forEach((btn) => {
        const btnMode = btn.getAttribute("data-set-theme");
        const active = btnMode === mode;
        btn.setAttribute("aria-pressed", active ? "true" : "false");
        btn.classList.toggle("is-active", active);
      });
    }
    if (mediaDark) {
      mediaDark.addEventListener("change", () => {
        if (state.theme === "system") {
          applyTheme("system", false);
        }
      });
    }
    document.querySelectorAll("[data-set-theme]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const targetMode = parseTheme(btn.getAttribute("data-set-theme"));
        applyTheme(targetMode, true);
      });
    });
    function syncLanguageAwareLinks(lang) {
      document.querySelectorAll("a[data-href-ko][data-href-en]").forEach((anchor) => {
        const nextHref = anchor.getAttribute(lang === "ko" ? "data-href-ko" : "data-href-en");
        if (nextHref) {
          anchor.href = nextHref;
        }
      });
      const paletteInput2 = document.querySelector("#palette-input");
      if (paletteInput2) {
        paletteInput2.placeholder = lang === "ko" ? "7권 전체 장·절, Lean 4 모듈, 용어집, 워크북, 45권 PDF 검색… (예: Kleene, NbE, 분리 논리, W04, 모듈로)" : "Search 155+ chapters, Lean 4 modules, glossaries, workbooks & 45 PDFs… (e.g. Kleene, NbE, Separation Logic)";
      }
      document.title = lang === "ko" ? "프로그래밍 언어 · 형식 검증 · 컴파일러 오픈코스웨어 시리즈 (7권 통합 허브)" : "Programming Languages, Formal Verification & Compiler OpenCourseWare Series";
    }
    function applyLang(lang, persist) {
      state.lang = lang;
      root.setAttribute("lang", lang);
      root.setAttribute("data-lang", lang);
      if (persist) {
        writeStorage(STORAGE_LANG_KEY, lang);
      }
      document.querySelectorAll("[data-set-lang]").forEach((btn) => {
        const active = btn.getAttribute("data-set-lang") === lang;
        btn.setAttribute("aria-pressed", active ? "true" : "false");
        btn.classList.toggle("is-active", active);
      });
      syncLanguageAwareLinks(lang);
      renderPaletteResults();
    }
    document.querySelectorAll("[data-set-lang]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const nextLang = parseLang(btn.getAttribute("data-set-lang"));
        applyLang(nextLang, true);
      });
    });
    function updateGraphAndCatalog() {
      const activeTrackObj = state.track === "all" ? null : GUIDED_TRACKS.find((t) => t.id === state.track) ?? null;
      document.querySelectorAll("[data-track-chip]").forEach((chip) => {
        const id = chip.getAttribute("data-track-chip");
        const active = id === state.track;
        chip.setAttribute("aria-pressed", active ? "true" : "false");
        chip.classList.toggle("is-active", active);
      });
      document.querySelectorAll("[data-track-banner]").forEach((banner) => {
        const bannerTrack = banner.getAttribute("data-track-banner");
        banner.hidden = bannerTrack !== state.track;
      });
      const highlightedBooks = /* @__PURE__ */ new Set();
      const highlightedEdges = /* @__PURE__ */ new Set();
      const stepNumberByBook = /* @__PURE__ */ new Map();
      if (state.hoveredBook) {
        highlightedBooks.add(state.hoveredBook);
        for (const edge of PREREQUISITE_EDGES) {
          if (edge.from === state.hoveredBook || edge.to === state.hoveredBook) {
            highlightedEdges.add(edge.id);
            highlightedBooks.add(edge.from);
            highlightedBooks.add(edge.to);
          }
        }
      } else if (activeTrackObj) {
        activeTrackObj.sequence.forEach((bookId, idx) => {
          highlightedBooks.add(bookId);
          stepNumberByBook.set(bookId, idx + 1);
        });
        activeTrackObj.edgeIds.forEach((edgeId) => {
          highlightedEdges.add(edgeId);
        });
      }
      const hasFocusFilter = state.hoveredBook !== null || activeTrackObj !== null;
      document.querySelectorAll("[data-svg-book]").forEach((node) => {
        const bookId = node.getAttribute("data-svg-book");
        if (!bookId) return;
        const isHighlighted = !hasFocusFilter || highlightedBooks.has(bookId);
        const isPrimaryHover = state.hoveredBook === bookId;
        node.classList.toggle("is-dimmed", hasFocusFilter && !isHighlighted);
        node.classList.toggle("is-highlighted", hasFocusFilter && isHighlighted);
        node.classList.toggle("is-hovered", isPrimaryHover);
        const stepBadge = node.querySelector("[data-svg-step]");
        const stepText = node.querySelector("[data-svg-step-num]");
        const stepNo = stepNumberByBook.get(bookId);
        if (stepBadge && stepText) {
          if (stepNo !== void 0 && state.hoveredBook === null) {
            stepBadge.removeAttribute(" hidden");
            stepBadge.style.display = "";
            stepText.textContent = String(stepNo);
          } else {
            stepBadge.style.display = "none";
          }
        }
      });
      document.querySelectorAll("[data-svg-edge]").forEach((edgeEl) => {
        const edgeId = edgeEl.getAttribute("data-svg-edge");
        if (!edgeId) return;
        const isHighlighted = !hasFocusFilter || highlightedEdges.has(edgeId);
        edgeEl.classList.toggle("is-dimmed", hasFocusFilter && !isHighlighted);
        edgeEl.classList.toggle("is-highlighted", hasFocusFilter && isHighlighted);
      });
      const catalogGrid = document.querySelector("#book-catalog-grid");
      const countStatus = document.querySelector("#catalog-filter-count");
      if (catalogGrid) {
        const cards = Array.from(catalogGrid.querySelectorAll("[data-book-card]"));
        if (activeTrackObj) {
          const seqIndex = new Map(
            activeTrackObj.sequence.map((id, idx) => [id, idx])
          );
          cards.forEach((card) => {
            const id = card.getAttribute("data-book-card");
            const pos = seqIndex.get(id);
            const visible = pos !== void 0;
            card.hidden = !visible;
            card.style.order = pos !== void 0 ? String(pos + 1) : "99";
            const stepPill = card.querySelector("[data-card-step]");
            if (stepPill) {
              if (pos !== void 0) {
                stepPill.hidden = false;
                stepPill.textContent = `STEP ${pos + 1}`;
              } else {
                stepPill.hidden = true;
              }
            }
          });
          if (countStatus) {
            countStatus.setAttribute("data-visible-count", String(activeTrackObj.sequence.length));
            const koSpan = countStatus.querySelector("[data-ko]");
            const enSpan = countStatus.querySelector("[data-en]");
            if (koSpan) {
              koSpan.textContent = `${activeTrackObj.shortLabel.ko} · ${activeTrackObj.sequence.length}권 순서대로 표시 중`;
            }
            if (enSpan) {
              enSpan.textContent = `Showing ${activeTrackObj.sequence.length} books in ${activeTrackObj.shortLabel.en}`;
            }
          }
        } else {
          cards.forEach((card) => {
            const defaultOrder = card.getAttribute("data-default-order") ?? "0";
            card.hidden = false;
            card.style.order = defaultOrder;
            const stepPill = card.querySelector("[data-card-step]");
            if (stepPill) {
              stepPill.hidden = true;
            }
          });
          if (countStatus) {
            countStatus.setAttribute("data-visible-count", "7");
            const koSpan = countStatus.querySelector("[data-ko]");
            const enSpan = countStatus.querySelector("[data-en]");
            if (koSpan) koSpan.textContent = "시리즈 전체 7권 표시 중 (6개 저장소)";
            if (enSpan) enSpan.textContent = "Showing all 7 textbooks across 6 repositories";
          }
        }
      }
    }
    function setTrack(track, persist) {
      state.track = track;
      if (persist) {
        writeStorage(STORAGE_TRACK_KEY, track);
      }
      updateGraphAndCatalog();
    }
    document.querySelectorAll("[data-track-chip]").forEach((chip) => {
      chip.addEventListener("click", () => {
        const nextTrack = parseTrack(chip.getAttribute("data-track-chip"));
        setTrack(nextTrack, true);
      });
    });
    document.querySelectorAll("[data-reset-track]").forEach((btn) => {
      btn.addEventListener("click", () => {
        setTrack("all", true);
      });
    });
    document.querySelectorAll("[data-svg-book]").forEach((node) => {
      const bookId = node.getAttribute("data-svg-book");
      if (!bookId) return;
      node.addEventListener("mouseenter", () => {
        state.hoveredBook = bookId;
        updateGraphAndCatalog();
      });
      node.addEventListener("mouseleave", () => {
        state.hoveredBook = null;
        updateGraphAndCatalog();
      });
      node.addEventListener("focus", () => {
        state.hoveredBook = bookId;
        updateGraphAndCatalog();
      });
      node.addEventListener("blur", () => {
        state.hoveredBook = null;
        updateGraphAndCatalog();
      });
      const activateNode = () => {
        let card = document.querySelector(`[data-book-card="${bookId}"]`);
        if (card && card.hidden) {
          setTrack("all", true);
          card = document.querySelector(`[data-book-card="${bookId}"]`);
        }
        if (card) {
          card.scrollIntoView({ behavior: "smooth", block: "center" });
          card.classList.remove("is-spotlight");
          void card.offsetWidth;
          card.classList.add("is-spotlight");
        }
      };
      node.addEventListener("click", activateNode);
      node.addEventListener("keydown", (ev) => {
        if (ev.key === "Enter" || ev.key === " ") {
          ev.preventDefault();
          activateNode();
        }
      });
    });
    function updatePdfBookshelf() {
      document.querySelectorAll("[data-pdf-lang-filter]").forEach((btn) => {
        const active = btn.getAttribute("data-pdf-lang-filter") === state.pdfLang;
        btn.setAttribute("aria-pressed", active ? "true" : "false");
        btn.classList.toggle("is-active", active);
      });
      document.querySelectorAll("[data-pdf-vol-filter]").forEach((btn) => {
        const active = btn.getAttribute("data-pdf-vol-filter") === state.pdfVolume;
        btn.setAttribute("aria-pressed", active ? "true" : "false");
        btn.classList.toggle("is-active", active);
      });
      let totalVisible = 0;
      document.querySelectorAll("[data-pdf-shelf]").forEach((shelf) => {
        let shelfVisible = 0;
        shelf.querySelectorAll("[data-pdf-item]").forEach((item) => {
          const itemLang = item.getAttribute("data-pdf-lang");
          const itemVol = item.getAttribute("data-pdf-kind");
          const langOk = state.pdfLang === "all" || itemLang === state.pdfLang;
          const volOk = state.pdfVolume === "all" || (state.pdfVolume === "full" ? itemVol === "full" : itemVol !== "full");
          const visible = langOk && volOk;
          item.hidden = !visible;
          if (visible) {
            shelfVisible += 1;
            totalVisible += 1;
          }
        });
        shelf.hidden = shelfVisible === 0;
        const countBadge = shelf.querySelector("[data-shelf-count]");
        if (countBadge) {
          countBadge.textContent = `${shelfVisible} PDF${shelfVisible === 1 ? "" : "s"}`;
        }
      });
      const totalEl = document.querySelector("#pdf-visible-total");
      if (totalEl) {
        const koSpan = totalEl.querySelector("[data-ko]");
        const enSpan = totalEl.querySelector("[data-en]");
        if (koSpan) koSpan.textContent = `${totalVisible}권 표시 중 (전체 45권)`;
        if (enSpan) enSpan.textContent = `Showing ${totalVisible} of 45 A4 PDFs`;
      }
    }
    document.querySelectorAll("[data-pdf-lang-filter]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const val = btn.getAttribute("data-pdf-lang-filter");
        if (val === "all" || val === "ko" || val === "en") {
          state.pdfLang = val;
          updatePdfBookshelf();
        }
      });
    });
    document.querySelectorAll("[data-pdf-vol-filter]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const val = btn.getAttribute("data-pdf-vol-filter");
        if (val === "all" || val === "full" || val === "part") {
          state.pdfVolume = val;
          updatePdfBookshelf();
        }
      });
    });
    document.querySelector("#pdf-expand-all")?.addEventListener("click", () => {
      document.querySelectorAll("[data-pdf-shelf]").forEach((d) => {
        d.open = true;
      });
    });
    document.querySelector("#pdf-collapse-all")?.addEventListener("click", () => {
      document.querySelectorAll("[data-pdf-shelf]").forEach((d) => {
        d.open = false;
      });
    });
    document.querySelectorAll("[data-open-pdf-shelf]").forEach((link) => {
      link.addEventListener("click", () => {
        const targetBook = link.getAttribute("data-open-pdf-shelf");
        if (!targetBook) return;
        state.pdfLang = "all";
        state.pdfVolume = "all";
        updatePdfBookshelf();
        const shelf = document.querySelector(
          `[data-pdf-shelf="${targetBook}"]`
        );
        if (shelf) {
          shelf.open = true;
        }
      });
    });
    async function hydrateLiveReleases() {
      if (typeof window.fetch !== "function") {
        return;
      }
      const uniqueUrls = Array.from(new Set(SERIES_BOOKS.map((b) => b.releaseJsonUrl)));
      await Promise.all(
        uniqueUrls.map(async (url) => {
          const controller = new AbortController();
          const timer = window.setTimeout(() => controller.abort(), 5e3);
          try {
            const response = await window.fetch(url, {
              signal: controller.signal,
              headers: { Accept: "application/json" }
            });
            if (!response.ok) return;
            const payload = await response.json();
            const sha = payload.source_commit;
            if (typeof sha !== "string" || !/^[0-9a-f]{7,40}$/i.test(sha)) {
              return;
            }
            const shortSha = sha.slice(0, 7).toLowerCase();
            document.querySelectorAll(`[data-release-url="${url}"]`).forEach((badge) => {
              const repoUrl = badge.getAttribute("data-repo-url") ?? "";
              const shaEl = badge.querySelector("[data-release-sha]");
              const statusDot = badge.querySelector("[data-release-dot]");
              if (shaEl) {
                shaEl.textContent = shortSha;
              }
              if (repoUrl) {
                badge.href = `${repoUrl}/commit/${sha}`;
              }
              badge.setAttribute("data-release-state", "live");
              if (statusDot) {
                statusDot.classList.add("is-live");
              }
            });
          } catch {
          } finally {
            window.clearTimeout(timer);
          }
        })
      );
    }
    const dialog = document.querySelector("#command-palette");
    const paletteInput = document.querySelector("#palette-input");
    const paletteResults = document.querySelector("#palette-results");
    const paletteMeta = document.querySelector("#palette-meta");
    function ensureIndexLoaded() {
      return loadSeriesIndex(state, (input, init) => window.fetch(input, init));
    }
    function triggerIndexLoad() {
      const loading = ensureIndexLoaded();
      renderPaletteResults();
      void loading.then(() => {
        renderPaletteResults();
      });
    }
    let currentMatchedEntries = [];
    function resolveEntryUrl(entry) {
      return state.lang === "ko" ? entry.urlKo : entry.urlEn;
    }
    function updateActiveOptionHighlight() {
      if (!paletteResults) return;
      const options = paletteResults.querySelectorAll("[data-result-idx]");
      options.forEach((opt, idx) => {
        const active = idx === state.activeResultIndex;
        opt.classList.toggle("is-active", active);
        opt.setAttribute("aria-selected", active ? "true" : "false");
        if (active) {
          opt.scrollIntoView({ block: "nearest" });
        }
      });
    }
    function renderPaletteResults() {
      if (!paletteResults) return;
      const payload = state.indexPayload;
      if (!payload) {
        currentMatchedEntries = [];
        if (state.indexError) {
          if (paletteMeta) {
            paletteMeta.textContent = state.lang === "ko" ? "검색 색인을 불러오지 못했습니다." : "Failed to load the cross-series search index.";
          }
          const errMsg = state.lang === "ko" ? "통합 검색 색인을 불러오지 못했습니다. 네트워크 연결을 확인한 뒤 다시 시도해 주세요." : "Could not load the cross-series search index. Check your connection and try again.";
          const retryLabel = state.lang === "ko" ? "다시 시도" : "Retry";
          paletteResults.innerHTML = `<div class="palette-empty palette-error" role="alert"><p>${escapeHtml(
            errMsg
          )}</p><button type="button" class="palette-retry-btn" data-palette-retry>${escapeHtml(
            retryLabel
          )}</button></div>`;
          paletteResults.querySelector("[data-palette-retry]")?.addEventListener("click", () => {
            triggerIndexLoad();
            paletteInput?.focus();
          });
          return;
        }
        if (paletteMeta) {
          paletteMeta.textContent = "";
        }
        paletteResults.innerHTML = `<div class="palette-empty">${state.lang === "ko" ? "통합 검색 색인을 불러오는 중입니다…" : "Loading cross-series search index…"}</div>`;
        return;
      }
      const rawQuery = state.searchQuery.trim();
      const tokens = rawQuery.toLowerCase().split(/\s+/).filter((t) => t.length > 0);
      const matchedAll = searchSeriesEntries(
        payload.entries,
        rawQuery,
        state.searchCategory,
        state.lang
      );
      const totalMatches = matchedAll.length;
      const sliceLimit = tokens.length === 0 && state.searchCategory === "all" ? 28 : 50;
      currentMatchedEntries = matchedAll.slice(0, sliceLimit);
      if (state.activeResultIndex >= currentMatchedEntries.length) {
        state.activeResultIndex = 0;
      }
      if (paletteMeta) {
        paletteMeta.textContent = state.lang === "ko" ? rawQuery.length > 0 ? `검색 결과 ${totalMatches}건 (전체 ${payload.counts.total}개 항목 중 상위 ${currentMatchedEntries.length}건 표시)` : `추천 바로가기 ${currentMatchedEntries.length}건 · 전체 색인 ${payload.counts.total}개 (장·절 ${payload.counts.chapters}, 워크북 ${payload.counts.workbooks}, PDF ${payload.counts.pdfs})` : rawQuery.length > 0 ? `${totalMatches} matches across 7 books (showing top ${currentMatchedEntries.length})` : `Featured quick jumps · ${payload.counts.total} indexed items (${payload.counts.chapters} chapters, ${payload.counts.workbooks} workbooks, ${payload.counts.pdfs} PDFs)`;
      }
      if (currentMatchedEntries.length === 0) {
        paletteResults.innerHTML = `<div class="palette-empty">${state.lang === "ko" ? `“${escapeHtml(rawQuery)}”와 일치하는 항목이 없습니다. 다른 키워드(예: Kleene, STLC, NbE, 분리 논리, W04, PDF)로 검색해 보세요.` : `No matches for “${escapeHtml(rawQuery)}”. Try keywords like Kleene, STLC, NbE, Separation Logic, Modulo, or PDF.`}</div>`;
        return;
      }
      const itemsHtml = currentMatchedEntries.map((entry, idx) => {
        const book = BOOK_MAP.get(entry.bookId);
        const bookName = book ? state.lang === "ko" ? book.title.ko : book.title.en : entry.bookId;
        const title = state.lang === "ko" ? entry.titleKo : entry.titleEn;
        const subtitle = state.lang === "ko" ? entry.subtitleKo : entry.subtitleEn;
        const href = resolveEntryUrl(entry);
        const active = idx === state.activeResultIndex;
        return `<a
          class="palette-item${active ? " is-active" : ""}"
          role="option"
          aria-selected="${active ? "true" : "false"}"
          data-result-idx="${idx}"
          href="${escapeHtml(href)}"
        >
          <div class="palette-item-top">
            <span class="palette-kind palette-kind--${entry.kind}">${escapeHtml(
          kindBadgeLabel(entry.kind, state.lang)
        )}</span>
            <code class="palette-code">${highlightQuery(entry.code, tokens)}</code>
            <span class="palette-book">${escapeHtml(bookName)}</span>
            <span class="palette-lang-badge">${escapeHtml(entry.langBadge)}</span>
          </div>
          <div class="palette-item-title">${highlightQuery(title, tokens)}</div>
          <div class="palette-item-sub">${highlightQuery(subtitle, tokens)}</div>
        </a>`;
      }).join("");
      paletteResults.innerHTML = itemsHtml;
      paletteResults.querySelectorAll("[data-result-idx]").forEach((el) => {
        el.addEventListener("mouseenter", () => {
          const idx = Number(el.getAttribute("data-result-idx") ?? "0");
          if (!Number.isNaN(idx)) {
            state.activeResultIndex = idx;
            updateActiveOptionHighlight();
          }
        });
      });
    }
    function openPalette(options) {
      if (!dialog) return;
      const hasPreset = options !== void 0 && (options.presetQuery !== void 0 || options.presetCategory !== void 0);
      if (hasPreset) {
        const nextQuery = options.presetQuery ?? "";
        const nextCategory = options.presetCategory ?? "all";
        state.searchQuery = nextQuery;
        if (paletteInput) {
          paletteInput.value = nextQuery;
        }
        state.searchCategory = nextCategory;
        syncPaletteCategoryTabs();
      }
      state.activeResultIndex = 0;
      if (!dialog.open) {
        if (typeof dialog.showModal === "function") {
          dialog.showModal();
        } else {
          dialog.setAttribute("open", "");
        }
      }
      triggerIndexLoad();
      window.setTimeout(() => {
        paletteInput?.focus();
        paletteInput?.select();
      }, 0);
    }
    function closePalette() {
      if (!dialog || !dialog.open) return;
      if (typeof dialog.close === "function") {
        dialog.close();
      } else {
        dialog.removeAttribute("open");
      }
    }
    function syncPaletteCategoryTabs() {
      document.querySelectorAll("[data-palette-cat]").forEach((tab) => {
        const active = tab.getAttribute("data-palette-cat") === state.searchCategory;
        tab.setAttribute("aria-pressed", active ? "true" : "false");
        tab.classList.toggle("is-active", active);
      });
    }
    document.querySelectorAll("[data-open-palette]").forEach((trigger) => {
      trigger.addEventListener("click", () => {
        const rawQuery = trigger.getAttribute("data-preset-query");
        const rawCat = trigger.getAttribute("data-preset-cat");
        if (rawQuery !== null || rawCat !== null) {
          openPalette({
            presetQuery: rawQuery ?? void 0,
            presetCategory: rawCat ?? void 0
          });
        } else {
          openPalette();
        }
      });
    });
    document.querySelector("#palette-close")?.addEventListener("click", () => {
      closePalette();
    });
    dialog?.addEventListener("click", (ev) => {
      if (ev.target === dialog) {
        closePalette();
      }
    });
    document.querySelectorAll("[data-palette-cat]").forEach((tab) => {
      tab.addEventListener("click", () => {
        const cat = tab.getAttribute("data-palette-cat");
        if (cat) {
          state.searchCategory = cat;
          state.activeResultIndex = 0;
          syncPaletteCategoryTabs();
          renderPaletteResults();
          paletteInput?.focus();
        }
      });
    });
    paletteInput?.addEventListener("input", () => {
      state.searchQuery = paletteInput.value;
      state.activeResultIndex = 0;
      if (!state.indexPayload && !state.indexLoading) {
        triggerIndexLoad();
        return;
      }
      renderPaletteResults();
    });
    function isImeComposing(ev) {
      return ev.isComposing || ev.keyCode === 229;
    }
    paletteInput?.addEventListener("keydown", (ev) => {
      if (isImeComposing(ev)) {
        return;
      }
      if (ev.key === "ArrowDown") {
        ev.preventDefault();
        if (currentMatchedEntries.length > 0) {
          state.activeResultIndex = (state.activeResultIndex + 1) % currentMatchedEntries.length;
          updateActiveOptionHighlight();
        }
      } else if (ev.key === "ArrowUp") {
        ev.preventDefault();
        if (currentMatchedEntries.length > 0) {
          state.activeResultIndex = (state.activeResultIndex - 1 + currentMatchedEntries.length) % currentMatchedEntries.length;
          updateActiveOptionHighlight();
        }
      } else if (ev.key === "Enter") {
        const chosen = currentMatchedEntries[state.activeResultIndex];
        if (chosen) {
          ev.preventDefault();
          const url = resolveEntryUrl(chosen);
          closePalette();
          window.location.assign(url);
        }
      }
    });
    window.addEventListener("keydown", (ev) => {
      if (isImeComposing(ev)) {
        return;
      }
      const isCmdK = (ev.metaKey || ev.ctrlKey) && ev.key.toLowerCase() === "k";
      if (isCmdK) {
        ev.preventDefault();
        if (dialog?.open) {
          closePalette();
        } else {
          openPalette();
        }
        return;
      }
      if (ev.key === "/" && !ev.metaKey && !ev.ctrlKey && !ev.altKey && !dialog?.open) {
        const activeEl = document.activeElement;
        const isEditable = activeEl instanceof HTMLInputElement || activeEl instanceof HTMLTextAreaElement || activeEl instanceof HTMLElement && activeEl.isContentEditable;
        if (!isEditable) {
          ev.preventDefault();
          openPalette();
        }
      }
    });
    applyTheme(state.theme, false);
    applyLang(state.lang, false);
    setTrack(state.track, false);
    updatePdfBookshelf();
    syncPaletteCategoryTabs();
    void hydrateLiveReleases();
  }
  if (typeof document !== "undefined") {
    if (document.readyState === "loading") {
      document.addEventListener("DOMContentLoaded", () => initSeriesPortal(), { once: true });
    } else {
      initSeriesPortal();
    }
  }
})();
