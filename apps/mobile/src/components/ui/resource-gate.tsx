import { useRouter } from "expo-router";
import { useColorScheme } from "nativewind";
import { ActivityIndicator, View } from "react-native";
import { Button } from "@/components/ui/button";
import { MascotMessage } from "@/components/ui/mascot-message";
import { Screen } from "@/components/ui/screen";
import type { ApiResource } from "@/hooks/use-api-resource";
import { colorsFor } from "@/lib/theme";

/**
 * Mobile-only: the status screen a tab shows until its `useApiResource` data
 * is ready. The web has no counterpart — its pages load on the server and
 * redirect a visitor to `/auth/login` — so a visitor here is pointed at the
 * Sign In tab instead, and the tab stays put rather than navigating away.
 */
export function ResourceGate<T extends object>({
	title,
	noun,
	resource,
	children,
}: {
	/** The tab's title, kept on the status screen so the header doesn't jump. */
	title: string;
	/** What the tab lists, as in "Loading meetings" / "Sign in to see your meetings." */
	noun: string;
	resource: ApiResource<T>;
	children: (
		ready: Extract<ApiResource<T>, { status: "ready" }>,
	) => React.ReactNode;
}) {
	const router = useRouter();
	const { colorScheme } = useColorScheme();

	if (resource.status === "ready") {
		return children(resource);
	}

	return (
		<Screen title={title}>
			{resource.status === "loading" ? (
				<View className="flex-1 items-center justify-center pb-16">
					<ActivityIndicator
						accessibilityLabel={`Loading ${noun}`}
						color={colorsFor(colorScheme).primary}
						size="large"
					/>
				</View>
			) : resource.status === "unauthorized" ? (
				<MascotMessage
					className="flex-1 justify-center pb-16"
					message={`Sign in to see your ${noun}.`}
					action={
						<Button
							variant="contained"
							label="Sign In"
							onPress={() => router.push("/profile")}
						/>
					}
				/>
			) : (
				<MascotMessage
					className="flex-1 justify-center pb-16"
					message={resource.error}
					action={
						<Button
							variant="outlined"
							label="Try Again"
							onPress={resource.reload}
						/>
					}
				/>
			)}
		</Screen>
	);
}
