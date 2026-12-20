export interface PendingRegistration {
  authId: string;
  hostname: string;
  os: string;
  requestedTags: string[];
  machineKey: string;
  nodeKey: string;
  expiresAt: string;
}
