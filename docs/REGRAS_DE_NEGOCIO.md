# Regras de Negócio & Arquitetura de Produção — Instituto Veritas

Este documento formaliza as regras financeiras, de afiliação, curadoria, segurança e evolução para produção da plataforma **Instituto Veritas (Cursos Online)**.

---

## 1. Regras Financeiras, Split e Retenção

### 1.1 Divisão Automática (Split)
- Todos os cálculos são feitos em **centavos inteiros** e **basis points** (`10.000 bps = 100%`) em `src/lib/services/split.ts`.
- Precedência de regras:
  1. `Affiliation.customShareBps` (para a parcela do afiliado);
  2. Regras individuais do `Course` (`directPlatformBps`, `affiliateShareBps`, etc.);
  3. Padrão global em `PlatformSettings` (padrão: **20% Plataforma / 80% Professor** na venda direta; **15% Plataforma / 65% Professor / 20% Afiliado** com indicação).
- Caso haja taxa do gateway (`Order.gatewayFeeCents`), ela é deduzida antes do cálculo da parcela distribuível (`distributableAmountCents = netAmountCents - gatewayFeeCents`), e eventuais centavos residuais de arredondamento são destinados ao produtor para garantir fechamento contábil exato.
- Parcelamento no cartão: até **6x sem juros**; **7x a 12x** com acréscimo de 1,49% a.m. registrado em `Order.installmentInterestCents` e `Order.totalChargedCents`.

### 1.2 Retenção de Repasse (D+N) e Saques
- Para cobrir a garantia legal de reembolso (7 dias, Art. 49 do CDC) e reduzir risco de saldo descoberto em chargebacks, todo crédito de **Professor** e **Afiliado** é criado no livro-razão (`SplitLedgerEntry`) com status `PENDING` e data de liberação `availableAt = paidAt + PlatformSettings.payoutHoldDays` (**padrão: D+14**, configurável no Painel Admin).
- Ao vencer `availableAt`, a função `releaseMaturedLedgerEntries` promove automaticamente os lançamentos para `AVAILABLE`.
- Solicitações de repasse (`POST /api/payouts`) rodam dentro de `prisma.$transaction` com trava otimista (`status: "AVAILABLE"`), impedindo saque duplicado em requisições concorrentes.

### 1.3 Reembolso e Chargeback
- **Reembolso voluntário (`REFUNDED`):** permitido ao aluno dentro de `PlatformSettings.refundWindowDays` (padrão 7 dias) e somente antes da emissão do certificado.
  - Créditos ainda em `PENDING` são marcados como `CANCELED`;
  - Créditos já em `AVAILABLE` ou `PAID_OUT` recebem lançamentos compensatórios negativos (`entryType: "REVERSAL"`).
  - A matrícula é alterada para `REFUNDED` e o acesso às aulas e PDFs é imediatamente bloqueado.
- **Contestação bancária (`CHARGEBACK`):** segue o mesmo estorno contábil e altera a matrícula para `SUSPENDED` (bloqueada por `isEnrollmentAccessible`).

---

## 2. Programa de Revendedores (Afiliados)

- **Aprovação obrigatória:** somente afiliações com status `APPROVED` geram comissão.
- **Bloqueio de auto-compra:** indicações em que `affiliate.userId === student.id` são ignoradas.
- **Persistência em cookie:** ao acessar `/cursos/[slug]?ref=CODIGO`, o componente `AffiliateRefTracker` dispara `POST /api/affiliations/track`, que registra o clique real (evitando contagem por bots/prefetch SSR) e grava o cookie `httpOnly` `veritas_aff_ref` com validade configurável (`PlatformSettings.affiliateCookieDays`, padrão **30 dias**).
- **Política de atribuição:** configurável em `PlatformSettings.affiliateAttributionModel`:
  - `LAST_CLICK` (padrão): o último link válido clicado antes do checkout recebe a comissão;
  - `FIRST_CLICK`: preserva o primeiro afiliado que trouxe o visitante dentro da janela do cookie.

---

## 3. Curadoria e Re-curadoria Pós-Publicação

- **Publicação inicial:** nenhum curso pode ir de `DRAFT` direto para `PUBLISHED` (`src/lib/services/curation.ts`).
- **Alterações após publicação (`PUBLISHED`):**
  - **Alterações leves** (título, subtítulo, descrição, ativar/desativar afiliados, cor de destaque do certificado) são aplicadas imediatamente.
  - **Alterações críticas** (preço, carga horária certificada, nota mínima de aprovação, ementa resumida e textos/assinaturas do certificado) criam uma solicitação em `CourseChangeRequest` (`status: "PENDING"`). O curso permanece publicado sem interrupção até que a administração aprove ou recuse em `/admin` (`POST /api/admin/change-requests`).

---

## 4. Espaço de Dúvidas (Q&A) por Aula

- Alunos com matrícula ativa ou concluída podem enviar dúvidas diretamente em cada aula (`POST /api/lessons/[lessonId]/questions`).
- O docente responsável recebe notificação por e-mail (`LESSON_QA`) e responde pela aba **Dúvidas** em `/professor` (`POST /api/questions/[id]/answers`), marcando a questão como resolvida e notificando o aluno.

---

## 5. Segurança e Conformidade

- **Segredos obrigatórios em produção:** `AUTH_SECRET` (>= 32 chars) e `VIDEO_SIGNING_SECRET` (>= 24 chars) causam falha explícita se ausentes ou com valor de desenvolvimento em `NODE_ENV=production`.
- **Confirmação manual bloqueada em produção:** `POST /api/orders/[id]/confirm` só permite liquidação pelo aluno quando `PAYMENT_PROVIDER="sandbox"`.
- **Proteção anti-IDOR:**
  - `/api/video/stream` e `/api/resources/[id]/download` liberam acesso apenas ao aluno com matrícula ativa/concluída, ao professor **proprietário daquele curso** ou ao `ADMIN`.
  - `/api/instructor/courses/[id]/content` valida que `moduleId` e `lessonId` pertencem ao `courseId`.
  - `/api/student/progress` e `/api/student/quiz` validam que aula e questionário pertencem ao curso da matrícula.
- **Marca d'água dinâmica:** inclui nome, e-mail e CPF mascarado do aluno.
- **Tela de login em produção:** botões de demonstração (`Veritas@2026`) são ocultados automaticamente em produção quando `NEXT_PUBLIC_DEMO_MODE="false"`.
- **Rate Limiting & Recuperação de Senha:** proteção de janela deslizante em `/api/auth/login`, `/api/auth/register`, `/api/auth/forgot-password`, `/api/auth/reset-password` e `/api/checkout/preview`; recuperação de senha com token SHA-256 válido por 1 hora e resposta genérica anti-enumeração.
- **Gestão de Conta & Editor Completo:** página `/conta` para atualização de dados pessoais, perfil docente/afiliado, chave Pix e troca de senha; editor de cursos (`/professor/cursos/[id]`) com CRUD completo (`POST`/`PATCH`/`DELETE`) e aba **Dados Gerais & Preço** integrada à re-curadoria.
- **Apostilas em PDF:** geração multipágina com numeração de páginas, marca d'água em todas as páginas e suporte completo à acentuação em português (`WinAnsiEncoding`).
- **Banco de dados seguro no Docker:** `docker/entrypoint.sh` executa `prisma migrate deploy` quando há migrações versionadas e não usa `--accept-data-loss`; `DATABASE_URL` configurada com `connection_limit=20&pool_timeout=20` e singleton Prisma global.

---

## 6. Preparação para Escala (Fiscal e MEC)

- **Estrutura MEC (futura pós-graduação):** o schema já mantém `ProgramTrack` (com `coordinatorId`), `Cohort` (turmas), `Enrollment.cohortId` e `LessonProgress.watchedSeconds` (gravado no progresso das aulas), pronto para evoluir sem reescrever o núcleo.
- **Checklist de Go-Live (Integrações Externas Pendentes):**
  1. Validar modelo tributário de NFS-e com contador (split com subcontas para evitar bitributação) e acoplar **Focus NFe**, **eNotas** ou emissão nativa do gateway após os 7 dias de garantia;
  2. Implementar `AsaasPaymentProvider` ou `PagarmePaymentProvider` em `src/lib/providers/payment/index.ts` com rota de webhook assinada;
  3. Implementar `VideoProvider` real (**Panda Video**, **Bunny Stream**, **Cloudflare Stream** ou **Mux**) substituindo o player simulado em `ClassroomClient.tsx`;
  4. Conectar provedor de e-mail transacional (**Resend** ou **Amazon SES**) em `src/lib/providers/email/index.ts`;
  5. Gerar a migração inicial versionada (`npx prisma migrate dev --name init`) antes do primeiro deploy em produção.
