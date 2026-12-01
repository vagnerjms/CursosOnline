import { describe, it, expect } from "vitest";
import {
  calculateSplit,
  evaluateCoupon,
  calculateInstallmentOptions,
} from "@/lib/services/split";
import { resolveCurationTransition } from "@/lib/services/curation";
import { evaluateCertificateEligibility } from "@/lib/services/certificate";
import { getVideoProvider } from "@/lib/providers/video";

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
