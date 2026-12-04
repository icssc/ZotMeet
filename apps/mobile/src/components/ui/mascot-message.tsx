import { Image, View } from "react-native";
import { Typography } from "@/components/ui/typography";
import { cn } from "@/lib/utils";

/**
 * Mobile-only: the mascot over an italic message, with an optional action
 * under it. The web repeats this markup inline in each empty state
 * (`components/groups/groups-page.tsx`, `components/summary/meetings.tsx`);
 * here every empty and status screen shares this one.
 */
export function MascotMessage({
	message,
	action,
	className,
}: {
	message: string;
	/** A button under the message, e.g. "Try Again". */
	action?: React.ReactNode;
	/** Positions the block, e.g. `py-24` in a list or `flex-1` on a screen. */
	className?: string;
}) {
	return (
		<View className={cn("items-center gap-3", className)}>
			<Image
				source={require("@/assets/images/mascot.png")}
				accessibilityLabel="mascot"
				style={{ width: 111, height: 111 }}
				resizeMode="contain"
			/>
			<Typography
				variant="h6"
				color="textSecondary"
				align="center"
				className="max-w-xs pt-2 font-figtree-italic"
			>
				{message}
			</Typography>
			{action}
		</View>
	);
}
