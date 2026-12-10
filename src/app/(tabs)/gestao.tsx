import { useMemo, useState } from "react";
import {
  FlatList,
  Modal,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { useQuery } from "@tanstack/react-query";
import Ionicons from "@expo/vector-icons/Ionicons";
import { SafeAreaView } from "react-native-safe-area-context";

import { useEscopo } from "@/hooks/useEscopo";
import {
  BarList,
  Card,
  Chip,
  ErrorState,
  Kpi,
  Loading,
  Row,
  SectionTitle,
  StackedBar,
} from "@/components/ui";
import { brl, brlCompacto, dataBR, inteiro, mesAno, percent, semAcento } from "@/lib/format";
import { buscarGestaoCarteira } from "@/services/gestao";
import { colors, radius, spacing } from "@/theme";
import type { Escopo, GestaoCarteiraRanking } from "@/types";

const [AZUL, LARANJA, VERDE, AMARELO] = colors.chart;
const ROTULO_RECEITA_GRUPO: Record<string, string> = { C: "Consultoria", I: "Comission", F: "Fee Fixo", X: "Cross" };
const ORDEM_RECEITA = ["Consultoria", "Comission", "Fee Fixo", "Cross"];

function competencias(n: number) {
  const out: string[] = [];
  const d = new Date();
  for (let i = 0; i < n; i++) {
    const x = new Date(d.getFullYear(), d.getMonth() - i, 1);
    out.push(`${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}`);
  }
  return out;
}

export default function GestaoScreen() {
  const ctx = useEscopo();
  const { escopo } = ctx;
  const [mes, setMes] = useState<string | null>(null); // "AAAA-MM" ou null (semestre vigente)
  const [seletor, setSeletor] = useState(false);
  const mesReferencia = mes ? `${mes}-01` : undefined;

  const q = useQuery({
    queryKey: ["gestao", escopo, mesReferencia],
    queryFn: () => buscarGestaoCarteira(escopo!, mesReferencia),
    enabled: !!escopo,
  });

  if (!escopo) {
    return ctx.carregandoAssessores ? (
      <Loading />
    ) : (
      <ErrorState message="Não foi possível identificar seu código de assessor." />
    );
  }

  return (
    <View style={{ flex: 1 }}>
      <View style={st.top}>
        {ctx.podeEscolher ? (
          <Pressable style={st.escopoBtn} onPress={() => setSeletor(true)}>
            <Ionicons
              name={escopo.tipo === "assessor" ? "person-outline" : escopo.tipo === "equipe" ? "people-outline" : "business-outline"}
              size={18}
              color={colors.primary}
            />
            <Text style={st.escopoText} numberOfLines={1}>
              {ctx.rotulo}
            </Text>
            <Ionicons name="chevron-down" size={18} color={colors.textMuted} />
          </Pressable>
        ) : (
          <Text style={st.escopoFixo} numberOfLines={1}>
            {ctx.rotulo}
          </Text>
        )}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.sm }}>
          <Chip label="Semestre atual" active={mes === null} onPress={() => setMes(null)} />
          {competencias(12).map((m) => (
            <Chip key={m} label={mesAno(m)} active={mes === m} onPress={() => setMes(m)} />
          ))}
        </ScrollView>
      </View>

      {q.isLoading ? (
        <Loading label="Calculando indicadores..." />
      ) : q.isError ? (
        <ErrorState message={(q.error as Error).message} onRetry={() => q.refetch()} />
      ) : q.data ? (
        <Painel
          d={q.data}
          escopo={escopo}
          competencia={mes}
          refreshing={q.isRefetching}
          onRefresh={() => q.refetch()}
        />
      ) : null}

      <SeletorEscopo visible={seletor} onClose={() => setSeletor(false)} />
    </View>
  );
}

function Painel({
  d,
  escopo,
  competencia,
  refreshing,
  onRefresh,
}: {
  d: GestaoCarteiraRanking;
  escopo: Escopo;
  competencia: string | null;
  refreshing: boolean;
  onRefresh: () => void;
}) {
  const individual = escopo.tipo === "assessor";
  const [pareto, setPareto] = useState<"receita" | "custodia" | "roa">("receita");
  const [lado, setLado] = useState<"maiores" | "menores">("maiores");

  const receitaModelo = useMemo(() => {
    const soma = new Map<string, number>();
    for (const l of d.receita_por_grupo ?? []) {
      const r = ROTULO_RECEITA_GRUPO[l.categoria] ?? l.categoria;
      soma.set(r, (soma.get(r) ?? 0) + l.receita);
    }
    return Array.from(soma.entries())
      .filter(([, v]) => v !== 0)
      .map(([label, value]) => {
        const i = ORDEM_RECEITA.indexOf(label);
        return { label, value, color: colors.chart[i >= 0 ? i : 7] };
      })
      .sort((a, b) => b.value - a.value);
  }, [d.receita_por_grupo]);

  const receitaCross = useMemo(() => {
    const soma = new Map<string, number>();
    for (const l of d.receita_cross_por_subgrupo ?? []) {
      const nome = l.categoria || "Sem produto";
      soma.set(nome, (soma.get(nome) ?? 0) + l.receita);
    }
    return Array.from(soma.entries())
      .filter(([, v]) => v !== 0)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 8)
      .map(([label, value], i) => ({ label, value, color: colors.chart[i % colors.chart.length] }));
  }, [d.receita_cross_por_subgrupo]);

  const paretoItens = useMemo(() => {
    const src =
      pareto === "receita"
        ? (lado === "maiores" ? d.pareto_clientes_maiores : d.pareto_clientes_menores)?.map((x) => ({ c: x.codigo_cliente, v: x.receita }))
        : pareto === "custodia"
          ? (lado === "maiores" ? d.pareto_custodia_maiores : d.pareto_custodia_menores)?.map((x) => ({ c: x.codigo_cliente, v: x.custodia }))
          : (lado === "maiores" ? d.pareto_roa_maiores : d.pareto_roa_menores)?.map((x) => ({ c: x.codigo_cliente, v: x.roa }));
    return (src ?? []).slice(0, 10).map((x) => ({ label: `Cliente ${x.c}`, value: x.v }));
  }, [d, pareto, lado]);

  const fmtPareto = pareto === "roa" ? (v: number) => percent(v * 100) : (v: number) => brlCompacto(v);

  const categorias = (pref: "captacao_bruta" | "resgate") => [
    { label: "PF Interno", value: d[`${pref}_pf_interno`], color: AZUL },
    { label: "PF Externo", value: d[`${pref}_pf_externo`], color: LARANJA },
    { label: "PJ Interno", value: d[`${pref}_pj_interno`], color: VERDE },
    { label: "PJ Externo", value: d[`${pref}_pj_externo`], color: AMARELO },
  ];

  return (
    <ScrollView
      contentContainerStyle={st.container}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}
    >
      {competencia && (
        <View style={st.aviso}>
          <Ionicons name="information-circle-outline" size={16} color={colors.warning} />
          <Text style={st.avisoText}>
            Competência {mesAno(competencia)}: custódia, ativos/inativos, captação, resgates e novos clientes são
            atualizados semanalmente com o Positivador.
          </Text>
        </View>
      )}

      <Row>
        <Kpi icon="wallet-outline" label="Custódia AuC" value={brlCompacto(d.custodia_auc)} />
        <Kpi
          icon="cash-outline"
          label="Ticket médio"
          value={brlCompacto(d.ticket_medio)}
          sub={individual ? `Mín.: ${brlCompacto(d.ticket_medio_minimo)}` : undefined}
        />
      </Row>
      <Row>
        <Kpi icon="arrow-up-circle-outline" label="Captação bruta" value={brlCompacto(d.captacao_bruta)} />
        <Kpi icon="arrow-down-circle-outline" label="Churn (resgate)" value={brlCompacto(d.resgate)} />
      </Row>
      <Row>
        <Kpi
          icon="swap-vertical-outline"
          label="Captação líquida"
          value={brlCompacto(d.captacao_liquida)}
          tone={d.captacao_liquida >= 0 ? "positive" : "negative"}
        />
        <Kpi icon="trending-up-outline" label="ROA anualizado" value={percent(d.roa * 100)} sub="Últimos 6 meses" />
      </Row>
      <Row>
        <Kpi
          label="Contas"
          value={inteiro(d.quantidade_clientes)}
          sub={individual ? `Limite: ${d.limite_maximo_clientes}` : undefined}
        />
        <Kpi label="Novos" value={inteiro(d.quantidade_clientes_novos)} />
        <Kpi label="Ativos" value={inteiro(d.quantidade_clientes_ativos)} sub="≥ R$ 100" />
      </Row>
      <Row>
        <Kpi label="Inativos" value={inteiro(d.quantidade_clientes_zerados)} sub="< R$ 100" />
        <Kpi
          label="Abaixo de 300k"
          value={inteiro(d.clientes_abaixo_300k)}
          sub={individual ? `Limite: ${d.limite_clientes_abaixo_300k}` : undefined}
          tone={individual && d.clientes_abaixo_300k > d.limite_clientes_abaixo_300k ? "negative" : "default"}
        />
      </Row>

      <Card style={{ gap: spacing.lg }}>
        <SectionTitle icon="pie-chart-outline" title="Composição da carteira" />
        <Bloco titulo="Perfil de clientes">
          <StackedBar
            segments={[
              { label: "Pessoa Física", value: d.quantidade_pf, color: AZUL },
              { label: "Pessoa Jurídica", value: d.quantidade_pj, color: LARANJA },
            ]}
          />
        </Bloco>
        <Bloco titulo="Modelo de atendimento">
          <StackedBar
            segments={[
              { label: "Consultoria", value: d.quantidade_consultoria, color: AZUL },
              { label: "Assessoria", value: d.quantidade_assessoria, color: LARANJA },
            ]}
          />
        </Bloco>
        <Bloco titulo="Wealth Planning">
          <StackedBar
            segments={[
              { label: "Feito", value: d.wealth_planning_feito, color: AZUL },
              { label: "Não feito", value: d.wealth_planning_nao_feito, color: LARANJA },
            ]}
          />
        </Bloco>
        <Bloco titulo="Tipo de conta">
          <StackedBar
            segments={[
              { label: "Mesa Proprietária", value: d.clientes_mesa_proprietaria, color: AZUL },
              { label: "Cliente Trabalhado", value: d.clientes_cliente_trabalhado, color: LARANJA },
              { label: "Cliente Próprio", value: d.clientes_cliente_proprio, color: VERDE },
            ]}
          />
        </Bloco>
      </Card>

      <Card>
        <SectionTitle icon="arrow-up-circle-outline" title="Captação bruta por categoria" />
        <BarList items={categorias("captacao_bruta")} format={brlCompacto} />
      </Card>
      <Card>
        <SectionTitle icon="arrow-down-circle-outline" title="Resgate por categoria" />
        <BarList items={categorias("resgate")} format={brlCompacto} />
      </Card>

      <Card>
        <SectionTitle icon="bar-chart-outline" title="Receita por modelo" />
        <StackedBar segments={receitaModelo} format={(v) => brl(v)} />
      </Card>
      <Card>
        <SectionTitle icon="layers-outline" title="Receita por produto (Cross)" />
        <BarList items={receitaCross} format={brlCompacto} />
      </Card>

      <Row>
        <Kpi icon="home-outline" label="Grupos familiares" value={inteiro(d.grupos_familiares)} />
        <Kpi icon="business-outline" label="Grupos econômicos" value={inteiro(d.grupos_economicos)} />
      </Row>

      <Card>
        <SectionTitle icon="podium-outline" title="Pareto de clientes" />
        <View style={st.segment}>
          {(["receita", "custodia", "roa"] as const).map((k) => (
            <Pressable key={k} style={[st.segItem, pareto === k && st.segItemActive]} onPress={() => setPareto(k)}>
              <Text style={[st.segText, pareto === k && st.segTextActive]}>
                {k === "receita" ? "Receita" : k === "custodia" ? "Custódia" : "ROA"}
              </Text>
            </Pressable>
          ))}
        </View>
        <View style={{ flexDirection: "row", gap: spacing.sm, marginVertical: spacing.md }}>
          <Chip label="Maiores" active={lado === "maiores"} onPress={() => setLado("maiores")} />
          <Chip label="Menores" active={lado === "menores"} onPress={() => setLado("menores")} />
        </View>
        <BarList items={paretoItens} format={fmtPareto} color={lado === "maiores" ? AZUL : LARANJA} />
      </Card>

      {!!d.data_atualizacao && (
        <Text style={st.footer}>Dados atualizados em {dataBR(d.data_atualizacao)}</Text>
      )}
    </ScrollView>
  );
}

function Bloco({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <View style={{ gap: spacing.sm }}>
      <Text style={st.blocoTitulo}>{titulo}</Text>
      {children}
    </View>
  );
}

function SeletorEscopo({ visible, onClose }: { visible: boolean; onClose: () => void }) {
  const { assessores, equipes, podeVerVisaoTotal, escopo, setEscopo } = useEscopo();
  const [busca, setBusca] = useState("");

  type Item = { key: string; titulo: string; sub?: string; escopo: Escopo; secao?: string };
  const itens = useMemo<Item[]>(() => {
    const out: Item[] = [];
    if (podeVerVisaoTotal) out.push({ key: "dir", titulo: "Diretoria (Visão Total)", escopo: { tipo: "diretoria" }, secao: "Visões agregadas" });
    equipes.forEach((e, i) =>
      out.push({
        key: `eq-${e.codigo}`,
        titulo: e.nome,
        escopo: { tipo: "equipe", codigo: e.codigo },
        secao: !podeVerVisaoTotal && i === 0 ? "Visões agregadas" : undefined,
      })
    );
    assessores.forEach((a, i) =>
      out.push({
        key: `as-${a.cod_assessor}`,
        titulo: a.nom_eml_assessor || `Assessor ${a.cod_assessor}`,
        sub: `Cód. ${a.cod_assessor}${a.num_assessor ? ` · XP ${a.num_assessor}` : ""}`,
        escopo: { tipo: "assessor", codigo: String(a.cod_assessor) },
        secao: i === 0 ? "Assessores" : undefined,
      })
    );
    const t = semAcento(busca.trim());
    return t ? out.filter((x) => semAcento(`${x.titulo} ${x.sub ?? ""}`).includes(t)).map((x) => ({ ...x, secao: undefined })) : out;
  }, [assessores, equipes, podeVerVisaoTotal, busca]);

  const selecionado = (e: Escopo) =>
    escopo?.tipo === e.tipo && (e.tipo === "diretoria" || (escopo as { codigo?: string }).codigo === e.codigo);

  return (
    <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
      <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={["top", "bottom"]}>
        <View style={st.modalHeader}>
          <Text style={st.modalTitle}>Ver carteira de</Text>
          <Pressable onPress={onClose} hitSlop={10}>
            <Ionicons name="close" size={24} color={colors.text} />
          </Pressable>
        </View>
        <View style={[st.search, { marginHorizontal: spacing.lg }]}>
          <Ionicons name="search" size={18} color={colors.textSubtle} />
          <TextInput
            placeholder="Buscar assessor ou equipe"
            placeholderTextColor={colors.textSubtle}
            value={busca}
            onChangeText={setBusca}
            style={{ flex: 1, fontSize: 15, color: colors.text }}
          />
        </View>
        <FlatList
          data={itens}
          keyExtractor={(i) => i.key}
          contentContainerStyle={{ padding: spacing.lg }}
          renderItem={({ item }) => (
            <View>
              {item.secao && <Text style={st.secao}>{item.secao}</Text>}
              <Pressable
                style={({ pressed }) => [st.opcao, pressed && { opacity: 0.7 }]}
                onPress={() => {
                  setEscopo(item.escopo);
                  onClose();
                }}
              >
                <View style={{ flex: 1 }}>
                  <Text style={st.opcaoTitulo}>{item.titulo}</Text>
                  {item.sub && <Text style={st.opcaoSub}>{item.sub}</Text>}
                </View>
                {selecionado(item.escopo) && <Ionicons name="checkmark-circle" size={22} color={colors.primary} />}
              </Pressable>
            </View>
          )}
        />
      </SafeAreaView>
    </Modal>
  );
}

const st = StyleSheet.create({
  top: { paddingHorizontal: spacing.lg, paddingTop: spacing.sm, paddingBottom: spacing.sm, gap: spacing.md },
  escopoBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    backgroundColor: colors.card,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.md,
    height: 46,
  },
  escopoText: { flex: 1, fontSize: 15, fontWeight: "600", color: colors.text },
  escopoFixo: { fontSize: 15, fontWeight: "600", color: colors.textMuted },
  container: { padding: spacing.lg, paddingTop: spacing.sm, gap: spacing.md, paddingBottom: spacing.xl * 2 },
  aviso: {
    flexDirection: "row",
    gap: spacing.sm,
    backgroundColor: colors.warningSoft,
    borderRadius: radius.md,
    padding: spacing.md,
  },
  avisoText: { flex: 1, color: colors.warning, fontSize: 12, lineHeight: 17 },
  blocoTitulo: { fontSize: 13, fontWeight: "700", color: colors.textMuted },
  segment: { flexDirection: "row", backgroundColor: colors.bg, borderRadius: radius.md, padding: 3 },
  segItem: { flex: 1, alignItems: "center", paddingVertical: 8, borderRadius: radius.sm },
  segItemActive: { backgroundColor: colors.card, shadowColor: "#000", shadowOpacity: 0.08, shadowRadius: 4, elevation: 1 },
  segText: { color: colors.textMuted, fontWeight: "600", fontSize: 13 },
  segTextActive: { color: colors.text },
  footer: { textAlign: "center", color: colors.textSubtle, fontSize: 12, marginTop: spacing.sm },
  modalHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", padding: spacing.lg },
  modalTitle: { fontSize: 20, fontWeight: "800", color: colors.text },
  search: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    backgroundColor: colors.card,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: colors.border,
    paddingHorizontal: spacing.md,
    height: 46,
  },
  secao: {
    fontSize: 12,
    fontWeight: "700",
    color: colors.textMuted,
    textTransform: "uppercase",
    marginTop: spacing.md,
    marginBottom: spacing.sm,
  },
  opcao: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: colors.card,
    padding: spacing.md,
    borderRadius: radius.md,
    marginBottom: spacing.sm,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  opcaoTitulo: { fontSize: 15, fontWeight: "600", color: colors.text },
  opcaoSub: { fontSize: 12, color: colors.textMuted, marginTop: 2 },
});
