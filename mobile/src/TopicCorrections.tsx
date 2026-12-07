import React, { useEffect, useState } from "react";
import { Pressable, Text, View } from "react-native";
import { api } from "./api";
import { Button, C, ErrorNote, Field, s } from "./ui";

type Choice = { id: string; name: string; message_count: number; kind: string };
type Action = "rename" | "merge" | "split" | "move";
export function TopicCorrections({ topic, name, kind, count, selected, onSaved, onClose }: {
  topic: string; name: string; kind: string; count: number; selected: string[];
  onSaved: (target: string) => void; onClose: () => void;
}) {
  const [action, setAction] = useState<Action>("rename");
  const [title, setTitle] = useState(name);
  const [target, setTarget] = useState("");
  const [choices, setChoices] = useState<Choice[]>([]);
  const [filter, setFilter] = useState("");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [review, setReview] = useState(false);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    let active = true;
    api<{ topics: Choice[] }>("topics/").then(d => { if (active) setChoices(d.topics.filter(t => t.id !== topic)); })
      .catch(e => { if (active) setError((e as Error).message); })
      .finally(() => { if (active) setLoading(false); });
    return () => { active = false; };
  }, [topic, retry]);
  const naming = action === "rename" || action === "split";
  const selecting = action === "split" || action === "move";
  const destination = choices.find(t => t.id === target);
  const valid = (naming ? title.trim().length >= 2 && title.trim().length <= 80 : !!destination) && (!selecting || (selected.length > 0 && selected.length <= 500 && (action !== "split" || selected.length < count)));
  async function save() {
    setBusy(true); setError("");
    try {
      const body = { action, ...(naming ? { name: title.trim() } : { target }), ...(selecting ? { message_ids: selected } : {}) };
      const result = await api<{ topic_id: string }>(`topics/${topic}/corrections/`, "POST", body);
      onSaved(result.topic_id);
    } catch (e) { setError((e as Error).message); setBusy(false); setReview(false); }
  }
  return <View style={[s.card, { gap: 16, borderColor: C.teal }]}>
    <Text accessibilityRole="header" style={s.h2}>Correct this topic</Text>
    <Text style={s.muted}>Your corrections take priority over AI grouping. Original messages remain unchanged.</Text>
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>{(["rename", "merge", "split", "move"] as Action[]).map(value =>
      <Button key={value} secondary={action !== value} disabled={busy} title={value[0].toUpperCase()+value.slice(1)} onPress={() => { setAction(value); setTitle(value === "rename" ? name : ""); setReview(false); setError(""); }} />)}</View>
    <ErrorNote text={error} />
    {naming ? <Field label={action === "split" ? "New topic name" : "Topic name"} value={title} maxLength={80} editable={!busy && !review} onChangeText={value => { setTitle(value); setReview(false); }} /> : <View style={{ gap: 10 }}>
      <Text style={s.body}>Destination topic</Text>
      {loading && <Text style={s.muted}>Loading your topics…</Text>}
      {!loading && !choices.length && <Text style={s.muted}>No other topics available. Split selected messages into a new topic instead.</Text>}
      {error && <Button secondary title="Reload destinations" disabled={busy} onPress={() => { setLoading(true); setError(""); setRetry(x => x+1); }} />}
      <Field label="Find a destination" value={filter} editable={!busy && !review} onChangeText={setFilter} />
      {choices.filter(t => (action !== "merge" || t.kind === kind) && t.name.toLowerCase().includes(filter.toLowerCase())).slice(0, 20).map(t => <Pressable key={t.id} accessibilityRole="radio" accessibilityState={{ checked: target === t.id, disabled: busy || review }} disabled={busy || review} onPress={() => setTarget(t.id)} style={{ padding: 14, minHeight: 48, borderWidth: 1, borderColor: target === t.id ? C.teal : C.line, backgroundColor: target === t.id ? C.soft : C.card, borderRadius: 10 }}>
        <Text style={s.body}>{target === t.id ? "Selected · " : ""}{t.name}</Text><Text style={s.muted}>{t.message_count} messages</Text>
      </Pressable>)}
    </View>}
    {selecting && <Text style={s.body}>{selected.length} selected. Select messages in the timeline below, then return here. Selection stays as you load more messages (maximum 500).{action === "split" ? " Leave at least one message in the original topic." : ""}</Text>}
    {review && <Text accessibilityLiveRegion="polite" style={s.body}>{action === "rename" ? `Rename “${name}” to “${title.trim()}”?` : action === "merge" ? `Merge all ${count} messages from “${name}” into “${destination?.name}”? Child workstreams/tasks and future assignments to the old topic will also go there.` : `${action === "split" ? "Split" : "Move"} ${selected.length} selected messages from “${name}” into “${naming ? title.trim() : destination?.name}”? Other unrelated topic memberships are preserved. Memberships inside the source item are transferred.`}</Text>}
    <Button title={review ? "Confirm correction" : "Review correction"} disabled={!valid || loading} busy={busy} onPress={() => review ? void save() : setReview(true)} />
    {review && <Button secondary title="Back to editing" disabled={busy} onPress={() => setReview(false)} />}
    <Button secondary title="Cancel correction" disabled={busy} onPress={onClose} />
  </View>;
}
