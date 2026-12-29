import { expect, test } from 'bun:test';
import { createInstance } from 'i18next';
import { AppLocale, appConfig, type TranslationCatalog } from './app-config';
import { esMessages, i18n, type MessageKey } from './i18n';

type CatalogNode = string | { readonly [key: string]: CatalogNode };

function flattenCatalog(node: CatalogNode, prefix = ''): Map<string, string> {
  const entries = new Map<string, string>();
  if (typeof node === 'string') {
    entries.set(prefix, node);
    return entries;
  }
  for (const [key, value] of Object.entries(node)) {
    const path = prefix.length > 0 ? `${prefix}.${key}` : key;
    for (const [leafKey, leafValue] of flattenCatalog(value, path)) {
      entries.set(leafKey, leafValue);
    }
  }
  return entries;
}

function extractPlaceholders(message: string): string[] {
  return Array.from(message.matchAll(/\{\{([^}]+)\}\}/g), (match) =>
    (match[1] ?? '').trim(),
  ).sort();
}

function catalogPlaceholders(catalog: CatalogNode): Record<string, string[]> {
  const placeholders: Record<string, string[]> = {};
  for (const [key, value] of flattenCatalog(catalog)) {
    placeholders[key] = extractPlaceholders(value);
  }
  return placeholders;
}

test('English is the default locale and all AppLocale catalogs are bundled synchronously', () => {
  expect(i18n.isInitialized).toBe(true);
  expect(i18n.language).toBe(AppLocale.English);
  expect(Object.keys(i18n.store.data).sort()).toEqual(
    Object.values(AppLocale).sort(),
  );
  expect(i18n.getResourceBundle(AppLocale.English, 'translation')).toEqual(
    appConfig.messages,
  );
  expect(i18n.getResourceBundle(AppLocale.Es, 'translation')).toEqual(
    esMessages,
  );
});

test('Spanish catalog has exact key parity with English and non-empty values', () => {
  const englishEntries = flattenCatalog(appConfig.messages);
  const spanishEntries = flattenCatalog(esMessages);

  expect([...spanishEntries.keys()].sort()).toEqual(
    [...englishEntries.keys()].sort(),
  );
  expect(spanishEntries.size).toBeGreaterThan(0);

  const emptyKeys = [...spanishEntries]
    .filter(([, value]) => value.trim().length === 0)
    .map(([key]) => key);
  expect(emptyKeys).toEqual([]);
});

test('Spanish catalog preserves every interpolation placeholder from English', () => {
  const englishPlaceholders = catalogPlaceholders(appConfig.messages);
  const spanishPlaceholders = catalogPlaceholders(esMessages);
  const interpolatedKeys = Object.values(englishPlaceholders).filter(
    (placeholders) => placeholders.length > 0,
  );

  expect(interpolatedKeys.length).toBeGreaterThan(0);
  expect(spanishPlaceholders).toEqual(englishPlaceholders);
});

test('an unavailable locale falls back to English without changing app language', () => {
  const translate = i18n.getFixedT('unavailable-locale');
  expect<string>(translate('navigation.catalog')).toBe('Catalog');
  expect<string>(translate('catalog.collections', { count: 2 })).toBe(
    '2 collections',
  );
  expect(i18n.language).toBe(AppLocale.English);
});

test('regional Spanish locales resolve to bundled Spanish without changing app language', () => {
  const translate = i18n.getFixedT('es-MX');
  expect<string>(translate('navigation.catalog')).toBe('Catálogo');
  expect<string>(translate('catalog.collections', { count: 1 })).toBe(
    '1 colección',
  );
  expect<string>(translate('catalog.collections', { count: 2 })).toBe(
    '2 colecciones',
  );
  expect(i18n.language).toBe(AppLocale.English);
});

test('missing Spanish keys fall back to English while present keys resolve in Spanish', () => {
  const partialSpanish = {
    navigation: { catalog: esMessages.navigation.catalog },
  };
  const instance = createInstance();
  void instance.init({
    lng: AppLocale.Es,
    fallbackLng: appConfig.localization.fallbackLocale,
    defaultNS: 'translation',
    resources: {
      [AppLocale.English]: { translation: appConfig.messages },
      [AppLocale.Es]: { translation: partialSpanish },
    },
    initAsync: false,
    returnNull: false,
    interpolation: { escapeValue: false },
  });

  expect<string>(instance.t('navigation.catalog')).toBe('Catálogo');
  expect<string>(instance.t('navigation.guide')).toBe('Guide');
  expect<string>(instance.t('catalog.collections', { count: 2 })).toBe(
    '2 collections',
  );
});

test('changing language to Spanish resolves strings, plurals, and interpolation', async () => {
  try {
    await i18n.changeLanguage(AppLocale.Es);
    expect(i18n.language).toBe(AppLocale.Es);
    expect<string>(i18n.t('navigation.catalog')).toBe('Catálogo');
    expect<string>(i18n.t('navigation.guide')).toBe('Guía');
    expect<string>(i18n.t('catalog.search')).toBe('Buscar componentes');
    expect<string>(i18n.t('catalog.collections', { count: 0 })).toBe(
      '0 colecciones',
    );
    expect<string>(i18n.t('catalog.collections', { count: 1 })).toBe(
      '1 colección',
    );
    expect<string>(i18n.t('catalog.collections', { count: 65 })).toBe(
      '65 colecciones',
    );
    expect<string>(
      i18n.t('navigation.customizeTitle', { name: 'Button & <Text>' }),
    ).toBe('Personalizar Button & <Text>');
    expect<string>(
      i18n.t('guide.familyTitle', {
        family: 'SwiftUI',
        countLabel: i18n.t('catalog.collections', { count: 26 }),
      }),
    ).toBe('SwiftUI · 26 colecciones');
    expect<string>(
      i18n.t('configuration.unknownControl', { id: 'unsupported' }),
    ).toBe('Control desconocido: unsupported');
    expect<string>(i18n.t('guide.docsAction', { sdkMajor: '58' })).toBe(
      'Abrir la documentación de Expo UI del SDK 58',
    );

    const fallbackTranslate = i18n.getFixedT('unavailable-locale');
    expect<string>(fallbackTranslate('navigation.catalog')).toBe('Catalog');
  } finally {
    await i18n.changeLanguage(AppLocale.English);
  }
  expect(i18n.language).toBe(AppLocale.English);
  expect<string>(i18n.t('navigation.catalog')).toBe('Catalog');
});

test('collection counts use English singular and plural rules', () => {
  expect<string>(i18n.t('catalog.collections', { count: 0 })).toBe(
    '0 collections',
  );
  expect<string>(i18n.t('catalog.collections', { count: 1 })).toBe(
    '1 collection',
  );
  expect<string>(i18n.t('catalog.collections', { count: 65 })).toBe(
    '65 collections',
  );
});

test('interpolation preserves native text and resolves nested contextual labels', () => {
  expect<string>(
    i18n.t('navigation.customizeTitle', { name: 'Button & <Text>' }),
  ).toBe('Customize Button & <Text>');
  expect<string>(
    i18n.t('guide.familyTitle', {
      family: 'SwiftUI',
      countLabel: i18n.t('catalog.collections', { count: 26 }),
    }),
  ).toBe('SwiftUI · 26 collections');
  expect<string>(
    i18n.t('configuration.unknownControl', { id: 'unsupported' }),
  ).toBe('Unknown control: unsupported');
});

// Compile-only checks: these invalid calls must never execute at runtime.
function checkTranslationContract() {
  const validKey: MessageKey = 'navigation.catalog';
  const completeCatalog: TranslationCatalog = appConfig.messages;
  const spanishCatalog: TranslationCatalog = esMessages;
  void validKey;
  void completeCatalog;
  void spanishCatalog;
  // @ts-expect-error Missing message keys are rejected.
  i18n.t('navigation.missing');
  // @ts-expect-error A default value must not bypass strict key checks.
  i18n.t('navigation.missing', { defaultValue: 'Missing' });
  // @ts-expect-error Interpolated messages require their named value.
  i18n.t('navigation.customizeTitle', { wrongName: 'Button' });
  const incompleteCatalog = { ...appConfig.messages, categories: {} };
  // @ts-expect-error Additional locales must provide the complete category schema.
  const invalidCatalog: TranslationCatalog = incompleteCatalog;
  void invalidCatalog;
}
void checkTranslationContract;
