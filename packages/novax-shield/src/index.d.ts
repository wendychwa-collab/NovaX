export const ShieldDecision: Readonly<{ALLOW:'allow';WARN:'warn';BLOCK:'block'}>
export type ShieldIntent={chain:string;operation:string;to:string;amount?:string;assetContract?:string;decoded?:boolean;data?:string}
export type ShieldResult={decision:'allow'|'warn'|'block';reason:string}
export function evaluateTransaction(intent:ShieldIntent|null|undefined):ShieldResult
export function executeWithShield<T>(args:{intent:ShieldIntent;confirm:(context:{intent:ShieldIntent;result:ShieldResult})=>Promise<boolean>;execute:()=>Promise<T>|T}):Promise<T>
