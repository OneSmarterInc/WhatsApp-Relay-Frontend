import React, { useEffect, useState } from "react";
import { Text, View } from "react-native";
import { api } from "./api";
import { Button, Field, ErrorNote, s } from "./ui";
type Kind = "project" | "work" | "task" | "topic";
type Item = { id: string; name: string; kind: Kind; parent?: string | null };
export function TopicStructure({ topic, kind, onSaved, onClose }: { topic: string; kind: string; onSaved: (id: string) => void; onClose: () => void }) {
  const [mode, setMode] = useState<"create" | "place">(kind === "project" || kind === "work" ? "create" : "place");
  const [type, setType] = useState<Kind>(kind === "project" ? "work" : kind === "work" ? "task" : kind as Kind);
  const [name, setName] = useState("");
  const [parent, setParent] = useState<string | null>(null);
  const [items, setItems] = useState<Item[]>([]);
  const [filter, setFilter] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    let active = true;
    api<{ topics: Item[] }>("topics/").then(d => { if (active) { setItems(d.topics); setParent(d.topics.find(t => t.id === topic)?.parent || null); } }).catch(e => { if (active) setError((e as Error).message); });
    return () => { active = false; };
  }, [topic, retry]);
  const expected = type === "work" ? "project" : type === "task" ? "work" : null;
  const destinations = items.filter(item => item.id !== topic && item.kind === expected && item.name.toLowerCase().includes(filter.toLowerCase()));
  const valid = mode === "create" ? name.trim().length >= 2 : !expected || items.some(item => item.id === parent && item.kind === expected);
  async function save() {
    setBusy(true); setError("");
    try {
      const body = mode === "create" ? { action: mode, kind: type, name: name.trim() } : { action: mode, kind: type, parent: expected ? parent : null };
      const result = await api<{ topic_id: string }>(`topics/${topic}/structure/`, "POST", body);
      onSaved(result.topic_id);
    } catch (e) { setError((e as Error).message); setBusy(false); }
  }
  return <View style={s.card}>
    <Text style={s.h2}>Organize project structure</Text>
    <Text style={s.muted}>Project → workstream → task. Saved placements take priority over AI suggestions.</Text>
    <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>
      {(kind === "project" || kind === "work") && <Button secondary={mode !== "create"} disabled={busy} title={kind === "project" ? "Add workstream" : "Add task"} onPress={() => { setMode("create"); setType(kind === "project" ? "work" : "task"); }} />}
      <Button secondary={mode !== "place"} disabled={busy} title="Change type / parent" onPress={() => { setMode("place"); setType(kind as Kind); }} />
    </View>
    <ErrorNote text={error} />
    {error && <Button secondary title="Reload parent choices" disabled={busy} onPress={() => { setError(""); setRetry(x => x+1); }} />}
    {mode === "create" ? <Field label={type === "work" ? "Workstream name" : "Task name"} value={name} maxLength={80} editable={!busy} onChangeText={setName} /> : <>
      <Text style={s.label}>ITEM TYPE</Text>
      <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 8 }}>{(["project", "work", "task", "topic"] as Kind[]).map(value => <Button key={value} secondary={type !== value} title={value === "work" ? "Workstream" : value} disabled={busy} onPress={() => { setType(value); setParent(null); }} />)}</View>
      {expected ? <>
        <Field label={`Find parent ${expected === "work" ? "workstream" : "project"}`} value={filter} editable={!busy} onChangeText={setFilter} />
        {destinations.slice(0,20).map(item => <Button key={item.id} secondary={parent !== item.id} disabled={busy} title={`${parent === item.id ? "Selected: " : ""}${item.name}`} onPress={() => setParent(item.id)} />)}
        {!destinations.length && <Text style={s.muted}>No matching parents. Create a {expected === "work" ? "workstream inside a project" : "project by changing a standalone topic’s type"} first.</Text>}
      </> : <Text style={s.muted}>This item will appear at the top level.</Text>}
    </>}
    <Button title={mode === "create" ? "Create inside this item" : "Save type and placement"} disabled={!valid} busy={busy} onPress={() => void save()} />
    <Button secondary title="Cancel" disabled={busy} onPress={onClose} />
  </View>;
}
