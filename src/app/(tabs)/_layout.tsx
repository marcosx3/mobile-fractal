import { Tabs } from "expo-router/tabs";
import Ionicons from "@expo/vector-icons/Ionicons";
import type { ColorValue } from "react-native";
import { colors } from "@/theme";
import { EscopoProvider } from "@/hooks/useEscopo";

type IconName = React.ComponentProps<typeof Ionicons>["name"];

function icon(name: IconName, focused: IconName) {
  return ({ color, size, focused: f }: { color: ColorValue; size: number; focused: boolean }) => (
    <Ionicons name={f ? focused : name} size={size} color={color as string} />
  );
}

export default function TabsLayout() {
  return (
    <EscopoProvider>
    <Tabs
      screenOptions={{
        tabBarActiveTintColor: colors.primary,
        tabBarInactiveTintColor: colors.textMuted,
        headerTitleStyle: { color: colors.text, fontWeight: "700" },
        headerShadowVisible: false,
        headerStyle: { backgroundColor: colors.bg },
        sceneStyle: { backgroundColor: colors.bg },
      }}
    >
      <Tabs.Screen name="index" options={{ title: "Início", headerShown: false, tabBarIcon: icon("home-outline", "home") }} />
      <Tabs.Screen
        name="carteira"
        options={{ title: "Carteira", headerTitle: "Carteira de Clientes", tabBarIcon: icon("people-outline", "people") }}
      />
      <Tabs.Screen
        name="gestao"
        options={{ title: "Gestão", headerTitle: "Gestão de Carteira", tabBarIcon: icon("stats-chart-outline", "stats-chart") }}
      />
      <Tabs.Screen name="perfil" options={{ title: "Perfil", tabBarIcon: icon("person-circle-outline", "person-circle") }} />
    </Tabs>
    </EscopoProvider>
  );
}
