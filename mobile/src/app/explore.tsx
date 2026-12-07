import React from "react";
import { useLocalSearchParams } from "expo-router";
import { useRelay } from "../../App";
import { SearchScreen } from "../Workspace";
export default function Screen() {
  const { data, refresh } = useRelay();
  const { chat } = useLocalSearchParams<{ chat?: string }>();
  return (
    <SearchScreen
      key={chat || "all"}
      mode="explore"
      data={data}
      initialScope={chat || ""}
      refresh={refresh}
    />
  );
}
