import { useState } from "react";
import {
  Alert,
  KeyboardAvoidingView,
  Linking,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { Stack, useLocalSearchParams } from "expo-router";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import Ionicons from "@expo/vector-icons/Ionicons";

import { Badge, Button, Card, Chip, Empty, Kpi, Row, SectionTitle } from "@/components/ui";
import { brlCompacto, dataBR, iniciais } from "@/lib/format";
import {
  atualizarCache,
  atualizarCliente,
  clienteEmCache,
  type AtualizarClientePayload,
} from "@/services/positivadores";
import { colors, radius, spacing } from "@/theme";
import type { Positivador } from "@/types";

const CONTEXTO_API: Record<string, "pendente" | "apresentado" | "indefinido"> = {
  Pendente: "pendente",
  Apresentado: "apresentado",
  Indefinido: "indefinido",
};

export default function ClienteScreen() {
  const { cod } = useLocalSearchParams<{ cod: string }>();
  const codCliente = Number(cod);
  const [cliente, setCliente] = useState<Positivador | undefined>(() => clienteEmCache(codCliente));
  const [editando, setEditando] = useState(false);

  if (!cliente) {
    return <Empty message="Abra o cliente a partir da Carteira." icon="person-outline" />;
  }

  return (
    <>
      <Stack.Screen
        options={{
          title: cliente.nom_cliente?.split(" ")[0] || "Cliente",
          headerRight: () => (
            <Pressable onPress={() => setEditando((v) => !v)} hitSlop={10}>
              <Text style={{ color: colors.primary, fontWeight: "600", fontSize: 16 }}>
                {editando ? "Cancelar" : "Editar"}
              </Text>
            </Pressable>
          ),
        }}
      />
      {editando ? (
        <EditarCliente
          cliente={cliente}
          onSalvo={(novo) => {
            setCliente(novo);
            setEditando(false);
          }}
        />
      ) : (
        <Detalhe c={cliente} />
      )}
    </>
  );
}

function Detalhe({ c }: { c: Positivador }) {
  const contextoTone = c.contexto === "Apresentado" ? "success" : c.contexto === "Pendente" ? "warning" : "neutral";
  return (
    <ScrollView contentContainerStyle={st.container}>
      <View style={st.header}>
        <View style={st.avatar}>
          <Text style={st.avatarText}>{iniciais(c.nom_cliente)}</Text>
        </View>
        <Text style={st.nome}>{c.nom_cliente}</Text>
        <Text style={st.muted}>
          Conta {c.num_cliente} · Cód. Fractal {c.codigo_fractal || "—"}
        </Text>
        <View style={{ flexDirection: "row", gap: 6, flexWrap: "wrap", justifyContent: "center" }}>
          <Badge label={c.contexto} tone={contextoTone} />
          <Badge label={c.pessoa === "J" ? "Pessoa Jurídica" : "Pessoa Física"} />
          <Badge label={c.modelo} tone="primary" />
        </View>
      </View>

      <Row>
        {c.tel_cliente ? (
          <ContatoBtn icon="call" label="Ligar" onPress={() => Linking.openURL(`tel:${c.tel_cliente!.replace(/\D/g, "")}`)} />
        ) : null}
        {c.tel_cliente ? (
          <ContatoBtn
            icon="logo-whatsapp"
            label="WhatsApp"
            onPress={() => {
              const n = c.tel_cliente!.replace(/\D/g, "");
              Linking.openURL(`https://wa.me/${n.startsWith("55") ? n : `55${n}`}`);
            }}
          />
        ) : null}
        {c.eml_cliente ? (
          <ContatoBtn icon="mail" label="E-mail" onPress={() => Linking.openURL(`mailto:${c.eml_cliente}`)} />
        ) : null}
      </Row>

      <Row>
        <Kpi label="Custódia" value={brlCompacto(c.custodia)} />
        <Kpi
          label="Captação"
          value={brlCompacto(c.captacao_total)}
          tone={c.captacao_total >= 0 ? "positive" : "negative"}
        />
      </Row>
      <Row>
        <Kpi label="Receita" value={brlCompacto(c.receita)} />
        <Kpi label="Cross" value={brlCompacto(c.cross)} />
        <Kpi label="Fee based" value={brlCompacto(c.fee_based)} />
      </Row>

      <Card>
        <SectionTitle icon="briefcase-outline" title="Carteira" />
        <Info label="Tipo de carteira" value={c.tipo_carteira} />
        <Info label="Regra / repasse" value={`${c.regra_mesa} · ${c.repasse}`} />
        <Info label="Assessor" value={c.num_assessor} />
        <Info label="Suitability" value={perfil(c.suitability)} />
        <Info label="Base de referência" value={c.data || dataBR(c.data_raw)} />
        {c.nom_grupo ? (
          <Info
            label="Grupo"
            value={`${c.nom_grupo} (${c.tip_grupo === "F" ? "Familiar" : c.tip_grupo === "E" ? "Econômico" : "Múltiplas contas"}) · ${c.papel_grupo}`}
          />
        ) : (
          <Info label="Grupo" value="Sem grupo" />
        )}
      </Card>

      <Card>
        <SectionTitle icon="person-outline" title="Cadastro" />
        <Info label="CPF/CNPJ" value={c.cpf_cliente} />
        <Info label="Telefone" value={c.tel_cliente} />
        <Info label="E-mail" value={c.eml_cliente} />
        <Info label="Endereço" value={c.end_cliente} />
        <Info label="Nascimento" value={dataBR(c.dat_nsc_cliente)} />
        <Info label="Família" value={c.fam_cliente} />
        <Info label="Data do contexto" value={dataBR(c.dat_ctx_cliente)} />
        {c.qtd_gifts ? <Info label="Gifts" value={`${c.qtd_gifts} (último em ${dataBR(c.ultimo_gift)})`} /> : null}
      </Card>

      {c.obs_cliente ? (
        <Card>
          <SectionTitle icon="document-text-outline" title="Observações" />
          <Text style={{ color: colors.text, lineHeight: 20 }}>{c.obs_cliente}</Text>
        </Card>
      ) : null}
    </ScrollView>
  );
}

function perfil(v?: string | null) {
  if (!v) return "Não preenchido";
  return { C: "Conservador", M: "Moderado", A: "Arrojado" }[v] ?? v;
}

function Info({ label, value }: { label: string; value?: string | null }) {
  return (
    <View style={st.info}>
      <Text style={st.infoLabel}>{label}</Text>
      <Text style={st.infoValue} selectable>
        {value && value !== "—" ? value : "—"}
      </Text>
    </View>
  );
}

function ContatoBtn({ icon, label, onPress }: { icon: React.ComponentProps<typeof Ionicons>["name"]; label: string; onPress: () => void }) {
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [st.contato, pressed && { opacity: 0.7 }]}>
      <Ionicons name={icon} size={20} color={colors.primary} />
      <Text style={st.contatoText}>{label}</Text>
    </Pressable>
  );
}

// Edição dos dados cadastrais (PUT /api/v1/clientes/{cod}). Só envia o que mudou.
function EditarCliente({ cliente, onSalvo }: { cliente: Positivador; onSalvo: (c: Positivador) => void }) {
  const qc = useQueryClient();
  const [form, setForm] = useState({
    tel_cliente: cliente.tel_cliente ?? "",
    eml_cliente: cliente.eml_cliente ?? "",
    end_cliente: cliente.end_cliente ?? "",
    dat_nsc_cliente: cliente.dat_nsc_cliente?.slice(0, 10) ?? "",
    fam_cliente: cliente.fam_cliente ?? "",
    obs_cliente: cliente.obs_cliente ?? "",
    contexto: cliente.contexto,
  });

  const set = (k: keyof typeof form) => (v: string) => setForm((f) => ({ ...f, [k]: v }));

  const mut = useMutation({
    mutationFn: async () => {
      const payload: AtualizarClientePayload = {};
      const campos = ["tel_cliente", "eml_cliente", "end_cliente", "dat_nsc_cliente", "fam_cliente", "obs_cliente"] as const;
      for (const k of campos) {
        const antes = k === "dat_nsc_cliente" ? (cliente[k]?.slice(0, 10) ?? "") : (cliente[k] ?? "");
        if (form[k].trim() !== antes) payload[k] = form[k].trim();
      }
      if (form.dat_nsc_cliente && !/^\d{4}-\d{2}-\d{2}$/.test(form.dat_nsc_cliente.trim())) {
        throw new Error("Data de nascimento deve estar no formato AAAA-MM-DD.");
      }
      if (form.contexto !== cliente.contexto && CONTEXTO_API[form.contexto]) {
        payload.contexto = CONTEXTO_API[form.contexto];
        const hoje = new Date();
        payload.dat_ctx_cliente = `${hoje.getFullYear()}-${String(hoje.getMonth() + 1).padStart(2, "0")}-${String(hoje.getDate()).padStart(2, "0")}`;
      }
      if (Object.keys(payload).length === 0) throw new Error("Nenhuma alteração para salvar.");
      await atualizarCliente(cliente.cod_cliente, payload);
      return payload;
    },
    onSuccess: (payload) => {
      const { contexto: _ctx, ...resto } = payload;
      const novo: Positivador = { ...cliente, ...resto, contexto: form.contexto };
      atualizarCache(cliente.cod_cliente, novo);
      qc.invalidateQueries({ queryKey: ["carteira"] });
      Alert.alert("Pronto", "Dados do cliente atualizados.");
      onSalvo(novo);
    },
    onError: (e: Error) => Alert.alert("Não foi possível salvar", e.message),
  });

  return (
    <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
      <ScrollView contentContainerStyle={st.container} keyboardShouldPersistTaps="handled">
        <Card style={{ gap: spacing.md }}>
          <Text style={st.infoLabel}>Contexto</Text>
          <View style={{ flexDirection: "row", gap: spacing.sm, flexWrap: "wrap" }}>
            {Object.keys(CONTEXTO_API).map((k) => (
              <Chip key={k} label={k} active={form.contexto === k} onPress={() => set("contexto")(k)} />
            ))}
          </View>
          <Campo label="Telefone" value={form.tel_cliente} onChangeText={set("tel_cliente")} keyboardType="phone-pad" />
          <Campo label="E-mail" value={form.eml_cliente} onChangeText={set("eml_cliente")} keyboardType="email-address" />
          <Campo label="Endereço" value={form.end_cliente} onChangeText={set("end_cliente")} />
          <Campo label="Nascimento (AAAA-MM-DD)" value={form.dat_nsc_cliente} onChangeText={set("dat_nsc_cliente")} />
          <Campo label="Família" value={form.fam_cliente} onChangeText={set("fam_cliente")} multiline />
          <Campo label="Observações" value={form.obs_cliente} onChangeText={set("obs_cliente")} multiline />
        </Card>
        <Button title="Salvar alterações" onPress={() => mut.mutate()} loading={mut.isPending} />
        <Text style={[st.muted, { textAlign: "center", fontSize: 12 }]}>
          Captação, custódia e receita vêm do Positivador e não são editáveis por aqui.
        </Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

function Campo({
  label,
  multiline,
  ...props
}: { label: string; multiline?: boolean } & React.ComponentProps<typeof TextInput>) {
  return (
    <View style={{ gap: 6 }}>
      <Text style={st.infoLabel}>{label}</Text>
      <TextInput
        {...props}
        multiline={multiline}
        autoCapitalize={props.keyboardType === "email-address" ? "none" : "sentences"}
        style={[st.input, multiline && { minHeight: 90, textAlignVertical: "top", paddingTop: 12 }]}
        placeholderTextColor={colors.textSubtle}
      />
    </View>
  );
}

const st = StyleSheet.create({
  container: { padding: spacing.lg, gap: spacing.md, paddingBottom: spacing.xl * 2 },
  header: { alignItems: "center", gap: spacing.sm, paddingVertical: spacing.md },
  avatar: {
    width: 64,
    height: 64,
    borderRadius: 32,
    backgroundColor: colors.primarySoft,
    alignItems: "center",
    justifyContent: "center",
  },
  avatarText: { color: colors.primary, fontWeight: "800", fontSize: 22 },
  nome: { fontSize: 20, fontWeight: "800", color: colors.text, textAlign: "center" },
  muted: { color: colors.textMuted, fontSize: 13 },
  contato: {
    flex: 1,
    alignItems: "center",
    gap: 4,
    backgroundColor: colors.card,
    borderRadius: radius.md,
    paddingVertical: spacing.md,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
  },
  contatoText: { color: colors.primary, fontWeight: "600", fontSize: 12 },
  info: {
    flexDirection: "row",
    justifyContent: "space-between",
    gap: spacing.md,
    paddingVertical: 8,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: colors.border,
  },
  infoLabel: { color: colors.textMuted, fontSize: 13 },
  infoValue: { color: colors.text, fontSize: 14, fontWeight: "500", flexShrink: 1, textAlign: "right" },
  input: {
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    minHeight: 46,
    fontSize: 15,
    color: colors.text,
    backgroundColor: colors.card,
  },
});
