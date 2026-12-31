import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
	type BlockFillInput,
	calculateBlockFill,
	computeMaxAvailability,
	EMPTY_FILL,
} from "./group-fill";
import { ZotDate } from "./zotdate";

function slot(row: number): string {
	return new Date(Date.UTC(2026, 9, 5, 12, row * 15)).toISOString();
}

/** One day column where `rows[i]` lists who is in row `i`. */
function column(rows: string[][]): ZotDate {
	return new ZotDate(
		new Date(Date.UTC(2026, 9, 5)),
		0,
		1440,
		false,
		[],
		Object.fromEntries(rows.map((ids, row) => [slot(row), ids])),
	);
}

/** Each row's fill, wired the way the grid does it. */
function fills(
	available: string[][],
	ifNeeded: string[][],
	options: Partial<
		Pick<BlockFillInput, "selectedMembers" | "hoveredMember" | "showBestTimes">
	>,
) {
	const selectedMembers = options.selectedMembers ?? [];
	const maxAvailability = computeMaxAvailability(
		[column(available)],
		[column(ifNeeded)],
		selectedMembers,
	);
	return available.map((block, row) =>
		calculateBlockFill({
			block,
			ifNeededBlock: ifNeeded[row] ?? [],
			hoveredMember: options.hoveredMember ?? null,
			selectedMembers,
			numMembers: 4,
			showBestTimes: options.showBestTimes ?? false,
			maxAvailability,
		}),
	);
}

const solid = (ratio: number) => ({ solid: { ratio }, stripes: null });

// Row 0 is the group's peak (b, c, d); row 1 is a and b's.
const groupRows = [["b", "c", "d"], ["a", "b"], ["a"]];

describe("computeMaxAvailability", () => {
	it("counts everyone when no members are given", () => {
		assert.equal(computeMaxAvailability([column(groupRows)], []), 3);
	});

	it("counts only the given members (G1)", () => {
		assert.equal(
			computeMaxAvailability([column(groupRows)], [], ["a", "b"]),
			2,
		);
	});
});

describe("calculateBlockFill with selected members and best times", () => {
	it("fills only the selected members' peak, not the group's (G1, G2)", () => {
		assert.deepEqual(
			fills(groupRows, [], {
				selectedMembers: ["a", "b"],
				showBestTimes: true,
			}),
			[EMPTY_FILL, solid(1), EMPTY_FILL],
		);
	});

	it("falls back to the best partial overlap (G1, G2)", () => {
		assert.deepEqual(
			fills([["a", "c", "d"], ["b"], ["c"]], [], {
				selectedMembers: ["a", "b"],
				showBestTimes: true,
			}),
			[solid(0.5), solid(0.5), EMPTY_FILL],
		);
	});

	it("counts if-needed as free (G1, G2)", () => {
		assert.deepEqual(
			fills([["a"], ["a"], ["c", "d"]], [["b"], [], ["c"]], {
				selectedMembers: ["a", "b"],
				showBestTimes: true,
			}),
			[
				{ solid: { ratio: 0.5 }, stripes: { opacity: 0.5 } },
				EMPTY_FILL,
				EMPTY_FILL,
			],
		);
	});

	it("fills nothing when no selected member is ever free", () => {
		assert.deepEqual(
			fills([["c"], []], [], { selectedMembers: ["a"], showBestTimes: true }),
			[EMPTY_FILL, EMPTY_FILL],
		);
	});
});

describe("calculateBlockFill in the other modes", () => {
	it("shades every slot by the selected members without best times", () => {
		assert.deepEqual(fills(groupRows, [], { selectedMembers: ["a", "b"] }), [
			solid(0.5),
			solid(1),
			solid(0.5),
		]);
	});

	it("fills the group's peak with best times and no selection", () => {
		assert.deepEqual(fills(groupRows, [], { showBestTimes: true }), [
			solid(0.75),
			EMPTY_FILL,
			EMPTY_FILL,
		]);
	});

	it("shows a hovered member over best times", () => {
		assert.deepEqual(
			fills(groupRows, [], { hoveredMember: "a", showBestTimes: true }),
			[EMPTY_FILL, solid(1), solid(1)],
		);
	});
});
