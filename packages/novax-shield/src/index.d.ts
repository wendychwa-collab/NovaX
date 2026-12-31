export const ShieldDecision: Readonly<{ALLOW:'allow';WARN:'warn';BLOCK:'block'}>
export const ShieldSeverity: Readonly<{INFO:'info';LOW:'low';MEDIUM:'medium';HIGH:'high';CRITICAL:'critical'}>
export type ShieldIntent={chain:string;operation:string;to:string;amount?:string;assetContract?:string;decoded?:boolean;data?:string}
export type ShieldResult={decision:'warn'|'block';severity:'info'|'low'|'medium'|'high'|'critical';reason:string;blocking:boolean}
export class ShieldBlockedError extends Error { readonly result: ShieldResult }
export class ShieldConfirmationRequiredError extends Error { readonly reason: string }
export function evaluateTransaction(intent:ShieldIntent|null|undefined):ShieldResult
/** Executes only when Shield confirms a fully parsed transaction and a user callback returns literal true. */
export function executeWithShield<T>(args:{intent:ShieldIntent|null|undefined;onWarning?:(context:{intent:ShieldIntent;result:ShieldResult})=>Promise<boolean>|boolean;confirm?:(context:{intent:ShieldIntent;result:ShieldResult})=>Promise<boolean>|boolean;execute:()=>Promise<T>|T}):Promise<T>
