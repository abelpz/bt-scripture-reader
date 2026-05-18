import React from 'react';
import { Alert } from 'react-native';

import { useSettingsController } from '@/features/settings/useSettingsController';
import { SettingsView } from '@/screens/settings/SettingsView';
import { useStreamingBottomPad } from '@/theme/streaming';

export default function SettingsRoute() {
  const bottomPad = useStreamingBottomPad();
  const feedback = React.useMemo(
    () => ({
      alert: (title: string, message: string) => Alert.alert(title, message),
    }),
    [],
  );
  const controller = useSettingsController({ feedback });

  return <SettingsView {...controller} bottomPad={bottomPad} />;
}
