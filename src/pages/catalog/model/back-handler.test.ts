import { describe, expect, test } from 'bun:test';
import {
  createCatalogBackHandler,
  shouldConsumeCatalogBackPress,
} from './back-handler';

describe('shouldConsumeCatalogBackPress', () => {
  test('returns false on non-android platforms even when filters are active or open', () => {
    expect(
      shouldConsumeCatalogBackPress({
        platformOs: 'ios',
        filtered: true,
        filtersOpen: true,
      }),
    ).toBe(false);
    expect(
      shouldConsumeCatalogBackPress({
        platformOs: 'web',
        filtered: true,
        filtersOpen: false,
      }),
    ).toBe(false);
  });

  test('returns false on android when neither filtered nor filtersOpen', () => {
    expect(
      shouldConsumeCatalogBackPress({
        platformOs: 'android',
        filtered: false,
        filtersOpen: false,
      }),
    ).toBe(false);
  });

  test('returns true on android when filtered or filtersOpen is true', () => {
    expect(
      shouldConsumeCatalogBackPress({
        platformOs: 'android',
        filtered: true,
        filtersOpen: false,
      }),
    ).toBe(true);
    expect(
      shouldConsumeCatalogBackPress({
        platformOs: 'android',
        filtered: false,
        filtersOpen: true,
      }),
    ).toBe(true);
    expect(
      shouldConsumeCatalogBackPress({
        platformOs: 'android',
        filtered: true,
        filtersOpen: true,
      }),
    ).toBe(true);
  });
});

describe('createCatalogBackHandler', () => {
  test('consumes back press and invokes onReset on android when filtered or filtersOpen', () => {
    let resetCalls = 0;
    const handleBack = createCatalogBackHandler({
      platformOs: 'android',
      filtered: true,
      filtersOpen: false,
      onReset: () => {
        resetCalls += 1;
      },
    });

    expect(handleBack()).toBe(true);
    expect(resetCalls).toBe(1);
  });

  test('consumes back press and invokes onReset on android when only filtersOpen is true', () => {
    let resetCalls = 0;
    const handleBack = createCatalogBackHandler({
      platformOs: 'android',
      filtered: false,
      filtersOpen: true,
      onReset: () => {
        resetCalls += 1;
      },
    });

    expect(handleBack()).toBe(true);
    expect(resetCalls).toBe(1);
  });

  test('does not consume back press or invoke onReset when inactive on android', () => {
    let resetCalls = 0;
    const handleBack = createCatalogBackHandler({
      platformOs: 'android',
      filtered: false,
      filtersOpen: false,
      onReset: () => {
        resetCalls += 1;
      },
    });

    expect(handleBack()).toBe(false);
    expect(resetCalls).toBe(0);
  });

  test('does not consume back press or invoke onReset on non-android platforms', () => {
    let resetCalls = 0;
    const handleBack = createCatalogBackHandler({
      platformOs: 'ios',
      filtered: true,
      filtersOpen: true,
      onReset: () => {
        resetCalls += 1;
      },
    });

    expect(handleBack()).toBe(false);
    expect(resetCalls).toBe(0);
  });
});
