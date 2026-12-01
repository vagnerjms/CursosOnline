export const BRAND = {
  name: "Instituto Veritas",
  shortName: "Veritas",
  tagline: "Educação Continuada & Formação Avançada",
  subtitle:
    "Plataforma acadêmica de cursos online com curadoria rigorosa, corpo docente qualificado e certificação verificável.",
  legalName: "Instituto Veritas de Educação Continuada Ltda.",
  cnpj: "42.815.903/0001-64",
  cityState: "São Paulo, SP",
  supportEmail: "secretaria@institutoveritas.edu.br",
  dpoEmail: "privacidade@institutoveritas.edu.br",
  domain: "institutoveritas.edu.br",
  academicSeal: "Curadoria Acadêmica Verificada",
  defaultRefundDays: 7,
  lgpdPolicyVersion: "2026.1",
  colors: {
    oxford: "#0F1E36",
    oxfordLight: "#1B3154",
    ivory: "#F8F7F4",
    paper: "#FFFFFF",
    gold: "#B08942",
    goldSoft: "#F3EBDC",
    slate: "#475569",
    emerald: "#166534",
  },
  defaultSplits: {
    // Em basis points (10000 = 100%)
    directPlatformBps: 2000, // 20%
    directInstructorBps: 8000, // 80%
    affiliatePlatformBps: 1500, // 15%
    affiliateInstructorBps: 6500, // 65%
    affiliateShareBps: 2000, // 20%
  },
} as const;

export const COURSE_AREAS = [
  "Direito e Governança",
  "Gestão em Saúde",
  "Dados e Tecnologia",
  "Metodologia e Pesquisa",
  "Gestão e Finanças",
  "Educação e Docência",
] as const;

export const COURSE_LEVELS = [
  { value: "EXTENSAO", label: "Extensão Universitária" },
  { value: "APERFEICOAMENTO", label: "Aperfeiçoamento" },
  { value: "ATUALIZACAO", label: "Atualização Profissional" },
  { value: "ESPECIALIZACAO", label: "Módulo de Especialização" },
] as const;
