import React, { useState } from "react";
import { Text, View, Pressable, Modal, ScrollView, useWindowDimensions } from "react-native";
import Ionicons from "@expo/vector-icons/Ionicons";
import * as DocumentPicker from "expo-document-picker";
import { api } from "./api";
import { Button, C, ErrorNote, Field, s, Source } from "./ui";
import { Chat, Preview } from "./types";
import { Scope } from "./Workspace";
export function ImportScreen({
  chats,
  onImported,
  onClose,
}: {
  chats: Chat[];
  onImported: () => void;
  onClose: () => void;
}) {
  const { width, height } = useWindowDimensions();
  const [name, setName] = useState(""),
    [zone, setZone] = useState("Asia/Kolkata"),
    [order, setOrder] = useState("DMY"),
    [file, setFile] = useState<DocumentPicker.DocumentPickerAsset | null>(null),
    [preview, setPreview] = useState<Preview | null>(null),
    [destination, setDestination] = useState(""),
    [busy, setBusy] = useState(false),
    [error, setError] = useState(""),
    [notice, setNotice] = useState("");
  async function run(fn: () => Promise<void>) {
    setBusy(true);
    setError("");
    try {
      await fn();
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  }
  async function pick() {
    const result = await DocumentPicker.getDocumentAsync({
      type: ["text/plain", "application/octet-stream"],
      copyToCacheDirectory: true,
      multiple: false,
    });
    if (!result.canceled) {
      const asset = result.assets[0];
      if (!asset.name.toLowerCase().endsWith(".txt"))
        throw Error("Choose a WhatsApp .txt export.");
      if ((asset.size || 0) > 2 * 1024 * 1024)
        throw Error("The text export must be 2 MB or smaller.");
      setFile(asset);
    }
  }
  async function inspect() {
    if (!file) return;
    const form = new FormData();
    form.append("name", name);
    form.append("timezone", zone);
    form.append("date_order", order);
    if (destination) form.append("chat_id", destination);
    if (file.file) form.append("file", file.file, file.name);
    else
      form.append("file", {
        uri: file.uri,
        name: file.name,
        type: "text/plain",
      } as unknown as Blob);
    setPreview(await api<Preview>("imports/preview/", "POST", form));
    setNotice("Preview ready. Check the dates before saving.");
  }
  async function close() {
    if (busy) return;
    if (preview) {
      await run(async () => { await api(`imports/${preview.id}/`, "DELETE"); onClose(); });
    } else onClose();
  }
  return (
    <Modal visible transparent animationType="fade" onRequestClose={() => void close()}>
      <View style={{ flex: 1, backgroundColor: "rgba(15,40,35,0.48)", justifyContent: "center", alignItems: "center", padding: width < 600 ? 10 : 28 }}>
      <View accessibilityViewIsModal style={{ width: "100%", maxWidth: 760, maxHeight: height - (width < 600 ? 20 : 56), backgroundColor: C.card, borderRadius: 20, overflow: "hidden", borderWidth: 1, borderColor: C.line }}>
        <View style={[s.between, { padding: 20, borderBottomWidth: 1, borderColor: C.line }]}>
          <View style={[s.row, { flex: 1, flexWrap: "nowrap" }]}><View style={{ backgroundColor: C.soft, borderRadius: 12, padding: 12 }}><Ionicons name="cloud-upload-outline" color={C.teal} size={24} /></View><View style={{ flex: 1 }}><Text style={s.h2}>Import a conversation</Text><Text style={[s.muted, { fontSize: 12 }]}>Your chats, with their original context.</Text></View></View>
          <Pressable accessibilityRole="button" accessibilityLabel="Close import" accessibilityState={{ disabled: busy }} disabled={busy} onPress={() => void close()} style={{ padding: 12, minHeight: 44, minWidth: 44, opacity: busy ? 0.4 : 1 }}><Ionicons name="close" size={23} color={C.ink} /></Pressable>
        </View>
        <ScrollView keyboardShouldPersistTaps="handled" contentContainerStyle={{ padding: width < 600 ? 16 : 24, gap: 16 }}>
        <View style={[s.row, { gap: 12 }]}>{["Choose file", "Review & import"].map((label, i) => <View key={label} style={[s.row, { flex: 1, padding: 10, borderRadius: 9, backgroundColor: (preview ? i === 1 : i === 0) ? C.soft : C.bg }]}><Text style={[s.label, { fontSize: 11 }]}>{i + 1}</Text><Text style={[s.body, { fontSize: 13 }]}>{label}</Text></View>)}</View>
      <Text style={s.muted}>
        In WhatsApp, export a conversation without media. Choose its TXT file
        below.
      </Text>
      <ErrorNote text={error} />
      {!!notice && (
        <Text accessibilityLiveRegion="polite" style={s.body}>
          {notice}
        </Text>
      )}
      {!preview ? (
        <View style={s.card}>
          <Text style={s.h2}>Conversation details</Text>
          <Text style={s.muted}>For an updated export, select the same conversation to skip messages already saved.</Text>
          <Scope label="Save to" emptyLabel="New conversation" chats={chats} value={destination} onChange={setDestination} />
          <Field
            label="Chat name"
            value={name}
            onChangeText={setName}
            maxLength={120}
            placeholder="Website launch"
          />
          <Text style={s.muted}>Date format in the export</Text>
          <View style={s.row}>
            {["DMY", "MDY"].map((v) => (
              <Pressable
                accessibilityRole="radio"
                accessibilityState={{ checked: order === v, disabled: busy }}
                disabled={busy}
                key={v}
                onPress={() => setOrder(v)}
                style={[s.chip, order === v && s.selected]}
              >
                <Text style={s.body}>
                  {v === "DMY" ? "Day / Month / Year" : "Month / Day / Year"}
                </Text>
              </Pressable>
            ))}
          </View>
          <Text accessibilityLiveRegion="polite" style={[s.muted, { fontSize: 12 }]}>{order === "DMY" ? "Selected: Day / Month / Year — 23/11/2026 means 23 November." : "Selected: Month / Day / Year — 11/23/2026 means 23 November."}</Text>
          <Field
            label="Export timezone"
            value={zone}
            onChangeText={setZone}
            autoCapitalize="none"
            placeholder="Asia/Kolkata"
          />
          <View style={{ padding: 18, gap: 10, borderWidth: 1, borderStyle: "dashed", borderColor: C.teal, borderRadius: 12, backgroundColor: C.bg }}>
          <View style={s.row}><Ionicons name={file ? "document-text-outline" : "cloud-upload-outline"} color={C.teal} size={24} /><Text style={s.h2}>{file ? "File selected" : "Add your WhatsApp export"}</Text></View>
          <Button
            secondary
            title={file ? file.name : "Choose TXT export"}
            disabled={busy}
            onPress={() => void run(pick)}
          />
          <Text style={s.muted}>
            UTF-8 text · Up to 2 MB · Uploaded to your Relay server. ZIP and
            media are not supported.
          </Text>
          </View>
          {!file && <Text style={[s.muted, { fontSize: 12 }]}>Choose a TXT file and enter a chat name to enable preview.</Text>}
          <Button
            title="Preview import"
            busy={busy}
            disabled={(!destination && !name.trim()) || !zone.trim() || !file}
            onPress={() => void run(inspect)}
          />
        </View>
      ) : (
        <View style={{ gap: 16 }}>
          <Text style={s.h2}>{preview.total} messages detected</Text>
          <Text accessibilityLiveRegion="polite" style={s.body}>{preview.new_count} new · {preview.duplicate_count} duplicates · {preview.skipped_count} initial lines skipped</Text>
          <Text style={s.muted}>Counts are checked again when you confirm. Duplicate-only imports do not restart AI processing.</Text>
          {preview.warnings.map((w, i) => (
            <Text key={i} style={s.muted}>
              {w}
            </Text>
          ))}
          {preview.preview.map((m, i) => (
            <Source key={i} message={m} />
          ))}
          <View style={s.card}>
            <Text style={s.h2}>Import destination</Text>
            <Text style={s.muted}>
              Create a new conversation, or select an existing chat to skip
              duplicates.
            </Text>
            <Text style={s.body}>{chats.find(chat => chat.id === destination)?.name || name || "New conversation"}</Text>
            <Text style={s.muted}>To change the destination or date settings, discard this preview and preview again.</Text>
            <Button
              title="Confirm import"
              busy={busy}
              onPress={() =>
                void run(async () => {
                  const result = await api<{
                    inserted: number;
                    duplicates: number;
                  }>(
                    `imports/${preview.id}/confirm/`,
                    "POST",
                    destination ? { chat_id: destination } : {},
                  );
                  setPreview(null);
                  setFile(null);
                  setName("");
                  setNotice(
                    `${result.inserted} messages saved; ${result.duplicates} duplicates skipped.`,
                  );
                  onImported();
                })
              }
            />
            <Button
              secondary
              title="Discard preview"
              disabled={busy}
              onPress={() =>
                void run(async () => {
                  await api(`imports/${preview.id}/`, "DELETE");
                  setPreview(null);
                  setNotice("Preview discarded.");
                })
              }
            />
          </View>
        </View>
      )}
      <View style={[s.row, { flexWrap: "nowrap" }]}><Ionicons name="shield-checkmark-outline" color={C.teal} size={18} /><Text style={[s.muted, { flex: 1, fontSize: 12 }]}>Private to your account. Nothing is added to your library until you confirm.</Text></View>
        </ScrollView>
      </View>
      </View>
    </Modal>
  );
}
