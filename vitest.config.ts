import { quickpickle } from "quickpickle";
import { defineConfig } from "vitest/config";

// The scenarios (tests/features/), Gherkin run by quickpickle on vitest: the console drawn in jsdom
// against the real server, as a browser behind the sign-in proxy sees it. The LCOV report goes to
// the CI's sonar job (coverage/lcov.info).
export default defineConfig({
  plugins: [quickpickle()],
  test: {
    environment: "jsdom",
    include: ["tests/features/*.feature"],
    setupFiles: [
      "tests/steps/console.steps.tsx",
      "tests/steps/server.steps.ts",
      "tests/steps/areas.steps.ts",
      "tests/steps/frame.steps.ts",
      "tests/steps/work.steps.ts",
      "tests/steps/access.steps.tsx",
      "tests/steps/jobs.steps.tsx",
      "tests/steps/services.steps.tsx",
      "tests/steps/releases.steps.tsx",
      "tests/steps/repositories.steps.tsx",
      "tests/steps/pass.steps.ts",
      "tests/steps/trade.steps.ts",
      "tests/steps/health.steps.tsx",
      "tests/steps/network.steps.tsx",
    ],
    server: { deps: { inline: ["quickpickle", "@sustenaut/ui", "@sustenaut/pgraph"] } },
    coverage: {
      provider: "v8",
      include: [
        "app/src/**/*.{ts,tsx}",
        "server/src/**/*.ts",
        "packages/*/src/**/*.ts",
        "packages/{frame,jobs,area-jobs,area-services,area-approvals,area-releases,area-repositories,area-health,area-network}/src/*.tsx",
      ],
      // The two entry points: the image's check in deploy.yml starts the built ones.
      exclude: ["app/src/main.tsx", "server/src/main.ts"],
      reporter: ["text", "lcov"],
      reportsDirectory: "coverage",
      thresholds: { lines: 100, branches: 95 },
    },
  },
});
