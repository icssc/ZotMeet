import type { MeetingsListResponse } from "@zotmeet/shared";
import { type ApiResource, useApiResource } from "@/hooks/use-api-resource";
import { getMeetings } from "@/lib/api/meetings";

/**
 * Loads the member's meetings for the Meetings tab through `GET /api/meetings`.
 * The web page does this on the server (`app/summary/page.tsx`); see
 * `useApiResource` for when the tab refetches.
 */
export function useMeetings(): ApiResource<MeetingsListResponse> {
	return useApiResource(getMeetings, "Failed to load meetings.");
}
