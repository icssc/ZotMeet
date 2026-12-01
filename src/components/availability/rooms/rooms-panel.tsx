"use client";

import PlaceIcon from "@mui/icons-material/Place";
import { Chip, Typography } from "@mui/material";
import {
	formatMinutes,
	formatShortDayAndWindow,
	formatWindow,
	type RoomFit,
} from "@zotmeet/shared";
import { useMemo } from "react";
import { useShallow } from "zustand/shallow";
import { RoomPhotoTooltip } from "@/components/studyrooms/room-photo-tooltip";
import type { BestTimeRooms, StudyRoomFlow } from "@/hooks/use-study-room-flow";
import { useRoomFlowStore } from "@/store/useRoomFlowStore";
import { BookStep } from "./book-step";
import { RoomDetails } from "./room-details";
import { RoomStep } from "./room-step";
import { RoomsStepper } from "./rooms-stepper";
import { AvailableCount, StepCard } from "./step-card";
import { TimeStep } from "./time-step";

/** The chosen time on the room and book steps; mirrors the selected `TimeCard`. */
function SelectedTimeCard({
	time,
	timeZone,
	memberCount,
	onBack,
}: {
	time: BestTimeRooms;
	timeZone: string;
	memberCount: number;
	onBack: () => void;
}) {
	return (
		<StepCard direction="back" title="Select Time" onAction={onBack}>
			<Typography variant="body1" component="span" className="truncate">
				{formatShortDayAndWindow(time, timeZone)}
			</Typography>
			<AvailableCount free={time.freeMemberIds.length} total={memberCount} />
		</StepCard>
	);
}

/** The chosen room on the book step; mirrors its `RoomGroupCard`. */
function SelectedRoomCard({
	fit,
	timeZone,
	onBack,
}: {
	fit: RoomFit;
	timeZone: string;
	onBack: () => void;
}) {
	const { room, kind, window, minutes } = fit;
	return (
		<StepCard direction="back" title="Select Room" onAction={onBack}>
			<Typography variant="body1" component="span" className="truncate">
				{room.location}
			</Typography>
			<RoomDetails room={room} />
			{kind === "partial" && (
				<Typography variant="caption" color="textSecondary">
					Free {formatWindow(window, timeZone)} · {formatMinutes(minutes)}
				</Typography>
			)}
			<span className="flex pt-1">
				<RoomPhotoTooltip imageUrl={room.imageUrl} name={room.label}>
					<Chip
						icon={<PlaceIcon />}
						label={room.number}
						variant="outlined"
						aria-label={room.label}
					/>
				</RoomPhotoTooltip>
			</span>
		</StepCard>
	);
}

/**
 * "Find a study room": Time → Room → Book.
 * All its state lives in `useRoomFlowStore`, so it survives unmounting.
 */
export function RoomsPanel({
	flow,
	timeZone,
	onShowAttendees,
}: {
	flow: StudyRoomFlow;
	timeZone: string;
	onShowAttendees: () => void;
}) {
	const { step, setStep, selectedTimeId, selectedRoomKey } = useRoomFlowStore(
		useShallow((s) => ({
			step: s.step,
			setStep: s.setStep,
			selectedTimeId: s.selectedTimeId,
			selectedRoomKey: s.selectedRoomKey,
		})),
	);

	const time = useMemo(
		() => flow.times.find((t) => t.id === selectedTimeId) ?? null,
		[flow.times, selectedTimeId],
	);
	const fit = useMemo(
		() => time?.fits.find((f) => f.room.key === selectedRoomKey) ?? null,
		[time, selectedRoomKey],
	);
	// Until the time's rooms load, the room step can't tell "none free" from
	// "not fetched", and a failed lookup's Retry lives on the time step. So
	// while new availability removes the chosen time or room, or refetches its
	// rooms, show the step before, and come back once it's whole again.
	const shownStep =
		time?.status !== "ready" ? 0 : step === 2 && !fit ? 1 : step;

	return (
		<div className="flex min-h-0 flex-1 flex-col">
			<div className="flex shrink-0 flex-col gap-3 px-4 pt-4 pb-3">
				<RoomsStepper step={shownStep} onStepClick={setStep} />
			</div>

			<div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto overscroll-y-contain px-4 pb-4">
				{shownStep === 0 && (
					<TimeStep
						flow={flow}
						timeZone={timeZone}
						onShowAttendees={onShowAttendees}
					/>
				)}
				{shownStep === 1 && time && (
					<>
						<SelectedTimeCard
							time={time}
							timeZone={timeZone}
							memberCount={flow.memberCount}
							onBack={() => setStep(0)}
						/>
						<RoomStep time={time} timeZone={timeZone} />
					</>
				)}
				{shownStep === 2 && time && fit && (
					<>
						<SelectedTimeCard
							time={time}
							timeZone={timeZone}
							memberCount={flow.memberCount}
							onBack={() => setStep(0)}
						/>
						<SelectedRoomCard
							fit={fit}
							timeZone={timeZone}
							onBack={() => setStep(1)}
						/>
						<BookStep fit={fit} timeZone={timeZone} />
					</>
				)}
			</div>
		</div>
	);
}
