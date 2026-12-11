import { networkInterfaces } from "node:os";
import type { NextConfig } from "next";

// Сервер розробки сам дозволяє лише `localhost`. Без цього списку сторінка,
// відкрита за адресою 127.0.0.1 або за мережевою адресою з журналу `next dev`,
// не отримує з'єднання /_next/hmr, не гідратується і лишається на «Завантаження…».
// Дозволяємо лише адреси цього комп'ютера: петлю й власні IPv4 його мережевих карт.
function ownDevOrigins(): string[] {
  const addresses = Object.values(networkInterfaces()).flatMap((infos = []) =>
    infos
      .filter((info) => info.family === "IPv4" && !info.internal)
      .map((info) => info.address),
  );
  return ["127.0.0.1", "[::1]", ...new Set(addresses)];
}

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  partialPrefetching: true,
  allowedDevOrigins: ownDevOrigins(),
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
