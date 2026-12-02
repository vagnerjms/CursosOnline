# Instituto Veritas — Plataforma de Cursos Online

Plataforma full-stack de venda e hospedagem de cursos online construída em **Next.js (App Router) + TypeScript + Tailwind CSS + Prisma ORM**, com identidade editorial acadêmica, quatro perfis de usuário, curadoria obrigatória, pagamentos com split automático, programa de revendedores, player protegido contra download e certificados digitais verificáveis via QR Code.

---

## Principais Recursos Implementados

1. **Quatro Perfis de Usuário (Multi-perfil com RBAC):**
   - **Aluno (`/aluno`):** catálogo, checkout, sala de aula responsiva, barra de progresso, materiais em PDF, questionários por módulo, avaliações/comentários, histórico de pedidos, reembolso dentro da garantia e exportação LGPD.
   - **Professor / Produtor (`/professor`):** cadastro próprio, criação e edição de cursos, módulos, aulas, apostilas PDF e quizzes, personalização do certificado com pré-visualização, aprovação de afiliados, painel de vendas e repasses.
   - **Revendedor / Afiliado (`/afiliado`):** solicitação de afiliação por curso (ativa somente após autorização da administração ou do professor), link rastreável (`?ref=CODIGO`), métricas de cliques/vendas, extrato de comissões e solicitação de repasse.
   - **Administração (`/admin`):** fila de curadoria de cursos (aprovar, pedir ajustes, reprovar, arquivar com parecer por e-mail), configuração de percentuais de split (global e por curso), gestão de afiliações, cupons promocionais, relatórios gerenciais, gestão de reembolsos e log de notificações por e-mail.

2. **Pagamentos com Divisão Automática (Split):**
   - Aceita **Pix** (com QR Code e Copia e Cola), **Cartão de Crédito parcelado** (até 12x) e **Boleto Bancário** (com simulação de compensação bancária em sandbox).
   - Motor determinístico em centavos inteiros (`src/lib/services/split.ts`) + livro-razão imutável (`SplitLedgerEntry`) com estorno automático em caso de reembolso.

3. **Certificado Digital Verificável:**
   - Emissão automática ao atingir **100% das aulas** e **aprovação mínima nos questionários**.
   - Personalizável por curso pelo professor, pronto para impressão em PDF (A4 paisagem), com **código único e QR Code** verificável publicamente em `/certificados/validar`.

4. **Conformidade LGPD & Escalabilidade Acadêmica:**
   - Páginas de Política de Privacidade (`/lgpd`) e Política de Reembolso (`/reembolso`), registro de consentimentos (`ConsentLog`) e portabilidade de dados (`/api/lgpd/export`).
   - Modelagem pronta para trilhas, turmas, especializações e pós-graduações (`ProgramTrack` e `Cohort` em `/trilhas`).

---

## Como Executar com Docker (Recomendado)

A plataforma já vem estruturada com **Dockerfile multi-stage** (Next.js `standalone`) + **PostgreSQL 16** via Docker Compose:

```bash
cp .env.example .env
docker compose up -d --build
```

O container `web` aguarda o PostgreSQL ficar saudável, sincroniza o schema do Prisma, popula os dados de demonstração (`SEED_ON_START=true`) e expõe o endpoint de saúde em `/api/health`.

### Deploy em VPS com HTTPS Automático (Caddy)
Configure `APP_DOMAIN`, `AUTH_SECRET`, `VIDEO_SIGNING_SECRET`, `POSTGRES_PASSWORD` e `SEED_ON_START="false"` no `.env`, e execute:

```bash
docker compose --profile production up -d --build
```

### Execução Híbrida (App no host + Postgres no Docker)
```bash
docker compose up -d db
npm install
npx prisma generate
npm run db:push
npm run db:seed
npm run dev
```

Acesse `http://localhost:3000`.

### Contas de Demonstração (Senha: `Veritas@2026`)
| Perfil | E-mail |
| :--- | :--- |
| **Administração** | `admin@institutoveritas.edu.br` |
| **Professor (Produtor)** | `henrique@institutoveritas.edu.br` |
| **Revendedor (Afiliado)** | `marcos.afiliado@institutoveritas.edu.br` |
| **Aluna** | `camila.aluna@institutoveritas.edu.br` |

- **Cupons de teste:** `VERITAS15` (15% OFF) e `ACADEMIA100` (R$ 100 OFF)
- **Certificado de demonstração para validar:** `VER-2026-DIR001`

---

## Testes Automatizados & Build

```bash
npm test
npm run lint
npm run build
```

---

## Evolução para Produção (Adaptadores Desacoplados)

Consulte também a documentação completa de regras financeiras, afiliados, curadoria e checklist de Go-Live em [`docs/REGRAS_DE_NEGOCIO.md`](./docs/REGRAS_DE_NEGOCIO.md).

- **Banco de Dados:** já configurado para `postgresql` em `prisma/schema.prisma` — gere migrações versionadas (`npx prisma migrate dev`) antes do deploy em produção e defina `NEXT_PUBLIC_DEMO_MODE="false"` e `SEED_ON_START="false"`.
- **Gateway com Split:** implemente `PaymentProvider` em `src/lib/providers/payment/index.ts` para **Asaas** ou **Pagar.me**.
- **Vídeo Protegido:** implemente `VideoProvider` em `src/lib/providers/video/index.ts` para **Panda Video**, **Bunny Stream**, **Cloudflare Stream** ou **Mux**.
- **E-mails Transacionais:** conecte **Resend** ou **Amazon SES** em `src/lib/providers/email/index.ts`.
- **Identidade Visual:** personalize nome, CNPJ, domínio e paleta em `src/config/brand.ts`.
