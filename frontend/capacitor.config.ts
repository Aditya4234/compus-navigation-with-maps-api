import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.campusnav.app',
  appName: 'CampusNav',
  webDir: 'out',
  // MODE 1 - LIVE URL (Recommended for dev & simple build, no `output: export` needed):
  // App will load from deployed URL or local dev server.
  // For local testing on emulator: use http://10.0.2.2:3000 (Android emulator) or your LAN IP.
  // server: {
  //   url: 'http://10.0.2.2:3000',
  //   cleartext: true,
  // },
  // MODE 2 - STATIC EXPORT (Offline APK):
  // 1. Add `output: 'export'` in next.config.ts
  // 2. Add `generateStaticParams()` to all dynamic routes [id]
  // 3. Run `CAPACITOR=true npm run build` -> out/ -> npx cap sync
  plugins: {
    Geolocation: {},
  },
  android: {
    allowMixedContent: true,
  },
};

export default config;
