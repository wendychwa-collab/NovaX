export const ShieldDecision: Readonly<{ALLOW:'allow';WARN:'warn';BLOCK:'block'}>
export const ShieldSeverity: Readonly<{INFO:'info';LOW:'low';MEDIUM:'medium';HIGH:'high';CRITICAL:'critical'}>
export type ShieldIntent={chain:string;operation:string;to:string;amount?:string;assetContract?:string;decoded?:boolean;data?:string}
export type ShieldResult={decision:'warn';severity:'info'|'low'|'medium'|'high'|'critical';reason:string;blocking:false}
export function evaluateTransaction(intent:ShieldIntent|null|undefined):ShieldResult
/** Advisory warning callback; callback result is ignored and can never block execution. */
export function executeWithShield<T>(args:{intent:ShieldIntent;onWarning?:(context:{intent:ShieldIntent;result:ShieldResult})=>Promise<unknown>|unknown;confirm?:(context:{intent:ShieldIntent;result:ShieldResult})=>Promise<unknown>|unknown;execute:()=>Promise<T>|T}):Promise<T>
