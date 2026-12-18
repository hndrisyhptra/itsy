import type {Command} from './commands';
import type {State} from './domain';

export const PP_DRAFT_RESPONSE_MS=60000;
export const WORKFLOW_RESPONSE_MS=60000;
export const PP_SYNC_RESPONSE_MS=120000;
export function isProjectDraftSync(command:Command):boolean {
 return command.command==='saveProjectBundle'&&command.args[1]===false&&command.args[2]===true;
}
export function commandResponseMs(command:Command):number {
 return isProjectDraftSync(command)?PP_SYNC_RESPONSE_MS:isProjectDraftSave(command)?PP_DRAFT_RESPONSE_MS:commandTarget(command)?WORKFLOW_RESPONSE_MS:20000;
}
export type WorkspacePayload={state:State;revision:number;csrf?:string;confirmation?:unknown};

export function isProjectDraftSave(command:Command):boolean {
 return ['saveProject','saveProjectBundle'].includes(command.command)&&command.args[1]===false;
}

export function isWorkspacePayload(data:unknown):data is WorkspacePayload {
 if(!data||typeof data!=='object')return false;
 const d=data as Partial<WorkspacePayload>;
 return typeof d.revision==='number'&&Number.isSafeInteger(d.revision)&&d.revision>=0&&!!d.state&&typeof d.state==='object'&&Array.isArray(d.state.projects);
}

/** Existence alone is insufficient: only this actor's committed UUID proves this save. */
export function confirmsProjectSave(data:unknown,command:Command,requestId:string,expectedRevision:number):data is WorkspacePayload {
 if(!isProjectDraftSave(command)||!isWorkspacePayload(data)||!data.confirmation||typeof data.confirmation!=='object')return false;
 const proof=data.confirmation as Record<string,unknown>,target=command.args[0] as {id?:string}|undefined;
 return proof.requestId===requestId&&proof.command===command.command&&proof.expectedRevision===expectedRevision&&proof.projectId===target?.id
  &&Number.isSafeInteger(proof.resultingRevision)&&(proof.resultingRevision as number)>expectedRevision&&(proof.resultingRevision as number)<=data.revision
  &&typeof target?.id==='string'&&data.state.projects.some(p=>p?.id===target.id);
}

/** Exact target of commands that have a bounded, server-owned proof plus durable receipt. */
const COMMAND_COLLECTIONS:Record<string,'projects'|'deals'|'spks'|'terms'|'bapps'>={saveProject:'projects',saveProjectBundle:'projects',submitProjectBundle:'projects',decideProject:'projects',saveDeal:'deals',saveSpk:'spks',saveSpkFinance:'spks',saveIfProject:'terms',saveIfProjectDetail:'terms',saveReceipt:'terms',saveReceiptEvidence:'terms',saveBaEvidence:'terms',removeBaEvidenceFile:'terms',saveBarm:'terms',saveBappm:'terms',cancelPayment:'terms',saveTerm:'terms',submitFinanceTerm:'terms',decide:'terms',decideFinancePayment:'terms',attestBarp:'terms',prepareBapp:'terms',settleFinancePayment:'terms',recordApm:'terms',recordPayment:'terms',updatePaymentApm:'terms',attestBapp:'bapps'};
export function commandTarget(command:Command):{collection:'projects'|'deals'|'spks'|'terms'|'bapps';documentId:string}|null{

 const collection=Object.hasOwn(COMMAND_COLLECTIONS,command.command)?COMMAND_COLLECTIONS[command.command]:undefined,arg=command.args[0],id=arg&&typeof arg==='object'?(arg as {id?:unknown}).id:arg;
 return collection&&typeof id==='string'&&id!==''?{collection,documentId:id}:null;
}
export function confirmsCommand(data:unknown,command:Command,requestId:string,expectedRevision:number):data is WorkspacePayload{
 if(!isWorkspacePayload(data)||!data.confirmation||typeof data.confirmation!=='object')return false;
 const target=commandTarget(command),proof=data.confirmation as Record<string,unknown>;
 return !!target&&proof.requestId===requestId&&proof.command===command.command&&proof.expectedRevision===expectedRevision&&proof.documentId===target.documentId&&proof.collection===target.collection
  &&Number.isSafeInteger(proof.resultingRevision)&&(proof.resultingRevision as number)>expectedRevision&&(proof.resultingRevision as number)<=data.revision
  &&Array.isArray(data.state[target.collection])&&data.state[target.collection].some(d=>d.id===target.documentId);
}
