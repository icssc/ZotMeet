import { MONTHS } from "../chrono/types";
import {
	type DashboardActionKind,
	getDashboardActionKind,
	isMeetingPast,
	type MeetingWithDates,
	type ScheduledMeetingBlock,
} from "./utils";

export interface DashboardActionItem<T> {
	meeting: T;
	kind: DashboardActionKind;
}

export interface DashboardUpcomingItem<T> {
	meeting: T;
	block: ScheduledMeetingBlock;
}

export interface DashboardModelInput<T extends MeetingWithDates> {
	meetings: T[];
	memberId: string;
	scheduledMeetingMap: Record<string, ScheduledMeetingBlock>;
	nowMs?: number;
}

export interface DashboardModel<T> {
	actionItems: DashboardActionItem<T>[];
	upcoming: DashboardUpcomingItem<T>[];
}

const MEETING_TIME_ZONE = "America/Los_Angeles";

function getZoneOffsetMs(instantMs: number, timeZone: string): number {
	const parts = new Intl.DateTimeFormat("en-US", {
		timeZone,
		hourCycle: "h23",
		year: "numeric",
		month: "numeric",
		day: "numeric",
		hour: "numeric",
		minute: "numeric",
		second: "numeric",
	}).formatToParts(new Date(instantMs));
	const get = (type: string) =>
		Number(parts.find((p) => p.type === type)?.value);
	const asUtc = Date.UTC(
		get("year"),
		get("month") - 1,
		get("day"),
		get("hour"),
		get("minute"),
		get("second"),
	);
	return asUtc - Math.floor(instantMs / 1000) * 1000;
}

function zonedWallTimeToMs(wallAsUtcMs: number, timeZone: string): number {
	const guess = wallAsUtcMs - getZoneOffsetMs(wallAsUtcMs, timeZone);
	return wallAsUtcMs - getZoneOffsetMs(guess, timeZone);
}

function getZonedDay(
	instant: Date,
	timeZone: string,
): [number, number, number] {
	const [y, mo, da] = new Intl.DateTimeFormat("en-CA", {
		timeZone,
		year: "numeric",
		month: "2-digit",
		day: "2-digit",
	})
		.format(instant)
		.split("-")
		.map(Number);
	return [y, mo, da];
}

export function buildDashboardModel<T extends MeetingWithDates>({
	meetings,
	memberId,
	scheduledMeetingMap,
	nowMs = Date.now(),
}: DashboardModelInput<T>): DashboardModel<T> {
	const scheduledDates: Record<string, number> = {};
	for (const [id, block] of Object.entries(scheduledMeetingMap)) {
		const [y, mo, da] = getZonedDay(block.scheduledDate, MEETING_TIME_ZONE);
		const [h = "0", min = "0", s = "0"] = block.scheduledFromTime.split(":");
		const wallAsUtcMs = Date.UTC(
			y,
			mo - 1,
			da,
			Number(h),
			Number(min),
			Number(s),
		);
		scheduledDates[id] = zonedWallTimeToMs(wallAsUtcMs, MEETING_TIME_ZONE);
	}
	const startOfTodayMs = new Date(nowMs).setHours(0, 0, 0, 0);

	const actionItems: DashboardActionItem<T>[] = [];
	for (const meeting of meetings) {
		const cutoffMs = meeting.scheduled ? nowMs : startOfTodayMs;
		if (isMeetingPast(meeting, scheduledDates, cutoffMs)) continue;
		const kind = getDashboardActionKind(meeting, memberId);
		if (kind) actionItems.push({ meeting, kind });
	}
	actionItems.sort(
		(a, b) => Number(a.kind === "schedule") - Number(b.kind === "schedule"),
	);

	const upcoming: DashboardUpcomingItem<T>[] = [];
	for (const meeting of meetings) {
		const block = scheduledMeetingMap[meeting.id];
		if (!meeting.scheduled || !block) continue;
		if (scheduledDates[meeting.id] < nowMs) continue;
		upcoming.push({ meeting, block });
	}
	upcoming.sort(
		(a, b) => scheduledDates[a.meeting.id] - scheduledDates[b.meeting.id],
	);

	return { actionItems, upcoming };
}

const UPCOMING_WEEKDAYS = [
	"SUN",
	"MON",
	"TUES",
	"WED",
	"THURS",
	"FRI",
	"SAT",
] as const;

export function formatUpcomingDate(scheduledDate: Date): {
	weekday: string;
	month: string;
	day: number;
} {
	return {
		weekday: UPCOMING_WEEKDAYS[scheduledDate.getUTCDay()] ?? "",
		month: MONTHS[scheduledDate.getUTCMonth()] ?? "",
		day: scheduledDate.getUTCDate(),
	};
}
