import { Alert, ScrollView, StyleSheet, Text, View } from "react-native";
import Constants from "expo-constants";
import { useAuth } from "@/auth/AuthProvider";
import { useEscopo } from "@/hooks/useEscopo";
import { Button, Card, SectionTitle } from "@/components/ui";
import { iniciais } from "@/lib/format";
import { colors, spacing } from "@/theme";

const PAPEL: Record<string, string> = { diretor: "Diretoria", gerente: "Gerente", assessor: "Assessor" };

export default function PerfilScreen() {
  const { user, signOut } = useAuth();
  const { papel } = useEscopo();
  const nome = user?.name || user?.nom_assessor || "Colaborador";

  return (
    <ScrollView contentContainerStyle={st.container}>
      <View style={st.header}>
        <View style={st.avatar}>
          <Text style={st.avatarText}>{iniciais(nome)}</Text>
        </View>
        <Text style={st.nome}>{nome}</Text>
        <Text style={st.muted}>{PAPEL[papel]}</Text>
      </View>

      <Card>
        <SectionTitle icon="person-circle-outline" title="Dados do colaborador" />
        <Linha label="E-mail Grupo" value={user?.email} />
        <Linha label="E-mail pessoal" value={user?.pes_email} />
        <Linha label="E-mail Investimentos" value={user?.cor_email} />
        <Linha label="Código assessor" value={user?.id != null ? String(user.id) : undefined} />
        <Linha label="Código XP" value={user?.num_assessor} />
        <Linha label="Equipe" value={user?.cod_equipe ? String(user.cod_equipe) : undefined} />
        {user?.tier ? <Linha label="Tier" value={user.tier} /> : null}
      </Card>

      <Button
        title="Sair"
        variant="outline"
        icon="log-out-outline"
        onPress={() =>
          Alert.alert("Sair do Hub?", "Você precisará entrar novamente.", [
            { text: "Cancelar", style: "cancel" },
            { text: "Sair", style: "destructive", onPress: () => signOut() },
          ])
        }
      />
      <Text style={st.versao}>Hub Fractal · v{Constants.expoConfig?.version ?? "1.0.0"}</Text>
    </ScrollView>
  );
}

function Linha({ label, value }: { label: string; value?: string | null }) {
  return (
    <View style={st.linha}>
      <Text style={st.muted}>{label}</Text>
      <Text style={st.valor} selectable numberOfLines={1}>
        {value || "—"}
      </Text>
    </View>
  );
}

const st = StyleSheet.create({
  container: { padding: spacing.lg, gap: spacing.lg },
  header: { alignItems: "center", gap: 6, paddingVertical: spacing.md },
  avatar: {
    width: 72,
    height: 72,
    borderRadius: 36,
    backgroundColor: colors.primarySoft,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: { color: colors.primary, fontSize: 26, fontWeight: "800" },
  nome: { fontSize: 20, fontWeight: "800", color: colors.text },
  muted: { color: colors.textMuted, fontSize: 14 },
  linha: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: spacing.md,
    paddingVertical: 9,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  valor: { color: colors.text, fontWeight: "500", flexShrink: 1 },
  versao: { textAlign: "center", color: colors.textSubtle, fontSize: 12 },
});
