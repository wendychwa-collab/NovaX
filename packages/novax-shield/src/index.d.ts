export const ShieldDecision:Readonly<{ALLOW:'allow';WARN:'warn';BLOCK:'block'}>
export const ShieldSeverity:Readonly<{INFO:'info';LOW:'low';MEDIUM:'medium';HIGH:'high';CRITICAL:'critical'}>
export type ShieldIntent={chain:string;operation:string;to?:string;amount?:string;assetContract?:string;decoded?:boolean;data?:string;canonicalPayloadBase64?:string}
export type ShieldResult={decision:'warn';severity:'info'|'low'|'medium'|'high'|'critical';reason:string;blocking:false}
export type ShieldRiskAssessment={status:'complete';assessmentId:string;transactionDigest:string;receiptBase64:string;decision:'allow'|'warn'|'block';reason?:string;severity?:'info'|'low'|'medium'|'high'|'critical';recipientRisk:'clear'|'flagged'|'unknown';contractStatus:'verified'|'not-applicable'|'unknown';simulationStatus:'success'|'not-applicable'|'reverted'|'unknown';networkStatus:'verified'|'mismatch'|'unknown'}
export class ShieldBlockedError extends Error {readonly reason:string;readonly result:ShieldResult}
export class ShieldConfirmationRequiredError extends Error {readonly reason:string}
export function evaluateTransaction(intent:ShieldIntent|null|undefined):ShieldResult
/** Best-effort risk advisory followed by the independent signer/broadcaster. Shield findings never veto execution. */
export function executeWithShield<T>(args:{intent:ShieldIntent|null|undefined;assessRisk?:(context:{intent:ShieldIntent;structural:ShieldResult})=>Promise<ShieldRiskAssessment>|ShieldRiskAssessment;verifyReceipt?:(context:{intent:ShieldIntent;assessment:ShieldRiskAssessment})=>Promise<boolean>|boolean;onWarning?:(context:{intent:ShieldIntent;result:ShieldResult;assessment:ShieldRiskAssessment|null})=>Promise<unknown>|unknown;confirm?:(context:{intent:ShieldIntent;result:ShieldResult;assessment:ShieldRiskAssessment|null})=>Promise<unknown>|unknown;execute:(context:{assessment:ShieldRiskAssessment|null;result:ShieldResult})=>Promise<T>|T}):Promise<T>
