import React, { useState } from "react";
import { Text, View, Pressable } from "react-native";
import * as DocumentPicker from "expo-document-picker";
import { api } from "./api";
import { Button, ErrorNote, Field, Page, s, Source } from "./ui";
import { Chat, Preview } from "./types";
import { Scope } from "./Workspace";
export function ImportScreen({
  chats,
  onImported,
}: {
  chats: Chat[];
  onImported: () => void;
}) {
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
  return (
    <Page>
      <Text style={s.label}>BRING YOUR CHATS ALONG</Text>
      <Text style={s.title}>A clearer picture starts here.</Text>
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
          <Text style={s.h2}>Import destination</Text>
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
                accessibilityState={{ checked: order === v }}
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
          <Field
            label="Export timezone"
            value={zone}
            onChangeText={setZone}
            autoCapitalize="none"
            placeholder="Asia/Kolkata"
          />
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
    </Page>
  );
}
