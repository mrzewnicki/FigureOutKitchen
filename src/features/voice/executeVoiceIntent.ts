import type {NavigationProp, ParamListBase} from '@react-navigation/native';

import {Routes} from '@/app/navigation/routes';
import {matchProduct} from '@/domain/voice/matchProduct';
import {ParsedVoiceCommand} from '@/domain/voice/types';
import {useCookingSessionStore} from '@/features/cooking/store/useCookingSessionStore';
import {useInventoryStore} from '@/features/pantry/store/useInventoryStore';
import {useProductsStore} from '@/features/products/store/useProductsStore';
import {useShoppingStore} from '@/features/shopping/store/useShoppingStore';
import {createLocalId} from '@/features/shared/id';
import {toCanonical} from '@/domain/units/convert';
import {CanonicalQuantity, ProductCategory} from '@/domain/types';

export type VoiceExecutionKind =
  | 'done'
  | 'need_confirm'
  | 'need_clarify'
  | 'need_form'
  | 'navigate'
  | 'read'
  | 'stock'
  | 'noop'
  | 'error';

export interface VoiceExecutionResult {
  kind: VoiceExecutionKind;
  messageKey?: string;
  messageParams?: Record<string, string | number>;
  navigateTo?: string;
  speakText?: string;
  stockAmount?: string;
  productName?: string;
  options?: string[];
}

const MUTATING: ReadonlySet<ParsedVoiceCommand['intent']> = new Set([
  'ADD_PRODUCT',
  'REMOVE_PRODUCT',
  'ADD_TO_SHOPPING',
  'REMOVE_FROM_SHOPPING',
  'MARK_PURCHASED',
]);

export async function executeVoiceIntent(
  command: ParsedVoiceCommand,
  options: {
    navigation: NavigationProp<ParamListBase>;
    confirmed?: boolean;
    t: (key: string, params?: Record<string, string | number>) => string;
  },
): Promise<VoiceExecutionResult> {
  const {navigation, confirmed, t} = options;

  if (command.intent === 'UNKNOWN') {
    return {kind: 'noop', messageKey: 'voice.mic.notUnderstood'};
  }

  if (command.confidence < 0.7) {
    return {kind: 'need_clarify', messageKey: 'voice.mic.notUnderstood'};
  }

  if (command.missingFields.length > 0 && !confirmed) {
    if (command.missingFields.includes('quantity')) {
      return {kind: 'need_clarify', messageKey: 'voice.mic.askQuantity'};
    }
    return {kind: 'need_clarify', messageKey: 'voice.mic.notUnderstood'};
  }

  if (MUTATING.has(command.intent) && !confirmed) {
    return {
      kind: 'need_confirm',
      messageKey: 'voice.mic.confirm',
      speakText: t('voice.mic.confirm'),
    };
  }

  switch (command.intent) {
    case 'NAVIGATE': {
      const screen = command.entities.screen;
      if (!screen) {
        return {kind: 'error', messageKey: 'voice.mic.notUnderstood'};
      }
      navigation.navigate(screen as never);
      return {kind: 'navigate', navigateTo: screen};
    }
    case 'FIND_RECIPE':
      navigation.navigate(Routes.recipeFind as never);
      return {kind: 'navigate', navigateTo: Routes.recipeFind};
    case 'NEXT_STEP':
    case 'PREVIOUS_STEP':
    case 'REPEAT_STEP':
    case 'READ_STEP':
    case 'START_TIMER':
    case 'STOP':
      return handleCookingIntent(command);
    case 'CHECK_STOCK':
      return handleCheckStock(command, t);
    case 'ADD_PRODUCT':
      return await handleAddProduct(command, t);
    case 'REMOVE_PRODUCT':
      return await handleRemoveProduct(command, t);
    case 'ADD_TO_SHOPPING':
      return await handleAddToShopping(command, t);
    case 'REMOVE_FROM_SHOPPING':
      return await handleRemoveFromShopping(command, t);
    case 'MARK_PURCHASED':
      return await handleMarkPurchased(command, t);
    case 'FIND_SUBSTITUTE': {
      const name = command.entities.product ?? '';
      // Nawigacja między stosami — parametry przez any, bo ParamListBase jest wąski.
      (navigation as {navigate: (name: string, params?: object) => void}).navigate(
        Routes.aiSubstitute,
        {missingName: name},
      );
      return {kind: 'navigate', navigateTo: Routes.aiSubstitute};
    }
    case 'READ_DESCRIPTION':
      return {kind: 'read', messageKey: 'voice.mic.confirmed'};
    default:
      return {kind: 'noop', messageKey: 'voice.mic.notUnderstood'};
  }
}

function resolveProducts(name: string | undefined) {
  const products = useProductsStore.getState().products;
  if (!name) {
    return [];
  }
  return matchProduct(name, products).matches;
}

function handleCheckStock(
  command: ParsedVoiceCommand,
  t: (key: string, params?: Record<string, string | number>) => string,
): VoiceExecutionResult {
  const matches = resolveProducts(command.entities.product);
  if (matches.length === 0) {
    return {kind: 'error', messageKey: 'voice.mic.stockEmpty'};
  }
  if (matches.length > 1) {
    return {
      kind: 'need_clarify',
      messageKey: 'voice.mic.askWhichProduct',
      messageParams: {options: matches.map(item => item.name).join(', ')},
      options: matches.map(item => item.name),
    };
  }
  const product = matches[0]!;
  const batches = useInventoryStore.getState().batchesOf(product.id);
  const amount = batches.reduce(
    (sum, batch) => sum + batch.canonical.amount,
    0,
  );
  const unit = batches[0]?.canonical.unit ?? product.defaultUnit;
  return {
    kind: 'stock',
    messageKey: 'voice.mic.stockResult',
    messageParams: {
      amount: `${amount} ${unit}`,
      product: product.name,
    },
    speakText: t('voice.mic.stockResult', {
      amount: `${amount} ${unit}`,
      product: product.name,
    }),
    productName: product.name,
    stockAmount: `${amount} ${unit}`,
  };
}

async function handleAddProduct(
  command: ParsedVoiceCommand,
  t: (key: string, params?: Record<string, string | number>) => string,
): Promise<VoiceExecutionResult> {
  const matches = resolveProducts(command.entities.product);
  if (matches.length === 0) {
    return {kind: 'need_form', messageKey: 'voice.mic.notUnderstood'};
  }
  if (matches.length > 1) {
    return {
      kind: 'need_clarify',
      messageKey: 'voice.mic.askWhichProduct',
      messageParams: {options: matches.map(item => item.name).join(', ')},
    };
  }
  const product = matches[0]!;
  const amount = command.entities.quantity ?? 1;
  const unit = command.entities.unit ?? product.defaultUnit;
  const quantity = {amount, unit};
  const canonical = toCanonical(quantity, product.measurement);
  if (!canonical.ok) {
    return {kind: 'error', messageKey: 'voice.mic.notUnderstood'};
  }
  const ok = await useInventoryStore.getState().addItem({
    productId: product.id,
    quantity,
    canonical: canonical.value,
    transactionType: 'ADD',
    reason: {kind: 'voice'},
  });
  return ok
    ? {kind: 'done', messageKey: 'voice.mic.confirmed', speakText: t('voice.mic.confirmed')}
    : {kind: 'error', messageKey: 'voice.mic.notUnderstood'};
}

async function handleRemoveProduct(
  command: ParsedVoiceCommand,
  t: (key: string, params?: Record<string, string | number>) => string,
): Promise<VoiceExecutionResult> {
  const matches = resolveProducts(command.entities.product);
  if (matches.length !== 1) {
    return {
      kind: matches.length > 1 ? 'need_clarify' : 'error',
      messageKey:
        matches.length > 1
          ? 'voice.mic.askWhichProduct'
          : 'voice.mic.stockEmpty',
      messageParams:
        matches.length > 1
          ? {options: matches.map(item => item.name).join(', ')}
          : undefined,
    };
  }
  const product = matches[0]!;
  const amount = command.entities.quantity ?? 1;
  const unit = command.entities.unit ?? product.defaultUnit;
  const outcome = await useInventoryStore.getState().consume({
    productId: product.id,
    quantity: {amount, unit},
    measurement: product.measurement,
    type: 'CONSUME',
    reason: {kind: 'voice'},
  });
  if (outcome.kind === 'saveError' || outcome.kind === 'conversionError') {
    return {kind: 'error', messageKey: 'voice.mic.notUnderstood'};
  }
  return {
    kind: 'done',
    messageKey: 'voice.mic.confirmed',
    speakText: t('voice.mic.confirmed'),
  };
}

async function handleAddToShopping(
  command: ParsedVoiceCommand,
  t: (key: string, params?: Record<string, string | number>) => string,
): Promise<VoiceExecutionResult> {
  const lists = useShoppingStore.getState().lists;
  const active =
    lists.find(list => list.status === 'shopping') ??
    lists.find(list => list.status === 'draft');
  if (!active) {
    return {kind: 'need_form', messageKey: 'voice.mic.notUnderstood'};
  }
  const matches = resolveProducts(command.entities.product);
  const amount = command.entities.quantity ?? 1;
  const unit = command.entities.unit ?? 'piece';
  const quantity = {amount, unit};
  const product = matches[0];
  let canonical: CanonicalQuantity = {amount: 0, unit: 'piece'};
  let category: ProductCategory = 'other';
  if (product) {
    const converted = toCanonical(quantity, product.measurement);
    if (converted.ok) {
      canonical = converted.value;
    }
    category = product.category;
  }
  const item = {
    id: createLocalId('item'),
    productId: product?.id,
    freeText: product ? undefined : command.entities.product,
    quantity,
    canonical,
    category,
    sources: [{kind: 'voice' as const, quantity}],
    isChecked: false,
  };
  const ok = await useShoppingStore
    .getState()
    .setItems(active.id, [...active.items, item]);
  return ok
    ? {kind: 'done', messageKey: 'voice.mic.confirmed', speakText: t('voice.mic.confirmed')}
    : {kind: 'error', messageKey: 'voice.mic.notUnderstood'};
}

async function handleRemoveFromShopping(
  command: ParsedVoiceCommand,
  t: (key: string, params?: Record<string, string | number>) => string,
): Promise<VoiceExecutionResult> {
  const lists = useShoppingStore.getState().lists;
  const active =
    lists.find(list => list.status === 'shopping') ??
    lists.find(list => list.status === 'draft');
  if (!active || !command.entities.product) {
    return {kind: 'error', messageKey: 'voice.mic.notUnderstood'};
  }
  const needle = command.entities.product.toLowerCase();
  const next = active.items.filter(item => {
    const label = (
      item.freeText ??
      useProductsStore.getState().products.find(p => p.id === item.productId)
        ?.name ??
      ''
    ).toLowerCase();
    return !label.includes(needle);
  });
  const ok = await useShoppingStore.getState().setItems(active.id, next);
  return ok
    ? {kind: 'done', messageKey: 'voice.mic.confirmed', speakText: t('voice.mic.confirmed')}
    : {kind: 'error', messageKey: 'voice.mic.notUnderstood'};
}

async function handleMarkPurchased(
  command: ParsedVoiceCommand,
  t: (key: string, params?: Record<string, string | number>) => string,
): Promise<VoiceExecutionResult> {
  const lists = useShoppingStore.getState().lists;
  const active = lists.find(list => list.status === 'shopping');
  if (!active || !command.entities.product) {
    return {kind: 'error', messageKey: 'voice.mic.notUnderstood'};
  }
  const needle = command.entities.product.toLowerCase();
  const next = active.items.map(item => {
    const label = (
      item.freeText ??
      useProductsStore.getState().products.find(p => p.id === item.productId)
        ?.name ??
      ''
    ).toLowerCase();
    return label.includes(needle) ? {...item, isChecked: true} : item;
  });
  const ok = await useShoppingStore.getState().setItems(active.id, next);
  return ok
    ? {kind: 'done', messageKey: 'voice.mic.confirmed', speakText: t('voice.mic.confirmed')}
    : {kind: 'error', messageKey: 'voice.mic.notUnderstood'};
}

function handleCookingIntent(
  command: ParsedVoiceCommand,
): VoiceExecutionResult {
  const store = useCookingSessionStore.getState();
  const session = store.session;
  if (!session) {
    return {kind: 'error', messageKey: 'cooking.session.missing'};
  }

  if (command.intent === 'NEXT_STEP') {
    void store.setStepIndex(session.currentStepIndex + 1);
    return {kind: 'done', messageKey: 'voice.mic.confirmed'};
  }
  if (command.intent === 'PREVIOUS_STEP') {
    void store.setStepIndex(Math.max(0, session.currentStepIndex - 1));
    return {kind: 'done', messageKey: 'voice.mic.confirmed'};
  }
  if (command.intent === 'REPEAT_STEP' || command.intent === 'READ_STEP') {
    return {kind: 'read', messageKey: 'voice.mic.confirmed'};
  }
  if (command.intent === 'STOP') {
    void store.setTimer(undefined);
    return {kind: 'done', messageKey: 'voice.mic.cancelled'};
  }
  if (command.intent === 'START_TIMER') {
    return {kind: 'done', messageKey: 'voice.mic.confirmed'};
  }
  return {kind: 'noop'};
}
