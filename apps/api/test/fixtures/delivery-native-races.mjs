import { OutgoingNativeRaces } from './outgoing-native-races.mjs';
/** Reuses actual PostgreSQL/ALS trace but targets only the final delivery mutation. */
export class DeliveryNativeRaces extends OutgoingNativeRaces {
  matches(scope) {
    const arm = this.arm;
    if (!arm || scope.tenantId !== arm.tenantId) return false;
    if (arm.operation !== 'send') return super.matches(scope);
    return (
      (scope.operationId.startsWith('delivery:apply:') ||
        scope.operationId.startsWith('delivery:retry:no-initiation:')) &&
      scope.locks.some((k) => k.namespace === 'messaging-command') &&
      scope.locks.some((k) => k.namespace === 'messaging-subject' && k.resourceId === arm.subjectId)
    );
  }
  installResponse(app) {
    app.use((request, response, next) => {
      const requestId = this.trace.requests.getStore()?.requestId;
      const end = response.end.bind(response);
      response.end = (...args) => {
        const committed = this.committed;
        if (
          committed &&
          request.method === 'POST' &&
          /^\/api\/v1\/messages\/[0-9a-f-]+\/retry\/?$/iu.test(request.url ?? '') &&
          requestId !== undefined &&
          committed.requestId === requestId
        ) {
          this.committed = null;
          request.socket.destroy();
          this.emit({
            type: 'dropped',
            pid: committed.pid,
            operationId: committed.operationId,
            requestId,
          });
          return response;
        }
        return end(...args);
      };
      next();
    });
  }
}
