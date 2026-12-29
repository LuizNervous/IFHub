<div align="center">

<img src="./public/og-image.png" alt="IFHub — Acervo de Informática do IFPR Campus Assis Chateaubriand" width="100%" />

# IF<span style="color:#2dd317">Hub</span>

### Acervo aberto de sites e projetos do curso de Informática — **IFPR Campus Assis Chateaubriand, PR**

Uma estante viva onde alunos publicam, exploram, curtem e preservam os sistemas desenvolvidos nas aulas e laboratórios do curso.

<p>
  <a href="https://ifhub-assis.vercel.app"><img src="https://img.shields.io/badge/Acessar_Site-ifhub--assis.vercel.app-2dd317?style=for-the-badge&logo=vercel&logoColor=05080d" alt="Acessar IFHub" /></a>
  <img src="https://img.shields.io/badge/React-19.3-61DAFB?style=for-the-badge&logo=react&logoColor=05080d" alt="React 19" />
  <img src="https://img.shields.io/badge/Vite-8.3-646CFF?style=for-the-badge&logo=vite&logoColor=white" alt="Vite 8" />
  <img src="https://img.shields.io/badge/React_Router-7.18-CA4245?style=for-the-badge&logo=reactrouter&logoColor=white" alt="React Router 7" />
  <img src="https://img.shields.io/badge/Motion-15-05080d?style=for-the-badge&logo=framer&logoColor=14b8a6" alt="Motion" />
  <img src="https://img.shields.io/badge/Supabase-Backend_%26_Edge_Functions-3FCF8E?style=for-the-badge&logo=supabase&logoColor=05080d" alt="Supabase" />
  <img src="https://img.shields.io/badge/Deploy-Vercel-05080d?style=for-the-badge&logo=vercel&logoColor=white" alt="Vercel" />
</p>

<p>
  <a href="#-sobre-o-projeto">Sobre</a> ·
  <a href="#-funcionalidades">Funcionalidades</a> ·
  <a href="#-rotas-da-aplicação">Rotas</a> ·
  <a href="#-stack-e-design-system">Stack</a> ·
  <a href="#-segurança-e-backend">Segurança</a> ·
  <a href="#-estrutura-de-pastas">Estrutura</a> ·
  <a href="#-como-executar-localmente">Como rodar</a>
</p>

</div>

---

## 📌 Sobre o projeto

O **IFHub** nasceu para reunir em um único lugar os sites, portais e sistemas criados pelos estudantes do curso de Informática do [**IFPR — Campus Assis Chateaubriand**](https://ifpr.edu.br/assis-chateaubriand/).

Mais do que uma lista de links, o site foi construído como uma **experiência editorial e interativa**: combina identidade visual escura inspirada em laboratórios de código, microinterações fluidas, moderação segura via painel administrativo com autenticação em duas etapas (MFA) e um fluxo completo de envio de novos projetos direto pela interface.

---

## ✨ Funcionalidades

### 🗂️ Acervo de Projetos (`/`)
- **Visualização dupla:** alterne livremente entre a **Grade** (cards visuais com destaque editorial para o projeto mais curtido/em destaque) e a lista em **Índice**.
- **Filtros combináveis sincronizados na URL:**
  - Filtro por **Turma** (`?turma=IIW25`) com identidade de cor própria por turma e barra de progresso do topo adaptada à cor ativa.
  - Filtro por **Tecnologia** (`?tech=React`) em painel retrátil com contagem de uso por stack e destaque ao passar o mouse.
  - **Busca em tempo real** (`?q=...`) com *debounce* pesquisando título, descrição, turma, orientador, tecnologias, integrantes e funções.
- **Ordenação dinâmica:** alterne entre **Mais recentes** e **Mais curtidos**.
- **Modal de detalhes completo:** exibe imagem, descrição, integrantes e papéis, destaques, tecnologias, professor orientador, links para o site no ar e repositório, além de **navegação entre projetos** com as setas do teclado (`←` / `→`) e deep-link (`?projeto=ID`).
- **Curtidas anônimas persistentes:** visitors recebem um identificador local (`ifhub_visitor_id`) e as curtidas são registradas no banco via RPC (`alternar_curtida` / `listar_curtidas_visitante`) com atualização otimista e rollback automático em caso de erro.
- **Fallback em desenvolvimento:** caso o banco não esteja acessível no ambiente `DEV`, o front-end carrega dados locais (`src/data/sites.js`) para facilitar testes de UI.

### 🎮 Interatividade, Atalhos & Easter Eggs
- **Hero com decodificação (*scramble*):** o subtítulo é decodificado caractere por caractere com parallax suave ao rolar a página.
- **Palete de Comandos (`Ctrl+K` / `⌘K`):** busca rápida em todo o catálogo (projetos, turmas e tecnologias) e ações rápidas de qualquer página — sortear projeto, cadastrar site, abrir o livro, ativar o Modo Laboratório ou alternar o áudio.
- **Roleta visual ("Sortear"):** varredura desacelerada sobre os cards visíveis com scroll suave até o vencedor e som dedicado antes de abrir o modal.
- **Modo Laboratório (Easter Egg):** passe o mouse **6 vezes** no subtítulo da Hero (ou acione pelo `Ctrl+K`) para desbloquear mensagens secretas e efeitos coloridos na grade do fundo.
- **Som de laboratório opcional:** feedback sonoro sutil sintetizado em `labSound.js` para cliques, curtidas, sorteio e virar páginas do livro — pode ser ligado ou silenciado pela palete de comandos.
- **Acessibilidade e movimento reduzido:** respeita `prefers-reduced-motion` em animações, *scramble*, roleta e livro.

### 📖 Página "Sobre" em Livro 3D (`/sobre`)
- Experiência de **livro interativo com folhas viráveis** em desktop (arraste com o mouse/toque, clique ou setas do teclado `←` / `→`).
- Em telas menores (`≤ 960px`), adapta-se automaticamente para uma leitura confortável em cards.
- **5 capítulos:** *I. O que é o IFHub?*, *II. Quem criou*, *III. Quem mantém*, *IV. Em números* (estatísticas reais vindas do banco) e *V. Como funciona*.

### 🚀 Envio de Projetos (`/adicionar-site`)
- Formulário estruturado em seções com **preview ao vivo** do card conforme o aluno preenche.
- **Upload e preparo de imagem** com ajuste de enquadramento no cliente antes do envio.
- Seletores dedicados para **tecnologias**, **integrantes** (nome e função) e **destaques** do projeto.
- **Salvamento de rascunho**, validação instantânea ao digitar/sair do campo e tela de confirmação após o envio.
- Comunicação centralizada com a Edge Function `enviar-projeto`, sem expor nenhuma chave privada no navegador.

### 🛡️ Painel Administrativo (`/admin`)
- Isolado fora do `Layout` público (sem menu ou rodapé do acervo) e protegido com cabeçalhos `no-store` e `noindex, nofollow`.
- Fluxo completo de autenticação: **login**, **redefinição de senha**, **cadastro e verificação obrigatória de MFA** (app autenticador) via `AuthGuard`.
- Três abas com contadores em tempo real: **Pendentes**, **Aprovados** e **Rejeitados**.
- **Moderação:** aprovação ou rejeição (com motivo obrigatório) disparando notificação via Edge Function `notificar-decisao`.
- **Edição atômica e exclusão:** permite editar qualquer campo de um projeto via RPC `editar_projeto` (com upload de nova imagem, rollback automático se o banco recusar e remoção da imagem antiga no Storage) e excluir permanentemente via RPC `deletar_projeto` (com limpeza do arquivo no bucket).

---

## 🧭 Rotas da Aplicação

| Rota | Acesso | Descrição |
| :--- | :---: | :--- |
| `/` | Público | Hero interativo e Acervo de Projetos com filtros, busca e modal |
| `/sobre` | Público | Livro interativo 3D com história, estatísticas e funcionamento |
| `/adicionar-site` | Público | Formulário de submissão com preview ao vivo |
| `/admin/login` | Admin | Tela de login do painel administrativo |
| `/admin/redefinir-senha` | Admin | Fluxo de redefinição de senha |
| `/admin` | Admin (MFA) | Painel de moderação, edição e exclusão de projetos |
| `*` | Público | Página 404 personalizada |

---

## ⌨️ Atalhos & Interações

| Ação | Atalho / Gesto |
| :--- | :--- |
| Abrir busca rápida e comandos | `Ctrl + K` (Windows/Linux) ou `⌘ + K` (macOS) |
| Navegar entre itens na palete | `↑` / `↓` + `Enter` |
| Fechar palete ou modal | `Esc` |
| Folhear livro (`/sobre`) ou navegar no modal | `←` / `→` |
| Ativar Modo Laboratório | `Ctrl + K` → *Ativar Modo Laboratório* ou 6 hovers no subtítulo da Hero |

---

## 🛠️ Stack e Design System

### Tecnologias

| Camada | Ferramentas |
| :--- | :--- |
| **Front-end** | React 19, Vite 8, React Router 7 |
| **Animações** | Motion (`motion/react`) |
| **Estilização** | CSS modularizado por componente com Design Tokens (`tokens.css`) |
| **Tipografia** | `Space Grotesk` (interface/títulos) & `Newsreader` (editorial/livro) |
| **Back-end** | Supabase (PostgreSQL, Auth + MFA, Storage, RPCs) |
| **Serverless** | Supabase Edge Functions (Deno + TypeScript + Zod) |
| **Deploy & Qualidade** | Vercel, ESLint 10 |

### Paleta de Cores

| Token | Cor | Uso |
| :--- | :---: | :--- |
| `--color-black` | `#05080d` | Fundo principal |
| `--color-navy` | `#0a1a33` | Superfícies e cards |
| `--color-navy-soft` | `#102847` | Superfícies elevadas |
| `--color-green` | `#2dd317` | Destaque principal da marca |
| `--color-teal` | `#14b8a6` | Acentos, interações e barra de progresso |
| `--color-sky` | `#38bdf8` | Estados informativos e links |
| `--color-like` | `#fb7185` | Indicador de curtidas |
| `--color-white` | `#f5f9ff` | Texto principal |
| `--color-muted` | `#9db2c9` | Texto secundário |

---

## 🔐 Segurança e Backend

A segurança do IFHub não depende do front-end: o navegador apenas exibe ou oculta telas, enquanto toda proteção real acontece no servidor e no banco de dados.

### Edge Function `enviar-projeto` (9 camadas em ordem)
1. **CORS restrito** às origens permitidas (`ALLOWED_ORIGINS`).
2. **Validação de método HTTP e Content-Type**.
3. **Rate limit por IP** armazenado no banco (com hash HMAC via `IP_HASH_SECRET`).
4. **Leitura limitada do corpo** contando os bytes reais (sem confiar apenas em `Content-Length`).
5. **Proteção anti-robô** com *honeypot* (`hp`) e tempo mínimo de preenchimento (`tempo_ms >= 3000`).
6. **Validação estrita com Zod** (`validacao.ts`).
7. **Sanitização e reconstrução da imagem** (`imagem.ts` / `jpegSeguro.ts`) salva no bucket `projetos` com nome aleatório.
8. **Gravação atômica via função SQL** com status fixo `pendente` (rollback automático da imagem se algo falhar).
9. **Notificação por e-mail** para os administradores e o aluno (`email.ts`).

### Edge Function `notificar-decisao`
- Envia notificações de aprovação ou rejeição após a análise no painel administrativo.

### Banco de Dados & Infraestrutura
- **RLS + `is_admin()` com verificação de MFA** protegendo operações administrativas.
- **RPCs dedicadas:** `alternar_curtida`, `listar_curtidas_visitante`, `editar_projeto` e `deletar_projeto`.
- **Headers de segurança no `vercel.json`:** `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy`, `Permissions-Policy` e `Content-Security-Policy-Report-Only`.
- **Validação de URLs e imagens** no cliente (`isSafeUrl.js` e `isSafeImageSrc.js`).

---

## 📂 Estrutura de Pastas

```text
IFHUB/
├── public/
│   ├── favicon.svg
│   ├── icons.svg
│   └── og-image.png               # Imagem de compartilhamento (Open Graph / Twitter)
├── src/
│   ├── componets/
│   │   ├── AdicionarSite/         # Formulário, preview, upload, pickers e confirmação
│   │   ├── Admin/                 # AuthGuard, MFA (Enroll/Verify), Painel e edição
│   │   ├── Footer/                # Rodapé institucional
│   │   ├── Header/                # Barra superior, progresso de scroll e menu mobile
│   │   ├── Hero/                  # Hero com scramble, GridGlow e Modo Laboratório
│   │   ├── Layout/                # Layout público e ScrollManager
│   │   ├── Projetos/              # Seção do acervo, cards, índice, modal e skeletons
│   │   ├── Sobre/                 # Livro 3D interativo e páginas/capítulos
│   │   └── ui/                    # Button, CommandPalette, FilterBar, LikeButton,
│   │                              # RollingNumber, SafeImage, Tag, FormField, Logo
│   ├── data/                      # Links, cores de tecnologias e dados fallback (DEV)
│   ├── hooks/                     # useAuth, usePainel, useProjetoForm, useOpcoesProjeto...
│   ├── lib/                       # Cliente Supabase
│   ├── pages/                     # Home, Sobre, AdicionarSite, NotFound e Admin/*
│   ├── services/                  # api.js, projetosService.js, adminProjetosService.js
│   ├── styles/                    # tokens.css e global.css
│   └── utils/                     # Validações, imagem, segurança de URLs e labSound
├── supabase/
│   ├── config.toml
│   └── functions/
│       ├── enviar-projeto/        # Submissão segura, imagem, rate limit e e-mail
│       └── notificar-decisao/     # E-mail de aprovação/rejeição
├── index.html                     # Metadados SEO, Open Graph e Google Fonts
├── vercel.json                    # Rewrites SPA e cabeçalhos de segurança
└── package.json
```

---

## 🚀 Como Executar Localmente

### Pré-requisitos
- **Node.js** (versão LTS recomendada)
- **npm**
- *(Opcional)* Uma instância do **Supabase** configurada para testar envio, curtidas e painel administrativo em tempo real.

### Passo a passo

1. **Clone o repositório**
   ```bash
   git clone https://github.com/LuizNervous/IFHub.git
   cd IFHub
   ```

2. **Instale as dependências**
   ```bash
   npm install
   ```

3. **Configure as variáveis de ambiente**

   Crie um arquivo `.env` na raiz do projeto com as credenciais públicas do seu projeto Supabase:
   ```env
   VITE_SUPABASE_URL=https://seu-projeto.supabase.co
   VITE_SUPABASE_ANON_KEY=sua-chave-anon-publica
   ```

   > **Atenção:** nunca coloque chaves privadas (`service_role`, tokens de e-mail ou segredos HMAC) no front-end. Os segredos das Edge Functions ficam configurados diretamente no painel do Supabase (*Edge Functions → Secrets*).

4. **Inicie o servidor de desenvolvimento**
   ```bash
   npm run dev
   ```

### Scripts disponíveis

| Comando | Descrição |
| :--- | :--- |
| `npm run dev` | Inicia o servidor local com Vite (HMR) |
| `npm run build` | Gera a build de produção na pasta `dist/` |
| `npm run preview` | Pré-visualiza localmente a build gerada |
| `npm run lint` | Executa a verificação de código com ESLint |

---

## 🔗 Links Úteis

- **Site no ar:** [ifhub-assis.vercel.app](https://ifhub-assis.vercel.app)
- **Campus:** [IFPR — Campus Assis Chateaubriand](https://ifpr.edu.br/assis-chateaubriand/)
- **Currículo do autor:** [curriculoescolar.vercel.app](https://curriculoescolar.vercel.app/)
- **Repositório:** [github.com/LuizNervous/IFHub](https://github.com/LuizNervous/IFHub)

---

<div align="center">

Feito com café, código e muitas horas de laboratório no **IFPR Campus Assis Chateaubriand**. 💚

</div>
