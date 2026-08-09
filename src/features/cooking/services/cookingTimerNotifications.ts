import notifee, {
  AndroidImportance,
  TriggerType,
  TimestampTrigger,
} from '@notifee/react-native';

const CHANNEL_ID = 'cooking-timer';
const NOTIFICATION_ID = 'cooking-timer-active';

async function ensureChannel(): Promise<void> {
  await notifee.createChannel({
    id: CHANNEL_ID,
    name: 'Cooking timer',
    importance: AndroidImportance.HIGH,
    sound: 'default',
  });
}

export async function scheduleCookingTimerNotification(input: {
  endsAt: number;
  title: string;
  body: string;
}): Promise<void> {
  await ensureChannel();
  await notifee.cancelNotification(NOTIFICATION_ID);

  const trigger: TimestampTrigger = {
    type: TriggerType.TIMESTAMP,
    timestamp: Math.max(Date.now() + 1000, input.endsAt),
  };

  await notifee.createTriggerNotification(
    {
      id: NOTIFICATION_ID,
      title: input.title,
      body: input.body,
      android: {
        channelId: CHANNEL_ID,
        pressAction: {id: 'default'},
        importance: AndroidImportance.HIGH,
        sound: 'default',
      },
    },
    trigger,
  );
}

export async function cancelCookingTimerNotification(): Promise<void> {
  await notifee.cancelNotification(NOTIFICATION_ID);
}
