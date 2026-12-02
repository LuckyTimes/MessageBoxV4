import {
  LoginWorkspaceView,
  useLoginWorkspace,
  type LoginWorkspaceCallbacks,
} from '#features/login-workspace-ui';

export function Page(callbacks: LoginWorkspaceCallbacks): React.JSX.Element {
  const model = useLoginWorkspace(callbacks);
  return <LoginWorkspaceView {...model} />;
}
