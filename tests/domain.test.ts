import { describe, it, expect } from "vitest";
import {
  calculateSplit,
  evaluateCoupon,
  calculateInstallmentOptions,
  resolveLedgerAvailability,
  resolveAffiliateAttribution,
} from "@/lib/services/split";
import {
  resolveCurationTransition,
  classifyCourseChanges,
} from "@/lib/services/curation";
import { evaluateCertificateEligibility } from "@/lib/services/certificate";
import { getVideoProvider } from "@/lib/providers/video";
import { generateSimpleAcademicPdf } from "@/lib/services/pdf";
import {
  checkRateLimit,
  hashResetToken,
  resetRateLimitStore,
} from "@/lib/security/rate-limit";
import {
  maskCpf,
  maskPhoneBR,
  maskCardNumber,
  maskCardExpiry,
} from "@/lib/ui/masks";

describe("Motor de Split Automático (Centavos Exatos)", () => {
  it("divide venda direta corretamente com padrão global (20% / 80%)", () => {
    const res = calculateSplit({
      netAmountCents: 68000,
      hasAffiliate: false,
    });
    expect(res.platformAmountCents).toBe(13600);
    expect(res.instructorAmountCents).toBe(54400);
    expect(res.affiliateAmountCents).toBe(0);
    expect(
      res.platformAmountCents +
        res.instructorAmountCents +
        res.affiliateAmountCents
    ).toBe(68000);
  });

  it("divide venda com afiliado corretamente (15% / 65% / 20%) e preserva fechamento exato em valores ímpares", () => {
    const res = calculateSplit({
      netAmountCents: 49999,
      hasAffiliate: true,
    });
    expect(res.platformBps).toBe(1500);
    expect(res.instructorBps).toBe(6500);
    expect(res.affiliateBps).toBe(2000);
    expect(
      res.platformAmountCents +
        res.instructorAmountCents +
        res.affiliateAmountCents
    ).toBe(49999);
  });

  it("respeita regra customizada por curso (override)", () => {
    const res = calculateSplit({
      netAmountCents: 100000,
      hasAffiliate: false,
      courseOverride: {
        directPlatformBps: 1800,
        directInstructorBps: 8200,
      },
    });
    expect(res.platformAmountCents).toBe(18000);
    expect(res.instructorAmountCents).toBe(82000);
  });

  it("rejeita percentuais cuja soma não totalize 100%", () => {
    expect(() =>
      calculateSplit({
        netAmountCents: 50000,
        hasAffiliate: true,
        courseOverride: {
          affiliatePlatformBps: 2000,
          affiliateInstructorBps: 7000,
          affiliateShareBps: 2000,
        },
      })
    ).toThrow();
  });
});

describe("Avaliação de Cupons e Parcelamento", () => {
  it("aplica cupom percentual válido", () => {
    const res = evaluateCoupon({
      coupon: {
        code: "VERITAS15",
        discountType: "PERCENTAGE",
        discountValue: 15,
        usedCount: 0,
        active: true,
      },
      courseId: "c1",
      grossAmountCents: 60000,
    });
    expect(res.valid).toBe(true);
    if (res.valid) {
      expect(res.discountCents).toBe(9000);
      expect(res.netAmountCents).toBe(51000);
    }
  });

  it("rejeita cupom expirado ou esgotado", () => {
    const expired = evaluateCoupon({
      coupon: {
        code: "OLD",
        discountType: "PERCENTAGE",
        discountValue: 10,
        usedCount: 0,
        active: true,
        expiresAt: new Date("2025-01-01T00:00:00Z"),
      },
      courseId: "c1",
      grossAmountCents: 50000,
      now: new Date("2026-06-01T00:00:00Z"),
    });
    expect(expired.valid).toBe(false);

    const maxed = evaluateCoupon({
      coupon: {
        code: "LIMITED",
        discountType: "FIXED_CENTS",
        discountValue: 5000,
        usedCount: 10,
        maxRedemptions: 10,
        active: true,
      },
      courseId: "c1",
      grossAmountCents: 50000,
    });
    expect(maxed.valid).toBe(false);
  });

  it("calcula parcelas até 6x sem juros e 7x–12x com acréscimo", () => {
    const opts = calculateInstallmentOptions(60000, 12);
    expect(opts).toHaveLength(12);
    expect(opts[5].interestFree).toBe(true);
    expect(opts[5].totalCents).toBe(60000);
    expect(opts[11].interestFree).toBe(false);
    expect(opts[11].totalCents).toBeGreaterThan(60000);
  });
});

describe("Curadoria de Cursos", () => {
  it("permite fluxo completo de revisão e bloqueia publicação direta de rascunho", () => {
    const directPublish = resolveCurationTransition("DRAFT", "APPROVE");
    expect(directPublish.allowed).toBe(false);

    const submit = resolveCurationTransition("DRAFT", "SUBMIT_FOR_REVIEW");
    expect(submit).toEqual({ allowed: true, nextStatus: "IN_REVIEW" });

    const changes = resolveCurationTransition("IN_REVIEW", "REQUEST_CHANGES");
    expect(changes).toEqual({
      allowed: true,
      nextStatus: "CHANGES_REQUESTED",
    });

    const resubmit = resolveCurationTransition(
      "CHANGES_REQUESTED",
      "SUBMIT_FOR_REVIEW"
    );
    expect(resubmit).toEqual({ allowed: true, nextStatus: "IN_REVIEW" });

    const approve = resolveCurationTransition("IN_REVIEW", "APPROVE");
    expect(approve).toEqual({ allowed: true, nextStatus: "PUBLISHED" });
  });
});

describe("Elegibilidade de Certificado Digital", () => {
  it("exige 100% das aulas e aprovação mínima em todos os quizzes obrigatórios", () => {
    const incomplete = evaluateCertificateEligibility({
      totalLessons: 4,
      completedLessons: 3,
      requiredQuizzes: [
        { quizId: "q1", title: "Quiz 1", passingScore: 70, bestScore: 90 },
      ],
    });
    expect(incomplete.eligible).toBe(false);
    expect(incomplete.progressPercent).toBe(75);

    const failedQuiz = evaluateCertificateEligibility({
      totalLessons: 4,
      completedLessons: 4,
      requiredQuizzes: [
        { quizId: "q1", title: "Quiz 1", passingScore: 70, bestScore: 60 },
      ],
    });
    expect(failedQuiz.eligible).toBe(false);
    expect(failedQuiz.failedQuizzes).toHaveLength(1);

    const approved = evaluateCertificateEligibility({
      totalLessons: 4,
      completedLessons: 4,
      requiredQuizzes: [
        { quizId: "q1", title: "Quiz 1", passingScore: 70, bestScore: 85 },
      ],
    });
    expect(approved.eligible).toBe(true);
    expect(approved.progressPercent).toBe(100);
  });
});

describe("Provedor de Vídeo Protegido (Token Assinado HMAC)", () => {
  it("gera e valida token assinado amarrado à aula e ao aluno", () => {
    const provider = getVideoProvider();
    const session = provider.createPlaybackSession({
      userId: "user-123",
      lessonId: "lesson-456",
      videoKey: "veritas-aula-1",
      ttlSeconds: 300,
    });

    const ok = provider.verifyPlaybackToken(session.token, "lesson-456");
    expect(ok.valid).toBe(true);
    expect(ok.userId).toBe("user-123");

    const wrongLesson = provider.verifyPlaybackToken(
      session.token,
      "lesson-other"
    );
    expect(wrongLesson.valid).toBe(false);
  });
});

describe("Retenção D+N, Taxa do Gateway e Atribuição de Afiliados", () => {
  it("deduz taxa do gateway antes do split e preserva fechamento exato em centavos", () => {
    const res = calculateSplit({
      netAmountCents: 100000,
      gatewayFeeCents: 3490,
      hasAffiliate: true,
    });
    expect(res.distributableAmountCents).toBe(96510);
    expect(
      res.platformAmountCents +
        res.instructorAmountCents +
        res.affiliateAmountCents
    ).toBe(96510);
  });

  it("rejeita percentuais negativos mesmo que a soma dê 100%", () => {
    expect(() =>
      calculateSplit({
        netAmountCents: 50000,
        hasAffiliate: false,
        courseOverride: {
          directPlatformBps: -1000,
          directInstructorBps: 11000,
        },
      })
    ).toThrow();
  });

  it("calcula retenção D+14 como PENDING e D+0 como AVAILABLE", () => {
    const paidAt = new Date("2026-12-01T12:00:00Z");
    const held = resolveLedgerAvailability(paidAt, 14);
    expect(held.status).toBe("PENDING");
    expect(held.availableAt.toISOString()).toBe("2026-12-15T12:00:00.000Z");

    const immediate = resolveLedgerAvailability(paidAt, 0);
    expect(immediate.status).toBe("AVAILABLE");
  });

  it("aplica corretamente políticas FIRST_CLICK e LAST_CLICK de afiliado", () => {
    expect(
      resolveAffiliateAttribution({
        existingCode: "AFIL-A",
        incomingCode: "AFIL-B",
        model: "FIRST_CLICK",
      })
    ).toBe("AFIL-A");

    expect(
      resolveAffiliateAttribution({
        existingCode: "AFIL-A",
        incomingCode: "AFIL-B",
        model: "LAST_CLICK",
      })
    ).toBe("AFIL-B");
  });
});

describe("Re-curadoria para Alterações Críticas Pós-Publicação", () => {
  it("separa alterações leves (publicação direta) de alterações críticas (re-curadoria)", () => {
    const res = classifyCourseChanges(
      {
        title: "Direito Digital",
        priceCents: 49000,
        workloadHours: 20,
        minQuizScore: 70,
        certAccentColor: "#B08942",
      },
      {
        title: "Direito Digital Aplicado",
        priceCents: 59000,
        minQuizScore: 80,
        certAccentColor: "#0F1E36",
      }
    );

    expect(res.directUpdates).toEqual({
      title: "Direito Digital Aplicado",
      certAccentColor: "#0F1E36",
    });
    expect(res.criticalUpdates).toEqual({
      priceCents: 59000,
      minQuizScore: 80,
    });
    expect(res.criticalSummary).toContain("Preço do curso");
    expect(res.criticalSummary).toContain("Nota mínima de aprovação");
  });
});

describe("Rate Limiting, Recuperação de Senha e PDF Multipágina", () => {
  it("bloqueia excesso de requisições dentro da janela e libera após expiração", () => {
    resetRateLimitStore();
    const t0 = 1_700_000_000_000;
    expect(
      checkRateLimit("login:1.2.3.4", { limit: 2, windowMs: 60_000, now: t0 })
        .allowed
    ).toBe(true);
    expect(
      checkRateLimit("login:1.2.3.4", {
        limit: 2,
        windowMs: 60_000,
        now: t0 + 1000,
      }).allowed
    ).toBe(true);

    const blocked = checkRateLimit("login:1.2.3.4", {
      limit: 2,
      windowMs: 60_000,
      now: t0 + 2000,
    });
    expect(blocked.allowed).toBe(false);
    expect(blocked.retryAfterSeconds).toBeGreaterThan(0);

    const afterWindow = checkRateLimit("login:1.2.3.4", {
      limit: 2,
      windowMs: 60_000,
      now: t0 + 61_000,
    });
    expect(afterWindow.allowed).toBe(true);
  });

  it("gera hash SHA-256 determinístico para tokens de redefinição de senha", () => {
    const h1 = hashResetToken("token-secreto-abc");
    const h2 = hashResetToken("token-secreto-abc");
    const h3 = hashResetToken("outro-token");
    expect(h1).toHaveLength(64);
    expect(h1).toBe(h2);
    expect(h1).not.toBe(h3);
  });

  it("gera PDF multipágina válido com acentuação WinAnsi preservada", () => {
    const longBody = Array.from(
      { length: 70 },
      (_, i) =>
        `Parágrafo ${i + 1}: A legislação brasileira de proteção de dados e educação continuada exige atenção à documentação.`
    ).join("\n");

    const buf = generateSimpleAcademicPdf({
      institution: "Instituto Veritas",
      courseTitle: "Direito Digital & Proteção de Dados",
      lessonTitle: "Aula 1 — Fundamentos da LGPD",
      resourceTitle: "Apostila Completa de Revisão",
      body: longBody,
      studentWatermark: "Camila Fernandes (camila@exemplo.edu.br)",
    });

    const content = buf.toString("latin1");
    expect(content.startsWith("%PDF-1.4")).toBe(true);
    expect(content).toContain("/Encoding /WinAnsiEncoding");
    expect(content).toMatch(/\/Count [2-9]/);
    // "ç" = octal \347 em WinAnsi/Latin-1
    expect(content).toContain("\\347");
  });
});

describe("Máscaras de Formulário (UI)", () => {
  it("formata CPF progressivamente e limita em 11 dígitos", () => {
    expect(maskCpf("123")).toBe("123");
    expect(maskCpf("123456")).toBe("123.456");
    expect(maskCpf("123456789")).toBe("123.456.789");
    expect(maskCpf("12345678901999")).toBe("123.456.789-01");
  });

  it("formata telefone brasileiro de 10 e 11 dígitos corretamente", () => {
    expect(maskPhoneBR("")).toBe("");
    expect(maskPhoneBR("11")).toBe("(11");
    expect(maskPhoneBR("1133445566")).toBe("(11) 3344-5566");
    expect(maskPhoneBR("1198877665599")).toBe("(11) 98877-6655");
  });

  it("formata número de cartão em blocos de 4 dígitos e validade MM/AA", () => {
    expect(maskCardNumber("4532015112830366999")).toBe("4532 0151 1283 0366");
    expect(maskCardNumber("453201")).toBe("4532 01");
    expect(maskCardExpiry("12")).toBe("12");
    expect(maskCardExpiry("122999")).toBe("12/29");
  });
});
