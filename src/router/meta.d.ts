import 'vue-router';

export {};

declare module 'vue-router' {
  interface RouteMeta {
    /** Only with an admin session (router guard). */
    admin?: boolean;
  }
}
