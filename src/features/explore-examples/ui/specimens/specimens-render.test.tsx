import { beforeAll, describe, expect, mock, test } from 'bun:test';
import { createElement, Fragment, type ReactNode } from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import {
  catalog,
  Family,
} from '../../../../entities/catalog-entry';
import type { TuningValues } from '../../model/tuning';
import { buildVariants } from '../../model/variants';
import type { ExampleRegistry } from '../../model/types';

interface StubProps {
  children?: ReactNode | ((item: unknown, index: number) => ReactNode);
  data?: unknown[];
  keyExtractor?: (item: unknown, index: number) => string;
}

function renderStubChildren(props?: StubProps): ReactNode {
  if (!props) return null;
  if (typeof props.children === 'function') {
    if (!Array.isArray(props.data)) return null;
    const renderItem = props.children;
    return props.data.map((item, index) =>
      createElement(
        Fragment,
        { key: props.keyExtractor ? props.keyExtractor(item, index) : String(index) },
        renderItem(item, index),
      ),
    );
  }
  return props.children ?? null;
}

function createStubComponent(name: string): unknown {
  const Component = (props?: StubProps) =>
    createElement('div', { 'data-ui': name }, renderStubChildren(props));

  return new Proxy(Component, {
    get(target, prop) {
      if (prop === '$$typeof' || prop === 'displayName' || prop === 'name') {
        return Reflect.get(target, prop);
      }
      if (typeof prop === 'symbol' || prop === 'then' || prop === '__esModule') {
        return undefined;
      }
      return createStubComponent(`${name}.${String(prop)}`);
    },
  });
}

function createUiNamespace(
  prefix: string,
  extra: Record<string, unknown> = {},
): Record<string, unknown> {
  return new Proxy(extra, {
    get(target, prop) {
      if (typeof prop === 'symbol' || prop === 'then') return undefined;
      if (prop === '__esModule') return true;
      const key = String(prop);
      if (Object.hasOwn(target, key)) return target[key];
      return createStubComponent(`${prefix}.${key}`);
    },
  });
}

function createModifiersNamespace(prefix: string): Record<string, unknown> {
  return new Proxy(
    {},
    {
      get(_target, prop) {
        if (typeof prop === 'symbol' || prop === 'then') return undefined;
        if (prop === '__esModule') return true;
        const key = String(prop);
        return (...args: unknown[]) => ({
          __modifier: `${prefix}.${key}`,
          args,
        });
      },
    },
  );
}

function createColorProxy(): Record<string, unknown> {
  const proxy: Record<string, unknown> = new Proxy(
    {},
    {
      get(_target, prop) {
        if (typeof prop === 'symbol' || prop === 'then') return undefined;
        if (prop === '__esModule') return true;
        const key = String(prop);
        if (key === 'ios' || key === 'android' || key === 'dynamic') {
          return proxy;
        }
        return `color:${key}`;
      },
    },
  );
  return proxy;
}

const nativeStateHook = <T,>(initial: T) => ({
  value: initial,
  set: (_next: T) => {},
});

let TuningProviderComponent: typeof import('../../model/tuning').TuningProvider;
let universalRegistry: ExampleRegistry;
let iosRegistry: ExampleRegistry;
let androidRegistry: ExampleRegistry;

beforeAll(async () => {
  const uiHooks = {
    useNativeState: nativeStateHook,
    useWorkletCallback: <T extends (...args: never[]) => unknown>(fn: T) => fn,
    withAnimation: (_animation: unknown, fn?: () => void) => {
      fn?.();
    },
    getFieldItemPosition: () => 0,
  };

  mock.module('@expo/ui', () => createUiNamespace('Universal', uiHooks));
  mock.module('@expo/ui/swift-ui', () => createUiNamespace('SwiftUI', uiHooks));
  mock.module('@expo/ui/swift-ui/modifiers', () =>
    createModifiersNamespace('SwiftUIModifier'),
  );
  mock.module('@expo/ui/jetpack-compose', () =>
    createUiNamespace('Compose', uiHooks),
  );
  mock.module('@expo/ui/jetpack-compose/modifiers', () =>
    createModifiersNamespace('ComposeModifier'),
  );
  mock.module('expo-router', () => ({
    Color: createColorProxy(),
  }));
  mock.module('expo-router/react-navigation', () => ({
    DarkTheme: {
      dark: true,
      colors: {
        primary: '#0a84ff',
        background: '#000000',
        card: '#1c1c1e',
        text: '#ffffff',
        border: '#38383a',
        notification: '#ff453a',
      },
    },
    DefaultTheme: {
      dark: false,
      colors: {
        primary: '#007aff',
        background: '#ffffff',
        card: '#f2f2f7',
        text: '#000000',
        border: '#c6c6c8',
        notification: '#ff3b30',
      },
    },
  }));
  mock.module('react-native', () => ({
    Platform: {
      OS: 'ios',
      select: <T,>(options: { ios?: T; android?: T; default?: T }) =>
        options.ios ?? options.default,
    },
    useColorScheme: () => 'light',
    StyleSheet: {
      create: <T extends Record<string, unknown>>(styles: T) => styles,
      hairlineWidth: 1,
      absoluteFill: {},
      absoluteFillObject: {},
    },
    View: createStubComponent('RN.View'),
    Text: createStubComponent('RN.Text'),
  }));

  const tuning = await import('../../model/tuning');
  TuningProviderComponent = tuning.TuningProvider;
  universalRegistry = (await import('./universal')).universalExamples;
  iosRegistry = (await import('./native/index.ios')).nativeExamples;
  androidRegistry = (await import('./native/index.android')).nativeExamples;
});

function renderSpecimen(
  Component: React.ComponentType,
  values: TuningValues,
): string {
  return renderToStaticMarkup(
    createElement(
      TuningProviderComponent,
      { values },
      createElement(Component),
    ),
  );
}

describe('specimen render smoke tests', () => {
  test('every catalog entry has a registered specimen and renders default + all variants without throwing', () => {
    const families: ReadonlyArray<{
      family: Family;
      getRegistry: () => ExampleRegistry;
    }> = [
      { family: Family.Universal, getRegistry: () => universalRegistry },
      { family: Family.SwiftUI, getRegistry: () => iosRegistry },
      { family: Family.Compose, getRegistry: () => androidRegistry },
    ];

    for (const { family, getRegistry } of families) {
      const registry = getRegistry();
      const expectedIds = catalog
        .filter((entry) => entry.family === family)
        .map((entry) => entry.id)
        .sort();
      expect(Object.keys(registry).sort()).toEqual(expectedIds);

      for (const [entryId, examples] of Object.entries(registry)) {
        expect(examples && examples.length > 0).toBe(true);
        for (const example of examples ?? []) {
          const defaultMarkup = renderSpecimen(example.component, {});
          expect(defaultMarkup.length).toBeGreaterThan(0);

          const variants = buildVariants(example.controls ?? []);
          for (const variant of variants) {
            const variantMarkup = renderSpecimen(
              example.component,
              variant.values,
            );
            expect({
              entryId,
              exampleId: example.id,
              variantId: variant.id,
              nonEmpty: variantMarkup.length > 0,
            }).toEqual({
              entryId,
              exampleId: example.id,
              variantId: variant.id,
              nonEmpty: true,
            });
          }
        }
      }
    }
  });
});
