import { CloudOff } from "lucide-react";
import { useState } from "react";
import { Outlet, redirect, type ShouldRevalidateFunction, useRouteLoaderData } from "react-router";

import Callout from "~/components/callout";
import PageError from "~/components/page-error";
import {
  appConfigContext,
  authContext,
  headscaleConfigContext,
  headscaleContext,
  headscaleLiveStoreContext,
  rejectedRoutesContext,
  requestApiContext,
} from "~/server/context";
import { isDataUnauthorizedError } from "~/server/headscale/api/error-client";
import {
  pendingRegistrationsResource,
  pendingRoutesResource,
  usersResource,
} from "~/server/headscale/live-store";
import { routeKey } from "~/server/rejected-routes";
import { isUserPrincipal } from "~/server/web/auth";
import { Capabilities } from "~/server/web/roles";
import type { PendingRegistration, PendingRoute, User } from "~/types";
import log from "~/utils/log";

import type { Route } from "./+types/app";
import ErrorPage from "./error-page";
import Footer from "./footer";
import Header from "./header";
import PendingRegistrations from "./pending-registrations";
import PendingRoutes from "./pending-routes";
import Scrollbar from "./scrollbar";

export const shouldRevalidate: ShouldRevalidateFunction = ({
  currentUrl,
  nextUrl,
  formAction,
  defaultShouldRevalidate,
}) => {
  if (formAction) {
    return defaultShouldRevalidate;
  }

  // Allow programmatic revalidations (e.g. SSE-triggered) where the URL hasn't changed
  if (currentUrl.href === nextUrl.href) {
    return defaultShouldRevalidate;
  }

  return false;
};

export async function loader({ request, context }: Route.LoaderArgs) {
  const auth = context.get(authContext);
  const config = context.get(appConfigContext);
  const getRequestApi = context.get(requestApiContext);
  const headscale = context.get(headscaleContext);
  const headscaleConfig = context.get(headscaleConfigContext);
  const headscaleLiveStore = context.get(headscaleLiveStoreContext);
  const rejectedRoutes = context.get(rejectedRoutesContext);

  try {
    const { principal, api } = await getRequestApi(request);

    const user = isUserPrincipal(principal)
      ? {
          email: principal.profile.email,
          name: principal.profile.name,
          picture: principal.profile.picture,
          subject: principal.user.subject,
          username: principal.profile.username,
        }
      : principal.kind === "password"
        ? {
            name: principal.username,
            picture: config.user?.avatar,
            subject: "password",
            username: principal.username,
          }
        : { name: principal.displayName, subject: "api_key" };

    // MARK: The session should stay valid if Headscale isn't healthy
    const isHealthy = await headscale.health();
    if (isHealthy) {
      try {
        await api.apiKeys.list();
      } catch (error) {
        if (isDataUnauthorizedError(error)) {
          const displayName = isUserPrincipal(principal)
            ? principal.profile.name
            : principal.kind === "password"
              ? principal.username
              : principal.displayName;
          log.warn("auth", "Logging out %s due to expired API key", displayName);
          return redirect("/login", {
            headers: {
              "Set-Cookie": await auth.destroySession(request),
            },
          });
        }
      }

      // Self-heal: if the linked Headscale user was deleted, clear the
      // stale link so the user gets prompted to re-link.
      if (isUserPrincipal(principal) && principal.user.headscaleUserId) {
        try {
          const usersSnap = await headscaleLiveStore.get(usersResource, api);
          if (!usersSnap.data.some((u) => u.id === principal.user.headscaleUserId)) {
            await auth.unlinkHeadscaleUser(principal.user.id);
          }
        } catch {
          // API call failed, skip validation
        }
      }
    }

    const writeMachines = auth.can(principal, Capabilities.write_machines);
    let pendingRegistrations: PendingRegistration[] = [];
    let pendingRoutes: PendingRoute[] = [];
    let users: User[] = [];

    if (writeMachines && headscale.capabilities.pendingRegistrationsSupported) {
      try {
        const [pendingSnap, usersSnap] = await Promise.all([
          headscaleLiveStore.get(pendingRegistrationsResource, api),
          headscaleLiveStore.get(usersResource, api),
        ]);
        pendingRegistrations = pendingSnap.data;
        users = usersSnap.data;
      } catch {
        // Headscale may be down; the popup stays hidden until it is back.
      }
    }

    if (writeMachines && headscale.capabilities.pendingRoutesSupported) {
      try {
        const [routesSnap, rejected] = await Promise.all([
          headscaleLiveStore.get(pendingRoutesResource, api),
          rejectedRoutes.list(),
        ]);
        pendingRoutes = routesSnap.data.filter(
          (route) => !rejected.has(routeKey(route.nodeId, route.route)),
        );
      } catch {
        // Headscale may be down; the popup stays hidden until it is back.
      }
    }

    return {
      access: {
        admin: auth.can(principal, Capabilities.configure_iam),
        audit: auth.can(principal, Capabilities.read_feature),
        dns: auth.can(principal, Capabilities.read_network),
        machines: auth.can(principal, Capabilities.read_machines),
        policy: auth.can(principal, Capabilities.read_policy),
        settings:
          auth.can(principal, Capabilities.generate_authkeys) ||
          auth.can(principal, Capabilities.generate_own_authkeys),
        ui: auth.can(principal, Capabilities.ui_access),
        users: auth.can(principal, Capabilities.read_users),
        writeMachines,
      },
      baseUrl: config.headscale.public_url ?? config.headscale.url,
      configAvailable: headscaleConfig.readable(),
      isDebug: config.debug,
      isHealthy,
      pendingRegistrations,
      pendingRoutes,
      user,
      users,
    };
  } catch {
    return redirect("/login", {
      headers: {
        "Set-Cookie": await auth.destroySession(request),
      },
    });
  }
}

export default function AppLayout({ loaderData }: Route.ComponentProps) {
  const [dismissedRegistrations, setDismissedRegistrations] = useState<Set<string>>(new Set());
  const [dismissedRoutes, setDismissedRoutes] = useState<Set<string>>(new Set());

  const visibleRegistrations = loaderData.pendingRegistrations.filter(
    (registration) => !dismissedRegistrations.has(registration.authId),
  );
  const visibleRoutes = loaderData.pendingRoutes.filter(
    (route) => !dismissedRoutes.has(routeKey(route.nodeId, route.route)),
  );

  return (
    <>
      <Header
        access={loaderData.access}
        configAvailable={loaderData.configAvailable}
        user={loaderData.user}
      />
      <main className="container mt-4 mb-24 overscroll-contain">
        {!loaderData.isHealthy && (
          <Callout
            className="mb-4"
            icon={<CloudOff />}
            title="Can't reach Headscale"
            variant="error"
          >
            Some data may be out of date, and changes won't save until it's back.
          </Callout>
        )}
        <Outlet />
      </main>
      <Footer isDebug={loaderData.isDebug} baseUrl={loaderData.baseUrl} />
      <Scrollbar />
      {visibleRegistrations.length > 0 ? (
        <PendingRegistrations
          registrations={visibleRegistrations}
          users={loaderData.users}
          onDismiss={(authId) => setDismissedRegistrations((prev) => new Set(prev).add(authId))}
        />
      ) : visibleRoutes.length > 0 ? (
        <PendingRoutes
          routes={visibleRoutes}
          onDismiss={(key) => setDismissedRoutes((prev) => new Set(prev).add(key))}
        />
      ) : null}
    </>
  );
}

// Child routes without their own boundary land here. Keep the header when
// the layout's data loaded, so a broken page doesn't take the app down.
export function ErrorBoundary({ error }: Route.ErrorBoundaryProps) {
  const data = useRouteLoaderData<typeof loader>("layout/app");
  if (!data) {
    return <ErrorPage error={error} />;
  }

  return (
    <>
      <Header access={data.access} configAvailable={data.configAvailable} user={data.user} />
      <main className="container mt-4 mb-24">
        <PageError error={error} />
      </main>
      <Footer baseUrl={data.baseUrl} isDebug={data.isDebug} />
      <Scrollbar />
    </>
  );
}
