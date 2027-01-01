import { appConfigContext, headscaleApiKeyContext, headscaleContext } from "~/server/context";
import { formatServerVersion } from "~/server/headscale/api/server-version";
import { isStatusTokenValid } from "~/server/status-page";
import { buildStatusSummary } from "~/utils/status-page";

import type { Route } from "./+types/page";

export function meta() {
  return [{ title: "Tailnet status" }];
}

export async function loader({ params, context }: Route.LoaderArgs) {
  const config = context.get(appConfigContext);
  const statusPage = config.status_page;

  if (!statusPage?.enabled || !isStatusTokenValid(statusPage.token, params.token)) {
    throw new Response("Not Found", { status: 404 });
  }

  const headscale = context.get(headscaleContext);
  const apiKey = context.get(headscaleApiKeyContext);
  const version = formatServerVersion(headscale.version);
  const healthy = await headscale.health().catch(() => false);

  if (!apiKey) {
    return {
      summary: buildStatusSummary({ nodes: [], version, healthy }),
    };
  }

  const api = headscale.client(apiKey);
  const [nodesResult, derpResult] = await Promise.allSettled([api.nodes.list(), api.derp.get()]);

  return {
    summary: buildStatusSummary({
      nodes: nodesResult.status === "fulfilled" ? nodesResult.value : [],
      derp: derpResult.status === "fulfilled" ? derpResult.value : null,
      version,
      healthy,
    }),
  };
}

export default function Page({ loaderData: { summary } }: Route.ComponentProps) {
  const cards = [
    { label: "Nodes", value: summary.nodeCount },
    { label: "Online", value: summary.onlineCount },
    { label: "Expired", value: summary.expiredCount },
    { label: "Expiring soon", value: summary.expiringSoonCount },
    { label: "Headscale version", value: summary.headscaleVersion },
    { label: "Control server", value: summary.headscaleHealthy ? "Healthy" : "Unreachable" },
    {
      label: "DERP",
      value: summary.derp
        ? `${summary.derp.regionCount} regions · ${summary.derp.nodeCount} relays`
        : "Unavailable",
    },
  ];

  return (
    <main className="bg-canvas text-fg min-h-screen px-4 py-10 sm:px-8">
      <div className="mx-auto max-w-3xl">
        <header className="mb-8">
          <h1 className="text-2xl font-semibold tracking-tight">Tailnet status</h1>
          <p className="text-muted mt-1 text-sm">
            Aggregate tailnet health. No device names, addresses, or keys are shown.
          </p>
        </header>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {cards.map((card) => (
            <div className="border-line bg-surface rounded-lg border p-4" key={card.label}>
              <p className="text-muted text-xs font-medium tracking-wide uppercase">{card.label}</p>
              <p className="mt-2 text-2xl font-semibold">{card.value}</p>
            </div>
          ))}
        </div>
        <p className="text-faint mt-6 text-xs">
          Generated {new Date(summary.generatedAt).toLocaleString()}
        </p>
      </div>
    </main>
  );
}
