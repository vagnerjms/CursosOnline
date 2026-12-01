import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";
import { BRAND } from "../src/config/brand";

const prisma = new PrismaClient();

async function main() {
  console.log("Semeando base de dados do Instituto Veritas...");

  const passwordHash = await bcrypt.hash("Veritas@2026", 10);

  // 1. Configurações globais da plataforma
  await prisma.platformSettings.upsert({
    where: { id: "default" },
    update: {},
    create: {
      id: "default",
      directPlatformBps: BRAND.defaultSplits.directPlatformBps,
      directInstructorBps: BRAND.defaultSplits.directInstructorBps,
      affiliatePlatformBps: BRAND.defaultSplits.affiliatePlatformBps,
      affiliateInstructorBps: BRAND.defaultSplits.affiliateInstructorBps,
      affiliateShareBps: BRAND.defaultSplits.affiliateShareBps,
      refundWindowDays: BRAND.defaultRefundDays,
    },
  });

  // 2. Usuários e papéis
  async function ensureUser(data: {
    email: string;
    name: string;
    cpf: string;
    phone: string;
    avatarUrl?: string;
    roles: string[];
  }) {
    const user = await prisma.user.upsert({
      where: { email: data.email },
      update: {
        name: data.name,
        avatarUrl: data.avatarUrl ?? null,
      },
      create: {
        email: data.email,
        name: data.name,
        passwordHash,
        cpf: data.cpf,
        phone: data.phone,
        avatarUrl: data.avatarUrl ?? null,
      },
    });

    for (const role of data.roles) {
      await prisma.userRole.upsert({
        where: { userId_role: { userId: user.id, role } },
        update: {},
        create: { userId: user.id, role },
      });
    }

    await prisma.consentLog.create({
      data: {
        userId: user.id,
        consentType: "LGPD_PRIVACY",
        version: BRAND.lgpdPolicyVersion,
        accepted: true,
      },
    });

    return user;
  }

  const adminUser = await ensureUser({
    email: "admin@institutoveritas.edu.br",
    name: "Dra. Cláudia Silveira",
    cpf: "111.222.333-44",
    phone: "(11) 98800-1000",
    roles: ["ADMIN", "INSTRUCTOR", "STUDENT"],
  });

  const profHenriqueUser = await ensureUser({
    email: "henrique@institutoveritas.edu.br",
    name: "Henrique Vasconcelos",
    cpf: "222.333.444-55",
    phone: "(11) 98800-2001",
    avatarUrl: "/images/prof-henrique.jpg",
    roles: ["INSTRUCTOR", "STUDENT"],
  });

  const profBeatrizUser = await ensureUser({
    email: "beatriz@institutoveritas.edu.br",
    name: "Beatriz Nogueira",
    cpf: "333.444.555-66",
    phone: "(21) 98800-2002",
    avatarUrl: "/images/prof-beatriz.jpg",
    roles: ["INSTRUCTOR", "STUDENT"],
  });

  const profRafaelUser = await ensureUser({
    email: "rafael@institutoveritas.edu.br",
    name: "Rafael Mendes",
    cpf: "444.555.666-77",
    phone: "(19) 98800-2003",
    avatarUrl: "/images/prof-rafael.jpg",
    roles: ["INSTRUCTOR", "STUDENT"],
  });

  const affiliateUser = await ensureUser({
    email: "marcos.afiliado@institutoveritas.edu.br",
    name: "Marcos Vinícius Almeida",
    cpf: "555.666.777-88",
    phone: "(11) 97700-3001",
    roles: ["AFFILIATE", "STUDENT"],
  });

  const studentCamila = await ensureUser({
    email: "camila.aluna@institutoveritas.edu.br",
    name: "Camila Fernandes Rocha",
    cpf: "666.777.888-99",
    phone: "(11) 96600-4001",
    roles: ["STUDENT"],
  });

  const studentLucas = await ensureUser({
    email: "lucas.aluno@institutoveritas.edu.br",
    name: "Lucas Oliveira Prado",
    cpf: "777.888.999-00",
    phone: "(31) 96600-4002",
    roles: ["STUDENT"],
  });

  // 3. Perfis Docentes
  const profHenrique = await prisma.instructorProfile.upsert({
    where: { userId: profHenriqueUser.id },
    update: {},
    create: {
      userId: profHenriqueUser.id,
      slug: "prof-dr-henrique-vasconcelos",
      academicTitle: "Prof. Dr.",
      headline: "Doutor em Direito Digital e Governança de Dados pela USP",
      institution: "Universidade de São Paulo (USP)",
      bio: "Advogado, parecerista e pesquisador com 18 anos de atuação em proteção de dados, contratos tecnológicos e regulação de inteligência artificial. Autor de três obras de referência sobre LGPD e governança corporativa.",
      education:
        "Doutorado em Direito Civil e Tecnologia (USP)\nMestrado em Direito Empresarial (PUC-SP)\nVisiting Scholar em Data Governance (Universidade de Lisboa)",
      lattesUrl: "https://lattes.cnpq.br/henrique-vasconcelos",
      linkedinUrl: "https://linkedin.com/in/henrique-vasconcelos-edu",
      photoUrl: "/images/prof-henrique.jpg",
      pixKey: "henrique.docente@institutoveritas.edu.br",
    },
  });

  const profBeatriz = await prisma.instructorProfile.upsert({
    where: { userId: profBeatrizUser.id },
    update: {},
    create: {
      userId: profBeatrizUser.id,
      slug: "profa-dra-beatriz-nogueira",
      academicTitle: "Profa. Dra.",
      headline: "Doutora em Saúde Pública e Gestão Hospitalar (Fiocruz / FGV)",
      institution: "Fundação Oswaldo Cruz (Fiocruz)",
      bio: "Médica sanitarista e diretora acadêmica de programas executivos em saúde. Conduz projetos de acreditação hospitalar, governança clínica e sustentabilidade financeira em redes assistenciais há mais de 15 anos.",
      education:
        "Doutorado em Saúde Pública e Políticas de Gestão (ENSP/Fiocruz)\nMBA Executivo em Gestão em Saúde (FGV)\nEspecialização em Qualidade e Segurança do Paciente (Johns Hopkins)",
      lattesUrl: "https://lattes.cnpq.br/beatriz-nogueira",
      linkedinUrl: "https://linkedin.com/in/beatriz-nogueira-saude",
      photoUrl: "/images/prof-beatriz.jpg",
      pixKey: "beatriz.docente@institutoveritas.edu.br",
    },
  });

  const profRafael = await prisma.instructorProfile.upsert({
    where: { userId: profRafaelUser.id },
    update: {},
    create: {
      userId: profRafaelUser.id,
      slug: "prof-me-rafael-mendes",
      academicTitle: "Prof. Me.",
      headline: "Mestre em Ciência da Computação e Estatística Aplicada (UNICAMP)",
      institution: "Universidade Estadual de Campinas (UNICAMP)",
      bio: "Arquiteto de dados e docente universitário dedicado à formação rigorosa de engenheiros e analistas em arquitetura analítica, modelagem estatística e metodologia científica quantitativa.",
      education:
        "Mestrado em Ciência da Computação (IC/UNICAMP)\nGraduação em Estatística (IMECC/UNICAMP)\nCertificação em Arquitetura de Dados em Nuvem",
      lattesUrl: "https://lattes.cnpq.br/rafael-mendes",
      linkedinUrl: "https://linkedin.com/in/rafael-mendes-dados",
      photoUrl: "/images/prof-rafael.jpg",
      pixKey: "rafael.docente@institutoveritas.edu.br",
    },
  });

  // 4. Perfil de Revendedor (Afiliado)
  const affiliateMarcos = await prisma.affiliateProfile.upsert({
    where: { userId: affiliateUser.id },
    update: {},
    create: {
      userId: affiliateUser.id,
      code: "MARCOS-VERITAS",
      bio: "Consultor educacional e curador de programas de educação continuada para escritórios jurídicos e executivos.",
      channels: "Newsletter Jurídica Semanal (18 mil assinantes) e LinkedIn",
      pixKey: "marcos.afiliado@institutoveritas.edu.br",
    },
  });

  // 5. Trilha de Especialização & Turma (Escalabilidade futura)
  const trackGov = await prisma.programTrack.upsert({
    where: { slug: "especializacao-governanca-digital-e-dados" },
    update: {},
    create: {
      slug: "especializacao-governanca-digital-e-dados",
      title: "Trilha de Especialização em Governança Digital & Dados",
      subtitle:
        "Percurso modular combinando Direito Digital, Engenharia de Dados e Metodologia Científica.",
      description:
        "Estrutura preparada para formação continuada de longa duração e futura certificação de Pós-Graduação Lato Sensu, integrando disciplinas independentes em turmas semestrais.",
      programType: "ESPECIALIZACAO",
      workloadHours: 140,
    },
  });

  const existingCohort = await prisma.cohort.findFirst({
    where: { programTrackId: trackGov.id },
  });
  if (!existingCohort) {
    await prisma.cohort.create({
      data: {
        programTrackId: trackGov.id,
        name: "Turma 2026.2 — Formação Executiva",
        startsAt: new Date("2026-08-10T00:00:00Z"),
        endsAt: new Date("2027-02-28T00:00:00Z"),
        maxStudents: 60,
        status: "OPEN",
      },
    });
  }

  // 6. Cursos publicados + curso em curadoria + curso com ajustes solicitados
  const existingCourse1 = await prisma.course.findUnique({
    where: { slug: "direito-digital-e-lgpd-na-pratica" },
  });

  let course1 = existingCourse1;
  if (!course1) {
    course1 = await prisma.course.create({
      data: {
        instructorId: profHenrique.id,
        programTrackId: trackGov.id,
        slug: "direito-digital-e-lgpd-na-pratica",
        title: "Direito Digital, Governança e LGPD na Prática",
        subtitle:
          "Fundamentos jurídicos, mapeamento de dados, gestão de incidentes e adequação institucional à Lei Geral de Proteção de Dados.",
        description:
          "Programa de extensão voltado a advogados, encarregados de dados (DPOs), gestores de compliance e líderes de tecnologia. Combina rigor doutrinário com protocolos práticos de implementação, elaboração de RIPD, contratos de compartilhamento e resposta regulatória junto à ANPD.",
        syllabusSummary:
          "Princípios e bases legais da LGPD; governança e mapeamento de fluxo de dados; Relatório de Impacto (RIPD); gestão de incidentes de segurança e jurisprudência aplicada.",
        targetAudience:
          "Advogados, profissionais de compliance, DPOs, auditores e gestores públicos e privados.",
        area: "Direito e Governança",
        level: "EXTENSAO",
        workloadHours: 40,
        coverImageUrl: "/images/course-direito-digital.jpg",
        priceCents: 68000,
        maxInstallments: 12,
        featured: true,
        status: "PUBLISHED",
        publishedAt: new Date("2026-01-15T12:00:00Z"),
        minQuizScore: 70,
        certAccentColor: "#B08942",
        certDescriptionText:
          "por concluir com aproveitamento o programa de extensão universitária em Direito Digital, Governança e LGPD na Prática, cumprindo integralmente as atividades avaliativas.",
        certSignatureName: "Prof. Dr. Henrique Vasconcelos",
        certSignatureRole: "Coordenador Docente — Doutor em Direito Digital (USP)",
        modules: {
          create: [
            {
              title: "Módulo 1 — Arquitetura Normativa da LGPD e Bases Legais",
              description:
                "Compreensão sistemática dos princípios, papéis dos agentes de tratamento e critérios de enquadramento legal.",
              position: 1,
              lessons: {
                create: [
                  {
                    title: "Fundamentos constitucionais da proteção de dados",
                    summary:
                      "A autonomia da proteção de dados como direito fundamental e o diálogo de fontes com o Marco Civil e o CDC.",
                    contentMarkdown:
                      "Nesta aula inaugural, examinamos a consolidação da autodeterminação informativa na Emenda Constitucional 115/2022 e os impactos diretos sobre contratos empresariais e plataformas digitais.",
                    videoKey: "veritas-lgpd-m1-a1",
                    durationMinutes: 28,
                    position: 1,
                    isFreePreview: true,
                    resources: {
                      create: [
                        {
                          title: "Apostila 01 — Quadro Comparativo de Bases Legais (Arts. 7º e 11)",
                          fileName: "apostila-01-bases-legais-lgpd.pdf",
                          fileType: "PDF",
                          fileSize: "1,2 MB",
                          content:
                            "QUADRO SISTEMATICO DAS BASES LEGAIS DA LGPD\n\n1. Consentimento (Art. 7, I): deve ser livre, informado e inequivoco para finalidade determinada.\n2. Cumprimento de obrigacao legal ou regulatoria (Art. 7, II): dispensa consentimento quando ha dever normativo expresso.\n3. Execucao de contrato (Art. 7, V): aplicavel apenas aos dados estritamente necessarios para a prestacao contratada.\n4. Legitimo interesse (Art. 7, IX): exige teste de proporcionalidade (LIA) documentado pelo controlador.\n\nChecklist pratico de auditoria:\n- Todo fluxo de dados possui finalidade especifica registrada?\n- Ha prazo de retencao e descarte seguro definido?\n- Os direitos do titular (acesso, portabilidade, eliminacao) tem canal auditavel?",
                        },
                      ],
                    },
                  },
                  {
                    title: "Controlador, Operador e o papel estratégico do DPO",
                    summary:
                      "Distribuição de responsabilidades civis e administrativas na cadeia de tratamento de dados.",
                    contentMarkdown:
                      "Analisamos a fronteira entre controladoria conjunta e operação sob instruções documentadas, com modelos práticos de cláusulas de proteção de dados (DPA).",
                    videoKey: "veritas-lgpd-m1-a2",
                    durationMinutes: 34,
                    position: 2,
                    resources: {
                      create: [
                        {
                          title: "Modelo Comentado — Cláusula de Proteção de Dados (DPA)",
                          fileName: "modelo-dpa-comentado.pdf",
                          fileType: "PDF",
                          fileSize: "840 KB",
                          content:
                            "MODELO DE ADITIVO DE PROTECAO DE DADOS (DPA)\n\nClausula 1 - Objeto: Define os limites de tratamento de dados pessoais pelo Operador estritamente conforme instrucoes documentadas do Controlador.\nClausula 2 - Seguranca da Informacao: O Operador compromete-se a manter controles tecnicos e administrativos proporcionais ao risco.\nClausula 3 - Notificacao de Incidentes: Prazo maximo de 24 horas para comunicacao preliminar ao Controlador em caso de incidente envolvendo dados pessoais.",
                        },
                      ],
                    },
                  },
                ],
              },
              quiz: {
                create: {
                  title: "Avaliação do Módulo 1 — Fundamentos e Bases Legais",
                  description:
                    "Verifique seu domínio sobre os agentes de tratamento e a aplicação das hipóteses legais da LGPD. Nota mínima: 70%.",
                  passingScore: 70,
                  required: true,
                  questions: {
                    create: [
                      {
                        prompt:
                          "Qual instrumento é indispensável para fundamentar o tratamento de dados baseado no legítimo interesse do controlador?",
                        explanation:
                          "O Teste de Proporcionalidade (LIA — Legitimate Interest Assessment) documenta a finalidade legítima, necessidade e salvaguardas ao titular.",
                        position: 1,
                        options: {
                          create: [
                            {
                              label: "Avaliação de Legítimo Interesse (LIA) documentada com salvaguardas",
                              isCorrect: true,
                              position: 1,
                            },
                            {
                              label: "Apenas aviso genérico no rodapé do site",
                              isCorrect: false,
                              position: 2,
                            },
                            {
                              label: "Autorização judicial prévia da ANPD",
                              isCorrect: false,
                              position: 3,
                            },
                          ],
                        },
                      },
                      {
                        prompt:
                          "Na relação entre Controlador e Operador, quem compete tomar as decisões principais referentes ao tratamento de dados pessoais?",
                        explanation:
                          "Nos termos do art. 5º, VI da LGPD, o Controlador é a quem competem as decisões referentes ao tratamento de dados pessoais.",
                        position: 2,
                        options: {
                          create: [
                            {
                              label: "Ao Controlador, enquanto o Operador realiza o tratamento em nome deste",
                              isCorrect: true,
                              position: 1,
                            },
                            {
                              label: "Exclusivamente ao Operador de infraestrutura",
                              isCorrect: false,
                              position: 2,
                            },
                            {
                              label: "Ao titular dos dados por meio de contrato social",
                              isCorrect: false,
                              position: 3,
                            },
                          ],
                        },
                      },
                    ],
                  },
                },
              },
            },
            {
              title: "Módulo 2 — Gestão de Incidentes, RIPD e Resposta à ANPD",
              description:
                "Protocolos de contenção, elaboração do Relatório de Impacto e comunicação regulatória.",
              position: 2,
              lessons: {
                create: [
                  {
                    title: "Elaboração do Relatório de Impacto (RIPD) passo a passo",
                    summary:
                      "Metodologia de avaliação de riscos e medidas mitigadoras exigíveis pela autoridade nacional.",
                    contentMarkdown:
                      "Estruturamos um RIPD completo para projetos de alto risco, conectando matriz de criticidade jurídica com controles técnicos de privacidade desde a concepção.",
                    videoKey: "veritas-lgpd-m2-a1",
                    durationMinutes: 36,
                    position: 1,
                  },
                ],
              },
            },
          ],
        },
        reviewLogs: {
          create: [
            {
              reviewerId: adminUser.id,
              decision: "APPROVED",
              feedback:
                "Ementa de altíssimo rigor acadêmico, bibliografia atualizada e avaliações coerentes com os objetivos de aprendizagem. Curso aprovado para publicação.",
            },
          ],
        },
      },
    });
  }

  let course2 = await prisma.course.findUnique({
    where: { slug: "gestao-estrategica-em-saude-e-acreditacao" },
  });

  if (!course2) {
    course2 = await prisma.course.create({
      data: {
        instructorId: profBeatriz.id,
        slug: "gestao-estrategica-em-saude-e-acreditacao",
        title: "Gestão Estratégica em Saúde e Acreditação Hospitalar",
        subtitle:
          "Governança clínica, indicadores assistenciais, sustentabilidade econômico-financeira e certificações ONA e JCI.",
        description:
          "Formação executiva desenhada para diretores clínicos, enfermeiros gestores, administradores hospitalares e lideranças de operadoras. Apresenta metodologias validadas para elevar a segurança do paciente e a previsibilidade financeira de instituições de saúde.",
        syllabusSummary:
          "Planejamento estratégico hospitalar; indicadores de qualidade e desfecho clínico; metodologias de acreditação ONA e JCI; gestão de custos por procedimento e liderança interdisciplinar.",
        targetAudience:
          "Médicos gestores, coordenadores de enfermagem, administradores hospitalares e consultores em saúde.",
        area: "Gestão em Saúde",
        level: "APERFEICOAMENTO",
        workloadHours: 36,
        coverImageUrl: "/images/course-gestao-saude.jpg",
        priceCents: 79000,
        maxInstallments: 12,
        featured: true,
        status: "PUBLISHED",
        publishedAt: new Date("2026-02-04T12:00:00Z"),
        // Split customizado específico para este curso
        directPlatformBps: 1800,
        directInstructorBps: 8200,
        affiliatePlatformBps: 1500,
        affiliateInstructorBps: 6500,
        affiliateShareBps: 2000,
        minQuizScore: 70,
        certAccentColor: "#166534",
        certSignatureName: "Profa. Dra. Beatriz Nogueira",
        certSignatureRole: "Doutora em Saúde Pública — ENSP/Fiocruz",
        modules: {
          create: [
            {
              title: "Módulo 1 — Governança Clínica e Segurança do Paciente",
              description:
                "Sistemas de gestão da qualidade, protocolos assistenciais e cultura justa.",
              position: 1,
              lessons: {
                create: [
                  {
                    title: "Pilares da Governança Clínica de Alta Confiabilidade",
                    summary:
                      "Como alinhar corpo clínico, auditoria assistencial e diretoria executiva.",
                    contentMarkdown:
                      "Apresentamos os seis pilares das organizações de alta confiabilidade em saúde e os principais indicadores sentinela monitorados em acreditações internacionais.",
                    videoKey: "veritas-saude-m1-a1",
                    durationMinutes: 30,
                    position: 1,
                    isFreePreview: true,
                    resources: {
                      create: [
                        {
                          title: "Guia Prático — Painel de Indicadores Assistenciais e ONA",
                          fileName: "guia-indicadores-ona.pdf",
                          fileType: "PDF",
                          fileSize: "1,5 MB",
                          content:
                            "PAINEL DE INDICADORES DE QUALIDADE HOSPITALAR\n\n1. Taxa de ocupacao operacional e giro de leitos.\n2. Tempo medio de permanencia ajustado por complexidade (DRG).\n3. Adesao aos protocolos de cirurgia segura e prevencao de IRAS.\n4. Indice de eventos adversos evitaveis por 1.000 pacientes-dia.",
                        },
                      ],
                    },
                  },
                  {
                    title: "Preparação institucional para acreditação ONA e JCI",
                    summary:
                      "Diagnóstico situacional, mapeamento de processos e auditorias internas simuladas.",
                    contentMarkdown:
                      "Etapas práticas do cronograma de acreditação em 12 meses, engajamento de equipes multiprofissionais e gestão documental.",
                    videoKey: "veritas-saude-m1-a2",
                    durationMinutes: 32,
                    position: 2,
                  },
                ],
              },
              quiz: {
                create: {
                  title: "Avaliação — Governança Clínica e Acreditação",
                  passingScore: 70,
                  required: true,
                  questions: {
                    create: [
                      {
                        prompt:
                          "Qual o objetivo central de uma cultura justa na gestão de segurança do paciente?",
                        explanation:
                          "A cultura justa incentiva a notificação transparente de eventos adversos para corrigir falhas sistêmicas, diferenciando erro humano de conduta imprudente.",
                        position: 1,
                        options: {
                          create: [
                            {
                              label:
                                "Estimular o aprendizado sistêmico com transparência, distinguindo falhas de processo de negligência",
                              isCorrect: true,
                              position: 1,
                            },
                            {
                              label: "Eliminar toda auditoria interna de prontuários",
                              isCorrect: false,
                              position: 2,
                            },
                          ],
                        },
                      },
                    ],
                  },
                },
              },
            },
          ],
        },
        reviewLogs: {
          create: [
            {
              reviewerId: adminUser.id,
              decision: "APPROVED",
              feedback: "Excelente alinhamento metodológico e material complementar robusto.",
            },
          ],
        },
      },
    });
  }

  let course3 = await prisma.course.findUnique({
    where: { slug: "engenharia-de-dados-e-inferencia-estatistica" },
  });

  if (!course3) {
    course3 = await prisma.course.create({
      data: {
        instructorId: profRafael.id,
        programTrackId: trackGov.id,
        slug: "engenharia-de-dados-e-inferencia-estatistica",
        title: "Engenharia de Dados e Inferência Estatística Aplicada",
        subtitle:
          "Modelagem analítica moderna, qualidade de dados, inferência causal e tomada de decisão baseada em evidências.",
        description:
          "Curso aprofundado que une fundamentos sólidos de arquitetura de dados com rigor estatístico. Ideal para profissionais que precisam construir pipelines confiáveis e evitar vieses analíticos em decisões estratégicas.",
        syllabusSummary:
          "Arquitetura Lakehouse e modelagem dimensional; governança e qualidade de dados; inferência estatística, testes de hipóteses e desenho experimental; comunicação executiva de evidências.",
        targetAudience:
          "Engenheiros de dados, analistas de BI, cientistas de dados e pesquisadores aplicados.",
        area: "Dados e Tecnologia",
        level: "ESPECIALIZACAO",
        workloadHours: 48,
        coverImageUrl: "/images/course-engenharia-dados.jpg",
        priceCents: 89000,
        maxInstallments: 12,
        featured: true,
        status: "PUBLISHED",
        publishedAt: new Date("2026-02-20T12:00:00Z"),
        minQuizScore: 75,
        certAccentColor: "#0F1E36",
        certSignatureName: "Prof. Me. Rafael Mendes",
        certSignatureRole: "Mestre em Ciência da Computação — UNICAMP",
        modules: {
          create: [
            {
              title: "Módulo 1 — Arquitetura Analítica e Governança de Dados",
              position: 1,
              lessons: {
                create: [
                  {
                    title: "Modelagem Dimensional e Contratos de Dados",
                    summary:
                      "Como estruturar camadas analíticas resilientes com rastreabilidade ponta a ponta.",
                    contentMarkdown:
                      "Revisamos modelagem estrela, tabelas fato e dimensão, e a adoção de contratos de dados para impedir quebras silenciosas em indicadores executivos.",
                    videoKey: "veritas-dados-m1-a1",
                    durationMinutes: 40,
                    position: 1,
                    isFreePreview: true,
                    resources: {
                      create: [
                        {
                          title: "Caderno Técnico — Padrões de Modelagem Dimensional",
                          fileName: "caderno-modelagem-dimensional.pdf",
                          fileType: "PDF",
                          fileSize: "1,8 MB",
                          content:
                            "PADROES DE MODELAGEM DIMENSIONAL E QUALIDADE DE DADOS\n\n1. Definir granularidade antes de modelar metricas.\n2. Separar fatos transacionais de snapshots periodicos.\n3. Aplicar testes automatizados de unicidade, completude e integridade referencial em cada carga.",
                        },
                      ],
                    },
                  },
                  {
                    title: "Inferência Causal vs. Correlação em Decisões de Negócio",
                    summary:
                      "Evitando armadilhas clássicas como paradoxo de Simpson e viés de seleção.",
                    contentMarkdown:
                      "Estudamos experimentos controlados, intervalos de confiança e poder estatístico com exemplos práticos reais.",
                    videoKey: "veritas-dados-m1-a2",
                    durationMinutes: 35,
                    position: 2,
                  },
                ],
              },
              quiz: {
                create: {
                  title: "Avaliação — Arquitetura e Inferência",
                  passingScore: 75,
                  required: true,
                  questions: {
                    create: [
                      {
                        prompt:
                          "Qual é o primeiro passo obrigatório ao projetar uma tabela fato em um modelo dimensional?",
                        explanation:
                          "A definição clara da granularidade determina o significado exato de cada linha e impede agregações incorretas.",
                        position: 1,
                        options: {
                          create: [
                            {
                              label: "Definir com precisão a granularidade de cada linha da tabela",
                              isCorrect: true,
                              position: 1,
                            },
                            {
                              label: "Escolher as cores do painel de visualização",
                              isCorrect: false,
                              position: 2,
                            },
                          ],
                        },
                      },
                    ],
                  },
                },
              },
            },
          ],
        },
        reviewLogs: {
          create: [
            {
              reviewerId: adminUser.id,
              decision: "APPROVED",
              feedback: "Conteúdo técnico rigoroso e bem estruturado. Aprovado.",
            },
          ],
        },
      },
    });
  }

  let course4 = await prisma.course.findUnique({
    where: { slug: "metodologia-cientifica-e-redacao-academica" },
  });

  if (!course4) {
    course4 = await prisma.course.create({
      data: {
        instructorId: profBeatriz.id,
        programTrackId: trackGov.id,
        slug: "metodologia-cientifica-e-redacao-academica",
        title: "Metodologia Científica e Redação Acadêmica de Alto Impacto",
        subtitle:
          "Desenho de pesquisa, revisão sistemática, escrita clara em periódicos indexados e ética científica.",
        description:
          "Ideal para pós-graduandos, docentes e profissionais que desejam publicar artigos científicos, dissertações e relatórios técnicos com clareza argumentativa e método reprodutível.",
        syllabusSummary:
          "Formulação de problema e hipóteses; protocolos PRISMA para revisões sistemáticas; estrutura IMRaD para artigos internacionais; ética em pesquisa e integridade acadêmica.",
        targetAudience:
          "Pós-graduandos, pesquisadores, professores e autores técnicos.",
        area: "Metodologia e Pesquisa",
        level: "ATUALIZACAO",
        workloadHours: 24,
        coverImageUrl: "/images/course-metodologia.jpg",
        priceCents: 42000,
        maxInstallments: 10,
        featured: false,
        status: "PUBLISHED",
        publishedAt: new Date("2026-03-01T12:00:00Z"),
        minQuizScore: 70,
        certAccentColor: "#B08942",
        certSignatureName: "Profa. Dra. Beatriz Nogueira",
        certSignatureRole: "Pesquisadora Titular — Fiocruz",
        modules: {
          create: [
            {
              title: "Módulo 1 — Desenho de Pesquisa e Estrutura IMRaD",
              position: 1,
              lessons: {
                create: [
                  {
                    title: "Da pergunta de pesquisa ao protocolo reprodutível",
                    summary: "Critérios FINER e alinhamento entre objetivo, método e evidência.",
                    contentMarkdown:
                      "Como transformar temas amplos em perguntas investigáveis com contribuição científica original.",
                    videoKey: "veritas-metod-m1-a1",
                    durationMinutes: 26,
                    position: 1,
                    isFreePreview: true,
                    resources: {
                      create: [
                        {
                          title: "Checklist de Submissão para Periódicos Indexados",
                          fileName: "checklist-periodicos-indexados.pdf",
                          fileType: "PDF",
                          fileSize: "620 KB",
                          content:
                            "CHECKLIST DE REDACAO CIENTIFICA (ESTRUTURA IMRaD)\n\n- Introducao delimita lacuna e objetivo no ultimo paragrafo.\n- Metodos permitem replicacao integral por pares.\n- Resultados apresentam dados sem interpretacao especulativa.\n- Discussao compara achados com literatura internacional e declara limitacoes.",
                        },
                      ],
                    },
                  },
                ],
              },
            },
          ],
        },
        reviewLogs: {
          create: [
            {
              reviewerId: adminUser.id,
              decision: "APPROVED",
              feedback: "Aprovado sem ressalvas pela curadoria acadêmica.",
            },
          ],
        },
      },
    });
  }

  // Curso em fila de curadoria (IN_REVIEW) para demonstrar o fluxo da Administração
  const existingReviewCourse = await prisma.course.findUnique({
    where: { slug: "compliance-em-inteligencia-artificial" },
  });
  if (!existingReviewCourse) {
    await prisma.course.create({
      data: {
        instructorId: profHenrique.id,
        slug: "compliance-em-inteligencia-artificial",
        title: "Compliance em Inteligência Artificial e Governança Algorítmica",
        subtitle:
          "AI Act europeu, regulação brasileira, auditoria de vieses e contratos de sistemas generativos.",
        description:
          "Curso voltado à mitigação de riscos jurídicos e reputacionais na adoção corporativa de inteligência artificial.",
        syllabusSummary:
          "Classificação de risco algorítmico; propriedade intelectual em IA generativa; auditoria de vieses e políticas internas de uso seguro.",
        area: "Direito e Governança",
        level: "ATUALIZACAO",
        workloadHours: 30,
        coverImageUrl: "/images/course-direito-digital.jpg",
        priceCents: 59000,
        maxInstallments: 10,
        status: "IN_REVIEW",
        modules: {
          create: [
            {
              title: "Módulo 1 — Fundamentos Regulatórios de IA",
              position: 1,
              lessons: {
                create: [
                  {
                    title: "Panorama comparado: AI Act e Marco Legal Brasileiro",
                    videoKey: "veritas-ia-m1-a1",
                    durationMinutes: 30,
                    position: 1,
                  },
                ],
              },
            },
          ],
        },
        reviewLogs: {
          create: [
            {
              reviewerId: profHenriqueUser.id,
              decision: "SUBMITTED",
              feedback:
                "Curso enviado para curadoria acadêmica com ementa e módulo inicial completos.",
            },
          ],
        },
      },
    });
  }

  // Curso com ajustes solicitados (CHANGES_REQUESTED)
  const existingChangesCourse = await prisma.course.findUnique({
    where: { slug: "arquitetura-cloud-para-pesquisa-cientifica" },
  });
  if (!existingChangesCourse) {
    await prisma.course.create({
      data: {
        instructorId: profRafael.id,
        slug: "arquitetura-cloud-para-pesquisa-cientifica",
        title: "Arquitetura em Nuvem para Pesquisa Reprodutível",
        subtitle: "Pipelines científicos, versionamento de datasets e ambientes isolados.",
        description:
          "Infraestrutura reprodutível para laboratórios e equipes de pesquisa quantitativa.",
        syllabusSummary: "Containers científicos, reprodutibilidade computacional e governança de dados abertos.",
        area: "Dados e Tecnologia",
        level: "EXTENSAO",
        workloadHours: 20,
        coverImageUrl: "/images/course-engenharia-dados.jpg",
        priceCents: 48000,
        status: "CHANGES_REQUESTED",
        reviewLogs: {
          create: [
            {
              reviewerId: adminUser.id,
              decision: "CHANGES_REQUESTED",
              feedback:
                "Excelente proposta técnica. Por favor, inclua pelo menos um questionário avaliativo no Módulo 1 e um PDF de referências bibliográficas antes da publicação.",
            },
          ],
        },
      },
    });
  }

  // 7. Afiliações do Revendedor Marcos
  const aff1 = await prisma.affiliation.upsert({
    where: {
      affiliateId_courseId: {
        affiliateId: affiliateMarcos.id,
        courseId: course1.id,
      },
    },
    update: {},
    create: {
      affiliateId: affiliateMarcos.id,
      courseId: course1.id,
      status: "APPROVED",
      trackingCode: "MARCOS-LGPD",
      requestNote: "Divulgação na newsletter semanal para advogados e DPOs.",
      reviewNote: "Afiliação autorizada pelo corpo docente.",
      approvedById: profHenriqueUser.id,
      approvedAt: new Date("2026-01-20T10:00:00Z"),
    },
  });

  await prisma.affiliation.upsert({
    where: {
      affiliateId_courseId: {
        affiliateId: affiliateMarcos.id,
        courseId: course2.id,
      },
    },
    update: {},
    create: {
      affiliateId: affiliateMarcos.id,
      courseId: course2.id,
      status: "APPROVED",
      trackingCode: "MARCOS-SAUDE",
      requestNote: "Indicação para rede de gestores hospitalares parceiros.",
      reviewNote: "Aprovado pela administração.",
      approvedById: adminUser.id,
      approvedAt: new Date("2026-02-10T14:00:00Z"),
    },
  });

  await prisma.affiliation.upsert({
    where: {
      affiliateId_courseId: {
        affiliateId: affiliateMarcos.id,
        courseId: course3.id,
      },
    },
    update: {},
    create: {
      affiliateId: affiliateMarcos.id,
      courseId: course3.id,
      status: "PENDING",
      trackingCode: "MARCOS-DADOS",
      requestNote: "Gostaria de divulgar o curso para nossa comunidade de analistas corporativos.",
    },
  });

  // Cliques de afiliado para estatísticas
  const clicksCount = await prisma.affiliateClick.count({
    where: { affiliationId: aff1.id },
  });
  if (clicksCount === 0) {
    await prisma.affiliateClick.createMany({
      data: Array.from({ length: 14 }).map((_, idx) => ({
        affiliationId: aff1.id,
        referer: idx % 2 === 0 ? "https://linkedin.com" : "https://newsletter.juridica.br",
      })),
    });
  }

  // 8. Cupons promocionais
  await prisma.coupon.upsert({
    where: { code: "VERITAS15" },
    update: {},
    create: {
      code: "VERITAS15",
      description: "15% de desconto institucional em qualquer curso do catálogo",
      discountType: "PERCENTAGE",
      discountValue: 15,
      maxRedemptions: 200,
      usedCount: 2,
      expiresAt: new Date("2027-12-31T23:59:59Z"),
      active: true,
    },
  });

  await prisma.coupon.upsert({
    where: { code: "ACADEMIA100" },
    update: {},
    create: {
      code: "ACADEMIA100",
      description: "R$ 100,00 de bolsa parcial por tempo limitado",
      discountType: "FIXED_CENTS",
      discountValue: 10000,
      maxRedemptions: 50,
      usedCount: 1,
      expiresAt: new Date("2027-06-30T23:59:59Z"),
      active: true,
    },
  });

  await prisma.coupon.upsert({
    where: { code: "VERAO2025" },
    update: {},
    create: {
      code: "VERAO2025",
      description: "Campanha encerrada (exemplo de cupom expirado)",
      discountType: "PERCENTAGE",
      discountValue: 20,
      expiresAt: new Date("2025-03-01T23:59:59Z"),
      active: true,
    },
  });

  // 9. Pedidos de exemplo com Split Ledger + Matrículas + Certificado Verificável
  const existingOrder1 = await prisma.order.findUnique({
    where: { orderNumber: "VER-2026-A1001" },
  });

  if (!existingOrder1) {
    // Pedido 1: Camila comprou Curso 1 via link do afiliado Marcos (Pix)
    const order1 = await prisma.order.create({
      data: {
        orderNumber: "VER-2026-A1001",
        studentId: studentCamila.id,
        courseId: course1.id,
        affiliationId: aff1.id,
        grossAmountCents: 68000,
        discountCents: 0,
        netAmountCents: 68000,
        paymentMethod: "PIX",
        installments: 1,
        status: "PAID",
        providerName: "sandbox",
        providerRef: "SBX-A1001",
        paidAt: new Date("2026-02-02T14:30:00Z"),
        ledgerEntries: {
          create: [
            {
              recipientUserId: null,
              recipientRole: "PLATFORM",
              entryType: "CREDIT",
              shareBps: 1500,
              amountCents: 10200,
              status: "AVAILABLE",
              description: "Taxa da plataforma — Pedido VER-2026-A1001",
            },
            {
              recipientUserId: profHenriqueUser.id,
              recipientRole: "INSTRUCTOR",
              entryType: "CREDIT",
              shareBps: 6500,
              amountCents: 44200,
              status: "AVAILABLE",
              description: "Repasse docente — Pedido VER-2026-A1001",
            },
            {
              recipientUserId: affiliateUser.id,
              recipientRole: "AFFILIATE",
              entryType: "CREDIT",
              shareBps: 2000,
              amountCents: 13600,
              status: "AVAILABLE",
              description: "Comissão de afiliado (MARCOS-LGPD) — Pedido VER-2026-A1001",
            },
          ],
        },
      },
    });

    // Matrícula 100% concluída + Certificado emitido
    const course1Lessons = await prisma.lesson.findMany({
      where: { module: { courseId: course1.id } },
    });
    const course1Quiz = await prisma.quiz.findFirst({
      where: { module: { courseId: course1.id } },
    });

    const enroll1 = await prisma.enrollment.create({
      data: {
        studentId: studentCamila.id,
        courseId: course1.id,
        orderId: order1.id,
        status: "COMPLETED",
        progressPercent: 100,
        enrolledAt: new Date("2026-02-02T14:31:00Z"),
        completedAt: new Date("2026-03-10T19:00:00Z"),
      },
    });

    for (const lesson of course1Lessons) {
      await prisma.lessonProgress.create({
        data: {
          enrollmentId: enroll1.id,
          lessonId: lesson.id,
          completed: true,
          watchedSeconds: lesson.durationMinutes * 60,
          completedAt: new Date("2026-03-09T18:00:00Z"),
        },
      });
    }

    if (course1Quiz) {
      await prisma.quizAttempt.create({
        data: {
          enrollmentId: enroll1.id,
          quizId: course1Quiz.id,
          scorePercent: 100,
          passed: true,
          answersJson: "{}",
        },
      });
    }

    await prisma.certificate.create({
      data: {
        enrollmentId: enroll1.id,
        studentId: studentCamila.id,
        courseId: course1.id,
        verificationCode: "VER-2026-DIR001",
        studentName: studentCamila.name,
        courseTitle: course1.title,
        workloadHours: course1.workloadHours,
        instructorName: profHenriqueUser.name,
        instructorTitle: profHenrique.academicTitle,
        accentColor: course1.certAccentColor,
        customDescription: course1.certDescriptionText,
        signatureName: course1.certSignatureName || "Prof. Dr. Henrique Vasconcelos",
        signatureRole: course1.certSignatureRole || profHenrique.headline,
        issuedAt: new Date("2026-03-10T19:05:00Z"),
      },
    });

    // Pedido 2: Camila matriculada em andamento no Curso 2 (Cartão 6x)
    const order2 = await prisma.order.create({
      data: {
        orderNumber: "VER-2026-A1002",
        studentId: studentCamila.id,
        courseId: course2.id,
        grossAmountCents: 79000,
        discountCents: 0,
        netAmountCents: 79000,
        paymentMethod: "CREDIT_CARD",
        installments: 6,
        status: "PAID",
        providerName: "sandbox",
        providerRef: "SBX-A1002",
        paidAt: new Date("2026-03-12T10:15:00Z"),
        ledgerEntries: {
          create: [
            {
              recipientUserId: null,
              recipientRole: "PLATFORM",
              entryType: "CREDIT",
              shareBps: 1800,
              amountCents: 14220,
              status: "AVAILABLE",
              description: "Taxa da plataforma (18% curso) — Pedido VER-2026-A1002",
            },
            {
              recipientUserId: profBeatrizUser.id,
              recipientRole: "INSTRUCTOR",
              entryType: "CREDIT",
              shareBps: 8200,
              amountCents: 64780,
              status: "AVAILABLE",
              description: "Repasse docente (82% curso) — Pedido VER-2026-A1002",
            },
          ],
        },
      },
    });

    const course2Lessons = await prisma.lesson.findMany({
      where: { module: { courseId: course2.id } },
      orderBy: { position: "asc" },
    });

    const enroll2 = await prisma.enrollment.create({
      data: {
        studentId: studentCamila.id,
        courseId: course2.id,
        orderId: order2.id,
        status: "ACTIVE",
        progressPercent: 50,
      },
    });

    if (course2Lessons[0]) {
      await prisma.lessonProgress.create({
        data: {
          enrollmentId: enroll2.id,
          lessonId: course2Lessons[0].id,
          completed: true,
          watchedSeconds: 1800,
          completedAt: new Date(),
        },
      });
    }

    // Pedido 3: Lucas comprou Curso 3 com cupom VERITAS15 (Pix)
    const veritas15 = await prisma.coupon.findUnique({ where: { code: "VERITAS15" } });
    const order3 = await prisma.order.create({
      data: {
        orderNumber: "VER-2026-A1003",
        studentId: studentLucas.id,
        courseId: course3.id,
        couponId: veritas15?.id ?? null,
        grossAmountCents: 89000,
        discountCents: 13350,
        netAmountCents: 75650,
        paymentMethod: "PIX",
        installments: 1,
        status: "PAID",
        providerName: "sandbox",
        providerRef: "SBX-A1003",
        paidAt: new Date("2026-03-18T16:40:00Z"),
        ledgerEntries: {
          create: [
            {
              recipientUserId: null,
              recipientRole: "PLATFORM",
              entryType: "CREDIT",
              shareBps: 2000,
              amountCents: 15130,
              status: "AVAILABLE",
              description: "Taxa da plataforma — Pedido VER-2026-A1003",
            },
            {
              recipientUserId: profRafaelUser.id,
              recipientRole: "INSTRUCTOR",
              entryType: "CREDIT",
              shareBps: 8000,
              amountCents: 60520,
              status: "AVAILABLE",
              description: "Repasse docente — Pedido VER-2026-A1003",
            },
          ],
        },
      },
    });

    await prisma.enrollment.create({
      data: {
        studentId: studentLucas.id,
        courseId: course3.id,
        orderId: order3.id,
        status: "ACTIVE",
        progressPercent: 0,
      },
    });

    // Avaliações de alunos sobre os cursos
    await prisma.courseRating.createMany({
      data: [
        {
          courseId: course1.id,
          studentId: studentCamila.id,
          rating: 5,
          comment:
            "Excelente equilíbrio entre profundidade jurídica e modelos aplicáveis no dia a dia de adequação à LGPD. Os PDFs complementares e a avaliação final agregam muito valor.",
        },
        {
          courseId: course2.id,
          studentId: studentCamila.id,
          rating: 5,
          comment:
            "A Profa. Dra. Beatriz conduz os temas de acreditação hospitalar com clareza rara e forte embasamento prático.",
        },
        {
          courseId: course3.id,
          studentId: studentLucas.id,
          rating: 5,
          comment:
            "Didática impecável sobre modelagem dimensional e inferência estatística. Elevou imediatamente o rigor das análises da minha equipe.",
        },
      ],
    });

    // E-mails iniciais no log
    await prisma.emailLog.createMany({
      data: [
        {
          userId: studentCamila.id,
          toEmail: studentCamila.email,
          eventType: "ORDER_PAID",
          subject: "Matrícula confirmada: Direito Digital, Governança e LGPD na Prática",
          bodyText:
            "Pagamento confirmado via Pix (pedido VER-2026-A1001). Acesso liberado na Área do Aluno.",
        },
        {
          userId: studentCamila.id,
          toEmail: studentCamila.email,
          eventType: "CERTIFICATE_ISSUED",
          subject: "Certificado emitido: Direito Digital, Governança e LGPD na Prática",
          bodyText:
            "Parabéns! Seu certificado foi emitido com o código de validação VER-2026-DIR001.",
        },
      ],
    });
  }

  console.log("Seed concluído com sucesso!");
}

main()
  .catch((e) => {
    console.error("Erro ao executar seed:", e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
