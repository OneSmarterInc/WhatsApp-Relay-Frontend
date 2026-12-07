export type User = { id: number; name: string; email: string };
export type Message = {
  id: string;
  sender: string;
  text: string;
  timestamp: string;
  chat_id?: string;
  chat__name?: string;
  citation?: number;
  excerpt_start?: number;
  excerpt_end?: number;
};
export type Chat = {
  id: string;
  name: string;
  message_count?: number;
  latest?: string | null;
};
export type Workspace = {
  chat_count: number;
  message_count: number;
  people_count: number;
  chats: Chat[];
  recent: Message[];
};
export type Answer = {
  answer?: string;
  results: Message[];
  count: number;
  has_more?: boolean;
  answer_mode?: string;
  grounded?: boolean;
  status?: string;
  remaining?: number;
};
export type Summary = {
  answer: string;
  results: Message[];
  sampled_messages: number;
  answer_mode?: string;
};
export type Topic = {
  updating?: boolean;
  children?: Topic[];
  direct_message_count?: number;
  kind?: "project" | "work" | "task" | "topic";
  id: string;
  name: string;
  message_count: number;
  chat_count: number;
  summary: Summary | null;
};
export type Preview = {
  new_count: number;
  duplicate_count: number;
  skipped_count: number;
  id: string;
  total: number;
  warnings: string[];
  preview: Message[];
};
