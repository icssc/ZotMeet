import { Meetings } from "@/components/summary/meetings";
import { ResourceGate } from "@/components/ui/resource-gate";
import { useMeetings } from "@/hooks/use-meetings";

/**
 * Route: `/` — the Meetings tab, the counterpart to the web app's
 * `app/summary/page.tsx`. The web page loads the member's meetings on the
 * server; here `useMeetings` fetches them over the API and `ResourceGate`
 * covers the loading, signed-out and error states.
 */
export default function MeetingsScreen() {
	const meetings = useMeetings();

	return (
		<ResourceGate title="Meetings" noun="meetings" resource={meetings}>
			{(ready) => (
				<Meetings
					meetings={ready.meetings}
					memberId={ready.memberId}
					onChanged={ready.reload}
					onRefresh={ready.refresh}
					refreshing={ready.refreshing}
				/>
			)}
		</ResourceGate>
	);
}
