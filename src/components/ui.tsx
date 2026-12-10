import React from "react";
import {
  ActivityIndicator,
  Pressable,
  StyleSheet,
  Text,
  View,
  type StyleProp,
  type ViewStyle,
} from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { colors, radius, spacing } from "@/theme";

export type IconName = React.ComponentProps<typeof Ionicons>["name"];

export function Card({ children, style }: { children: React.ReactNode; style?: StyleProp<ViewStyle> }) {
  return <View style={[s.card, style]}>{children}</View>;
}

export function SectionTitle({
  icon,
  title,
  right,
}: {
  icon?: IconName;
  title: string;
  right?: React.ReactNode;
}) {
  return (
    <View style={s.sectionTitle}>
      {icon && <Ionicons name={icon} size={18} color={colors.textMuted} />}
      <Text style={s.sectionTitleText}>{title}</Text>
      {right ? <View style={{ marginLeft: "auto" }}>{right}</View> : null}
    </View>
  );
}

export function Kpi({
  icon,
  label,
  value,
  sub,
  tone = "default",
  style,
}: {
  icon?: IconName;
  label: string;
  value: string;
  sub?: string;
  tone?: "default" | "positive" | "negative";
  style?: StyleProp<ViewStyle>;
}) {
  const valueColor = tone === "positive" ? colors.success : tone === "negative" ? colors.danger : colors.text;
  return (
    <View style={[s.card, s.kpi, style]}>
      <View style={s.kpiHeader}>
        {icon && <Ionicons name={icon} size={14} color={colors.textSubtle} />}
        <Text style={s.kpiLabel} numberOfLines={2}>
          {label}
        </Text>
      </View>
      <Text style={[s.kpiValue, { color: valueColor }]} numberOfLines={1} adjustsFontSizeToFit>
        {value}
      </Text>
      {sub ? (
        <Text style={s.kpiSub} numberOfLines={2}>
          {sub}
        </Text>
      ) : null}
    </View>
  );
}

export function Row({ children, gap = spacing.md }: { children: React.ReactNode; gap?: number }) {
  return <View style={{ flexDirection: "row", gap }}>{children}</View>;
}

export function Chip({
  label,
  active,
  onPress,
}: {
  label: string;
  active?: boolean;
  onPress?: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      style={({ pressed }) => [s.chip, active && s.chipActive, pressed && { opacity: 0.7 }]}
      accessibilityRole="button"
      accessibilityState={{ selected: !!active }}
    >
      <Text style={[s.chipText, active && s.chipTextActive]}>{label}</Text>
    </Pressable>
  );
}

export function Badge({ label, tone = "neutral" }: { label: string; tone?: "neutral" | "primary" | "success" | "warning" | "danger" }) {
  const map = {
    neutral: [colors.bg, colors.textMuted],
    primary: [colors.primarySoft, colors.primary],
    success: [colors.successSoft, colors.success],
    warning: [colors.warningSoft, colors.warning],
    danger: [colors.dangerSoft, colors.danger],
  } as const;
  const [bg, fg] = map[tone];
  return (
    <View style={[s.badge, { backgroundColor: bg }]}>
      <Text style={[s.badgeText, { color: fg }]}>{label}</Text>
    </View>
  );
}

export function Button({
  title,
  onPress,
  loading,
  disabled,
  variant = "primary",
  icon,
}: {
  title: string;
  onPress: () => void;
  loading?: boolean;
  disabled?: boolean;
  variant?: "primary" | "outline" | "ghost";
  icon?: IconName;
}) {
  const isPrimary = variant === "primary";
  const fg = isPrimary ? "#fff" : colors.primary;
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled || loading}
      style={({ pressed }) => [
        s.btn,
        isPrimary && { backgroundColor: colors.primary },
        variant === "outline" && { borderWidth: 1, borderColor: colors.primary },
        (pressed || disabled) && { opacity: 0.6 },
      ]}
      accessibilityRole="button"
    >
      {loading ? (
        <ActivityIndicator color={fg} />
      ) : (
        <>
          {icon && <Ionicons name={icon} size={18} color={fg} />}
          <Text style={[s.btnText, { color: fg }]}>{title}</Text>
        </>
      )}
    </Pressable>
  );
}

export function Loading({ label = "Carregando..." }: { label?: string }) {
  return (
    <View style={s.center}>
      <ActivityIndicator color={colors.primary} />
      <Text style={s.muted}>{label}</Text>
    </View>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <View style={s.center}>
      <Ionicons name="cloud-offline-outline" size={32} color={colors.textSubtle} />
      <Text style={[s.muted, { textAlign: "center" }]}>{message}</Text>
      {onRetry && <Button title="Tentar novamente" variant="outline" onPress={onRetry} />}
    </View>
  );
}

export function Empty({ message, icon = "file-tray-outline" }: { message: string; icon?: IconName }) {
  return (
    <View style={s.center}>
      <Ionicons name={icon} size={28} color={colors.textSubtle} />
      <Text style={s.muted}>{message}</Text>
    </View>
  );
}

/** Barra horizontal empilhada (composição) + legenda — substitui as "pizzas" do web. */
export function StackedBar({
  segments,
  format = (v: number) => String(v),
}: {
  segments: { label: string; value: number; color: string }[];
  format?: (v: number) => string;
}) {
  const total = segments.reduce((a, b) => a + Math.max(0, b.value), 0);
  return (
    <View style={{ gap: spacing.sm }}>
      <View style={s.stack}>
        {total === 0 ? (
          <View style={{ flex: 1, backgroundColor: colors.border }} />
        ) : (
          segments
            .filter((x) => x.value > 0)
            .map((x) => <View key={x.label} style={{ flex: x.value, backgroundColor: x.color }} />)
        )}
      </View>
      {segments.map((x) => (
        <View key={x.label} style={s.legendRow}>
          <View style={[s.dot, { backgroundColor: x.color }]} />
          <Text style={s.legendLabel}>{x.label}</Text>
          <Text style={s.legendValue}>
            {format(x.value)}
            {total > 0 ? `  ·  ${Math.round((x.value / total) * 100)}%` : ""}
          </Text>
        </View>
      ))}
    </View>
  );
}

/** Lista de barras horizontais (ranking / categorias). */
export function BarList({
  items,
  format,
  color = colors.chart[0],
}: {
  items: { label: string; value: number; color?: string }[];
  format: (v: number) => string;
  color?: string;
}) {
  const max = Math.max(1, ...items.map((i) => Math.abs(i.value)));
  if (items.length === 0) return <Text style={s.muted}>Sem dados no período.</Text>;
  return (
    <View style={{ gap: spacing.sm }}>
      {items.map((i) => (
        <View key={i.label} style={{ gap: 4 }}>
          <View style={{ flexDirection: "row", justifyContent: "space-between", gap: spacing.sm }}>
            <Text style={s.legendLabel} numberOfLines={1}>
              {i.label}
            </Text>
            <Text style={s.legendValue}>{format(i.value)}</Text>
          </View>
          <View style={s.track}>
            <View
              style={{
                width: `${(Math.abs(i.value) / max) * 100}%`,
                backgroundColor: i.color ?? color,
                borderRadius: radius.pill,
                height: "100%",
              }}
            />
          </View>
        </View>
      ))}
    </View>
  );
}

export function ProgressBar({ percent }: { percent: number }) {
  const p = Math.max(0, Math.min(100, percent));
  return (
    <View style={[s.track, { height: 10 }]}>
      <View style={{ width: `${p}%`, height: "100%", backgroundColor: colors.primary, borderRadius: radius.pill }} />
    </View>
  );
}

export const s = StyleSheet.create({
  card: {
    backgroundColor: colors.card,
    borderRadius: radius.lg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: colors.border,
    padding: spacing.lg,
  },
  sectionTitle: { flexDirection: "row", alignItems: "center", gap: spacing.sm, marginBottom: spacing.md },
  sectionTitleText: { fontSize: 16, fontWeight: "700", color: colors.text },
  kpi: { flex: 1, padding: spacing.md, gap: 4 },
  kpiHeader: { flexDirection: "row", alignItems: "center", gap: 6 },
  kpiLabel: { fontSize: 12, color: colors.textMuted, fontWeight: "500", flexShrink: 1 },
  kpiValue: { fontSize: 20, fontWeight: "700" },
  kpiSub: { fontSize: 11, color: colors.textMuted },
  chip: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
  },
  chipActive: { backgroundColor: colors.primary, borderColor: colors.primary },
  chipText: { fontSize: 13, color: colors.text, fontWeight: "500" },
  chipTextActive: { color: "#fff" },
  badge: { paddingHorizontal: 8, paddingVertical: 2, borderRadius: radius.pill, alignSelf: "flex-start" },
  badgeText: { fontSize: 11, fontWeight: "600" },
  btn: {
    height: 48,
    borderRadius: radius.md,
    paddingHorizontal: spacing.lg,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    gap: spacing.sm,
  },
  btnText: { fontSize: 15, fontWeight: "600" },
  center: { flex: 1, alignItems: "center", justifyContent: "center", gap: spacing.md, padding: spacing.xl },
  muted: { color: colors.textMuted, fontSize: 14 },
  stack: { flexDirection: "row", height: 14, borderRadius: radius.pill, overflow: "hidden", gap: 2 },
  legendRow: { flexDirection: "row", alignItems: "center", gap: spacing.sm },
  dot: { width: 10, height: 10, borderRadius: 5 },
  legendLabel: { fontSize: 13, color: colors.text, flexShrink: 1 },
  legendValue: { fontSize: 13, color: colors.textMuted, marginLeft: "auto", fontVariant: ["tabular-nums"] },
  track: { height: 8, backgroundColor: colors.bg, borderRadius: radius.pill, overflow: "hidden" },
});
