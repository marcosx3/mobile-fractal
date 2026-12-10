import { useMemo } from "react";
import { Pressable, RefreshControl, ScrollView, StyleSheet, Text, View } from "react-native";
import { useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import Ionicons from "@expo/vector-icons/Ionicons";

import { useAuth } from "@/auth/AuthProvider";
import { useEscopo } from "@/hooks/useEscopo";
import { Card, Kpi, ProgressBar, Row, SectionTitle } from "@/components/ui";
import { brlCompacto, diaMes, inteiro, percent } from "@/lib/format";
import { calcularSemestre } from "@/lib/semestre";
import { buscarAniversariantes, buscarEventos } from "@/services/home";
import { buscarGestaoCarteira } from "@/services/gestao";
import { colors, spacing } from "@/theme";
import { useSafeAreaInsets } from "react-native-safe-area-context";

function saudacao() {
  const h = new Date().getHours();
  return h < 12 ? "Bom dia" : h < 18 ? "Boa tarde" : "Boa noite";
}

export default function HomeScreen() {
  const router = useRouter();
  const { user } = useAuth();
  const { escopo, rotulo } = useEscopo();
  const semestre = useMemo(() => calcularSemestre(), []);
  const insets = useSafeAreaInsets();

  const gestao = useQuery({
    queryKey: ["gestao", escopo, undefined],
    queryFn: () => buscarGestaoCarteira(escopo!),
    enabled: !!escopo,
  });
  const aniversariantes = useQuery({ queryKey: ["aniversariantes"], queryFn: buscarAniversariantes });
  const eventos = useQuery({ queryKey: ["eventos"], queryFn: buscarEventos });

  const refreshing = gestao.isRefetching || aniversariantes.isRefetching || eventos.isRefetching;
  const onRefresh = () => {
    gestao.refetch();
    aniversariantes.refetch();
    eventos.refetch();
  };

  const nome = (user?.name || user?.nom_assessor || "").split(" ")[0];
  const d = gestao.data;

  return (
    <ScrollView
      contentContainerStyle={[st.container, { paddingTop: insets.top + spacing.lg }]}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={colors.primary} />}
    >
      <View>
        <Text style={st.hello}>
          {saudacao()}
          {nome ? `, ${nome}` : ""} 👋
        </Text>
        <Text style={st.muted}>Aqui está o resumo da sua carteira.</Text>
      </View>

      <Card>
        <View style={st.semHeader}>
          <Text style={st.semLabel}>{semestre.label}</Text>
          <Text style={st.muted}>
            <Text style={st.semDias}>{semestre.diasRestantes}</Text> dias restantes
          </Text>
        </View>
        <ProgressBar percent={semestre.percent} />
        <Text style={[st.muted, { marginTop: 6, fontSize: 12 }]}>{semestre.percent}% do semestre concluído</Text>
      </Card>

      <Pressable onPress={() => router.navigate("/gestao")}>
        <SectionTitle
          icon="stats-chart-outline"
          title="Minha carteira"
          right={
            <View style={st.link}>
              <Text style={st.linkText} numberOfLines={1}>
                {rotulo}
              </Text>
              <Ionicons name="chevron-forward" size={14} color={colors.primary} />
            </View>
          }
        />
      </Pressable>

      {gestao.isError ? (
        <Card>
          <Text style={st.muted}>Não foi possível carregar os indicadores. Puxe para atualizar.</Text>
        </Card>
      ) : (
        <View style={{ gap: spacing.md }}>
          <Row>
            <Kpi icon="wallet-outline" label="Custódia (AuC)" value={d ? brlCompacto(d.custodia_auc) : "…"} />
            <Kpi
              icon="trending-up-outline"
              label="Captação líquida"
              value={d ? brlCompacto(d.captacao_liquida) : "…"}
              tone={d ? (d.captacao_liquida >= 0 ? "positive" : "negative") : "default"}
            />
          </Row>
          <Row>
            <Kpi icon="people-outline" label="Ativos" value={d ? inteiro(d.quantidade_clientes_ativos) : "…"} />
            <Kpi icon="person-add-outline" label="Novos" value={d ? inteiro(d.quantidade_clientes_novos) : "…"} />
            <Kpi icon="speedometer-outline" label="ROA" value={d ? percent(d.roa * 100) : "…"} />
          </Row>
        </View>
      )}

      <Row>
        <Pressable style={[st.action, { flex: 1 }]} onPress={() => router.navigate("/carteira")}>
          <Ionicons name="people" size={22} color={colors.primary} />
          <Text style={st.actionText}>Carteira de clientes</Text>
        </Pressable>
        <Pressable style={[st.action, { flex: 1 }]} onPress={() => router.navigate("/gestao")}>
          <Ionicons name="pie-chart" size={22} color={colors.primary} />
          <Text style={st.actionText}>Gestão de carteira</Text>
        </Pressable>
      </Row>

      <Card>
        <SectionTitle icon="calendar-outline" title="Eventos Fractal" />
        {eventos.isLoading ? (
          <Text style={st.muted}>Carregando...</Text>
        ) : (eventos.data ?? []).length === 0 ? (
          <Text style={st.muted}>Nenhum evento no momento.</Text>
        ) : (
          (eventos.data ?? []).map((e, i) => (
            <View key={e.id} style={[st.evento, i > 0 && st.divider]}>
              <Text style={st.eventoData}>{diaMes(e.data)}</Text>
              <Text style={st.eventoTitulo}>{e.titulo}</Text>
              {!!e.local && (
                <Text style={st.muted}>
                  <Ionicons name="location-outline" size={12} /> {e.local}
                </Text>
              )}
              {!!e.descricao && <Text style={[st.muted, { fontSize: 12 }]}>{e.descricao}</Text>}
            </View>
          ))
        )}
      </Card>

      <Card>
        <SectionTitle icon="gift-outline" title="Aniversariantes do mês" />
        {aniversariantes.isLoading ? (
          <Text style={st.muted}>Carregando...</Text>
        ) : (aniversariantes.data ?? []).length === 0 ? (
          <Text style={st.muted}>Nenhum aniversariante neste mês.</Text>
        ) : (
          (aniversariantes.data ?? []).map((a) => (
            <View key={a.nome} style={st.aniv}>
              <Ionicons name="medal-outline" size={14} color={colors.primary} />
              <Text style={st.anivData}>{diaMes(a.data_nascimento)}</Text>
              <Text style={st.anivNome} numberOfLines={1}>
                {a.nome}
              </Text>
            </View>
          ))
        )}
      </Card>
    </ScrollView>
  );
}

const st = StyleSheet.create({
  container: { padding: spacing.lg, gap: spacing.lg, paddingBottom: spacing.xl * 2 },
  hello: { fontSize: 24, fontWeight: "800", color: colors.text },
  muted: { color: colors.textMuted, fontSize: 14 },
  semHeader: { flexDirection: "row", justifyContent: "space-between", alignItems: "baseline", marginBottom: spacing.sm },
  semLabel: { fontSize: 16, fontWeight: "700", color: colors.text },
  semDias: { fontWeight: "800", color: colors.text, fontSize: 16 },
  link: { flexDirection: "row", alignItems: "center", gap: 2, maxWidth: 200 },
  linkText: { color: colors.primary, fontWeight: "600", fontSize: 13 },
  action: {
    backgroundColor: colors.primarySoft,
    borderRadius: 14,
    padding: spacing.lg,
    gap: spacing.sm,
  },
  actionText: { color: colors.primary, fontWeight: "700" },
  evento: { paddingVertical: spacing.sm, gap: 2 },
  divider: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: colors.border },
  eventoData: { fontSize: 13, fontWeight: "700", color: colors.text },
  eventoTitulo: { fontSize: 17, fontWeight: "800", color: colors.primary },
  aniv: { flexDirection: "row", alignItems: "center", gap: spacing.sm, paddingVertical: 4 },
  anivData: { fontWeight: "600", color: colors.text, width: 100 },
  anivNome: { color: colors.text, flex: 1 },
});
