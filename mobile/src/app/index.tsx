import React from "react";
import { router } from "expo-router";
import { useRelay } from "../../App";
import { Discover } from "../Workspace";
export default function Screen() {
  const { data, refresh } = useRelay();
  return (
    <Discover
      key={data.message_count + ":" + data.chat_count}
      data={data}
      refresh={refresh}
      onImport={() => router.push("/import")}
      onChat={(id) =>
        router.push({ pathname: "/explore", params: { chat: id } })
      }
    />
  );
}
