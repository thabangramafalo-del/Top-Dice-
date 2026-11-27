import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.thabang.topdice',
  appName: 'Top Dice',
  webDir: 'dist',
  android: {
    allowMixedContent: true,
  },
};

export default config;
