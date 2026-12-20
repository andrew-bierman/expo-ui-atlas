import { mock } from 'bun:test';
import { Window } from 'happy-dom';
import type { PropsWithChildren, ReactElement } from 'react';
import { createElement } from 'react';

type PlatformOS = 'web' | 'ios' | 'android';

const happyWindow = new Window({ url: 'http://localhost/' });

const globalTarget = globalThis as Record<string, unknown>;
globalTarget.window = happyWindow;
globalTarget.document = happyWindow.document;
globalTarget.HTMLElement = happyWindow.HTMLElement;
globalTarget.HTMLInputElement = happyWindow.HTMLInputElement;
globalTarget.HTMLTextAreaElement = happyWindow.HTMLTextAreaElement;
globalTarget.HTMLSelectElement = happyWindow.HTMLSelectElement;
globalTarget.HTMLDialogElement =
  happyWindow.HTMLDialogElement ?? happyWindow.HTMLElement;
globalTarget.Element = happyWindow.Element;
globalTarget.Node = happyWindow.Node;
globalTarget.NodeFilter = happyWindow.NodeFilter;
globalTarget.DocumentFragment = happyWindow.DocumentFragment;
globalTarget.ShadowRoot = happyWindow.ShadowRoot;
globalTarget.Event = happyWindow.Event;
globalTarget.CustomEvent = happyWindow.CustomEvent;
globalTarget.MouseEvent = happyWindow.MouseEvent;
globalTarget.KeyboardEvent = happyWindow.KeyboardEvent;
globalTarget.navigator = happyWindow.navigator;
globalTarget.getComputedStyle = happyWindow.getComputedStyle.bind(happyWindow);
globalTarget.requestAnimationFrame = (cb: (time: number) => void) =>
  setTimeout(() => cb(Date.now()), 0);
globalTarget.cancelAnimationFrame = (id: ReturnType<typeof setTimeout>) =>
  clearTimeout(id);
globalTarget.IS_REACT_ACT_ENVIRONMENT = true;

let currentPlatform: PlatformOS = 'web';
let currentSearchParams: Record<string, string | undefined> = {};
const routerCalls: { type: 'push' | 'replace' | 'back'; href?: string }[] = [];

export function setMockPlatform(os: PlatformOS) {
  currentPlatform = os;
}

export function setMockSearchParams(
  params: Record<string, string | undefined>,
) {
  currentSearchParams = params;
}

export function getRouterCalls() {
  return [...routerCalls];
}

export function resetBridgeState() {
  currentPlatform = 'web';
  currentSearchParams = {};
  routerCalls.length = 0;
}

mock.module('expo', () => ({
  requireNativeView: (moduleName: string, viewName?: string) => {
    function NativeViewStub(
      props: PropsWithChildren<Record<string, unknown>>,
    ): ReactElement {
      const { children, testID, label, title } = props;
      return createElement(
        'div',
        {
          'data-native-module': moduleName,
          'data-native-view': viewName ?? moduleName,
          'data-testid': typeof testID === 'string' ? testID : undefined,
          'aria-label':
            typeof label === 'string'
              ? label
              : typeof title === 'string'
                ? title
                : undefined,
        },
        children,
      );
    }
    NativeViewStub.displayName = `NativeView(${moduleName}${viewName ? `.${viewName}` : ''})`;
    return NativeViewStub;
  },
  requireNativeModule: (name: string) => ({ __moduleName: name }),
  requireOptionalNativeModule: () => null,
  useEvent: () => undefined,
}));

const rnw = await import('react-native-web');

const bridgedPlatform = {
  ...rnw.Platform,
  get OS(): PlatformOS {
    return currentPlatform;
  },
  select<T>(
    specifics: Partial<Record<PlatformOS | 'default', T>>,
  ): T | undefined {
    if (currentPlatform in specifics) {
      return specifics[currentPlatform];
    }
    return specifics.default;
  },
};

mock.module('react-native', () => ({
  ...rnw,
  Platform: bridgedPlatform,
  Linking: {
    openURL: async () => undefined,
    canOpenURL: async () => true,
  },
  Share: {
    share: async () => ({ action: 'sharedAction' }),
  },
}));

function StackToolbarButton({
  children,
  onPress,
}: PropsWithChildren<{ onPress?: () => void }>) {
  return createElement(
    'button',
    { type: 'button', onClick: onPress },
    children,
  );
}

const StackToolbar = Object.assign(
  function StackToolbar({ children }: PropsWithChildren) {
    return createElement('div', { 'data-router-toolbar': 'true' }, children);
  },
  { Button: StackToolbarButton },
);

const Stack = Object.assign(
  function Stack({ children }: PropsWithChildren) {
    return createElement('div', { 'data-router-stack': 'true' }, children);
  },
  {
    Screen: () => null,
    Toolbar: StackToolbar,
  },
);

mock.module('expo-router', () => ({
  Color: {
    ios: {
      label: '#000000',
      secondaryLabel: '#666666',
      systemBackground: '#ffffff',
      secondarySystemBackground: '#f2f2f7',
      separator: '#c6c6c8',
    },
    android: {
      dynamic: {
        onSurface: '#000000',
        onSurfaceVariant: '#666666',
        surface: '#ffffff',
      },
    },
  },
  Link: ({
    href,
    children,
    ...rest
  }: PropsWithChildren<{ href: string } & Record<string, unknown>>) =>
    createElement('a', { href, ...rest }, children),
  Stack,
  router: {
    push: (href: string) => routerCalls.push({ type: 'push', href }),
    replace: (href: string) => routerCalls.push({ type: 'replace', href }),
    back: () => routerCalls.push({ type: 'back' }),
    canGoBack: () => true,
  },
  useLocalSearchParams: () => currentSearchParams,
}));

mock.module('expo-router/stack', () => ({ Stack }));

mock.module('expo-router/react-navigation', () => ({
  DefaultTheme: {
    dark: false,
    colors: {
      primary: '#007aff',
      background: '#ffffff',
      card: '#ffffff',
      text: '#000000',
      border: '#d8d8d8',
      notification: '#ff3b30',
    },
  },
  DarkTheme: {
    dark: true,
    colors: {
      primary: '#0a84ff',
      background: '#010101',
      card: '#121212',
      text: '#ffffff',
      border: '#272729',
      notification: '#ff453a',
    },
  },
}));
