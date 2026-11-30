import { Capacitor, type PluginListenerHandle } from '@capacitor/core';
import { App } from '@capacitor/app';
import { StatusBar, Style } from '@capacitor/status-bar';
import { SplashScreen } from '@capacitor/splash-screen';
import { ScreenOrientation } from '@capacitor/screen-orientation';

const LIGHT_BAR_COLOR = '#f1f5f9';
const DARK_BAR_COLOR = '#020617';

export const syncSystemBars = async (isLight: boolean): Promise<void> => {
  const barColor = isLight ? LIGHT_BAR_COLOR : DARK_BAR_COLOR;

  if (typeof document !== 'undefined') {
    document.body.style.backgroundColor = barColor;
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', barColor);
    }
  }

  if (!Capacitor.isNativePlatform()) return;

  try {
    window.AndroidDevice?.setSystemBarsTheme?.(isLight);
  } catch {
    // ignore bridge errors
  }

  try {
    await StatusBar.setOverlaysWebView({ overlay: true });
  } catch {
    // ignore on Android 15+ where edge-to-edge is enforced by the system
  }

  try {
    await StatusBar.setStyle({ style: isLight ? Style.Light : Style.Dark });
  } catch {
    // ignore
  }

  try {
    await StatusBar.setBackgroundColor({ color: barColor });
  } catch {
    // ignore on Android 15+
  }
};

export const hideNativeSplash = async (): Promise<void> => {
  if (!Capacitor.isNativePlatform()) return;
  try {
    await SplashScreen.hide({ fadeOutDuration: 300 });
  } catch {
    // ignore
  }
};

export const unlockToDeviceOrientation = async (): Promise<void> => {
  if (!Capacitor.isNativePlatform()) return;
  try {
    await ScreenOrientation.unlock();
  } catch {
    // ignore
  }
};

export const syncDeviceOrientation = (onOrientationChange?: () => void): (() => void) => {
  let active = true;
  let listenerHandle: PluginListenerHandle | null = null;

  void unlockToDeviceOrientation();

  if (Capacitor.isNativePlatform()) {
    ScreenOrientation.addListener('screenOrientationChange', () => {
      if (active) {
        onOrientationChange?.();
      }
    })
      .then((handle) => {
        if (!active) {
          void handle.remove();
        } else {
          listenerHandle = handle;
        }
      })
      .catch(() => {});
  }

  return () => {
    active = false;
    if (listenerHandle) {
      void listenerHandle.remove();
    }
  };
};

export const registerAppLifecycle = (handlers: {
  onPause: () => void;
  onResume: () => void;
}): (() => void) => {
  let active = true;
  let lastIsActive = true;
  const handles: PluginListenerHandle[] = [];

  const emitActiveState = (nextActive: boolean) => {
    if (nextActive === lastIsActive) return;
    lastIsActive = nextActive;
    if (nextActive) {
      handlers.onResume();
    } else {
      handlers.onPause();
    }
  };

  if (Capacitor.isNativePlatform()) {
    App.addListener('appStateChange', ({ isActive }) => {
      if (active) emitActiveState(isActive);
    })
      .then((h) => {
        if (active) handles.push(h);
        else void h.remove();
      })
      .catch(() => {});

    App.addListener('pause', () => {
      if (active) emitActiveState(false);
    })
      .then((h) => {
        if (active) handles.push(h);
        else void h.remove();
      })
      .catch(() => {});

    App.addListener('resume', () => {
      if (active) emitActiveState(true);
    })
      .then((h) => {
        if (active) handles.push(h);
        else void h.remove();
      })
      .catch(() => {});
  }

  const onVisibilityChange = () => {
    if (typeof document === 'undefined') return;
    emitActiveState(document.visibilityState === 'visible');
  };

  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', onVisibilityChange);
  }

  return () => {
    active = false;
    handles.forEach((h) => void h.remove());
    if (typeof document !== 'undefined') {
      document.removeEventListener('visibilitychange', onVisibilityChange);
    }
  };
};
