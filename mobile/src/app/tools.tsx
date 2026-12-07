import React, { useEffect, useState } from "react";
import { Pressable, ScrollView, Text, View } from "react-native";
import { router, useLocalSearchParams } from "expo-router";
import { api } from "../api";
import { Button, C, ErrorNote, Field, Page, Source, s } from "../ui";
import { Message } from "../types";
type Topic = { id: string; name: string; kind: string };
type Insight = { id: string; kind: string; quote: string; owner: string | null; deadline: string | null; status: string; source: Message; history?: {quote:string;status:string;owner:string|null;deadline:string|null;source:Message}[] };
type Event = { id: number; action: string; created_at: string; undone: boolean; can_undo: boolean };
type Node = { id: string; name: string; kind: string };
type Edge = { from: string; to: string; kind: string };
type Graph = { nodes: Node[]; edges: Edge[]; limited: boolean; note: string };
function GraphView({ graph }: { graph: Graph }) {
  const [focus, setFocus] = useState("");
  const columns = ["project", "work", "task", "topic", "person"];
  const placed = graph.nodes.filter(n => columns.includes(n.kind)).filter((n, index, all) => all.slice(0,index).filter(p => p.kind === n.kind).length < 6).map(n => ({ ...n, x: 18+columns.indexOf(n.kind)*205, y: 55+graph.nodes.filter(p => p.kind===n.kind).findIndex(p => p.id===n.id)*92 }));
  const positions = new Map(placed.map(n => [n.id,n]));
  const related = graph.edges.filter(e => e.from===focus || e.to===focus);
  return <View style={{ gap: 16 }}><Text style={s.h2}>Relationship map</Text><Text style={s.muted}>Select a node to inspect its connections. Solid lines show hierarchy; lighter lines show message contributors. Pan horizontally on a phone.</Text>
    <ScrollView horizontal><View style={{ width: 1045, height: 625, backgroundColor: C.bg }}>
      {columns.map((kind,i) => <Text key={kind} style={[s.label,{ position:"absolute",left:18+i*205,top:12 }]}>{kind === "work" ? "WORKSTREAM" : kind.toUpperCase()}</Text>)}
      {graph.edges.map((edge,i) => {
        const a=positions.get(edge.from),b=positions.get(edge.to);if(!a||!b)return null;
        const x=a.x+85,y=a.y+28,dx=b.x+85-x,dy=b.y+28-y;
        return <View key={i} pointerEvents="none" style={{ position:"absolute",left:x+(dx-Math.sqrt(dx*dx+dy*dy))/2,top:y+dy/2,height:2,width:Math.sqrt(dx*dx+dy*dy),backgroundColor:edge.kind==="contains"?C.teal:C.line,opacity:focus && edge.from!==focus && edge.to!==focus ? .3:1,transform:[{rotate:`${Math.atan2(dy,dx)}rad`}] }} />;
      })}
      {placed.map(n => <Pressable key={n.id} accessibilityRole="button" accessibilityLabel={`${n.kind}: ${n.name}`} onPress={() => setFocus(n.id)} style={{ position:"absolute",left:n.x,top:n.y,width:170,minHeight:58,padding:10,borderRadius:12,borderWidth:focus===n.id?2:1,borderColor:focus===n.id?C.teal:C.line,backgroundColor:C.card }}><Text numberOfLines={2} style={s.body}>{n.name}</Text></Pressable>)}
    </View></ScrollView>
    <Text style={s.muted}>{graph.note} Map displays up to six nodes per column; connections below refer to the selected node.{graph.limited ? " Server results are capped; choose a project to narrow them." : ""}</Text>
    {!!focus && <View style={s.card}><Text style={s.h2}>{graph.nodes.find(n=>n.id===focus)?.name}</Text>{!related.length && <Text style={s.muted}>No recorded connections.</Text>}{related.map((e,i)=><Text key={i} style={s.body}>{graph.nodes.find(n=>n.id===e.from)?.name} → {e.kind} → {graph.nodes.find(n=>n.id===e.to)?.name}</Text>)}{graph.nodes.find(n=>n.id===focus)?.kind!=="person" && <Button secondary title="Open this thread" onPress={()=>router.push({pathname:"/thread",params:{topic:focus}})} />}</View>}
  </View>;
}
export default function ToolsScreen() {
  const params=useLocalSearchParams<{topic?:string}>();
  return <Tools key={params.topic || "all"} initialTopic={params.topic || ""} />;
}
function Tools({initialTopic}: {initialTopic:string}) {
  const [topic,setTopic]=useState(initialTopic);
  const [topics,setTopics]=useState<Topic[]>([]);
  const [tab,setTab]=useState<"insights"|"ungrouped"|"history"|"map">("insights");
  const [items,setItems]=useState<Insight[]>([]),[messages,setMessages]=useState<Message[]>([]),[events,setEvents]=useState<Event[]>([]),[graph,setGraph]=useState<Graph|null>(null);
  const [selected,setSelected]=useState<string[]>([]),[filter,setFilter]=useState("");
  const [busy,setBusy]=useState(true),[error,setError]=useState(""),[notice,setNotice]=useState("");
  const [version,setVersion]=useState(0),[offset,setOffset]=useState(0),[more,setMore]=useState(false),[confirm,setConfirm]=useState<number|null>(null);
  const [mutation,setMutation]=useState(false);
  useEffect(()=>{let active=true;api<{topics:Topic[]}>("topics/").then(d=>{if(active)setTopics(d.topics);}).catch(e=>{if(active)setError(e.message);});return()=>{active=false;};},[version]);
  useEffect(()=>{
    let active=true;
    async function load(){
      try {
        if(tab==="history"){const d=await api<{events:Event[]}>("corrections/history/");if(active)setEvents(d.events);}
        if(tab==="ungrouped"){const d=await api<{results:Message[];has_more:boolean}>(`ungrouped/?offset=${offset}`);if(active){setMessages(d.results);setMore(d.has_more);}}
        if(tab==="map"){const d=await api<Graph>(`relationships/${topic?`?topic=${encodeURIComponent(topic)}`:""}`);if(active)setGraph(d);}
        if(tab==="insights" && topic){const d=await api<{items:Insight[];has_more:boolean;processed_messages:number;total_messages:number}>(`topics/${encodeURIComponent(topic)}/insights/?offset=${offset}`);if(active){setItems(d.items);setMore(d.has_more);setNotice(`${d.processed_messages} of ${d.total_messages} messages processed. Run background processing to update extraction.`);}}
      }catch(e){if(active)setError((e as Error).message);}finally{if(active)setBusy(false);}
    }void load();return()=>{active=false;};
  },[tab,topic,offset,version]);
  function reload(){setBusy(true);setError("");setConfirm(null);setVersion(v=>v+1);}
  function changeTab(value:typeof tab){if(value===tab){reload();return;}setTab(value);setOffset(0);setMore(false);setSelected([]);setError("");setNotice("");setBusy(true);setConfirm(null);}
  async function undo(id:number){setMutation(true);setError("");try{await api("corrections/history/","POST",{event_id:id});setNotice("Correction undone. Refresh project threads to see the restored organization.");reload();}catch(e){setError((e as Error).message);}finally{setMutation(false);}}
  async function assign(){setMutation(true);setError("");try{await api("ungrouped/","POST",{target:topic,message_ids:selected});setSelected([]);setOffset(0);setNotice("Messages assigned. You can undo this from History.");reload();}catch(e){setError((e as Error).message);}finally{setMutation(false);}}
  async function queue(){setError("");setMutation(true);try{await api("processing/","POST",{});setNotice("Processing queued. Keep the relay_worker terminal running; you can close this screen.");}catch(e){setError((e as Error).message);}finally{setMutation(false);}}
  return <Page><Button secondary title="Back to workspace" onPress={()=>router.replace("/explore")} /><Text style={s.title}>Workspace tools</Text>
    <View style={{flexDirection:"row",flexWrap:"wrap",gap:8}}>{(["insights","ungrouped","history","map"] as const).map(value=><Button key={value} secondary={tab!==value} disabled={mutation} title={value==="insights"?"Tasks & decisions":value==="map"?"Relationship map":value} onPress={()=>changeTab(value)} />)}</View>
    <Button secondary title="Queue background processing" busy={mutation} onPress={()=>void queue()} /><ErrorNote text={error} /><Text accessibilityLiveRegion="polite" style={s.muted}>{busy?"Loading…":notice}</Text><Button secondary title="Refresh / retry" disabled={busy||mutation} onPress={reload} />
    {tab!=="history" && <View style={s.card}><Field label={tab==="ungrouped"?"Find destination topic":"Find project / workstream"} value={filter} onChangeText={setFilter} />{tab==="map" && <Button secondary title="Whole workspace" onPress={()=>{setTopic("");reload();}} />}{topics.filter(t=>t.name.toLowerCase().includes(filter.toLowerCase())).slice(0,20).map(t=><Button key={t.id} secondary={topic!==t.id} disabled={mutation} title={`${t.kind}: ${t.name}`} onPress={()=>{setTopic(t.id);setOffset(0);setItems([]);setGraph(null);reload();}} />)}</View>}
    {tab==="insights" && <><Text style={s.h2}>Action items, decisions & commitments</Text><Text style={s.muted}>Related updates with the same subject and a unique project are linked into one task history. The latest explicit status is shown. Ambiguous updates remain separate. Owners and deadlines stay unknown unless stated in a source.</Text>{!topic&&<Text style={s.body}>Choose a project or workstream above.</Text>}{!busy&&topic&&!items.length&&<Text style={s.muted}>No extracted items yet. Check processing progress in Discover.</Text>}{items.map(item=><View key={item.id} style={s.card}><Text style={s.label}>{item.kind} · {item.status}</Text><Text selectable style={s.body}>{item.quote}</Text><Text style={s.muted}>Owner: {item.owner||"Unknown"} · Deadline: {item.deadline||"Unknown"}</Text>{item.kind==="commitment"&&item.status!=="completed"&&<Text style={s.muted}>No confirmed completion in the linked evidence.</Text>}{item.history?.length ? <><Text style={s.label}>Evidence timeline · {item.history.length} updates</Text>{item.history.map((entry,i)=><View key={`${entry.source.id}:${i}`} style={{gap:8}}><Text style={s.body}>{entry.status} · {entry.quote}</Text><Source message={entry.source}/></View>)}</> : <Source message={item.source}/>}</View>)}</>}
    {tab==="ungrouped" && <><Text style={s.h2}>Ungrouped messages</Text><Text style={s.muted}>Choose a destination above, select messages below, then confirm assignment. Selection is limited to this page.</Text>{messages.map(m=><View key={m.id} style={s.card}><Button secondary={!selected.includes(m.id)} disabled={mutation} title={selected.includes(m.id)?"Selected":"Select message"} onPress={()=>setSelected(ids=>ids.includes(m.id)?ids.filter(id=>id!==m.id):[...ids,m.id])}/><Source message={m}/></View>)}{!!selected.length&&<><Text style={s.body}>Assign {selected.length} messages to “{topics.find(t=>t.id===topic)?.name||"choose a destination"}”?</Text><Button title="Confirm assignment" disabled={!topic} busy={mutation} onPress={()=>void assign()}/></>}</>}
    {tab==="history" && <><Text style={s.h2}>Correction history & undo</Text><Text style={s.muted}>Undo newest changes first. History starts with edits made after this update.</Text>{events.map(e=><View key={e.id} style={s.card}><Text style={s.body}>{e.action} · {new Date(e.created_at).toLocaleString()} {e.undone?"· Undone":""}</Text>{e.can_undo&&<Button secondary title="Undo this correction" disabled={mutation} onPress={()=>setConfirm(e.id)}/>}{confirm===e.id&&<><Text style={s.body}>Restore the topic organization from before this correction?</Text><Button title="Confirm undo" busy={mutation} onPress={()=>void undo(e.id)}/><Button secondary title="Cancel" disabled={mutation} onPress={()=>setConfirm(null)}/></>}</View>)}</>}
    {tab==="map"&&!busy&&!error&&graph&&<GraphView graph={graph}/>}
    {(tab==="insights"||tab==="ungrouped")&&<View style={s.between}><Button secondary title="Previous" disabled={!offset||busy||mutation} onPress={()=>{setOffset(Math.max(0,offset-30));setSelected([]);setBusy(true);}}/><Button secondary title="Next" disabled={!more||busy||mutation} onPress={()=>{setOffset(offset+30);setSelected([]);setBusy(true);}}/></View>}
  </Page>;
}
