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

export function buildDashboardModel<T extends MeetingWithDates>({
	meetings,
	memberId,
	scheduledMeetingMap,
	nowMs = Date.now(),
}: DashboardModelInput<T>): DashboardModel<T> {
	const scheduledDates: Record<string, number> = {};
	for (const [id, block] of Object.entries(scheduledMeetingMap)) {
		const d = block.scheduledDate;
		const [h = "0", min = "0", s = "0"] = block.scheduledFromTime.split(":");
		scheduledDates[id] = new Date(
			d.getUTCFullYear(),
			d.getUTCMonth(),
			d.getUTCDate(),
			Number(h),
			Number(min),
			Number(s),
		).getTime();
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
