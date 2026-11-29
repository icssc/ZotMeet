import type { GroupsListResponse } from "@zotmeet/shared";
import { type ApiResource, useApiResource } from "@/hooks/use-api-resource";
import { getGroups } from "@/lib/api/groups";

/**
 * Loads the member's groups for the Groups tab through `GET /api/groups`.
 * The web page does this on the server (`app/groups/page.tsx`); see
 * `useApiResource` for when the tab refetches.
 */
export function useGroups(): ApiResource<GroupsListResponse> {
	return useApiResource(getGroups, "Failed to load groups.");
}
