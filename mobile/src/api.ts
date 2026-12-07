import { Platform } from "react-native";
import * as SecureStore from "expo-secure-store";
const configured = process.env.EXPO_PUBLIC_API_URL;
export const API_URL =
  Platform.OS === "web"
    ? "/api"
    : (configured || (__DEV__ ? "http://10.0.2.2:8000/api" : "")).replace(
        /\/$/,
        "",
      );
let token = "";
let csrfToken = "";
let onExpired = () => {};
export function setExpiredHandler(handler: () => void) {
  onExpired = handler;
}
export async function restoreToken() {
  if (Platform.OS === "web") return true;
  token = (await SecureStore.getItemAsync("relay.mobile.token")) || "";
  return !!token;
}
export async function saveToken(value: string) {
  if (Platform.OS === "web") return;
  if (value) await SecureStore.setItemAsync("relay.mobile.token", value);
  else await SecureStore.deleteItemAsync("relay.mobile.token");
  token = value;
}
export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message);
  }
}
export async function api<T>(
  path: string,
  method = "GET",
  body?: object | FormData,
): Promise<T> {
  if (!API_URL)
    throw Error(
      "API server is not configured. Set EXPO_PUBLIC_API_URL before building.",
    );
  if (Platform.OS !== "web" && !__DEV__ && !API_URL.startsWith("https://"))
    throw Error("Release builds require an HTTPS API server.");
  if (Platform.OS === "web") {
    path = path.replace(/^mobile\/(login|signup|logout|me)\/$/, "auth/$1/");
    if (!["GET", "HEAD", "OPTIONS"].includes(method) && !csrfToken) {
      const csrf = await api<{ csrfToken: string }>("auth/csrf/");
      csrfToken = csrf.csrfToken;
    }
  }
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 150000);
  try {
    const response = await fetch(`${API_URL}/${path}`, {
      method,
      signal: controller.signal,
      credentials: Platform.OS === "web" ? "same-origin" : "omit",
      headers: {
        ...(Platform.OS === "web" && csrfToken && !["GET", "HEAD", "OPTIONS"].includes(method) ? { "X-CSRFToken": csrfToken } : {}),
        ...(token ? { Authorization: `Token ${token}` } : {}),
        ...(body && !(body instanceof FormData)
          ? { "Content-Type": "application/json" }
          : {}),
      },
      body:
        body instanceof FormData
          ? body
          : body
            ? JSON.stringify(body)
            : undefined,
    });
    const data =
      response.status === 204
        ? {}
        : await response
            .json()
            .catch(() => ({ detail: "Server returned an invalid response." }));
    if (Platform.OS === "web" && typeof data.csrfToken === "string") csrfToken = data.csrfToken;
    if (!response.ok) {
      if (response.status === 401 && (token || Platform.OS === "web")) {
        await saveToken("");
        onExpired();
      }
      throw new ApiError(
        typeof data.detail === "string"
          ? data.detail
          : Array.isArray(data)
            ? data.join(" ")
            : "Request failed. Please try again.",
        response.status,
      );
    }
    return data as T;
  } catch (e) {
    if (e instanceof ApiError) throw e;
    if (e instanceof Error && e.name === "AbortError")
      throw Error("The server took too long. Please retry.");
    throw e instanceof Error ? e : Error("Could not connect to Relay.");
  } finally {
    clearTimeout(timeout);
  }
}
