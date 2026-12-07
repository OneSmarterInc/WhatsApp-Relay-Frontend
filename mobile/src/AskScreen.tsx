import React, { useEffect, useRef, useState } from "react";
import { Modal, Pressable, ScrollView, Text, View } from "react-native";
import { api } from "./api";
import { Answer, Message, Topic, Workspace } from "./types";
import { Button, C, ErrorNote, Field, Source, s } from "./ui";
import { Scope } from "./Workspace";

type Saved = { id: string; question: string; topic_id: string; chat_id: string; scope_name: string; created_at: string; response: Answer };
type History = { results: Saved[]; has_more: boolean };
export default function AskScreen({ data, initialTopic = "" }: { data: Workspace; initialTopic?: string }) {
  const [wide, setWide] = useState(false);
  const [historyOpen, setHistoryOpen] = useState(false);
  const [selected, setSelected] = useState("");
  const contentScroll = useRef<React.ComponentRef<typeof ScrollView>>(null);
  const [query, setQuery] = useState("");
  const [topic, setTopic] = useState(initialTopic);
  const [chat, setChat] = useState("");
  const [topics, setTopics] = useState<Topic[]>([]);
  const [answer, setAnswer] = useState<Answer | null>(null);
  const [savedScope, setSavedScope] = useState("");
  const [history, setHistory] = useState<Saved[]>([]);
  const [more, setMore] = useState(false);
  const [historyBusy, setHistoryBusy] = useState(true);
  const [historyError, setHistoryError] = useState("");
  const [filterError, setFilterError] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [status, setStatus] = useState("");
  const [sourceOpen, setSourceOpen] = useState(false);
  const [sources, setSources] = useState<(Message & { is_focus?: boolean })[]>([]);
  const [sourceError, setSourceError] = useState("");
  const [sourceBusy, setSourceBusy] = useState(false);
  const [remove, setRemove] = useState<Saved | null>(null);
  const alive = useRef(true);
  const generation = useRef(0);
  const sourceGeneration = useRef(0);
  const historyGeneration = useRef(0);
  async function loadHistory(offset = 0) {
    const run = ++historyGeneration.current;
    setHistoryBusy(true); setHistoryError("");
    try {
      const result = await api<History>(`ask/history/?offset=${offset}`);
      if (!alive.current || run !== historyGeneration.current) return;
      setHistory(old => offset ? [...old, ...result.results.filter(row => !old.some(item => item.id === row.id))] : result.results);
      setMore(result.has_more);
    } catch (e) { if (alive.current && run === historyGeneration.current) setHistoryError((e as Error).message); }
    finally { if (alive.current && run === historyGeneration.current) setHistoryBusy(false); }
  }
  useEffect(() => {
    alive.current = true;
    let active = true;
    const questionRun = generation, sourceRun = sourceGeneration, historyRun = historyGeneration;
    const run = ++historyRun.current;
    api<History>("ask/history/").then(result => {
      if (active && run === historyRun.current) { setHistory(result.results); setMore(result.has_more); }
    }).catch(e => { if (active && run === historyRun.current) setHistoryError(e.message); })
      .finally(() => { if (active && run === historyRun.current) setHistoryBusy(false); });
    api<{ topics: Topic[] }>("topics/").then(result => { if (active) setTopics(result.topics); }).catch(e => { if (active) setFilterError(e.message); });
    return () => { active = false; alive.current = false; questionRun.current++; sourceRun.current++; historyRun.current++; };
  }, []);
  function reset() { setSelected(""); generation.current++; setBusy(false); setAnswer(null); setSavedScope(""); setError(""); setStatus(""); }
  async function ask() {
    if (!query.trim() || busy) return;
    const run = ++generation.current;
    setBusy(true); setError(""); setStatus("Reading your imported messages…"); setAnswer(null); setSavedScope("");
    try {
      const result = await api<Answer>("ask/", "POST", { query: query.trim(), topic_id: topic || undefined, chat_id: chat || undefined });
      if (!alive.current || run !== generation.current) return;
      if (result.status === "indexing") setStatus("Your messages are still being indexed. Keep the worker running, then try your question again.");
      else { setAnswer(result); setStatus(""); void loadHistory(); }
    } catch (e) { if (alive.current && run === generation.current) { setError((e as Error).message); setStatus(""); } }
    finally { if (alive.current && run === generation.current) setBusy(false); }
  }
  async function openSource(message: Message) {
    const run = ++sourceGeneration.current;
    setSourceOpen(true); setSources([]); setSourceError(""); setSourceBusy(true);
    try {
      const result = await api<{ results: (Message & { is_focus?: boolean })[] }>(`ask/sources/${message.id}/`);
      if (alive.current && run === sourceGeneration.current) setSources(result.results);
    } catch (e) { if (alive.current && run === sourceGeneration.current) setSourceError((e as Error).message); }
    finally { if (alive.current && run === sourceGeneration.current) setSourceBusy(false); }
  }
  function closeSource() { sourceGeneration.current++; setSourceOpen(false); }
  async function deleteSaved() {
    if (!remove) return;
    setHistoryBusy(true); setHistoryError("");
    try { await api(`ask/history/${remove.id}/`, "DELETE"); if (alive.current) { setRemove(null); void loadHistory(); } }
    catch (e) { if (alive.current) { setHistoryError((e as Error).message); setRemove(null); setHistoryBusy(false); } }
  }
  const historyPanel = (
    <View style={{ flex: 1, gap: 14, padding: 18, backgroundColor: C.card }}>
      <Text style={s.h2}>Ask history</Text>
      {!wide && <Button title="Close history" secondary onPress={() => setHistoryOpen(false)} />}
      <Button title="New question" onPress={() => { reset(); setQuery(""); setHistoryOpen(false); contentScroll.current?.scrollTo({ y: 0, animated: false }); }} />
      <Button title="Refresh history" secondary busy={historyBusy} onPress={() => void loadHistory()} />
      <ScrollView style={{ flex: 1 }} contentContainerStyle={{ gap: 12, paddingBottom: 16 }} keyboardShouldPersistTaps="handled">
      <Text style={s.muted}>Private to your account. Signing out keeps this history and your imported chats.</Text>
      <ErrorNote text={historyError} />
      {!history.length && !historyBusy && <Text style={s.muted}>Your answered questions will appear here.</Text>}
      {history.map(item => <View key={item.id} style={[s.card, { padding: 12 }, selected === item.id && { borderColor: C.teal, backgroundColor: C.soft }]}>
        <Text style={s.muted}>{item.scope_name} · {new Date(item.created_at).toLocaleString()}</Text>
        <Pressable accessibilityRole="button" accessibilityState={{ selected: selected === item.id }} accessibilityLabel={`Open question: ${item.question}`} style={({ pressed }) => ({ minHeight: 44, justifyContent: "center", opacity: pressed ? 0.6 : 1 })} onPress={() => { reset(); setSelected(item.id); setQuery(item.question); setTopic(item.topic_id); setChat(item.chat_id); setAnswer(item.response); setSavedScope(item.scope_name); setHistoryOpen(false); contentScroll.current?.scrollTo({ y: 0, animated: false }); }}><Text style={s.body} numberOfLines={3}>{item.question}</Text>{selected === item.id && <Text style={s.label}>CURRENT QUESTION</Text>}</Pressable>
        <Button title="Delete saved answer" secondary disabled={historyBusy} onPress={() => { setHistoryOpen(false); setRemove(item); }} />
      </View>)}
      {more && <Button title="Load older questions" secondary busy={historyBusy} onPress={() => void loadHistory(history.length)} />}
    </ScrollView></View>
  );
  return <View style={{ flex: 1, minHeight: 0, backgroundColor: C.bg }} onLayout={event => setWide(event.nativeEvent.layout.width >= 1000)}>
    {!wide && <View style={{ padding: 12, borderBottomWidth: 1, borderColor: C.line }}><Button title="Open Ask history" secondary onPress={() => setHistoryOpen(true)} /></View>}
    <View style={{ flex: 1, minHeight: 0, flexDirection: "row" }}>
    <ScrollView ref={contentScroll} style={{ flex: 1, minWidth: 0 }} contentContainerStyle={[s.content, { padding: wide ? 28 : 20 }]} keyboardShouldPersistTaps="handled">
    <Text style={s.label}>ASK YOUR CONVERSATIONS</Text>
    <Text style={s.title}>Answers with the original context.</Text>
    <Text style={s.muted}>Choose a project, ask a question, and check the messages behind the answer.</Text>
    <View style={s.card}>
      <Scope label="Project or workstream (includes its children)" emptyLabel="All projects" chats={topics} value={topic} onChange={value => { reset(); setTopic(value); }} />
      <ErrorNote text={filterError} />
      {!!topic && !topics.some(item => item.id === topic) && <Text style={s.muted}>This saved project may no longer be available. Select an available scope before asking again.</Text>}
      <Scope label="Limit to chat" emptyLabel="All imported chats" chats={data.chats} value={chat} onChange={value => { reset(); setChat(value); }} />
      <Field label="Your question" value={query} onChangeText={value => { reset(); setQuery(value); }} multiline maxLength={300} placeholder="What was decided about the project launch?" />
      <View style={s.row}><Button title="Ask Relay" onPress={() => void ask()} busy={busy} disabled={!query.trim() || (!!topic && !topics.some(item => item.id === topic)) || (!!chat && !data.chats.some(item => item.id === chat))} /><Button title="New question" secondary onPress={() => { reset(); setQuery(""); }} /></View>
      {!!status && <Text accessibilityLiveRegion="polite" style={s.muted}>{status}</Text>}
      <ErrorNote text={error} />
    </View>
    {answer && <View style={s.card}>
      <Text style={s.h2}>{answer.grounded ? "From your imported messages" : answer.answer_mode === "no_relevant_messages" ? "No relevant messages found" : "Not enough evidence"}</Text>
      {!!savedScope && <Text style={s.muted}>Saved answer · {savedScope}. Ask again to check newer messages.</Text>}
      <Text selectable style={s.body}>{(answer.answer || "No supported answer was found in the selected messages.").split(/(\[\d+\])/g).map((part, i) => {
        const citation = /^\[(\d+)\]$/.exec(part);
        const source = citation ? answer.results.find((row, index) => (row.citation || index + 1) === Number(citation[1])) : undefined;
        return source ? <Text key={i} accessibilityRole="link" accessibilityLabel={`Open source ${citation![1]}`} onPress={() => void openSource(source)} style={{ color: C.teal, textDecorationLine: "underline" }}>{part}</Text> : part;
      })}</Text>
      {answer.results.map((message, index) => <Button key={`${message.id}-${index}`} secondary title={`[${message.citation || index + 1}] ${message.chat__name || "Chat"} · ${message.sender} · ${new Date(message.timestamp).toLocaleString()}`} onPress={() => void openSource(message)} />)}
      {!answer.grounded && <Text style={s.muted}>Try another scope, add the relevant chat, or ask a more specific question. Relay will not guess missing details.</Text>}
    </View>}
    </ScrollView>
    {wide && <View style={{ width: 300, borderLeftWidth: 1, borderColor: C.line }}>{historyPanel}</View>}
    </View>
    <Modal visible={!wide && historyOpen} animationType="slide" onRequestClose={() => setHistoryOpen(false)}>
      {historyPanel}
    </Modal>
    <Modal visible={sourceOpen} animationType="slide" onRequestClose={closeSource}>
      <ScrollView contentContainerStyle={s.content}>
        <Text style={s.title}>Original message & context</Text><Button title="Close sources" secondary onPress={closeSource} />
        {sourceBusy && <Text style={s.muted}>Loading original messages…</Text>}<ErrorNote text={sourceError} />
        {sources.map(message => <View key={message.id} style={message.is_focus ? s.card : undefined}>{message.is_focus && <Text style={s.label}>CITED MESSAGE</Text>}<Source message={message} /></View>)}
      </ScrollView>
    </Modal>
    <Modal visible={!!remove} transparent animationType="fade" onRequestClose={() => { if (!historyBusy) setRemove(null); }}>
      <View style={{ flex: 1, justifyContent: "center", padding: 24, backgroundColor: "#00000066" }}><View style={s.card}>
        <Text style={s.h2}>Delete this saved answer?</Text><Text style={s.body}>Your original imported messages will remain.</Text>
        <Button title="Delete saved answer" busy={historyBusy} onPress={() => void deleteSaved()} /><Button title="Cancel" secondary disabled={historyBusy} onPress={() => setRemove(null)} />
      </View></View>
    </Modal>
  </View>;
}
