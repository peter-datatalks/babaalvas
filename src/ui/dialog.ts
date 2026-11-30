import { Alert as RNAlert, AlertButton, Platform } from 'react-native';

/**
 * Cross-platform Alert. React Native Web's Alert is a no-op, so on the web we
 * fall back to the browser's alert/confirm dialogs.
 */
export const Alert = {
  alert(title: string, message?: string, buttons?: AlertButton[]) {
    if (Platform.OS !== 'web') {
      RNAlert.alert(title, message, buttons);
      return;
    }
    const text = message ? `${title}\n\n${message}` : title;
    const action = buttons?.find((b) => b.style !== 'cancel' && b.onPress);
    if (buttons && buttons.length > 1 && action) {
      if (window.confirm(text)) action.onPress?.();
      else buttons.find((b) => b.style === 'cancel')?.onPress?.();
    } else {
      window.alert(text);
      buttons?.[0]?.onPress?.();
    }
  },
};
