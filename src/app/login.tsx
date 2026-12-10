import { useState } from "react";
import {
  Image,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { SafeAreaView } from "react-native-safe-area-context";
import Ionicons from "@expo/vector-icons/Ionicons";
import { useAuth } from "@/auth/AuthProvider";
import { Button } from "@/components/ui";
import { MS_LOGIN_ENABLED } from "@/lib/api";
import { colors, radius, spacing } from "@/theme";

export default function LoginScreen() {
  const { signInWithPassword, signInWithMicrosoft } = useAuth();
  const [email, setEmail] = useState("");
  const [senha, setSenha] = useState("");
  const [mostrarSenha, setMostrarSenha] = useState(false);
  const [loading, setLoading] = useState<"senha" | "ms" | null>(null);
  const [erro, setErro] = useState<string | null>(null);

  async function entrar() {
    if (!email || !senha) {
      setErro("Informe e-mail e senha.");
      return;
    }
    setErro(null);
    setLoading("senha");
    try {
      await signInWithPassword(email, senha);
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Erro ao entrar.");
    } finally {
      setLoading(null);
    }
  }

  async function entrarMicrosoft() {
    setErro(null);
    setLoading("ms");
    try {
      await signInWithMicrosoft();
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Falha no login Microsoft.");
    } finally {
      setLoading(null);
    }
  }

  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: colors.bg }}>
      <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView contentContainerStyle={st.container} keyboardShouldPersistTaps="handled">
          <View style={st.card}>
            <View style={st.logoWrap}>
              <Image source={require("../../assets/images/logo.png")} style={st.logo} resizeMode="contain" />
            </View>
            <Text style={st.title}>Hub Fractal</Text>
            <Text style={st.subtitle}>Carteira e gestão na palma da mão</Text>

            {MS_LOGIN_ENABLED && (
              <>
                <Button
                  title="Entrar com Microsoft"
                  icon="logo-windows"
                  onPress={entrarMicrosoft}
                  loading={loading === "ms"}
                  disabled={loading !== null}
                />
                <View style={st.divider}>
                  <View style={st.line} />
                  <Text style={st.dividerText}>ou com e-mail e senha</Text>
                  <View style={st.line} />
                </View>
              </>
            )}

            <Text style={st.label}>E-mail</Text>
            <View style={st.inputWrap}>
              <Ionicons name="mail-outline" size={18} color={colors.textSubtle} />
              <TextInput
                style={st.input}
                placeholder="nome@grupofractal.com.br"
                placeholderTextColor={colors.textSubtle}
                autoCapitalize="none"
                autoCorrect={false}
                keyboardType="email-address"
                textContentType="username"
                autoComplete="email"
                value={email}
                onChangeText={setEmail}
                returnKeyType="next"
              />
            </View>

            <Text style={st.label}>Senha</Text>
            <View style={st.inputWrap}>
              <Ionicons name="lock-closed-outline" size={18} color={colors.textSubtle} />
              <TextInput
                style={st.input}
                placeholder="••••••••"
                placeholderTextColor={colors.textSubtle}
                secureTextEntry={!mostrarSenha}
                textContentType="password"
                autoComplete="password"
                value={senha}
                onChangeText={setSenha}
                returnKeyType="go"
                onSubmitEditing={entrar}
              />
              <Ionicons
                name={mostrarSenha ? "eye-off-outline" : "eye-outline"}
                size={18}
                color={colors.textMuted}
                onPress={() => setMostrarSenha((v) => !v)}
                accessibilityLabel={mostrarSenha ? "Ocultar senha" : "Mostrar senha"}
              />
            </View>

            {erro && <Text style={st.erro}>{erro}</Text>}

            <View style={{ marginTop: spacing.lg }}>
              <Button
                title="Entrar"
                variant={MS_LOGIN_ENABLED ? "outline" : "primary"}
                onPress={entrar}
                loading={loading === "senha"}
                disabled={loading !== null}
              />
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const st = StyleSheet.create({
  container: { flexGrow: 1, justifyContent: "center", padding: spacing.xl },
  card: {
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    padding: spacing.xl,
    borderTopWidth: 4,
    borderTopColor: "#f59e0b",
    gap: spacing.sm,
  },
  logoWrap: { alignSelf: "center", backgroundColor: colors.bg, borderRadius: radius.pill, padding: spacing.lg },
  logo: { width: 110, height: 26 },
  title: { textAlign: "center", fontSize: 22, fontWeight: "800", color: colors.text, marginTop: spacing.sm },
  subtitle: { textAlign: "center", color: colors.textMuted, marginBottom: spacing.lg },
  label: { fontSize: 13, fontWeight: "600", color: colors.text, marginTop: spacing.sm },
  inputWrap: {
    flexDirection: "row",
    alignItems: "center",
    gap: spacing.sm,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: radius.md,
    paddingHorizontal: spacing.md,
    height: 48,
  },
  input: { flex: 1, minWidth: 0, fontSize: 15, color: colors.text },
  erro: { color: colors.danger, marginTop: spacing.sm },
  divider: { flexDirection: "row", alignItems: "center", gap: spacing.sm, marginVertical: spacing.md },
  line: { flex: 1, height: StyleSheet.hairlineWidth, backgroundColor: colors.border },
  dividerText: { color: colors.textMuted, fontSize: 12 },
});
