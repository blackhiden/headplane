import { join } from "node:path";

import { createContext, RouterContextProvider } from "react-router";

import log from "~/utils/log";

import { createAnnotationService } from "./annotations";
import { createAuditService } from "./audit";
import { createLocalAdminService, type LocalAdminService } from "./auth/local-admin";
import type { HeadplaneConfig } from "./config/config-schema";
import { loadIntegration } from "./config/integration";
import { createDbClient } from "./db/client.server";
import { disabled, enabled, type Feature } from "./feature";
import {
  applyHeadplaneSettingsToConfig,
  createHeadplaneSettingsService,
} from "./headplane-settings";
import { createHeadscale, type HeadscaleClient } from "./headscale/api";
import { loadHeadscaleConfig } from "./headscale/config-loader";
import {
  createLiveStore,
  nodesResource,
  pendingRegistrationsResource,
  pendingRoutesResource,
  usersResource,
} from "./headscale/live-store";
import { type AgentManager, createAgentManager } from "./hp-agent";
import { createNotificationService } from "./notifications";
import { createOidcService, type OidcService } from "./oidc/provider";
import { createPolicyHistoryService } from "./policy-history";
import { createRejectedRouteService } from "./rejected-routes";
import { createAuthService, type Principal } from "./web/auth";
import { createJwtAuthService, type JwtAuthService } from "./web/jwt-auth";

export type AppContext = Awaited<ReturnType<typeof createAppContext>>;
export const agentsContext = createContext<AppContext["agents"]>();
export const annotationsContext = createContext<AppContext["annotations"]>();
export const appConfigContext = createContext<AppContext["config"]>();
export const auditContext = createContext<AppContext["audit"]>();
export const authContext = createContext<AppContext["auth"]>();
export const dbContext = createContext<AppContext["db"]>();
export const headplaneSettingsContext = createContext<AppContext["headplaneSettings"]>();
export const headscaleContext = createContext<AppContext["headscale"]>();
export const headscaleApiKeyContext = createContext<AppContext["headscaleApiKey"]>();
export const headscaleConfigContext = createContext<AppContext["hs"]>();
export const headscaleLiveStoreContext = createContext<AppContext["hsLive"]>();
export const integrationContext = createContext<AppContext["integration"]>();
export const localAdminContext = createContext<AppContext["localAdmin"]>();
export const jwtAuthContext = createContext<AppContext["jwtAuth"]>();
export const notificationsContext = createContext<AppContext["notifications"]>();
export const oidcContext = createContext<AppContext["oidc"]>();
export const policyHistoryContext = createContext<AppContext["policyHistory"]>();
export const rejectedRoutesContext = createContext<AppContext["rejectedRoutes"]>();
export const requestApiContext = createContext<AppContext["apiForRequest"]>();

export async function createAppContext(config: HeadplaneConfig) {
  const db = await createDbClient(join(config.server.data_path, "hp_persist.db"));
  const headplaneSettings = createHeadplaneSettingsService(db);
  const headplaneSettingsRow = await headplaneSettings.get();
  applyHeadplaneSettingsToConfig(config, headplaneSettingsRow);
  const annotations = createAnnotationService(db);
  const rejectedRoutes = createRejectedRouteService(db);
  const audit = createAuditService(db);
  const policyHistory = createPolicyHistoryService(db);
  const headscale = await createHeadscale({
    url: config.headscale.url,
    certPath: config.headscale.tls_cert_path,
  });

  // Resolve the Headscale API key: headscale.api_key takes precedence,
  // falling back to the deprecated oidc.headscale_api_key for compatibility.
  const headscaleApiKey = config.headscale.api_key ?? config.oidc?.headscale_api_key;

  const agents = await buildAgents(
    config,
    headscale.capabilities.preAuthKeysHaveStableIds,
    headscaleApiKey ? headscale.client(headscaleApiKey) : undefined,
    db,
  );

  // Build local admin first so mutually exclusive authentication modes cannot be combined.
  const localAdmin = buildLocalAdmin(config);
  const jwtAuth = buildJwtAuth(config, headscaleApiKey);
  const proxyAuthConfig = buildProxyAuthConfig(config, localAdmin);

  const auth = createAuthService({
    secret: config.server.cookie_secret,
    headscaleApiKey,
    jwtAuth: jwtAuth
      ? { service: jwtAuth, defaultRole: config.server.jwt_auth?.default_role }
      : undefined,
    proxyAuth: proxyAuthConfig
      ? {
          enabled: proxyAuthConfig.enabled,
          allowedCidrs: proxyAuthConfig.allowed_cidrs,
          trustedProxyCidrs: proxyAuthConfig.trusted_proxy_cidrs,
          ipHeader: proxyAuthConfig.ip_header,
          userHeader: proxyAuthConfig.user_header,
          emailHeader: proxyAuthConfig.email_header,
          nameHeader: proxyAuthConfig.name_header,
          pictureHeader: proxyAuthConfig.picture_header,
        }
      : undefined,
    db,
    cookie: {
      name: "_hp_auth",
      path: config.server.base_path,
      secure: config.server.cookie_secure,
      maxAge: config.server.cookie_max_age,
      domain: config.server.cookie_domain,
    },
  });
  const oidc = buildOidc(config, headscaleApiKey, localAdmin);

  const hsLive = createLiveStore([
    nodesResource,
    usersResource,
    pendingRegistrationsResource,
    pendingRoutesResource,
  ]);
  const notifications = createNotificationService({
    config: config.notifications,
    db,
    liveStore: hsLive,
    api: headscaleApiKey ? headscale.client(headscaleApiKey) : undefined,
  });
  const hs = await loadHeadscaleConfig(
    config.headscale.config_path,
    config.headscale.dns_records_path,
  );
  const integration = await loadIntegration(config.integration);

  // Disposers run in reverse-registration order on shutdown.
  const disposers: Array<() => Promise<void> | void> = [
    () => auth.stop(),
    () => hsLive.dispose(),
    () => notifications.dispose(),
    () => headscale.dispose(),
  ];
  if (agents.state === "enabled") {
    disposers.push(() => agents.value.dispose());
  }

  async function apiForRequest(
    request: Request,
  ): Promise<{ principal: Principal; api: HeadscaleClient }> {
    const principal = await auth.require(request);
    const apiKey = auth.getHeadscaleApiKey(principal);
    return { principal, api: headscale.client(apiKey) };
  }

  function startServices() {
    auth.start();
    notifications.start();
  }

  async function dispose() {
    for (const d of [...disposers].reverse()) {
      try {
        await d();
      } catch (error) {
        log.warn("server", "Error during shutdown: %s", String(error));
      }
    }
  }

  return {
    config,
    db,
    headplaneSettings,
    annotations,
    audit,
    jwtAuth,
    headscale,
    headscaleApiKey,
    agents,
    auth,
    localAdmin,
    notifications,
    oidc,
    policyHistory,
    rejectedRoutes,
    hsLive,
    hs,
    integration,
    apiForRequest,
    startServices,
    dispose,
  };
}

function buildLocalAdmin(config: HeadplaneConfig): Feature<LocalAdminService> {
  if (!config.user) {
    return disabled("Local administrator is not configured");
  }

  return enabled(
    createLocalAdminService({
      username: config.user.username,
      passwordHash: config.user.password,
    }),
  );
}

export function buildJwtAuth(
  config: HeadplaneConfig,
  headscaleApiKey: string | undefined,
): JwtAuthService | undefined {
  const jwtAuth = config.server.jwt_auth;
  if (!jwtAuth?.enabled) {
    return;
  }

  if (!headscaleApiKey) {
    throw new Error("server.jwt_auth requires headscale.api_key to be configured");
  }

  return createJwtAuthService({
    header: jwtAuth.header,
    issuer: jwtAuth.issuer,
    jwksEndpoint: jwtAuth.jwks_endpoint,
    audience: jwtAuth.audience,
    algorithms: jwtAuth.algorithms,
    logoutUrl: jwtAuth.logout_url,
  });
}

export function createRouterContext(ctx: AppContext) {
  const context = new RouterContextProvider();
  context.set(agentsContext, ctx.agents);
  context.set(annotationsContext, ctx.annotations);
  context.set(appConfigContext, ctx.config);
  context.set(auditContext, ctx.audit);
  context.set(authContext, ctx.auth);
  context.set(dbContext, ctx.db);
  context.set(headplaneSettingsContext, ctx.headplaneSettings);
  context.set(jwtAuthContext, ctx.jwtAuth);
  context.set(headscaleContext, ctx.headscale);
  context.set(headscaleApiKeyContext, ctx.headscaleApiKey);
  context.set(headscaleConfigContext, ctx.hs);
  context.set(headscaleLiveStoreContext, ctx.hsLive);
  context.set(integrationContext, ctx.integration);
  context.set(localAdminContext, ctx.localAdmin);
  context.set(notificationsContext, ctx.notifications);
  context.set(oidcContext, ctx.oidc);
  context.set(policyHistoryContext, ctx.policyHistory);
  context.set(rejectedRoutesContext, ctx.rejectedRoutes);
  context.set(requestApiContext, ctx.apiForRequest);
  return context;
}

export function createLoadContext(ctx: AppContext, request: Request, clientAddress?: string) {
  ctx.auth.registerRequestClientAddress(request, clientAddress);
  return createRouterContext(ctx);
}

function buildOidc(
  config: HeadplaneConfig,
  headscaleApiKey: string | undefined,
  localAdmin: Feature<LocalAdminService>,
): Feature<OidcService> {
  // Disable OIDC if local admin mode is active
  if (localAdmin.state === "enabled") {
    return disabled("OIDC is disabled in single local administrator mode");
  }

  if (!config.oidc) {
    return disabled("OIDC is not configured");
  }
  if (config.oidc.enabled === false) {
    return disabled("OIDC is disabled in the configuration");
  }
  if (!headscaleApiKey) {
    return disabled("OIDC requires headscale.api_key to be configured");
  }
  if (!config.server.base_url) {
    log.warn("config", "OIDC is disabled because `server.base_url` is not set");
    return disabled("OIDC requires server.base_url to be configured");
  }

  return enabled(
    createOidcService({
      issuer: config.oidc.issuer,
      clientId: config.oidc.client_id,
      clientSecret: config.oidc.client_secret,
      baseUrl: config.server.base_url,
      basePath: config.server.base_path,
      authorizationEndpoint: config.oidc.authorization_endpoint,
      tokenEndpoint: config.oidc.token_endpoint,
      userinfoEndpoint: config.oidc.userinfo_endpoint,
      endSessionEndpoint: config.oidc.end_session_endpoint,
      jwksUri: config.oidc.jwks_endpoint,
      tokenEndpointAuthMethod:
        config.oidc.token_endpoint_auth_method === "client_secret_jwt"
          ? undefined
          : config.oidc.token_endpoint_auth_method,
      usePkce: config.oidc.use_pkce,
      scope: config.oidc.scope,
      subjectClaims: config.oidc.subject_claims,
      roleClaim: config.oidc.role_claim,
      allowWeakRsaKeys: config.oidc.allow_weak_rsa_keys,
      extraParams: config.oidc.extra_params,
      profilePictureSource: config.oidc.profile_picture_source,
      postLogoutRedirectUri: config.oidc.post_logout_redirect_uri,
    }),
  );
}

function buildProxyAuthConfig(
  config: HeadplaneConfig,
  localAdmin: Feature<LocalAdminService>,
): typeof config.server.proxy_auth | undefined {
  // Disable proxy auth if local admin mode is active
  if (localAdmin.state === "enabled") {
    return undefined;
  }

  return config.server.proxy_auth;
}

async function buildAgents(
  config: HeadplaneConfig,
  supportsTagOnlyKeys: boolean,
  apiClient: HeadscaleClient | undefined,
  db: Awaited<ReturnType<typeof createDbClient>>,
): Promise<Feature<AgentManager>> {
  const agentConfig = config.integration?.agent;
  if (!agentConfig?.enabled) {
    return disabled("Agent is not enabled in the configuration");
  }
  if (!apiClient) {
    return disabled("Agent requires headscale.api_key to be configured");
  }
  if (!supportsTagOnlyKeys) {
    return disabled("Agent requires Headscale 0.28 or newer");
  }

  const manager = await createAgentManager(
    agentConfig,
    config.headscale,
    apiClient,
    supportsTagOnlyKeys,
    db,
  );
  if (!manager) {
    return disabled("Agent failed to initialize (see logs)");
  }
  return enabled(manager);
}
