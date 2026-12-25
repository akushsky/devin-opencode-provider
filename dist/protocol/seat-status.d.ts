/**
 * Seat plan snapshot from `SeatManagementService/GetUserStatus`.
 * Field numbers are the Cascade seat proto: response #1 UserStatus, #2 PlanInfo.
 * UserStatus #13 is PlanStatus. PlanInfo #2 is plan_name; monthly grants are
 * #12 prompt / #13 flow / #14 flex. PlanStatus balances are #6 used prompt,
 * #8 available prompt, #5/#9 flow, #7/#4 flex, #3 plan_end, #14/#15 quota percents.
 * Chat must not fail when this RPC fails.
 */
export type CreditBucket = {
    limit?: number;
    used?: number;
    available?: number;
};
export type SeatSnapshot = {
    planName?: string;
    teamsTier?: number;
    promptCredits?: CreditBucket;
    flowCredits?: CreditBucket;
    flexCredits?: CreditBucket;
    planEndMs?: number;
    dailyQuotaRemainingPercent?: number;
    weeklyQuotaRemainingPercent?: number;
    dailyQuotaResetAtUnix?: number;
    weeklyQuotaResetAtUnix?: number;
};
export declare function currentSeatSnapshot(host?: string): SeatSnapshot | undefined;
export declare function clearSeatSnapshot(): void;
export declare function parseSeatSnapshot(buf: Uint8Array): SeatSnapshot | null;
export declare function formatSeatSnapshot(snapshot: SeatSnapshot): string;
export declare function fetchSeatSnapshot(apiKey: string, host: string, signal?: AbortSignal): Promise<SeatSnapshot | null>;
