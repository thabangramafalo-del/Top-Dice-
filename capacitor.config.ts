import type { CapacitorConfig } from '@capacitor/cli';

const config: CapacitorConfig = {
  appId: 'com.thabang.topdice',
  appName: 'Top Dice',
  webDir: 'dist',
  android: {
    allowMixedContent: true,
  },
  plugins: {
    App: {
      disableBackButtonHandler: true,
    },
    SplashScreen: {
      launchAutoHide: false,
      launchShowDuration: 500,
      backgroundColor: '#020617',
      showSpinner: false,
      splashFullScreen: true,
      splashImmersive: false,
    },
  },
};

export default config;
