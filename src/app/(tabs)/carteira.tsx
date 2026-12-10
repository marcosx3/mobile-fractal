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
import { useRouter } from "expo-router";
import { useQuery } from "@tanstack/react-query";
import Ionicons from "@expo/vector-icons/Ionicons";
import { SafeAreaView } from "react-native-safe-area-context";

import { useAuth } from "@/auth/AuthProvider";
import { Badge, Button, Chip, Empty, ErrorState, Loading } from "@/components/ui";
import { resolveStreamFilters } from "@/lib/acesso";
import { brl, brlCompacto, iniciais, inteiro, mesAno, semAcento } from "@/lib/format";
import { buscarCarteira, lembrarClientes } from "@/services/positivadores";
import { colors, radius, spacing } from "@/theme";
import type { Positivador } from "@/types";

type Ordem = "custodia" | "captacao" | "receita" | "nome";
const ORDENS: { key: Ordem; label: string }[] = [
  { key: "custodia", label: "Custódia" },
  { key: "captacao", label: "Captação" },
  { key: "receita", label: "Receita" },
  { key: "nome", label: "Nome" },
];

const MODELOS = ["Investimento", "Consultoria", "Fee Fixo PF", "Fee Fixo PJ"];
const CONTEXTOS = ["Apresentado", "Pendente", "Indefinido"];

function ultimosMeses(n: number) {
  const out: string[] = [];
  const d = new Date();
  for (let i = 0; i < n; i++) {
    const x = new Date(d.getFullYear(), d.getMonth() - i, 1);
    out.push(`${x.getFullYear()}-${String(x.getMonth() + 1).padStart(2, "0")}`);
  }
  return out;
}

function intervaloDoMes(ym: string) {
  const [y, m] = ym.split("-").map(Number);
  const fim = new Date(y, m, 0).getDate();
  return { data_inicio: `${ym}-01`, data_fim: `${ym}-${String(fim).padStart(2, "0")}` };
}

export default function CarteiraScreen() {
  const router = useRouter();
  const { user } = useAuth();

  const [mes, setMes] = useState<string | null>(null); // null = última base disponível
  const [busca, setBusca] = useState("");
  const [pessoa, setPessoa] = useState<"" | "PF" | "J">("");
  const [modelo, setModelo] = useState("");
  const [contexto, setContexto] = useState("");
  const [ordem, setOrdem] = useState<Ordem>("custodia");
  const [filtrosAbertos, setFiltrosAbertos] = useState(false);

  const query = useQuery({
    queryKey: ["carteira", mes, user?.id],
    queryFn: async () => {
      const r = await buscarCarteira({ ...resolveStreamFilters(user), ...(mes ? intervaloDoMes(mes) : {}) });
      lembrarClientes(r.clientes);
      return r;
    },
  });

  const filtrados = useMemo(() => {
    const termo = semAcento(busca.trim());
    let lista = query.data?.clientes ?? [];
    if (termo) {
      lista = lista.filter((c) =>
        [c.nom_cliente, c.num_cliente, c.codigo_fractal, c.nom_grupo, c.num_assessor]
          .filter(Boolean)
          .some((v) => semAcento(String(v)).includes(termo))
      );
    }
    if (pessoa) lista = lista.filter((c) => c.pessoa === pessoa);
    if (modelo) lista = lista.filter((c) => c.modelo === modelo);
    if (contexto) lista = lista.filter((c) => c.contexto === contexto);

    const sorted = [...lista];
    sorted.sort((a, b) => {
      switch (ordem) {
        case "nome":
          return (a.nom_cliente ?? "").localeCompare(b.nom_cliente ?? "", "pt-BR");
        case "captacao":
          return (b.captacao_total ?? 0) - (a.captacao_total ?? 0);
        case "receita":
          return (b.receita ?? 0) - (a.receita ?? 0);
        default:
          return (b.custodia ?? 0) - (a.custodia ?? 0);
      }
    });
    return sorted;
  }, [query.data, busca, pessoa, modelo, contexto, ordem]);

  const temFiltro = !!(busca || pessoa || modelo || contexto);
  const totais = useMemo(() => {
    const t = filtrados.reduce(
      (acc, c) => {
        acc.custodia += c.custodia ?? 0;
        acc.captacao += c.captacao_total ?? 0;
        acc.receita += c.receita ?? 0;
        return acc;
      },
      { custodia: 0, captacao: 0, receita: 0 }
    );
    // Contas T/D sem cadastro só entram no total sem filtro de cliente (mesma regra do web).
    if (!temFiltro && query.data) t.captacao += query.data.oculto.captacao_total;
    return t;
  }, [filtrados, temFiltro, query.data]);

  const qtdFiltros = [pessoa, modelo, contexto].filter(Boolean).length + (ordem !== "custodia" ? 1 : 0);

  if (query.isLoading) return <Loading label="Carregando sua carteira..." />;
  if (query.isError) return <ErrorState message={(query.error as Error).message} onRetry={() => query.refetch()} />;

  return (
    <View style={{ flex: 1 }}>
      <View style={st.top}>
        <View style={st.search}>
          <Ionicons name="search" size={18} color={colors.textSubtle} />
          <TextInput
            placeholder="Buscar nome, conta, código ou grupo"
            placeholderTextColor={colors.textSubtle}
            value={busca}
            onChangeText={setBusca}
            style={st.searchInput}
            autoCorrect={false}
            clearButtonMode="while-editing"
          />
          <Pressable onPress={() => setFiltrosAbertos(true)} hitSlop={8} style={st.filterBtn}>
            <Ionicons name="options-outline" size={20} color={colors.primary} />
            {qtdFiltros > 0 && (
              <View style={st.filterCount}>
                <Text style={st.filterCountText}>{qtdFiltros}</Text>
              </View>
            )}
          </Pressable>
        </View>

        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: spacing.sm }}>
          <Chip label="Mais recente" active={mes === null} onPress={() => setMes(null)} />
          {ultimosMeses(6).map((m) => (
            <Chip key={m} label={mesAno(m)} active={mes === m} onPress={() => setMes(m)} />
          ))}
        </ScrollView>

        <View style={st.summary}>
          <View style={st.summaryItem}>
            <Text style={st.summaryLabel}>Clientes</Text>
            <Text style={st.summaryValue}>{inteiro(filtrados.length)}</Text>
          </View>
          <View style={st.summaryItem}>
            <Text style={st.summaryLabel}>Custódia</Text>
            <Text style={st.summaryValue}>{brlCompacto(totais.custodia)}</Text>
          </View>
          <View style={st.summaryItem}>
            <Text style={st.summaryLabel}>Captação</Text>
            <Text style={[st.summaryValue, { color: totais.captacao >= 0 ? colors.success : colors.danger }]}>
              {brlCompacto(totais.captacao)}
            </Text>
          </View>
          <View style={st.summaryItem}>
            <Text style={st.summaryLabel}>Receita</Text>
            <Text style={st.summaryValue}>{brlCompacto(totais.receita)}</Text>
          </View>
        </View>
      </View>

      <FlatList
        data={filtrados}
        keyExtractor={(c) => String(c.cod_cliente)}
        renderItem={({ item }) => (
          <ClienteRow c={item} onPress={() => router.push({ pathname: "/cliente/[cod]", params: { cod: String(item.cod_cliente) } })} />
        )}
        ItemSeparatorComponent={() => <View style={{ height: spacing.sm }} />}
        contentContainerStyle={{ padding: spacing.lg, paddingTop: spacing.sm, flexGrow: 1 }}
        refreshControl={
          <RefreshControl refreshing={query.isRefetching} onRefresh={() => void query.refetch()} tintColor={colors.primary} />
        }
        ListEmptyComponent={<Empty message={temFiltro ? "Nenhum cliente com esses filtros." : "Nenhum cliente na carteira."} />}
        initialNumToRender={20}
        windowSize={11}
      />

      <Modal visible={filtrosAbertos} animationType="slide" presentationStyle="pageSheet" onRequestClose={() => setFiltrosAbertos(false)}>
        <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }} edges={["top", "bottom"]}>
          <View style={st.modalHeader}>
            <Text style={st.modalTitle}>Filtros</Text>
            <Pressable onPress={() => setFiltrosAbertos(false)} hitSlop={10}>
              <Ionicons name="close" size={24} color={colors.text} />
            </Pressable>
          </View>
          <ScrollView contentContainerStyle={{ padding: spacing.lg, gap: spacing.lg }}>
            <FilterGroup title="Ordenar por">
              {ORDENS.map((o) => (
                <Chip key={o.key} label={o.label} active={ordem === o.key} onPress={() => setOrdem(o.key)} />
              ))}
            </FilterGroup>
            <FilterGroup title="Pessoa">
              <Chip label="Todas" active={!pessoa} onPress={() => setPessoa("")} />
              <Chip label="Física" active={pessoa === "PF"} onPress={() => setPessoa("PF")} />
              <Chip label="Jurídica" active={pessoa === "J"} onPress={() => setPessoa("J")} />
            </FilterGroup>
            <FilterGroup title="Modelo">
              <Chip label="Todos" active={!modelo} onPress={() => setModelo("")} />
              {MODELOS.map((m) => (
                <Chip key={m} label={m} active={modelo === m} onPress={() => setModelo(m)} />
              ))}
            </FilterGroup>
            <FilterGroup title="Contexto">
              <Chip label="Todos" active={!contexto} onPress={() => setContexto("")} />
              {CONTEXTOS.map((c) => (
                <Chip key={c} label={c} active={contexto === c} onPress={() => setContexto(c)} />
              ))}
            </FilterGroup>
          </ScrollView>
          <View style={{ padding: spacing.lg, gap: spacing.sm }}>
            <Button title={`Ver ${inteiro(filtrados.length)} clientes`} onPress={() => setFiltrosAbertos(false)} />
            <Button
              title="Limpar filtros"
              variant="ghost"
              onPress={() => {
                setPessoa("");
                setModelo("");
                setContexto("");
                setOrdem("custodia");
              }}
            />
          </View>
        </SafeAreaView>
      </Modal>
    </View>
  );
}

function FilterGroup({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={{ gap: spacing.sm }}>
      <Text style={st.groupTitle}>{title}</Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: spacing.sm }}>{children}</View>
    </View>
  );
}

function ClienteRow({ c, onPress }: { c: Positivador; onPress: () => void }) {
  const contextoTone = c.contexto === "Apresentado" ? "success" : c.contexto === "Pendente" ? "warning" : "neutral";
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [st.row, pressed && { opacity: 0.7 }]}>
      <View style={st.avatar}>
        <Text style={st.avatarText}>{iniciais(c.nom_cliente)}</Text>
      </View>
      <View style={{ flex: 1, gap: 3 }}>
        <Text style={st.nome} numberOfLines={1}>
          {c.nom_cliente || "Sem nome"}
        </Text>
        <Text style={st.sub} numberOfLines={1}>
          Conta {c.num_cliente} · {c.pessoa === "J" ? "PJ" : "PF"} · {c.modelo}
        </Text>
        <View style={{ flexDirection: "row", gap: 6, flexWrap: "wrap" }}>
          <Badge label={c.contexto} tone={contextoTone} />
          {c.nom_grupo ? <Badge label={c.nom_grupo} tone="primary" /> : null}
        </View>
      </View>
      <View style={{ alignItems: "flex-end", gap: 2 }}>
        <Text style={st.valor}>{brlCompacto(c.custodia)}</Text>
        {c.captacao_total ? (
          <Text style={[st.sub, { color: c.captacao_total >= 0 ? colors.success : colors.danger }]}>
            {c.captacao_total >= 0 ? "▲ " : "▼ "}
            {brl(Math.abs(c.captacao_total)).replace("R$ ", "")}
          </Text>
        ) : null}
      </View>
    </Pressable>
  );
}

const st = StyleSheet.create({
  top: { paddingHorizontal: spacing.lg, paddingTop: spacing.sm, gap: spacing.md },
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
  searchInput: { flex: 1, minWidth: 0, fontSize: 15, color: colors.text },
  filterBtn: { paddingLeft: spacing.sm },
  filterCount: {
    position: "absolute",
    top: -6,
    right: -8,
    backgroundColor: colors.primary,
    borderRadius: 8,
    minWidth: 16,
    height: 16,
    alignItems: "center",
    justifyContent: "center",
  },
  filterCountText: { color: "#fff", fontSize: 10, fontWeight: "700" },
  summary: {
    flexDirection: "row",
    backgroundColor: colors.card,
    borderRadius: radius.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    paddingVertical: spacing.md,
  },
  summaryItem: { flex: 1, alignItems: "center", gap: 2 },
  summaryLabel: { fontSize: 11, color: colors.textMuted },
  summaryValue: { fontSize: 14, fontWeight: "700", color: colors.text },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.md,
    backgroundColor: colors.card,
    borderRadius: radius.md,
    padding: spacing.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  avatar: {
    width: 40,
    height: 40,
    borderRadius: 20,
    backgroundColor: colors.primarySoft,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: { color: colors.primary, fontWeight: "700" },
  nome: { fontSize: 15, fontWeight: "600", color: colors.text },
  sub: { fontSize: 12, color: colors.textMuted },
  valor: { fontSize: 15, fontWeight: "700", color: colors.text },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    padding: spacing.lg,
  },
  modalTitle: { fontSize: 20, fontWeight: "800", color: colors.text },
  groupTitle: { fontSize: 13, fontWeight: "700", color: colors.textMuted, textTransform: "uppercase" },
});
