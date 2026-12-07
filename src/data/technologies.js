// Cores inspiradas nas marcas, ajustadas para ter bom contraste em fundo escuro.
// As chaves ficam em minúsculas para a busca não depender de maiúsculas.
const TECH_COLORS = {
  html: "#f97316",
  css: "#a78bfa",
  javascript: "#facc15",
  react: "#61dafb",
  "react native": "#61dafb",
  node: "#6cc24a",
  "node.js": "#6cc24a",
  mysql: "#38b2d8",
  postgresql: "#7c9fe0",
  php: "#a5b4fc",
  python: "#4f9ae6",
  laravel: "#f87171",
  vue: "#42d392",
  firebase: "#fbbf24",
  arduino: "#00c2c7",
  mqtt: "#c084fc",
  canvas: "#f472b6",

  // Bancos de Dados
  mariadb: "#c49a6c",
  sqlite: "#56b6e8",
  "microsoft sql server": "#ef4444",
  "oracle database": "#f95b45",
  mongodb: "#4db33d",
  redis: "#f05340",
  cassandra: "#5ec2e6",
  dynamodb: "#60a5fa",
  planetscale: "#f3f4f6",
  neon: "#00e599",
  turso: "#4ff8d2",
  cockroachdb: "#a78bfa",

  // Backend-as-a-Service (BaaS)
  supabase: "#3ecf8e",
  appwrite: "#fd366e",
  pocketbase: "#e2e8f0",
  directus: "#8b7cf6",
  hasura: "#38bdf8",
  strapi: "#7c83ff",
  "aws amplify": "#ff9900",
  convex: "#fb923c",
  clerk: "#818cf8",

  // Frameworks Front-end e Full-Stack
  "next.js": "#e2e8f0",
  remix: "#60a5fa",
  vite: "#b794f4",
  astro: "#ff5d01",
  gatsby: "#a855f7",
  nuxt: "#00dc82",
  svelte: "#ff3e00",
  sveltekit: "#ff5722",
  angular: "#f43f5e",
  solidjs: "#5b9bd5",
  solidstart: "#7dd3fc",
  qwik: "#ac7ef4",
  "ruby on rails": "#ef4444",
  django: "#44b78b",
  "asp.net core": "#818cf8",
  "spring boot": "#6db33f",

  // Linguagens, ORMs, UI e Infraestrutura
  typescript: "#4d94ff",
  sql: "#38bdf8",
  prisma: "#5eead4",
  "drizzle orm": "#c5f74f",
  typeorm: "#fb923c",
  kysely: "#f472b6",
  "tailwind css": "#38bdf8",
  "shadcn/ui": "#e5e7eb",
  "radix ui": "#cbd5e1",
  "material ui": "#38a1ff",
  "styled components": "#f472b6",
  bun: "#f6d5a6",
  deno: "#70ffaf",
  "express.js": "#cbd5e1",
  fastify: "#e2e8f0",
  nestjs: "#fb4b6a",
  hono: "#fb923c",
  vercel: "#f8fafc",
  netlify: "#2dd4bf",
  "cloudflare pages": "#f38020",
  railway: "#c084fc",
  render: "#67e8f9",
  docker: "#38a8f5",
};

export const TECH_CATEGORIES = [
  { id: "todas", label: "Todas" },
  { id: "frameworks", label: "Frameworks" },
  { id: "bancos", label: "Bancos de Dados" },
  { id: "baas", label: "BaaS" },
  { id: "linguagens", label: "Linguagens" },
  { id: "orms", label: "ORMs" },
  { id: "ui", label: "UI" },
  { id: "infra", label: "Infraestrutura" },
  { id: "outros", label: "Outros" },
];

const TECH_CATEGORY_MAP = {
  // Bancos de Dados
  mysql: "bancos",
  postgresql: "bancos",
  mariadb: "bancos",
  sqlite: "bancos",
  "microsoft sql server": "bancos",
  "oracle database": "bancos",
  mongodb: "bancos",
  redis: "bancos",
  cassandra: "bancos",
  dynamodb: "bancos",
  planetscale: "bancos",
  neon: "bancos",
  turso: "bancos",
  cockroachdb: "bancos",

  // BaaS
  firebase: "baas",
  supabase: "baas",
  appwrite: "baas",
  pocketbase: "baas",
  directus: "baas",
  hasura: "baas",
  strapi: "baas",
  "aws amplify": "baas",
  convex: "baas",
  clerk: "baas",

  // Frameworks
  react: "frameworks",
  "react native": "frameworks",
  vue: "frameworks",
  laravel: "frameworks",
  "next.js": "frameworks",
  remix: "frameworks",
  vite: "frameworks",
  astro: "frameworks",
  gatsby: "frameworks",
  nuxt: "frameworks",
  svelte: "frameworks",
  sveltekit: "frameworks",
  angular: "frameworks",
  solidjs: "frameworks",
  solidstart: "frameworks",
  qwik: "frameworks",
  "ruby on rails": "frameworks",
  django: "frameworks",
  "asp.net core": "frameworks",
  "spring boot": "frameworks",
  "express.js": "frameworks",
  fastify: "frameworks",
  nestjs: "frameworks",
  hono: "frameworks",

  // Linguagens
  html: "linguagens",
  css: "linguagens",
  javascript: "linguagens",
  typescript: "linguagens",
  php: "linguagens",
  python: "linguagens",
  sql: "linguagens",
  node: "linguagens",
  "node.js": "linguagens",
  bun: "linguagens",
  deno: "linguagens",

  // ORMs
  prisma: "orms",
  "drizzle orm": "orms",
  typeorm: "orms",
  kysely: "orms",

  // UI
  "tailwind css": "ui",
  "shadcn/ui": "ui",
  "radix ui": "ui",
  "material ui": "ui",
  "styled components": "ui",
  canvas: "ui",

  // Infraestrutura
  vercel: "infra",
  netlify: "infra",
  "cloudflare pages": "infra",
  railway: "infra",
  render: "infra",
  docker: "infra",
  arduino: "infra",
  mqtt: "infra",
};

const DEFAULT_COLOR = "#9db2c9";

export function getTechColor(name) {
  return TECH_COLORS[name.toLowerCase()] ?? DEFAULT_COLOR;
}

export function getTechCategory(name) {
  return TECH_CATEGORY_MAP[name.toLowerCase()] ?? "outros";
}