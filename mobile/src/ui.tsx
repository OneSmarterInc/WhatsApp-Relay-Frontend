import React from "react";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  TextInputProps,
  useWindowDimensions,
} from "react-native";
import { Message } from "./types";
export const C = {
  bg: "#F7F9F6",
  card: "#FFFFFF",
  ink: "#183A37",
  muted: "#62746F",
  teal: "#116B58",
  soft: "#EAF2ED",
  line: "#E0E7E3",
  error: "#A52B32",
};
export const s = StyleSheet.create({
  page: { flex: 1, backgroundColor: C.bg },
  content: {
    padding: 22,
    paddingBottom: 36,
    gap: 18,
    width: "100%",
    maxWidth: 1450,
    alignSelf: "center",
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    flexWrap: "wrap",
  },
  between: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 12,
  },
  card: {
    backgroundColor: C.card,
    borderWidth: 1,
    borderColor: C.line,
    borderRadius: 12,
    padding: 20,
    gap: 12,
  },
  title: {
    fontFamily: "RelaySans", fontSize: 30,
    lineHeight: 38,
    fontWeight: "700",
    color: C.ink,
    letterSpacing: -1,
  },
  h2: { fontFamily: "RelaySans", fontSize: 18, lineHeight: 26, fontWeight: "700", color: C.ink },
  body: { fontFamily: "RelaySans", fontSize: 14, lineHeight: 25, color: C.ink },
  muted: { fontFamily: "RelaySans", fontSize: 14, lineHeight: 22, color: C.muted },
  label: {
    fontFamily: "RelaySans", fontSize: 12,
    lineHeight: 18,
    letterSpacing: 1.2,
    fontWeight: "700",
    color: C.teal,
  },
  input: {
    backgroundColor: "white",
    borderWidth: 1,
    borderColor: C.line,
    borderRadius: 12,
    minHeight: 50,
    padding: 14,
    fontFamily: "RelaySans", fontSize: 16,
    color: C.ink,
  },
  button: {
    backgroundColor: C.teal,
    borderRadius: 10,
    minHeight: 48,
    paddingHorizontal: 18,
    paddingVertical: 13,
    alignItems: "center",
    justifyContent: "center",
  },
  buttonText: { color: "white", fontWeight: "600", fontFamily: "RelaySans", fontSize: 15 },
  error: { color: C.error, fontFamily: "RelaySans", fontSize: 14, lineHeight: 22 },
  chip: {
    borderWidth: 1,
    borderColor: C.line,
    borderRadius: 12,
    padding: 12,
    minHeight: 44,
    justifyContent: "center",
    backgroundColor: "white",
  },
  selected: { backgroundColor: C.soft, borderColor: C.teal },
  source: {
    borderWidth: 1,
    borderColor: C.line,
    padding: 16,
    backgroundColor: C.card,
    borderRadius: 10,
    gap: 8,
  },
  divider: { height: 1, backgroundColor: C.line, marginVertical: 6 },
});
export function Button({
  title,
  onPress,
  busy = false,
  disabled = false,
  secondary = false,
  expanded,
}: {
  title: string;
  onPress: () => void;
  busy?: boolean;
  disabled?: boolean;
  secondary?: boolean;
  expanded?: boolean;
}) {
  return (
    <Pressable
      accessibilityRole="button"
      accessibilityState={{ disabled: disabled || busy, busy, expanded }}
      disabled={disabled || busy}
      onPress={onPress}
      style={({ pressed }) => [
        s.button,
        secondary && { backgroundColor: C.card, borderWidth: 1, borderColor: C.line },
        (pressed || disabled || busy) && { opacity: 0.55 },
      ]}
    >
      {busy ? (
        <ActivityIndicator color={secondary ? C.teal : "white"} />
      ) : (
        <Text style={[s.buttonText, secondary && { color: C.teal }]}>
          {title}
        </Text>
      )}
    </Pressable>
  );
}
export function Field({ label, ...props }: TextInputProps & { label: string }) {
  return (
    <View style={{ gap: 7 }}>
      <Text style={s.muted}>{label}</Text>
      <TextInput
        accessibilityLabel={label}
        placeholderTextColor={C.muted}
        {...props}
        style={[s.input, props.style]}
      />
    </View>
  );
}
export function ErrorNote({ text }: { text: string }) {
  return text ? (
    <Text accessibilityRole="alert" style={s.error}>
      {text}
    </Text>
  ) : null;
}
export function Source({ message: m }: { message: Message }) {
  return (
    <View style={s.source}>
      <View style={s.between}>
        <Text style={[s.body, { fontWeight: "600", flex: 1 }]}>
          {m.citation ? `[${m.citation}] ` : ""}
          {m.sender || "System"}
        </Text>
      </View>
      <Text selectable style={s.body}>
        {m.text}
      </Text>
      <Text style={s.muted}>
        {m.chat__name ? m.chat__name + " · " : ""}
        {new Date(m.timestamp).toLocaleString()}
      </Text>
      {m.excerpt_start !== undefined && (
        <Text style={s.muted}>
          Excerpt · characters {m.excerpt_start + 1}–{m.excerpt_end}
        </Text>
      )}
    </View>
  );
}
export function Page({
  children,
  messages = [],
  onRefresh,
  refreshing = false,
  compact = false,
}: {
  children: React.ReactNode;
  messages?: Message[];
  onRefresh?: () => void;
  refreshing?: boolean;
  compact?: boolean;
}) {
  const { width } = useWindowDimensions();
  return (
    <FlatList
      style={s.page}
      contentContainerStyle={[s.content, { padding: width >= 1500 ? 48 : width >= 1000 ? 40 : 20, maxWidth: compact ? 680 : 1450 }]}
      data={messages}
      keyExtractor={(m, i) => m.id + ":" + (m.excerpt_start ?? i)}
      renderItem={({ item }) => <Source message={item} />}
      ListHeaderComponent={<View style={{ gap: 18 }}>{children}</View>}
      keyboardShouldPersistTaps="handled"
      onRefresh={onRefresh}
      refreshing={refreshing}
    />
  );
}
