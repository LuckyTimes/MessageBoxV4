import { randomUUID } from 'node:crypto';
import { z } from 'zod';
import { PlatformWorkspaceLifecyclePort, PlatformWorkspaceLifecycleRegistration, PlatformWorkspaceLifecycleScopePort, PlatformWorkspaceLifecycleWorkflow, type PlatformWorkspaceOperation, type PlatformWorkspaceInvocation } from './platform-workspace-lifecycle.js';
import { PlatformScopeRegistry, platformPrincipalLock } from './platform-control.adapter.js';
import type { PlatformControlScope } from './platform-control.js';
import { PinnedPlatformWorkflows } from './platform-provisioning.adapter.js';
import { Checkout, DatabasePool, ScopeRegistry } from './transaction.js';
import { executeControlWrite } from './control-write.transaction.js';
import { DatabaseUnavailableError } from './transaction-runner.js';
import { normalizeLocks, PostgresAdvisoryLocks } from './advisory-lock.adapter.js';
import type { TransactionScope } from './transaction-scope.js';

export class PlatformLifecycleRegistry implements PlatformWorkspaceLifecycleRegistration, PlatformWorkspaceLifecycleScopePort {
  private workflow: PlatformWorkspaceLifecycleWorkflow | undefined;
  private readonly relations=new WeakMap<TransactionScope,Readonly<{control:PlatformControlScope;operation:PlatformWorkspaceOperation}>>();
  constructor(private readonly controls:PlatformScopeRegistry,private readonly tenants:ScopeRegistry) {}
  registerWorkflow(workflow:PlatformWorkspaceLifecycleWorkflow):void {
    if(this.workflow)throw new DatabaseUnavailableError();this.workflow=workflow;
  }
  require():PlatformWorkspaceLifecycleWorkflow {
    if(!this.workflow)throw new DatabaseUnavailableError();return this.workflow;
  }
  open(scope:TransactionScope,control:PlatformControlScope,operation:PlatformWorkspaceOperation):void {this.relations.set(scope,{control,operation});}
  close(scope:TransactionScope):void {this.relations.delete(scope);}
  requireLifecycle(scope:TransactionScope):Readonly<{tenantId:string;principalId:string;operation:PlatformWorkspaceOperation}> {
    const relation=this.relations.get(scope);
    if(!relation)throw new DatabaseUnavailableError();
    const control=this.controls.entry(relation.control);const tenant=this.tenants.entry(scope);
    if(control.stage!=='workspace-lifecycle'||control.checkout!==tenant.checkout||tenant.binding.actorId!==control.principalId)throw new DatabaseUnavailableError();
    return Object.freeze({tenantId:scope.tenantId,principalId:control.principalId,operation:relation.operation});
  }
}
const invocationSchema=z.object({tenantId:z.uuid(),operation:z.enum(['workspace_lifecycle_read','workspace_suspend','workspace_resume'])});
const identitySchema=z.strictObject({principalId:z.uuid(),sessionDigest:z.string().regex(/^[0-9a-f]{64}$/)});
type Services=Readonly<{pool:DatabasePool;controls:PlatformScopeRegistry;tenants:ScopeRegistry;identities:PinnedPlatformWorkflows}>;
export class PostgresPlatformWorkspaceLifecycle extends PlatformWorkspaceLifecyclePort {
  private readonly locks=new PostgresAdvisoryLocks();
  constructor(private readonly services:Services,private readonly registry:PlatformLifecycleRegistry){super();}
  async execute(intent:unknown,signal?:AbortSignal):Promise<void>{
    const workflow=this.registry.require();const invocation=workflow.resolve(intent);
    const validated=invocationSchema.safeParse(invocation);
    const verifier=this.services.identities.requireVerifier();
    const identity=identitySchema.safeParse(verifier.resolve(invocation.admission));
    if(!validated.success||!identity.success)throw new DatabaseUnavailableError();
    const deadline=performance.now()+5000;
    await executeControlWrite(this.services.pool,5000,signal,async(checkout)=>{
      await this.locks.acquire(checkout.client,platformPrincipalLock(identity.data.principalId),{session:false,signal:checkout.controller.signal,deadline:Math.min(deadline,performance.now()+1000)});
      const control=this.services.controls.open({checkout,deadline,signal:checkout.controller.signal,...identity.data,stage:'workspace-lifecycle',deploymentId:'',intentKey:'',completionOperationId:null,ledgerCompleted:false,reservation:null},randomUUID());
      try{
        await verifier.revalidate(control,invocation.admission);
        await workflow.authorize(control,intent);
        await this.runTenant(checkout,control,invocation,intent);
        await verifier.revalidate(control,invocation.admission);
        await workflow.authorize(control,intent);
        this.services.controls.entry(control);
      }finally{this.services.controls.close(control);}
    });
  }
  private async runTenant(checkout:Checkout,control:PlatformControlScope,invocation:PlatformWorkspaceInvocation,intent:unknown):Promise<void>{
    const scope=await this.openTenant(checkout,control,invocation);
    this.registry.open(scope,control,invocation.operation);
    try{
      await this.registry.require().apply(control,scope,intent);
      this.registry.requireLifecycle(scope);
    }finally{
      this.registry.close(scope);this.services.tenants.close(scope);
      await checkout.client.query("SELECT set_config('messagebox.tenant_id','',true)");
    }
  }
  private async openTenant(checkout:Checkout,control:PlatformControlScope,invocation:PlatformWorkspaceInvocation):Promise<TransactionScope>{
    const entry=this.services.controls.entry(control);
    const scope:TransactionScope=Object.freeze({tenantId:invocation.tenantId,operationId:control.operationId,locks:Object.freeze([{rank:10,namespace:'tenant-authority',tenantId:invocation.tenantId,resourceId:invocation.tenantId,mode:invocation.operation==='workspace_lifecycle_read'?'shared':'exclusive'}] as const)});
    await this.locks.acquire(checkout.client,normalizeLocks(scope.locks,scope.tenantId),{session:false,signal:entry.signal,deadline:Math.min(entry.deadline,performance.now()+1000)});
    await checkout.client.query("SELECT set_config('messagebox.tenant_id',$1,true),set_config('messagebox.control_purpose','',true)",[scope.tenantId]);
    this.services.tenants.register(scope,{checkout,deadline:entry.deadline,signal:entry.signal,binding:{tenantId:scope.tenantId,actorId:entry.principalId},childActive:false});
    return scope;
  }
}
