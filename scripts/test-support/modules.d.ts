declare module 'react-dom/client' {
  import type { ReactNode } from 'react';

  export interface Root {
    render(children: ReactNode): void;
    unmount(): void;
  }

  export function createRoot(container: Element | DocumentFragment): Root;
}

declare module 'react-native-web' {
  export const Platform: {
    OS: string;
    select<T>(specifics: Record<string, T>): T | undefined;
  };
  const exportsMap: Record<string, unknown>;
  export default exportsMap;
}
