import { addDays, format, isSameDay, isValid, startOfDay } from "date-fns";
import { toZonedTime } from "date-fns-tz";
import { matchBuilding } from "@/lib/types/studyrooms";

/** UCI's zone: the study-rooms API takes and returns campus wall-clock times. */
export const CAMPUS_TIME_ZONE = "America/Los_Angeles";

/** Anteater API rejects room queries more than this many days past today. */
export const MAX_DAYS_AHEAD = 7;

/** First campus day the rooms API can be queried for, as a local-midnight Date.
 * Equivalent to today's date on campus.
 */
export function getFirstBookableDate(from: Date = new Date()): Date {
	return startOfDay(toZonedTime(from, CAMPUS_TIME_ZONE));
}

/** Last campus day the rooms API can be queried for, as a local-midnight Date. */
export function getLastBookableDate(from: Date = new Date()): Date {
	return addDays(getFirstBookableDate(from), MAX_DAYS_AHEAD);
}

/** Why `date` falls outside the API's booking window, or null if it's bookable. */
export function getBookableDateError(
	date: Date,
	now: Date = new Date(),
): string | null {
	if (date < getFirstBookableDate(now)) return "Date cannot be in the past.";
	if (date > getLastBookableDate(now))
		return `Date cannot be more than ${MAX_DAYS_AHEAD} days in advance.`;
	return null;
}

/** Error shown when the fallback search finds no rooms on any day it tried. */
export function getNoRoomsError(firstDay: Date, lastDay: Date): string {
	if (isSameDay(firstDay, lastDay))
		return `No rooms matching your filters available on ${format(firstDay, "MMM d")}.`;
	return `No rooms matching your filters available from ${format(firstDay, "MMM d")} to ${format(lastDay, "MMM d")}.`;
}

export type RoomSearchForm = {
	date: Date | null;
	startTime: Date | null;
	endTime: Date | null;
	location: string | null;
	capacityMin: string;
	capacityMax: string;
};

export type RoomSearchValidation =
	| { ok: false; error: string }
	| {
			ok: true;
			date: Date;
			startTime: Date;
			endTime: Date;
			/** Canonical building name, or null when no location was entered. */
			location: string | null;
	  };

/** Checks the study-room search form before it's submitted. */
export function validateRoomSearch(
	form: RoomSearchForm,
	now: Date = new Date(),
): RoomSearchValidation {
	const { date, startTime, endTime, location, capacityMin, capacityMax } = form;

	if (
		!date ||
		!startTime ||
		!endTime ||
		!isValid(date) ||
		!isValid(startTime) ||
		!isValid(endTime)
	) {
		return { ok: false, error: "Please select a date and time range." };
	}

	const dateError = getBookableDateError(date, now);
	if (dateError) return { ok: false, error: dateError };

	if (endTime <= startTime) {
		return { ok: false, error: "End time must be after start time." };
	}

	if (capacityMin && capacityMax && Number(capacityMin) > Number(capacityMax)) {
		return {
			ok: false,
			error: "Min capacity cannot be greater than max capacity.",
		};
	}

	let resolvedLocation: string | null = null;
	if (location?.trim()) {
		resolvedLocation = matchBuilding(location);
		if (!resolvedLocation) {
			return { ok: false, error: `No matching location for "${location}".` };
		}
	}

	return {
		ok: true,
		date,
		startTime,
		endTime,
		location: resolvedLocation,
	};
}

export const formatISOToLocalTime = (isoString: string): string => {
	return new Date(isoString)
		.toLocaleTimeString("en-US", {
			hour: "numeric",
			minute: "2-digit",
			hour12: true,
			timeZone: CAMPUS_TIME_ZONE,
		})
		.toLowerCase();
};

const HALF_HOUR_MS = 30 * 60 * 1000;

/** Round `from` up to the next 30-min boundary. Rolls to next day if needed. */
export function getNextHalfHour(from: Date = new Date()): Date {
	const d = new Date(from);
	const remainder = d.getMinutes() % 30;
	if (remainder === 0 && d.getSeconds() === 0 && d.getMilliseconds() === 0)
		return d;
	d.setMinutes(d.getMinutes() + (remainder === 0 ? 30 : 30 - remainder), 0, 0);
	return d;
}

/** Calendar day + clock from `time` (same semantics as date pickers + time pickers). */
export function mergeDateAndTime(date: Date, time: Date): Date {
	const d = new Date(date);
	d.setHours(
		time.getHours(),
		time.getMinutes(),
		time.getSeconds(),
		time.getMilliseconds(),
	);
	return d;
}

export type HalfHourInterval = { label: string; start: Date; end: Date };

/** One row of labels per half-hour block between start and end on `day` (local). */
export function buildHalfHourIntervals(
	day: Date,
	startTime: Date,
	endTime: Date,
): HalfHourInterval[] {
	const intervals: HalfHourInterval[] = [];
	const windowStart = mergeDateAndTime(day, startTime);
	const windowEnd = mergeDateAndTime(day, endTime);

	let current = windowStart;
	while (current < windowEnd) {
		const intervalEnd = new Date(
			Math.min(current.getTime() + HALF_HOUR_MS, windowEnd.getTime()),
		);
		intervals.push({
			label: formatISOToLocalTime(current.toISOString()),
			start: new Date(current),
			end: intervalEnd,
		});
		current = intervalEnd;
	}
	return intervals;
}

/** Slot start in [windowStart, windowEnd) — same rule as RoomResults. */
export function isSlotStartInQueryWindow(
	slotStartIso: string,
	windowStart: Date,
	windowEnd: Date,
): boolean {
	const t = new Date(slotStartIso);
	return t >= windowStart && t < windowEnd;
}

export function findSlotOverlappingInterval<
	T extends { start: string; end: string },
>(
	slots: T[],
	intervalStart: Date,
	intervalEnd: Date,
	windowStart: Date,
	windowEnd: Date,
): T | undefined {
	const candidates = slots.filter((s) =>
		isSlotStartInQueryWindow(s.start, windowStart, windowEnd),
	);
	const overlapping = candidates.filter((s) => {
		const ss = new Date(s.start);
		const se = new Date(s.end);
		return ss < intervalEnd && se > intervalStart;
	});
	overlapping.sort(
		(a, b) => new Date(a.start).getTime() - new Date(b.start).getTime(),
	);
	return overlapping[0];
}

/** Earliest-starting slot whose interval overlaps `[rangeStart, rangeEnd)`. */
export function findFirstSlotOverlappingRange<
	T extends { start: string; end: string },
>(slots: T[], rangeStart: Date, rangeEnd: Date): T | undefined {
	const overlapping = slots.filter((s) => {
		const ss = new Date(s.start);
		const se = new Date(s.end);
		return ss < rangeEnd && se > rangeStart;
	});
	overlapping.sort(
		(a, b) => new Date(a.start).getTime() - new Date(b.start).getTime(),
	);
	return overlapping[0];
}

// returns an array of formatted times in 30 min intervals
export const buildTimeArray = (
	slotStart: string,
	slotEnd: string,
): string[] => {
	const timestamps = [];

	const start = new Date(slotStart);
	const end = new Date(slotEnd);

	let current = start;
	while (current < end) {
		timestamps.push(formatISOToLocalTime(current.toISOString()));
		current = new Date(current.getTime() + HALF_HOUR_MS);
	}

	return timestamps;
};

export type SlotBucket<T> = {
	intervalLabel: string;
	intervalStart: Date;
	slots: T[];
};

// returns an array. each SlotBucket represents a 30 minute window.
// if a room uses 15-minute slots, two of them will fall under a single window
export function groupSlotsIntoIntervals<
	T extends { start: string; end: string },
>(slots: T[], intervals: HalfHourInterval[]): SlotBucket<T>[] {
	return intervals.map((interval) => {
		const matching = slots.filter((s) => {
			const ss = new Date(s.start);
			return ss >= interval.start && ss < interval.end;
		});
		matching.sort(
			(a, b) => new Date(a.start).getTime() - new Date(b.start).getTime(),
		);
		return {
			intervalLabel: interval.label,
			intervalStart: interval.start,
			slots: matching,
		};
	});
}
export const toLocalStr = (d: Date) => {
	const h = d.getHours();
	const m = d.getMinutes();
	return `${h % 12 || 12}:${m.toString().padStart(2, "0")}${h >= 12 ? "pm" : "am"}`;
};

const WINDOW_MS = 6 * 60 * 60 * 1000;

export function getDefaultWindow() {
	const now = new Date();
	const start = getNextHalfHour(now);

	const elevenPm = new Date(now);
	elevenPm.setHours(23, 0, 0, 0);

	if (start >= elevenPm) {
		const nextDay = new Date(now);
		nextDay.setDate(nextDay.getDate() + 1);
		nextDay.setHours(11, 0, 0, 0);
		const end = new Date(nextDay.getTime() + WINDOW_MS);
		return { start: nextDay, end };
	}

	const rawEnd = new Date(start.getTime() + WINDOW_MS);
	const end = rawEnd > elevenPm ? elevenPm : rawEnd;
	return { start, end };
}

export function getFreeUntil<
	T extends { start: string; end: string; isAvailable: boolean },
>(slots: T[], now: Date = new Date()): Date | null {
	const sorted = [...slots].sort(
		(a, b) => new Date(a.start).getTime() - new Date(b.start).getTime(),
	);
	const nowMs = now.getTime();
	const index = sorted.findIndex(
		(s) =>
			new Date(s.start).getTime() <= nowMs && nowMs < new Date(s.end).getTime(),
	);
	if (index === -1 || !sorted[index].isAvailable) return null;

	let end = new Date(sorted[index].end);
	for (let i = index + 1; i < sorted.length; i++) {
		const slot = sorted[i];
		if (!slot.isAvailable) break;
		if (new Date(slot.start).getTime() !== end.getTime()) break;
		end = new Date(slot.end);
	}
	return end;
}

/** "4th Floor" from API notes like "Located on the 4th Floor Drum.", if any. */
export function getRoomFloor(room: {
	description?: string;
	directions?: string;
}): string | null {
	for (const text of [room.description, room.directions]) {
		const match = text?.match(/\b(\d+(?:st|nd|rd|th))\s+floor\b/i);
		if (match) return `${match[1]} Floor`;
	}
	return null;
}

/**
 * The API query Quick Book sends: from the current half hour, so the slot
 * covering "now" is included, up to six hours later, capped at 11 PM (the
 * latest the libraries book). The API reads `dates`/`times` as campus wall
 * clock, so the window is built in CAMPUS_TIME_ZONE, not the browser's zone.
 * Null when it is already past 11 PM on campus.
 */
export function getQuickBookQuery(
	now: Date = new Date(),
): { date: string; timeRange: string } | null {
	// A Date whose local fields read as the campus wall clock.
	const campusNow = toZonedTime(now, CAMPUS_TIME_ZONE);
	const start = new Date(campusNow);
	start.setMinutes(campusNow.getMinutes() < 30 ? 0 : 30, 0, 0);

	const elevenPm = new Date(campusNow);
	elevenPm.setHours(23, 0, 0, 0);

	const rawEnd = new Date(start.getTime() + WINDOW_MS);
	const end = rawEnd > elevenPm ? elevenPm : rawEnd;
	if (end <= start) return null;

	return {
		date: format(start, "yyyy-MM-dd"),
		timeRange: `${toLocalStr(start)}-${toLocalStr(end)}`,
	};
}
