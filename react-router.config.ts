import type { Config } from "@react-router/dev/config";

export default {
  ssr: true,
  // React Router 8 changes these. Keep the React Router 7 behavior until the
  // move to 8, which has to wait for @shopify/shopify-app-react-router to
  // support it; setting them explicitly also keeps the build output clean.
  future: {
    v8_middleware: false,
    v8_splitRouteModules: false,
    v8_viteEnvironmentApi: false,
    v8_passThroughRequests: false,
    v8_trailingSlashAwareDataRequests: false,
  },
} satisfies Config;
