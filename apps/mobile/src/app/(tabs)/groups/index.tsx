import { GroupsPage } from "@/components/groups/groups-page";
import { ResourceGate } from "@/components/ui/resource-gate";
import { useGroups } from "@/hooks/use-groups";

/** Route: `/groups` — counterpart to the web app's `app/groups/page.tsx`. */
export default function GroupsScreen() {
	const groups = useGroups();

	return (
		<ResourceGate title="Groups" noun="groups" resource={groups}>
			{(ready) => (
				<GroupsPage
					groups={ready.groups}
					onRefresh={ready.refresh}
					refreshing={ready.refreshing}
				/>
			)}
		</ResourceGate>
	);
}
