import { Alert, Platform } from 'react-native';
import { translate } from '@/src/i18n';

// react-native-web's Alert is a no-op, so fall back to browser dialogs on web.
export function showMessage(title: string, message: string) {
  if (Platform.OS === 'web') {
    window.alert(`${title}\n\n${message}`);
  } else {
    Alert.alert(title, message);
  }
}

export function confirmAction(title: string, message: string, confirmText = translate('common.ok')): Promise<boolean> {
  if (Platform.OS === 'web') {
    return Promise.resolve(window.confirm(`${title}\n\n${message}`));
  }
  return new Promise(resolve => {
    Alert.alert(title, message, [
      { text: translate('common.cancel'), style: 'cancel', onPress: () => resolve(false) },
      { text: confirmText, style: 'destructive', onPress: () => resolve(true) },
    ], { cancelable: true, onDismiss: () => resolve(false) });
  });
}

// Shows a message with an extra action button. Resolves true if the extra
// action was chosen, false for OK or dismiss.
export function messageWithAction(title: string, message: string, actionText: string): Promise<boolean> {
  if (Platform.OS === 'web') {
    return Promise.resolve(window.confirm(`${title}\n\n${message}\n\n${actionText}?`));
  }
  return new Promise(resolve => {
    Alert.alert(title, message, [
      { text: translate('common.ok'), style: 'cancel', onPress: () => resolve(false) },
      { text: actionText, onPress: () => resolve(true) },
    ], { cancelable: true, onDismiss: () => resolve(false) });
  });
}
