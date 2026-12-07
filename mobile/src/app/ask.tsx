import React from "react";
import { useLocalSearchParams } from "expo-router";
import { useRelay } from "../../App";
import AskScreen from "../AskScreen";
export default function Screen() {
  const { topic } = useLocalSearchParams<{ topic?: string }>();
  const { data } = useRelay();
  return <AskScreen key={topic || "all"} initialTopic={topic || ""} data={data} />;
}
