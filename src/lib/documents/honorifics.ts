// 宛名の敬称。DB の CHECK（clients.honorific / documents.recipient_honorific とも '御中','様'）と同じ集合。
// 取引先フォーム（33）と書類の宛先（34）で共用する単一の置き場。

export const HONORIFICS = ["御中", "様"] as const;
export type Honorific = (typeof HONORIFICS)[number];

/** 取引先の既定（会社あて）。DB の列既定値と同じ */
export const DEFAULT_CLIENT_HONORIFIC: Honorific = "御中";
