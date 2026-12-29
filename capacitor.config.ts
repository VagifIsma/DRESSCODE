import type { CapacitorConfig } from '@capacitor/cli'

const config: CapacitorConfig = {
  appId: 'studio.dresscode.wardrobe',
  appName: 'DRESSCODE',
  loggingBehavior: 'none',
  webDir: 'dist-native',
  backgroundColor: '#F8F6F0',
  android: { allowMixedContent: false, webContentsDebuggingEnabled: false },
  ios: { contentInset: 'never', preferredContentMode: 'mobile' },
  plugins: {
    Keyboard: { resizeOnFullScreen: true },
    StatusBar: { style: 'LIGHT', backgroundColor: '#F8F6F0' },
  },
}
export default config
