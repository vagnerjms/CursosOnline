import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { SignJWT, jwtVerify } from "jose";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/db";
import type { Role } from "@/lib/domain/constants";

const SESSION_COOKIE_NAME = "veritas_session";
const SESSION_DURATION_SECONDS = 60 * 60 * 24 * 7; // 7 dias

const DEV_FALLBACK_SECRET =
  "veritas-dev-jwt-secret-change-in-production-32chars";

function getSecretKey(): Uint8Array {
  const secret = process.env.AUTH_SECRET;
  if (
    process.env.NODE_ENV === "production" &&
    (!secret || secret.length < 32 || secret === DEV_FALLBACK_SECRET)
  ) {
    throw new Error(
      "Configuração de segurança ausente: defina AUTH_SECRET com pelo menos 32 caracteres em produção."
    );
  }
  return new TextEncoder().encode(secret || DEV_FALLBACK_SECRET);
}

export async function hashPassword(password: string): Promise<string> {
  return bcrypt.hash(password, 10);
}

export async function verifyPassword(
  password: string,
  hash: string
): Promise<boolean> {
  return bcrypt.compare(password, hash);
}

export async function createSessionToken(userId: string): Promise<string> {
  return new SignJWT({ sub: userId })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime(`${SESSION_DURATION_SECONDS}s`)
    .sign(getSecretKey());
}

export async function setSessionCookie(userId: string): Promise<void> {
  const token = await createSessionToken(userId);
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE_NAME, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_DURATION_SECONDS,
  });
}

export async function clearSessionCookie(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.delete(SESSION_COOKIE_NAME);
}

export interface SessionUser {
  id: string;
  name: string;
  email: string;
  avatarUrl: string | null;
  cpf: string | null;
  phone: string | null;
  roles: Role[];
  instructorProfileId: string | null;
  instructorSlug: string | null;
  affiliateProfileId: string | null;
  affiliateCode: string | null;
}

export async function getSessionUser(): Promise<SessionUser | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE_NAME)?.value;
  if (!token) return null;

  try {
    const { payload } = await jwtVerify(token, getSecretKey());
    const userId = payload.sub;
    if (!userId) return null;

    const user = await prisma.user.findUnique({
      where: { id: userId },
      include: {
        roles: true,
        instructorProfile: { select: { id: true, slug: true } },
        affiliateProfile: { select: { id: true, code: true } },
      },
    });

    if (!user || !user.active) return null;

    return {
      id: user.id,
      name: user.name,
      email: user.email,
      avatarUrl: user.avatarUrl,
      cpf: user.cpf,
      phone: user.phone,
      roles: user.roles.map((r) => r.role as Role),
      instructorProfileId: user.instructorProfile?.id ?? null,
      instructorSlug: user.instructorProfile?.slug ?? null,
      affiliateProfileId: user.affiliateProfile?.id ?? null,
      affiliateCode: user.affiliateProfile?.code ?? null,
    };
  } catch {
    return null;
  }
}

export function hasRole(user: SessionUser | null, role: Role): boolean {
  if (!user) return false;
  return user.roles.includes(role);
}

export async function requireSessionUser(redirectTo = "/entrar"): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) {
    redirect(redirectTo);
  }
  return user;
}

export async function requireRole(
  role: Role,
  redirectTo = "/entrar"
): Promise<SessionUser> {
  const user = await requireSessionUser(redirectTo);
  if (!user.roles.includes(role) && !user.roles.includes("ADMIN")) {
    redirect("/");
  }
  return user;
}
