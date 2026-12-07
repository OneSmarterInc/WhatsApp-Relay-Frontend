import React, { createContext, useContext, useEffect, useState } from "react";
import {
  KeyboardAvoidingView,
  Platform,
  Pressable,
  Text,
  View,
  StyleSheet,
  useWindowDimensions,
} from "react-native";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import Ionicons from "@expo/vector-icons/Ionicons";
import { Slot, router, usePathname } from "expo-router";
import { api, restoreToken, saveToken, setExpiredHandler } from "./src/api";
import { Button, C, ErrorNote, Field, Page, s } from "./src/ui";
import { User, Workspace } from "./src/types";
import { useFonts } from "expo-font";
import { PlusJakartaSans_400Regular, PlusJakartaSans_600SemiBold, PlusJakartaSans_700Bold } from "@expo-google-fonts/plus-jakarta-sans";
const RelayContext = createContext<{
  data: Workspace;
  refresh: () => void;
} | null>(null);
export function useRelay() {
  const value = useContext(RelayContext);
  if (!value) throw Error("Workspace unavailable");
  return value;
}
const tabs = [
  { path: "/", label: "Discover", icon: "compass-outline" },
  { path: "/explore", label: "Explore", icon: "search-outline" },
  { path: "/ask", label: "Ask Relay", icon: "chatbubble-ellipses-outline" },
  { path: "/import", label: "Import", icon: "cloud-upload-outline" },
] as const;
export default function App() {
  const [loaded, fontError] = useFonts([{ fontFamily: "RelaySans", fontDefinitions: [
    { path: PlusJakartaSans_400Regular, weight: 400 },
    { path: PlusJakartaSans_600SemiBold, weight: 600 },
    { path: PlusJakartaSans_700Bold, weight: 700 },
  ] }]);
  if (!loaded && !fontError) return <View style={s.page} />;
  return (
    <SafeAreaProvider>
      <Relay />
    </SafeAreaProvider>
  );
}
function Relay() {
  const path = usePathname();
  const { width } = useWindowDimensions();
  const desktop = width >= 1000;
  const [user, setUser] = useState<User | null>(null),
    [ready, setReady] = useState(false),
    [error, setError] = useState(""),
    [data, setData] = useState<Workspace | null>(null),
    [version, setVersion] = useState(0),
    [signingOut, setSigningOut] = useState(false);
  useEffect(() => {
    setExpiredHandler(() => {
      setUser(null);
      setData(null);
      setError("Your session expired. Please sign in again.");
    });
    (async () => {
      try {
        if (await restoreToken()) {
          const d = await api<{ user: User }>("mobile/me/");
          setUser(d.user);
        }
      } catch (e) {
        setError((e as Error).message);
      } finally {
        setReady(true);
      }
    })();
    return () => setExpiredHandler(() => {});
  }, []);
  useEffect(() => {
    if (!user) return;
    let active = true;
    api<Workspace>("workspace/")
      .then((d) => {
        if (active) {
          setData(d);
          setError("");
        }
      })
      .catch((e) => {
        if (active) setError(e.message);
      });
    return () => {
      active = false;
    };
  }, [user, version]);
  async function logout() {
    setSigningOut(true);
    try {
      await api("mobile/logout/", "POST");
      await saveToken("");
      setUser(null);
      setData(null);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setSigningOut(false);
    }
  }
  return (
    <SafeAreaView style={s.page}>
      <StatusBar style="dark" />
      <KeyboardAvoidingView
        style={{ flex: 1, flexDirection: desktop && user ? "row" : "column" }}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        {desktop && user && <View style={styles.sidebar}>
          <Text style={styles.brand}>relay<Text style={{ color: "#83AC52" }}>.</Text></Text>
          <View style={[s.row, styles.workspace]}>
            <View style={styles.avatar}><Text style={s.h2}>{user.name.slice(0, 1).toUpperCase()}</Text></View>
            <View style={{ flex: 1, gap: 3 }}><Text style={[s.body, { fontWeight: "600", fontSize: 12 }]}>Personal workspace</Text><Text style={[s.muted, { fontSize: 11, lineHeight: 18 }]}>Your conversation library</Text></View>
          </View>
          <Text style={[s.label, { color: C.muted, marginBottom: 16 }]}>WORKSPACE</Text>
          <Navigation path={path} desktop />
          <View style={{ flex: 1 }} />
          <View style={[s.card, { backgroundColor: C.bg, borderWidth: 0 }]}>
            <Ionicons name="shield-checkmark-outline" size={23} color={C.ink} />
            <Text style={[s.body, { fontWeight: "600", fontSize: 12 }]}>Your space, your chats.</Text>
            <Text style={[s.muted, { fontSize: 12 }]}>Only your account can access these imports.</Text>
          </View>
          <View style={[s.between, { marginTop: 24 }]}><Text style={s.body}>{user.name}</Text><Pressable accessibilityRole="button" accessibilityLabel="Sign out" disabled={signingOut} onPress={() => void logout()} style={styles.icon}><Ionicons name="log-out-outline" size={23} color={C.teal} /></Pressable></View>
        </View>}
        <View style={{ flex: 1, minWidth: 0 }}>
        {desktop && user && <View style={[styles.header, { paddingHorizontal: 40, minHeight: 79 }]}>
          <View style={s.row}><Text style={s.muted}>My workspace</Text><Text style={s.muted}>/</Text><Text style={[s.body, { fontWeight: "600", fontSize: 14 }]}>{path === "/tools" ? "Workspace tools" : path === "/thread" ? "Project thread" : tabs.find(t => t.path === path)?.label || "Discover"}</Text></View>
          <View style={s.row}><Ionicons name="lock-closed-outline" size={14} color={C.muted} /><Text style={s.muted}>Personal workspace</Text></View>
        </View>}
        {(!desktop || !user) && <View style={styles.header}>
          <Text accessibilityRole="header" style={styles.brand}>
            relay<Text style={{ color: "#83AC52" }}>.</Text>
          </Text>
          {user ? (
            <View style={s.row}>
              <Text style={s.muted}>{user.name.split(" ")[0]}</Text>
              <Pressable
                disabled={signingOut}
                accessibilityRole="button"
                accessibilityLabel="Sign out"
                onPress={() => void logout()}
                style={styles.icon}
              >
                <Ionicons name="log-out-outline" size={23} color={C.teal} />
              </Pressable>
            </View>
          ) : (
            <Text style={s.muted}>Your personal workspace</Text>
          )}
        </View>}
        {!ready ? (
          <Page>
            <Text style={s.body}>Opening your workspace…</Text>
          </Page>
        ) : !user ? (
          <Auth
            error={error}
            onLogin={(u) => {
              setUser(u);
              setError("");
            }}
          />
        ) : (
          <>
            <View style={{ paddingHorizontal: 22 }}>
              <ErrorNote text={error} />
              {error && (
                <Button
                  secondary
                  title="Retry workspace"
                  onPress={() => setVersion((x) => x + 1)}
                />
              )}
            </View>
            {!data ? (
              <Page>
                <Text style={s.body}>
                  {error
                    ? "Could not load your conversations."
                    : "Loading your conversations…"}
                </Text>
              </Page>
            ) : (
              <RelayContext.Provider
                value={{ data, refresh: () => setVersion((x) => x + 1) }}
              >
                <Slot />
              </RelayContext.Provider>
            )}
            {!desktop && <Navigation path={path} />}
          </>
        )}
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
function Navigation({ path, desktop = false }: { path: string; desktop?: boolean }) {
  const activePath = path === "/thread" ? "/explore" : path;
  return <View style={desktop ? { gap: 6 } : styles.tabs}>{tabs.map(t => <Pressable key={t.path} accessibilityRole="tab" accessibilityState={{ selected: activePath === t.path }} accessibilityLabel={t.label} onPress={() => router.navigate(t.path)} style={({ pressed }) => [desktop ? styles.sideTab : styles.tab, activePath === t.path && { backgroundColor: C.soft }, pressed && { opacity: 0.6 }]}>
    <Ionicons name={t.icon} size={23} color={activePath === t.path ? C.teal : C.muted} />
    <Text style={[styles.tabLabel, desktop && { fontFamily: "RelaySans", fontSize: 14 }, { color: activePath === t.path ? C.teal : C.muted }]}>{desktop && t.path === "/import" ? "Import chats" : t.label}</Text>
    {desktop && activePath === t.path && <View style={{ width: 6, height: 6, borderRadius: 3, backgroundColor: C.teal, marginLeft: "auto" }} />}
  </Pressable>)}</View>;
}
function Auth({
  onLogin,
  error: outerError,
}: {
  onLogin: (u: User) => void;
  error: string;
}) {
  const [signup, setSignup] = useState(false),
    [name, setName] = useState(""),
    [email, setEmail] = useState(""),
    [password, setPassword] = useState(""),
    [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  async function submit() {
    setBusy(true);
    setError("");
    try {
      const d = await api<{ token: string; user: User }>(
        signup ? "mobile/signup/" : "mobile/login/",
        "POST",
        {
          email: email.trim(),
          password,
          ...(signup ? { name: name.trim() } : {}),
        },
      );
      await saveToken(d.token);
      setPassword("");
      onLogin(d.user);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  return (
    <Page compact>
      <View style={{ paddingTop: 26, gap: 16 }}>
        <Text style={s.label}>LESS SCROLLING. MORE CONTEXT.</Text>
        <Text style={[s.title, { fontFamily: "RelaySans", fontSize: 38, lineHeight: 46 }]}>
          {signup
            ? "Make room for\nclearer conversations."
            : "Your conversations.\nA clearer picture."}
        </Text>
        <Text style={s.muted}>
          Bring your chats together. Find the details. Keep the original
          context.
        </Text>
      </View>
      <View style={s.card}>
        <Text style={s.h2}>
          {signup ? "Create your account" : "Welcome back"}
        </Text>
        {signup && (
          <Field
            label="Your name"
            value={name}
            onChangeText={setName}
            maxLength={80}
            autoComplete="name"
          />
        )}
        <Field
          label="Email address"
          value={email}
          onChangeText={setEmail}
          maxLength={254}
          autoCapitalize="none"
          keyboardType="email-address"
          autoComplete="email"
        />
        <Field
          label="Password"
          value={password}
          onChangeText={setPassword}
          maxLength={256}
          secureTextEntry
          autoCapitalize="none"
          autoComplete={signup ? "new-password" : "current-password"}
        />
        {signup && (
          <Text style={s.muted}>
            At least 12 characters. Avoid common passwords.
          </Text>
        )}
        <ErrorNote text={error || outerError} />
        <Button
          title={signup ? "Create account" : "Sign in"}
          busy={busy}
          disabled={
            !email.trim() ||
            !password ||
            (signup && (!name.trim() || password.length < 12))
          }
          onPress={() => void submit()}
        />
        <Button
          secondary
          title={
            signup
              ? "Already registered? Sign in"
              : "New here? Create an account"
          }
          disabled={busy}
          onPress={() => {
            setSignup(!signup);
            setError("");
            setPassword("");
          }}
        />
      </View>
      <View style={s.row}>
        <Ionicons name="shield-checkmark-outline" size={22} color={C.teal} />
        <Text style={[s.muted, { flex: 1 }]}>
          Your space, your chats. Access is limited to your account.
        </Text>
      </View>
    </Page>
  );
}
const styles = StyleSheet.create({
  sidebar: { width: 248, padding: 22, paddingTop: 34, borderRightWidth: 1, borderColor: C.line, backgroundColor: C.card },
  workspace: { paddingVertical: 20, marginVertical: 24, borderTopWidth: 1, borderBottomWidth: 1, borderColor: C.line, flexWrap: "nowrap" },
  avatar: { width: 42, height: 42, borderRadius: 12, backgroundColor: C.soft, alignItems: "center", justifyContent: "center" },
  sideTab: { minHeight: 50, flexDirection: "row", alignItems: "center", gap: 14, paddingHorizontal: 16, borderRadius: 12 },
  header: {
    paddingHorizontal: 22,
    paddingVertical: 12,
    borderBottomWidth: 1,
    borderColor: C.line,
    backgroundColor: "white",
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
  },
  brand: { fontFamily: "RelaySans", fontSize: 38, fontWeight: "800", letterSpacing: -2, color: C.ink },
  icon: {
    minWidth: 46,
    minHeight: 46,
    justifyContent: "center",
    alignItems: "center",
  },
  tabs: {
    padding: 8,
    gap: 5,
    flexDirection: "row",
    backgroundColor: "white",
    borderTopWidth: 1,
    borderColor: C.line,
  },
  tab: {
    flex: 1,
    minHeight: 62,
    paddingVertical: 8,
    gap: 5,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 14,
  },
  tabLabel: { fontFamily: "RelaySans", fontSize: 12, fontWeight: "600" },
});
