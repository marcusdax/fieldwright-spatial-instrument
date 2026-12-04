import type { CapacitorConfig } from "@capacitor/cli";

const config: CapacitorConfig = {
  appId: "com.auctum.fieldwright.spatial",
  appName: "Fieldwright Spatial",
  webDir: "dist",
  server: {
    androidScheme: "https",
  },
  android: {
    backgroundColor: "#F1F2EA",
  },
};

export default config;
