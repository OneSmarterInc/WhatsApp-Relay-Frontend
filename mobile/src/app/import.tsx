import React from "react";
import { router } from "expo-router";
import { useRelay } from "../../App";
import { ImportScreen } from "../ImportScreen";
export default function Screen() {
  const { data, refresh } = useRelay();
  return <ImportScreen chats={data.chats} onImported={refresh} onClose={() => { if (router.canGoBack()) router.back(); else router.replace("/"); }} />;
}
