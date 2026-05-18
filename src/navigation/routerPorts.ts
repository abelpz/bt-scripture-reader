import type { ReadTarget } from '@/navigation/paths';

export type AppRouterPort = {
  push(path: string): void;
  replace(path: string): void;
  back(): void;
  canGoBack?(): boolean;
};

export type ReaderRouterPort = {
  goBackOrBible(): void;
  openRead(target: ReadTarget, mode?: 'push' | 'replace'): void;
};
