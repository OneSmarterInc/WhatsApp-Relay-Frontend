import React, { useEffect, useState } from "react";
import { FlatList, Pressable, Text, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { api } from "../api";
import { Button, C, ErrorNote, s } from "../ui";
import { TopicStructure } from "../TopicStructure";
import { TopicCorrections } from "../TopicCorrections";
import { Message } from "../types";

type ThreadPage = {
  topic: { id: string; name: string; kind: string; chat_count: number; direct_message_count: number; children: { id: string; name: string; kind: string; message_count: number }[]; ancestors: { id: string; name: string; kind: string }[] };
  count: number; results: (Message & { direct_member?: boolean })[]; has_more: boolean;
};
type ContextMessage = Message & { is_focus: boolean; in_topic: boolean };
type Context = { chat_name: string; results: ContextMessage[]; has_earlier: boolean; has_later: boolean };

function OriginalContext({ topic, message }: { topic: string; message: Message }) {
  const [data, setData] = useState<Context | null>(null);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    let active = true;
    api<Context>(`topics/${encodeURIComponent(topic)}/messages/${message.id}/context/`)
      .then(result => { if (active) setData(result); })
      .catch(e => { if (active) setError((e as Error).message); });
    return () => { active = false; };
  }, [topic, message.id, retry]);
  return <View style={{ gap: 14, borderTopWidth: 1, borderColor: C.line, paddingTop: 18 }}>
    <Text style={s.label}>ORIGINAL CHAT CONTEXT</Text>
    <Text style={s.muted}>Up to 3 messages before and after this message. Nearby messages may discuss other topics.</Text>
    <ErrorNote text={error} />
    {error ? <Button secondary title="Retry context" onPress={() => { setError(""); setData(null); setRetry(x => x + 1); }} /> : !data && <Text accessibilityLiveRegion="polite" style={s.muted}>Loading original context…</Text>}
    {data?.has_earlier && <Text style={s.muted}>Earlier messages exist in this chat.</Text>}
    {data?.results.map(m => <View key={m.id} style={{ padding: 16, gap: 8, borderRadius: 12, backgroundColor: m.is_focus ? C.soft : C.bg, borderLeftWidth: 3, borderLeftColor: m.is_focus ? C.teal : C.line }}>
      <Text style={s.label}>{m.is_focus ? "SELECTED MESSAGE" : m.in_topic ? "IN THIS PROJECT THREAD" : "SURROUNDING MESSAGE"}</Text>
      <Text style={[s.body, { fontWeight: "600" }]}>{m.sender || "System"}</Text>
      <Text style={s.muted}>{data.chat_name} · {new Date(m.timestamp).toLocaleString()}</Text>
      <Text selectable style={s.body}>{m.text}</Text>
    </View>)}
    {data?.has_later && <Text style={s.muted}>Later messages exist in this chat.</Text>}
  </View>;
}

function Timeline({ topic }: { topic: string }) {
  const [organizing, setOrganizing] = useState(false);
  const [managing, setManaging] = useState(false);
  const [selected, setSelected] = useState<string[]>([]);
  const [page, setPage] = useState<ThreadPage | null>(null);
  const [messages, setMessages] = useState<(Message & { direct_member?: boolean })[]>([]);
  const [offset, setOffset] = useState(0);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState("");
  const [retry, setRetry] = useState(0);
  const [expanded, setExpanded] = useState<string | null>(null);
  useEffect(() => {
    let active = true;
    api<ThreadPage>(`topics/${encodeURIComponent(topic)}/messages/?offset=${offset}`)
      .then(result => {
        if (!active) return;
        setPage(result);
        setMessages(previous => offset === 0 ? result.results : [...previous, ...result.results.filter(m => !previous.some(p => p.id === m.id))]);
      })
      .catch(e => { if (active) setError((e as Error).message); })
      .finally(() => { if (active) setBusy(false); });
    return () => { active = false; };
  }, [topic, offset, retry]);
  function refresh() { setOrganizing(false); setManaging(false); setSelected([]); setError(""); setMessages([]); setPage(null); setExpanded(null); setBusy(true); setOffset(0); setRetry(x => x + 1); }
  return <FlatList
    style={s.page}
    contentContainerStyle={{ padding: 24, gap: 16, width: "100%", maxWidth: 1050, alignSelf: "center", paddingBottom: 48 }}
    data={messages}
    keyExtractor={m => m.id}
    ListHeaderComponent={<View style={{ gap: 18, marginBottom: 10 }}>
      <View style={[s.between, { flexWrap: "wrap", gap: 12 }]}>
        <Button secondary title="Back to topics" onPress={() => router.canGoBack() ? router.back() : router.replace("/explore")} />
        <Button secondary title="Refresh timeline" disabled={busy} onPress={refresh} />
      </View>
      {!!page?.topic.ancestors.length && <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>{page.topic.ancestors.map(a => <Button key={a.id} secondary title={a.name} onPress={() => router.push({ pathname: "/thread", params: { topic: a.id } })} />)}</View>}
      <Text style={s.label}>PROJECT THREAD · ORIGINAL MESSAGES</Text>
      <Text accessibilityRole="header" style={s.title}>{page?.topic.name || "Project thread"}</Text>
      <Text style={s.muted}>{page ? `${page.count} messages · ${page.topic.direct_message_count} direct · ${page.topic.chat_count} original chats` : error ? "Thread unavailable. Retry below or return to topics." : "Loading project details…"}</Text>
      <Text style={s.body}>One timeline across your chats. Open any message’s context to see the original conversation.</Text>
      <Button title="Ask about this project / workstream" onPress={() => router.push({ pathname: "/ask", params: { topic } })} /><Button secondary title="Action items, decisions & relationships" onPress={() => router.push({ pathname: "/tools", params: { topic } })} />
      {page && <Text style={s.label}>{page.topic.kind === "work" ? "WORKSTREAM" : page.topic.kind.toUpperCase()}</Text>}
      {!!page?.topic.children.length && <View style={s.card}><Text style={s.h2}>Inside this {page.topic.kind === "work" ? "workstream" : "project"}</Text>{page.topic.children.map(child => <Button key={child.id} secondary title={`${child.kind === "work" ? "Workstream" : "Task"}: ${child.name} · ${child.message_count} messages`} onPress={() => router.push({ pathname: "/thread", params: { topic: child.id } })} />)}</View>}
      {page && !organizing && <Button secondary title="Organize workstreams and tasks" onPress={() => { setManaging(false); setSelected([]); setOrganizing(true); }} />}
      {page && organizing && <TopicStructure topic={topic} kind={page.topic.kind} onClose={() => setOrganizing(false)} onSaved={target => { if (target === topic) refresh(); else router.replace({ pathname: "/thread", params: { topic: target } }); }} />}
      {page && !managing && !organizing && <Button secondary title="Rename, merge, split or move messages" onPress={() => setManaging(true)} />}
      {page && managing && <TopicCorrections topic={topic} name={page.topic.name} kind={page.topic.kind} count={page.topic.direct_message_count} selected={selected} onClose={() => { setManaging(false); setSelected([]); }} onSaved={target => { if (target === topic) refresh(); else router.replace({ pathname: "/thread", params: { topic: target } }); }} />}
      <Text style={s.muted}>Oldest first · Dates and times shown in your device’s timezone.</Text>
    </View>}
    renderItem={({ item: m, index }) => {
      const day = new Date(m.timestamp).toLocaleDateString(undefined, { year: "numeric", month: "long", day: "numeric" });
      const previousDay = index ? new Date(messages[index-1].timestamp).toLocaleDateString(undefined, { year: "numeric", month: "long", day: "numeric" }) : "";
      return <View style={{ gap: 12 }}>
        {day !== previousDay && <Text accessibilityRole="header" style={[s.label, { marginTop: 10 }]}>{day}</Text>}
        <View style={[s.card, { gap: 14, borderLeftWidth: 3, borderLeftColor: C.teal }]}>
          {managing && m.direct_member !== false && <Pressable accessibilityRole="checkbox" accessibilityState={{ checked: selected.includes(m.id) }} onPress={() => setSelected(current => current.includes(m.id) ? current.filter(id => id !== m.id) : current.length < 500 ? [...current, m.id] : current)} style={{ minHeight: 48, padding: 12, backgroundColor: selected.includes(m.id) ? C.soft : C.bg, borderRadius: 10 }}><Text style={s.body}>{selected.includes(m.id) ? "Selected for correction" : "Select message"}</Text></Pressable>}
          {managing && m.direct_member === false && <Text style={s.muted}>Inherited from a workstream or task. Open that child thread to move this message.</Text>}
          <Text style={s.label}>{m.chat__name || "Original chat"}</Text>
          <View style={[s.between, { flexWrap: "wrap", gap: 8 }]}>
            <Text style={[s.body, { fontWeight: "700", flexShrink: 1 }]}>{m.sender || "System"}</Text>
            <Text style={s.muted}>{new Date(m.timestamp).toLocaleString()}</Text>
          </View>
          <Text selectable style={s.body}>{m.text}</Text>
          <Button secondary expanded={expanded === m.id} title={expanded === m.id ? "Hide original context" : "View original context"} onPress={() => setExpanded(expanded === m.id ? null : m.id)} />
          {expanded === m.id && <OriginalContext topic={topic} message={m} />}
        </View>
      </View>;
    }}
    ListFooterComponent={<View style={{ gap: 14, paddingTop: 12 }}>
      <ErrorNote text={error} />
      {busy && <Text accessibilityLiveRegion="polite" style={s.muted}>Loading messages…</Text>}
      {error && <Button secondary title="Retry loading messages" onPress={() => { setError(""); setBusy(true); setRetry(x => x + 1); }} />}
      {!busy && !error && page?.has_more && <Button title="Load next 30 messages" onPress={() => { setBusy(true); setOffset(offset + 30); }} />}
      {!busy && !error && page && <Text style={s.muted}>{messages.length ? `${messages.length} of ${page.count} messages loaded${page.has_more ? "" : " · End of thread"}` : "No messages remain in this thread. Refresh topics in Discover."}</Text>}
    </View>}
  />;
}

export default function ProjectThread() {
  const { topic } = useLocalSearchParams<{ topic?: string }>();
  if (!topic || !/^d-[a-f0-9]{24}$/.test(topic)) return <View style={{ padding: 24, gap: 18 }}><Text style={s.h2}>Choose a project to open its thread.</Text><Button title="Explore topics" onPress={() => router.replace("/explore")} /></View>;
  return <Timeline key={topic} topic={topic} />;
}
