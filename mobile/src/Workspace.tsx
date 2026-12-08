import React, { useEffect, useRef, useState } from "react";
import { Text, View, Pressable, ScrollView, Modal, useWindowDimensions } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import { router } from "expo-router";
import { api } from "./api";
import { Button, C, ErrorNote, Field, Page, s, Source } from "./ui";
import { Answer, Chat, Message, Topic, Workspace } from "./types";

function TopicIcon({ name, kind }: { name: string; kind?: string }) {
  const key = name.toLowerCase();
  const icon = kind === "project" ? "briefcase-outline" : key.includes("meeting") ? "calendar-outline" : key.includes("payment") ? "wallet-outline" : key.includes("travel") ? "airplane-outline" : key.includes("work") ? "briefcase-outline" : "layers-outline";
  return <View style={{ width: 44, height: 44, borderRadius: 13, backgroundColor: key.includes("meeting") ? "#EDF2FA" : C.soft, alignItems: "center", justifyContent: "center" }}><Ionicons name={icon} size={22} color={key.includes("meeting") ? "#41628C" : C.teal} /></View>;
}
export function Topics({ explore = false }: { explore?: boolean }) {
  const { width } = useWindowDimensions();
  const [topics, setTopics] = useState<Topic[]>([]), [busy, setBusy] = useState(true), [status, setStatus] = useState("Preparing your topics…"), [error, setError] = useState(""), [request, setRequest] = useState({ queue: false }), [selected, setSelected] = useState<Topic | null>(null);
  useEffect(() => {
    let active = true;
    let timer: ReturnType<typeof setTimeout> | undefined;
    let resume: (() => void) | undefined;
    async function prepare() {
      setBusy(true); setError(""); setStatus("Preparing your topics…");
      try {
        for (let i = 0; active; i++) {
          const d = await api<{ status: string; phase: string; remaining: number; progress: {stage?: string; completed?: number; total?: number}; worker_activity: string; heartbeat_at?: string; last_saved_at?: string; error?: string; message_count: number; ungrouped_count: number; topics: Topic[] }>("processing/", i === 0 && request.queue ? "POST" : "GET", i === 0 && request.queue ? {} : undefined);
          if (!active) return;
          setTopics(d.topics);
          if (d.status === "failed") { setError(d.error || "Processing paused. Retry processing."); setStatus("Progress saved."); return; }
          if (d.status === "complete" || d.status === "idle") {
            setStatus(d.status === "idle" ? "Choose Refresh topics to queue background processing. Keep the worker terminal running." : `Processing complete · ${d.ungrouped_count} ungrouped messages`);
            return;
          }
          const progress = d.progress || {};
          const count = typeof progress.completed === "number" && typeof progress.total === "number" ? `${progress.completed} / ${progress.total} completed in this stage` : "Waiting for first checkpoint";
          const activity = d.worker_activity === "active" ? "Worker active" : d.worker_activity === "unresponsive" ? "Worker heartbeat missing — check its terminal" : "Waiting for worker";
          const saved = d.last_saved_at ? ` · Last checkpoint ${new Date(d.last_saved_at).toLocaleTimeString()}` : "";
          setStatus(`${progress.stage || d.phase} · ${count} · ${activity}${saved}. You can leave this page.`);
          await new Promise<void>(resolve => { resume = resolve; timer = setTimeout(resolve, 5000); });
        }
      } catch (e) { if (active) { setStatus("Could not check grouping progress. The worker can continue in the background."); setError((e as Error).message); } }
      finally { if (active) setBusy(false); }
    }
    void prepare(); return () => { active = false; clearTimeout(timer); resume?.(); };
  }, [request]);
  return <View style={{ gap: 16 }}>
    <View style={s.between}><View style={{ flex: 1, gap: 12 }}><Text style={s.label}>CONNECTED CONVERSATIONS</Text><Text style={[s.h2, { fontSize: 18 }]}>{explore ? "Explore by topic" : "Discover your topics"}</Text></View><Button secondary title="Refresh topics" busy={busy} onPress={() => setRequest({ queue: true })} /></View>
    {error && <Button secondary title="Check processing status" onPress={() => setRequest({ queue: false })} />}
    <Button secondary title="Tasks, history, ungrouped messages & relationship map" onPress={() => router.push("/tools")} /><Text accessibilityLiveRegion="polite" style={s.muted}>{status}</Text><ErrorNote text={error} />
    {!busy && !topics.length && !error && <View style={[s.card, { padding: 28 }]}><TopicIcon name="topics" /><Text style={s.h2}>Your conversations, connected.</Text><Text style={s.muted}>Topics appear when your messages contain an identifiable project or subject. Browse all original messages in Explore.</Text></View>}
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 16 }}>{topics.map(t => <View key={t.id} style={[s.card, { width: width > 1100 ? "31.8%" : width >= 700 ? "48%" : "100%", gap: 16, padding: 22 }]}>
      <View style={[s.row, { flexWrap: "nowrap" }]}><TopicIcon name={t.name} kind={t.kind} /><View style={{ flex: 1, gap: 3 }}><Text style={s.label}>{t.kind === "project" ? "PROJECT" : t.kind === "work" ? "UNASSIGNED WORKSTREAM" : t.kind === "task" ? "UNASSIGNED TASK" : "TOPIC"}</Text><Text style={[s.h2, { fontSize: 18 }]}>{t.name}</Text><Text style={s.muted}>{t.message_count} {t.message_count === 1 ? "message" : "messages"} · {t.chat_count} {t.chat_count === 1 ? "chat" : "chats"}</Text></View></View>
      <Text style={s.label}>{t.updating ? "UPDATING · SAVED SOURCES AVAILABLE" : t.summary ? t.summary.answer_mode === "source_excerpt" ? "ORIGINAL SOURCES" : "AI SUMMARY" : "PREPARING"} · ENGLISH</Text>
      <Text selectable style={[s.body, { flex: 1, fontSize: 15 }]}>{t.summary?.answer || "Reading the relevant messages…"}</Text>
      {t.summary && <Text style={s.muted}>Based on {t.summary.sampled_messages} original {t.summary.sampled_messages === 1 ? "message" : "messages"}</Text>}
      {!!t.children?.length && <View style={{ gap: 12, borderTopWidth: 1, borderColor: C.line, paddingTop: 14 }}>
        <Text style={s.label}>WORKSTREAMS & TASKS</Text><Text style={s.muted}>Counts include child messages. The summary above covers direct source messages.</Text>
        {t.children.map(work => <View key={work.id} style={{ gap: 8 }}>
          <Button secondary title={`${work.kind === "task" ? "Task" : "Workstream"}: ${work.name} · ${work.message_count}`} onPress={() => router.push({ pathname: "/thread", params: { topic: work.id } })} />
          {work.children?.map(task => <View key={task.id} style={{ paddingLeft: 16 }}><Button secondary title={`Task: ${task.name} · ${task.message_count}`} onPress={() => router.push({ pathname: "/thread", params: { topic: task.id } })} /></View>)}
        </View>)}
      </View>}
      <Button title="Open project thread" onPress={() => router.push({ pathname: "/thread", params: { topic: t.id } })} /><Button secondary title="View summary sources" onPress={() => setSelected(t)} />
    </View>)}</View>
    <Text style={[s.muted, { fontSize: 12 }]}>AI can miss context. Your original messages are always the source of truth.</Text>
    {selected && <TopicDetails key={selected.id} topic={selected} onClose={() => setSelected(null)} />}
  </View>;
}
function TopicDetails({ topic, onClose }: { topic: Topic; onClose: () => void }) {
  const [rows, setRows] = useState<Message[]>([]), [offset, setOffset] = useState(0), [count, setCount] = useState(0), [busy, setBusy] = useState(true), [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    api<{ results: Message[]; count: number }>(`topics/${topic.id}/messages/?offset=${offset}`).then(d => { if (active) { setRows(d.results); setCount(d.count); } }).catch(e => { if (active) setError(e.message); }).finally(() => { if (active) setBusy(false); });
    return () => { active = false; };
  }, [offset, topic.id]);
  function paginate(next: number) { setBusy(true); setRows([]); setError(""); setOffset(next); }
  return <Modal visible animationType="slide" onRequestClose={onClose}>
    <View style={{ flex: 1, backgroundColor: C.soft }}>
      <View style={{ padding: 16, alignItems: "flex-start" }}>
        <Button secondary title="Close sources" onPress={onClose} />
      </View>
      <ScrollView contentContainerStyle={{ padding: 16, gap: 18, width: "100%", maxWidth: 900, alignSelf: "center" }}>
        <Text style={s.title}>{topic.name}</Text>
        <Text style={s.label}>SUMMARY EVIDENCE</Text>
        {!topic.summary?.results.length && <Text style={s.muted}>No summary sources are available yet.</Text>}
        {topic.summary?.results.map((m, i) => <Source key={m.id + ":" + i} message={m} />)}
        <Text style={s.h2}>All topic messages</Text><ErrorNote text={error} />
        <View style={[s.between, { flexWrap: "wrap" }]}><Button secondary title="Previous" disabled={!offset || busy} onPress={() => paginate(Math.max(0, offset - 30))} /><Text style={s.muted}>{count ? offset + 1 : 0}–{Math.min(offset + 30, count)} / {count}</Text><Button secondary title="Next" disabled={offset + 30 >= count || busy} onPress={() => paginate(offset + 30)} /></View>
        {busy && <Text style={s.muted}>Loading original messages…</Text>}
        {rows.map(m => <Source key={m.id} message={m} />)}
      </ScrollView>
    </View>
  </Modal>;
}
function Heading({ mode }: { mode: "discover" | "explore" | "ask" }) {
  const { width } = useWindowDimensions();
  return <View style={[s.between, { flexWrap: "wrap", marginBottom: 14, gap: 24 }]}>
    <View style={{ flex: 1, minWidth: Math.min(300, width - 40), gap: 12 }}>
      <Text style={s.label}>{mode === "discover" ? "THE BIGGER PICTURE" : mode === "explore" ? "FOLLOW THE CONVERSATION" : "FROM YOUR CONVERSATIONS"}</Text>
      <Text style={[s.title, { fontSize: width >= 1000 ? 36 : 28, lineHeight: width >= 1000 ? 44 : 36 }]}>{mode === "discover" ? "Less scrolling. More clarity." : mode === "explore" ? "Find the context you need." : "What are you looking for?"}</Text>
      <Text style={s.muted}>{mode === "discover" ? "Rediscover the useful things hiding in your chats." : mode === "explore" ? "Search messages, revisit details, and pick up where you left off." : "Look up a topic and trace it back to the original messages."}</Text>
    </View>
    <Button title="Import chat" onPress={() => router.push("/import")} />
  </View>;
}
export function Discover({ data, refresh, onChat, onImport }: { data: Workspace; refresh: () => void; onChat: (id: string) => void; onImport: () => void }) {
  const { width } = useWindowDimensions();
  return <Page onRefresh={refresh}>
    <Heading mode="discover" /><Topics />
    <View style={[s.row, { alignItems: "stretch", marginVertical: 14 }]}>{[{ n: data.chat_count, t: "Imported chats", icon: "layers-outline" }, { n: data.message_count, t: "Messages in your library", icon: "chatbubbles-outline" }, { n: data.people_count, t: "Unique sender names", icon: "people-outline" }].map(x => <View key={x.t} style={[s.card, { flex: 1, minWidth: 0, padding: width < 600 ? 12 : 20, flexDirection: "row", alignItems: "center" }]}>
      {width >= 1100 && <View style={{ backgroundColor: C.soft, borderRadius: 10, padding: 12 }}><Ionicons name={x.icon as "layers-outline"} size={20} color={C.teal} /></View>}
      <View style={{ flex: 1, gap: 4 }}><Text style={[s.h2, { fontSize: 28, lineHeight: 34 }]}>{x.n.toLocaleString()}</Text><Text style={[s.muted, { fontSize: 11, lineHeight: 18 }]}>{x.t}</Text></View>
    </View>)}</View>
    <View style={{ flexDirection: width >= 1100 ? "row" : "column", gap: 28 }}>
      <View style={{ flex: 1, minWidth: 0, gap: 18 }}>
        <View style={s.between}><Text style={s.h2}>Your conversations</Text><Button secondary title="Explore all" onPress={() => router.push("/explore")} /></View>
        {!data.chats.length && <View style={s.card}><Text style={s.h2}>Your next discovery starts here.</Text><Text style={s.muted}>Import a WhatsApp text export to see your conversations.</Text><Button secondary title="Import your first chat" onPress={onImport} /></View>}
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 16 }}>{data.chats.map((c, i) => <Pressable key={c.id} accessibilityRole="button" accessibilityLabel={`Open ${c.name}`} style={({ pressed }) => [s.card, { width: width >= 700 ? "47%" : "100%", padding: 20, gap: 16 }, pressed && { backgroundColor: C.soft }]} onPress={() => onChat(c.id)}>
          <View style={s.between}><View style={{ width: 42, height: 42, borderRadius: 12, alignItems: "center", justifyContent: "center", backgroundColor: ["#E6EDDF", "#EEE8DE", "#E5EBF1"][i % 3] }}><Text style={[s.body, { fontSize: 13, fontWeight: "700" }]}>{c.name.slice(0, 2).toUpperCase()}</Text></View><Ionicons name="arrow-up-right-box-outline" size={18} color={C.muted} /></View>
          <Text style={[s.h2, { fontSize: 15, lineHeight: 22 }]}>{c.name}</Text><Text style={[s.muted, { fontSize: 12 }]}>{c.message_count} messages · Text import</Text>
          <View style={{ borderTopWidth: 1, borderColor: C.line, paddingTop: 12, gap: 4 }}><Text style={[s.muted, { fontSize: 11 }]}>Latest message</Text><Text style={[s.muted, { fontSize: 11 }]}>{c.latest ? new Date(c.latest).toLocaleString() : "No messages"}</Text></View>
        </Pressable>)}</View>
        <Text style={s.h2}>Recently said</Text>{data.recent.map(m => <Source key={m.id} message={m} />)}{!data.recent.length && <Text style={s.muted}>Your imported messages will appear here.</Text>}
      </View>
      <View style={{ width: width >= 1100 ? 270 : "100%", gap: 24 }}>
        <View style={{ backgroundColor: "#133F35", borderRadius: 15, padding: 26, gap: 20 }}>
          <Ionicons name="chatbubble-outline" size={26} color="#D4E1D8" /><Text style={[s.label, { color: "#C3DC9D", fontSize: 10 }]}>A SHORTCUT TO CONTEXT</Text>
          <Text style={[s.title, { fontSize: 25, lineHeight: 35, color: "#F7FCF8" }]}>It’s in your chats.{"\n"}Let’s find it.</Text><Text style={[s.muted, { color: "#D4E1D8" }]}>Find that launch update, meeting detail, or message you meant to revisit.</Text><Button secondary title="Ask Relay" onPress={() => router.push("/ask")} /><Text style={[s.muted, { color: "#C1D5C9", fontSize: 11 }]}>Semantic search · Local AI</Text>
        </View>
        <View style={{ gap: 18, padding: 4 }}><Text style={[s.h2, { fontSize: 15 }]}>A clearer way to catch up</Text>{["Import a conversation", "Explore the original messages", "Search for what matters"].map((step, i) => <Text key={step} style={s.muted}>0{i + 1}    {step}</Text>)}</View>
      </View>
    </View>
  </Page>;
}
export function Scope({ chats, value, onChange, label = "Search in", emptyLabel = "All chats" }: { chats: Chat[]; value: string; onChange: (s: string) => void; label?: string; emptyLabel?: string }) {
  return <View style={{ gap: 8 }}><Text style={s.muted}>{label}</Text><ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 8 }}>{[{ id: "", name: emptyLabel }, ...chats].map(c => <Pressable accessibilityRole="radio" accessibilityState={{ checked: value === c.id }} key={c.id} style={[s.chip, value === c.id && s.selected]} onPress={() => onChange(c.id)}><Text style={s.body}>{c.name}</Text></Pressable>)}</ScrollView></View>;
}
export function SearchScreen({ mode, data, initialScope = "", initialTopic = "", refresh }: { mode: "explore" | "ask"; data: Workspace; initialScope?: string; initialTopic?: string; refresh: () => void }) {
  const [query, setQuery] = useState(""), [scope, setScope] = useState(initialScope), [result, setResult] = useState<Answer | null>(null), [busy, setBusy] = useState(false), [error, setError] = useState(""), [status, setStatus] = useState(""), [offset, setOffset] = useState(0), [deleteOpen, setDeleteOpen] = useState(false);
  const generation = useRef(0);
  useEffect(() => () => { generation.current++; }, []);
  async function search(next = 0) {
    const id = ++generation.current;
    setBusy(true); setError(""); setResult(null); setStatus("");
    try {
      for (let i = 0; i < 20; i++) {
        const d = await api<Answer>(mode === "ask" ? "ask/" : "search/", "POST", { query, topic_id: mode === "ask" ? initialTopic || undefined : undefined, chat_id: scope || undefined, ...(mode === "explore" ? { mode: "explore", offset: next } : {}) });
        if (id !== generation.current) return;
        if (d.status === "indexing") { setStatus(`Preparing semantic index · ${d.remaining} remaining`); continue; }
        setResult(d); setOffset(next); setStatus(""); return;
      }
      setStatus("Progress saved. Ask again to continue.");
    } catch (e) { if (id === generation.current) setError((e as Error).message); }
    finally { if (id === generation.current) setBusy(false); }
  }
  async function remove() {
    setBusy(true);
    try { await api(`chats/${scope}/`, "DELETE"); setDeleteOpen(false); setScope(""); setResult(null); refresh(); }
    catch (e) { setError((e as Error).message); } finally { setBusy(false); }
  }
  return <Page messages={result?.results || (mode === "explore" && !scope ? data.recent : [])}>
    <Heading mode={mode} />
    {mode === "explore" && <Topics explore />}
    <View style={{ width: "100%", maxWidth: mode === "ask" ? 800 : 1100, alignSelf: "center", gap: 20, marginTop: mode === "ask" ? 24 : 0 }}>
      {mode === "ask" && <View style={{ alignItems: "center", gap: 16 }}>
        <View style={{ backgroundColor: C.soft, padding: 19, borderRadius: 20 }}><Ionicons name="chatbubble-outline" size={30} color={C.teal} /></View>
        <Text style={[s.muted, { color: C.teal, backgroundColor: C.soft, borderRadius: 20, paddingHorizontal: 12, paddingVertical: 6, fontSize: 12 }]}>Multilingual semantic search</Text>
        <Text style={[s.h2, { fontSize: 27, lineHeight: 36, textAlign: "center" }]}>Your chats hold the details.</Text>
        <Text style={[s.muted, { textAlign: "center" }]}>Ask in Hindi, Hinglish, or English. Find messages by meaning.{"\n"}Answers are in English. Original sources stay unchanged.</Text>
      </View>}
      <Field label={mode === "ask" ? "Ask about your chats" : "Search messages or sender"} value={query} onChangeText={setQuery} placeholder={mode === "ask" ? "What was said about the launch?" : "Try a name, phrase, or detail…"} multiline maxLength={300} />
      {initialTopic && mode === "ask" ? <Text style={s.muted}>Scoped to the selected project/workstream and its children. <Text onPress={() => router.replace("/ask")} style={{ color: C.teal }}>Ask across all chats</Text></Text> : <Scope chats={data.chats} value={scope} onChange={v => { generation.current++; setBusy(false); setScope(v); setResult(null); setStatus(""); }} emptyLabel="All imported chats" />}
      <View style={{ alignSelf: "flex-end" }}><Button title={mode === "ask" ? "Ask Relay" : "Search"} busy={busy} disabled={mode === "ask" && !query.trim()} onPress={() => void search()} /></View>
      {mode === "ask" && <View style={[s.row, { justifyContent: "center" }]}>{["launch", "meeting", "payment"].map(prompt => <Pressable key={prompt} accessibilityRole="button" onPress={() => setQuery(prompt)} style={s.chip}><Text style={s.muted}>Find {prompt} messages</Text></Pressable>)}</View>}
    </View>
    <ErrorNote text={error} />{!!status && <Text accessibilityLiveRegion="polite" style={s.muted}>{status}</Text>}{busy && <Text style={s.muted}>{mode === "ask" ? "Reading relevant messages…" : "Searching…"}</Text>}
    {result && mode === "ask" && <View style={[s.card, { borderColor: C.teal }]}><Text style={s.label}>{result.answer_mode === "source_excerpt" ? "ORIGINAL SOURCE REFERENCES" : "RELAY ANSWER"}</Text><Text selectable style={s.body}>{result.answer}</Text><Text style={s.muted}>{result.grounded ? "Original sources are listed below." : "Not enough evidence to answer."}</Text></View>}
    {mode === "explore" && <>{scope && <Button secondary title="Delete selected chat" disabled={busy} onPress={() => setDeleteOpen(true)} />}</>}
    {result && mode === "explore" && <View style={[s.between, { flexWrap: "wrap" }]}><Button secondary title="Previous" disabled={!offset || busy} onPress={() => void search(Math.max(0, offset - 30))} /><Text style={s.muted}>{result.count} matches</Text><Button secondary title="Next" disabled={!result.has_more || busy} onPress={() => void search(offset + 30)} /></View>}
    {mode === "explore" && <Text style={s.h2}>{result ? "Matching messages" : scope ? "Press Search to load this chat" : "Recent messages"}</Text>}
    <Modal transparent visible={deleteOpen} onRequestClose={() => setDeleteOpen(false)} animationType="fade"><View style={{ flex: 1, backgroundColor: "#0008", justifyContent: "center", padding: 24 }}><View style={[s.card, { width: "100%", maxWidth: 480, alignSelf: "center" }]}><Text style={s.h2}>Delete this conversation?</Text><Text style={s.body}>Its imported messages and AI index will be permanently removed from Relay.</Text><Button title="Delete conversation" busy={busy} onPress={() => void remove()} /><Button secondary title="Keep conversation" disabled={busy} onPress={() => setDeleteOpen(false)} /><ErrorNote text={error} /></View></View></Modal>
  </Page>;
}
