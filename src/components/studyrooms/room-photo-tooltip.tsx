"use client";

import { Tooltip, type TooltipProps, Typography } from "@mui/material";
import Image from "next/image";
import { useState } from "react";

function RoomPhoto({ src, name }: { src: string; name: string }) {
	const [failed, setFailed] = useState(false);

	return (
		<div className="flex w-56 flex-col gap-1 py-1">
			{!failed && (
				<Image
					src={src}
					alt={`Photo of ${name}`}
					width={224}
					height={168}
					loading="eager"
					onError={() => setFailed(true)}
					className="aspect-[4/3] rounded bg-white/10 object-cover"
				/>
			)}
			<Typography variant="caption" component="span">
				{name}
			</Typography>
		</div>
	);
}

export function RoomPhotoTooltip({
	imageUrl,
	name,
	placement = "top",
	touchDelay,
	children,
}: {
	imageUrl: string | null;
	name: string;
	placement?: TooltipProps["placement"];
	touchDelay?: number;
	children: TooltipProps["children"];
}) {
	if (!imageUrl) return children;

	return (
		<Tooltip
			describeChild
			enterTouchDelay={touchDelay}
			leaveTouchDelay={4000}
			placement={placement}
			title={<RoomPhoto src={imageUrl} name={name} />}
		>
			{children}
		</Tooltip>
	);
}
