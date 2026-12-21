// Starlight provides these options to its search component at build time.
declare module 'virtual:starlight/pagefind-config' {
  export const pagefindUserConfig: {
    processTerm?: (term: string) => string;
    [key: string]: unknown;
  };
}
