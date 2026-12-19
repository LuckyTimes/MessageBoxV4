export { WorkspacesModule } from './workspaces.module.js';
export {
  WorkspaceFacade,
  type ActiveWorkspace,
  type WorkspaceStateChange,
  type WorkspacePreparation,
  type WorkspaceActivation,
} from './application/workspace.facade.js';

export {
  WorkspacesProvisioningFacade,
  type ProvisionWorkspaceInput,
  type ProvisionWorkspaceOutcome,
} from './application/platform-provisioning-ledger.js';

export { WorkspacePrivacyIntents } from './application/privacy-intents.facade.js';
