// Tipos espelhados do backend Go / frontend Next (mesmos nomes de campo do JSON).

export type Permission = {
  module_id: number;
  module?: string;
  route?: string | null | { String: string; Valid: boolean };
  create: boolean;
  read: boolean;
  update: boolean;
  delete: boolean;
};

// domain.UserAuthResponse — o COD_ASSESSOR vem em "id" (string).
export type User = {
  id?: string | number;
  cod_assessor?: number;
  cod_acesso?: number | string;
  tip_assessor?: string;
  num_assessor?: string;
  nom_assessor?: string;
  cod_equipe?: number;
  codigo_equipe?: string;
  cod_gestor?: number | { Int64: number; Valid: boolean } | null;
  email?: string;
  cor_email?: string;
  pes_email?: string;
  name?: string;
  role?: string;
  tier?: string;
};

export type LoginResponse = {
  token: string;
  user: User;
  permissions?: Permission[];
};

export interface Positivador {
  cod_cliente: number;
  cod_assessor: number;
  num_assessor: string;
  num_cliente: string;
  codigo_fractal: string;
  nom_cliente: string;
  eml_cliente: string | null;
  tel_cliente: string | null;
  suitability: string | null;
  prf_cliente?: string | null;
  end_cliente: string | null;
  dat_nsc_cliente: string | null;
  fam_cliente: string | null;
  obs_cliente: string | null;
  esc_cliente: string;
  cod_grupo: number | null;
  lid_cliente_grupo: string | null;
  nom_grupo: string | null;
  tip_grupo: "F" | "E" | "M" | null;
  tipo_carteira: string;
  regra_mesa: string;
  repasse: string;
  papel_grupo: string;
  contexto: "Pendente" | "Apresentado" | "Indefinido" | string;
  pessoa: "J" | "PF" | string;
  custodia: number;
  captacao_total: number;
  captacao_tombamento?: number;
  data_raw: string;
  data: string;
  modelo: string;
  fee_based: number;
  receita: number;
  cross: number;
  cpf_cliente?: string | null;
  dat_ctx_cliente?: string | null;
  qtd_gifts?: number;
  ultimo_gift?: string;
}

export interface CaptacaoOculta {
  captacao_total: number;
  captacao_tombamento: number;
  linhas: number;
}

export type Assessor = {
  cod_assessor: number;
  nom_eml_assessor: string;
  num_assessor: string;
  tip_assessor?: string;
};

export type Escopo =
  | { tipo: "assessor"; codigo: string; nome?: string }
  | { tipo: "equipe"; codigo: string; nome?: string }
  | { tipo: "diretoria" };

export type ParetoItem = { codigo_cliente: string; valor: number };
export type ReceitaPorCategoria = { categoria: string; receita: number };

export type GestaoCarteiraRanking = {
  ticket_medio: number;
  ticket_medio_minimo: number;
  ticket_medio_elegivel_super_ranking: boolean;
  clientes_abaixo_300k: number;
  limite_clientes_abaixo_300k: number;
  limite_clientes_elegivel_super_ranking: boolean;
  quantidade_clientes: number;
  limite_maximo_clientes: number;
  maximo_clientes_elegivel_super_ranking: boolean;
  quantidade_pf: number;
  quantidade_pj: number;
  quantidade_consultoria: number;
  quantidade_assessoria: number;
  quantidade_clientes_novos: number;
  captacao_bruta: number;
  captacao_liquida: number;
  resgate: number;
  custodia_auc: number;
  captacao_bruta_pf_interno: number;
  captacao_bruta_pf_externo: number;
  captacao_bruta_pj_interno: number;
  captacao_bruta_pj_externo: number;
  resgate_pf_interno: number;
  resgate_pf_externo: number;
  resgate_pj_interno: number;
  resgate_pj_externo: number;
  quantidade_clientes_zerados: number;
  quantidade_clientes_ativos: number;
  roa: number;
  grupos_familiares: number;
  grupos_economicos: number;
  wealth_planning_feito: number;
  wealth_planning_nao_feito: number;
  clientes_mesa_proprietaria: number;
  clientes_cliente_trabalhado: number;
  clientes_cliente_proprio: number;
  pareto_clientes_maiores: { codigo_cliente: string; receita: number }[];
  pareto_clientes_menores: { codigo_cliente: string; receita: number }[];
  pareto_custodia_maiores: { codigo_cliente: string; custodia: number }[];
  pareto_custodia_menores: { codigo_cliente: string; custodia: number }[];
  pareto_roa_maiores: { codigo_cliente: string; roa: number }[];
  pareto_roa_menores: { codigo_cliente: string; roa: number }[];
  receita_por_grupo: ReceitaPorCategoria[];
  receita_cross_por_subgrupo: ReceitaPorCategoria[];
  data_atualizacao: string;
};

export type Aniversariante = { nome: string; data_nascimento: string };

export type Evento = {
  id: number;
  titulo: string;
  local: string;
  data: string;
  descricao: string;
  imagem_url?: string;
};
