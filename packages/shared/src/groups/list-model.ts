import type { GroupListItem } from "./schema";

/**
 * The groups list as both apps show it: a search box, three filter chips with
 * counts, an "Action Required" section and the rest. The web's `GroupsPage`
 * (`src/components/groups/groups-page.tsx`) and the Expo app's
 * (`apps/mobile/src/components/groups/groups-page.tsx`) each wrap this one
 * pure function in a `useMemo`, so their search and filters cannot drift.
 */

export const GROUPS_LIST_FILTERS = ["all", "created", "upcoming"] as const;
export type GroupsListFilter = (typeof GROUPS_LIST_FILTERS)[number];

export const GROUPS_LIST_FILTER_LABELS: Record<GroupsListFilter, string> = {
	all: "All",
	created: "By You",
	upcoming: "Upcoming",
};

export type GroupForList = Pick<
	GroupListItem,
	"name" | "isCreator" | "upcomingMeetingName" | "needsAvailability"
>;

export interface GroupsListModel<T extends GroupForList> {
	/** Chip counts, taken after the search but before the active filter. */
	counts: Record<GroupsListFilter, number>;
	/** Every group matching the search and filter, in display order. */
	groups: T[];
	/** The `groups` still waiting on the member's availability. */
	actionRequired: T[];
	/** The other `groups`. */
	rest: T[];
	/** The member has no groups at all. */
	isEmpty: boolean;
	/** The member has groups, but none match the search and filter. */
	isFilteredEmpty: boolean;
}

function matchesFilter(group: GroupForList, filter: GroupsListFilter) {
	if (filter === "created") return group.isCreator;
	if (filter === "upcoming") return Boolean(group.upcomingMeetingName);
	return true;
}

/** Groups needing availability first, then ones with an upcoming meeting. */
function displayPriority(group: GroupForList) {
	if (group.needsAvailability) return 0;
	if (group.upcomingMeetingName) return 1;
	return 2;
}

export function buildGroupsListModel<T extends GroupForList>({
	groups,
	search,
	filter,
}: {
	groups: T[];
	search: string;
	filter: GroupsListFilter;
}): GroupsListModel<T> {
	const query = search.trim().toLowerCase();
	const searched = query
		? groups.filter((group) => group.name.toLowerCase().includes(query))
		: groups;

	const count = (f: GroupsListFilter) =>
		searched.filter((group) => matchesFilter(group, f)).length;
	const counts = {
		all: count("all"),
		created: count("created"),
		upcoming: count("upcoming"),
	};

	// `filter` returns a fresh array, so sorting it in place is safe.
	const filtered = searched
		.filter((group) => matchesFilter(group, filter))
		.sort((a, b) => displayPriority(a) - displayPriority(b));

	const isEmpty = groups.length === 0;
	return {
		counts,
		groups: filtered,
		actionRequired: filtered.filter((group) => group.needsAvailability),
		rest: filtered.filter((group) => !group.needsAvailability),
		isEmpty,
		isFilteredEmpty: !isEmpty && filtered.length === 0,
	};
}
