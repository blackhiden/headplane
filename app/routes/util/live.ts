import { authContext, headscaleLiveStoreContext, requestApiContext } from "~/server/context";
import { nodesResource, usersResource } from "~/server/headscale/live-store";
import log from "~/utils/log";

import type { Route } from "./+types/live";

export async function loader({ request, context }: Route.LoaderArgs) {
  const auth = context.get(authContext);
  const getRequestApi = context.get(requestApiContext);
  const headscaleLiveStore = context.get(headscaleLiveStoreContext);

  try {
    await auth.require(request);
  } catch {
    return new Response(null, {
      status: 401,
      headers: {
        "Set-Cookie": await auth.destroySession(request),
      },
    });
  }

  const { api } = await getRequestApi(request);

  // Start polling before streaming. Failures are fine: the stream has to stay
  // open while Headscale is down to tell pages when it's back.
  await Promise.allSettled([
    headscaleLiveStore.get(nodesResource, api),
    headscaleLiveStore.get(usersResource, api),
  ]);

  const stream = new ReadableStream({
    start(controller) {
      let closed = false;
      const encoder = new TextEncoder();
      const send = (event: string, data: unknown) => {
        if (closed) return;
        const payload = JSON.stringify(data);
        log.info("sse", "Sending SSE event %s: %s", event, payload);
        try {
          controller.enqueue(encoder.encode(`event: ${event}\ndata: ${payload}\n\n`));
        } catch {
          closed = true;
        }
      };

      const versions = headscaleLiveStore.getVersions();
      log.info("sse", "Client connected, sending hello with versions: %o", versions);
      send("hello", versions);

      const unsubscribe = headscaleLiveStore.subscribe((resource, version) => {
        send("changed", { resource, version });
      });

      const heartbeat = setInterval(() => {
        log.info("sse", "Sending SSE heartbeat");
        try {
          controller.enqueue(encoder.encode(": heartbeat\n\n"));
        } catch {
          clearInterval(heartbeat);
        }
      }, 30_000);

      request.signal.addEventListener("abort", () => {
        log.info("sse", "Client disconnected");
        closed = true;
        unsubscribe();
        clearInterval(heartbeat);
        try {
          controller.close();
        } catch {}
      });
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream",
      "Cache-Control": "no-cache",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
