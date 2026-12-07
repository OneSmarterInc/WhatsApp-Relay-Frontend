const url = process.env.EXPO_PUBLIC_API_URL;
if (
  process.env.EAS_BUILD_PROFILE &&
  (!url || !url.startsWith("https://") || !url.endsWith("/api"))
) {
  throw new Error(
    "Set EXPO_PUBLIC_API_URL to your deployed HTTPS Django URL ending in /api before an EAS build.",
  );
}
module.exports = {
  expo: {
    name: "Relay",
    slug: "relay-mobile",
    version: "1.0.0",
    orientation: "portrait",
    userInterfaceStyle: "light",
    scheme: "relay",
    icon: "./assets/icon.png",
    android: {
      package: "com.onesmarter.relay",
      versionCode: 1,
      softwareKeyboardLayoutMode: "resize",
      blockedPermissions: [
        "android.permission.RECORD_AUDIO",
        "android.permission.READ_MEDIA_IMAGES",
        "android.permission.READ_MEDIA_VIDEO",
      ],
    },
    plugins: [
      "expo-router",
      "expo-font",
      "expo-secure-store",
      "expo-document-picker",
    ],
    web: { bundler: "metro", output: "single" },
  },
};
