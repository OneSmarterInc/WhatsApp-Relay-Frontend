import React from "react";
import { useRelay } from "../../App";
import { ImportScreen } from "../ImportScreen";
export default function Screen() {
  const { data, refresh } = useRelay();
  return <ImportScreen chats={data.chats} onImported={refresh} />;
}
