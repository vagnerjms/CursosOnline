import crypto from "crypto";

export interface SignedPlaybackSession {
  provider: string;
  streamUrl: string;
  token: string;
  expiresAt: string;
  protectionMode: "SIGNED_HMAC_STREAM" | "DRM_HLS";
}

export interface VideoProvider {
  readonly name: string;
  createPlaybackSession(params: {
    userId: string;
    lessonId: string;
    videoKey: string;
    ttlSeconds?: number;
  }): SignedPlaybackSession;
  verifyPlaybackToken(token: string, expectedLessonId: string): {
    valid: boolean;
    userId?: string;
    videoKey?: string;
  };
}

const DEV_FALLBACK_VIDEO_SECRET =
  "veritas-video-hmac-secret-change-in-production";

function getSigningSecret(): string {
  const secret = process.env.VIDEO_SIGNING_SECRET;
  if (
    process.env.NODE_ENV === "production" &&
    (!secret || secret.length < 24 || secret === DEV_FALLBACK_VIDEO_SECRET)
  ) {
    throw new Error(
      "Configuração de segurança ausente: defina VIDEO_SIGNING_SECRET com pelo menos 24 caracteres em produção."
    );
  }
  return secret || DEV_FALLBACK_VIDEO_SECRET;
}

/**
 * Provedor de vídeo protegido com token HMAC temporário, cabeçalhos anti-cache/anti-download
 * e marca d'água dinâmica. Pronto para substituição por Bunny Stream, Cloudflare Stream ou Mux.
 */
class SignedStreamVideoProvider implements VideoProvider {
  readonly name = "sandbox-signed-stream";

  createPlaybackSession(params: {
    userId: string;
    lessonId: string;
    videoKey: string;
    ttlSeconds?: number;
  }): SignedPlaybackSession {
    const ttl = params.ttlSeconds ?? 60 * 30; // 30 minutos
    const exp = Math.floor(Date.now() / 1000) + ttl;
    const payload = Buffer.from(
      JSON.stringify({
        u: params.userId,
        l: params.lessonId,
        k: params.videoKey,
        exp,
      })
    ).toString("base64url");

    const sig = crypto
      .createHmac("sha256", getSigningSecret())
      .update(payload)
      .digest("base64url");

    const token = `${payload}.${sig}`;
    return {
      provider: this.name,
      streamUrl: `/api/video/stream?lessonId=${encodeURIComponent(
        params.lessonId
      )}&token=${encodeURIComponent(token)}`,
      token,
      expiresAt: new Date(exp * 1000).toISOString(),
      protectionMode: "SIGNED_HMAC_STREAM",
    };
  }

  verifyPlaybackToken(token: string, expectedLessonId: string) {
    const parts = token.split(".");
    if (parts.length !== 2) return { valid: false };
    const [payload, sig] = parts;

    const expectedSig = crypto
      .createHmac("sha256", getSigningSecret())
      .update(payload)
      .digest("base64url");

    const sigBuf = Buffer.from(sig);
    const expBuf = Buffer.from(expectedSig);
    if (
      sigBuf.length !== expBuf.length ||
      !crypto.timingSafeEqual(sigBuf, expBuf)
    ) {
      return { valid: false };
    }

    try {
      const parsed = JSON.parse(
        Buffer.from(payload, "base64url").toString("utf8")
      ) as { u: string; l: string; k: string; exp: number };

      if (parsed.l !== expectedLessonId) return { valid: false };
      if (parsed.exp < Math.floor(Date.now() / 1000)) return { valid: false };

      return {
        valid: true,
        userId: parsed.u,
        videoKey: parsed.k,
      };
    } catch {
      return { valid: false };
    }
  }
}

export function getVideoProvider(): VideoProvider {
  return new SignedStreamVideoProvider();
}
