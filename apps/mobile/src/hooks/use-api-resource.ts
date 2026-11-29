import { useFocusEffect } from "expo-router";
import { useCallback, useEffect, useRef, useState } from "react";
import { ApiError } from "@/lib/api/client";
import { useAuthStore } from "@/store/useAuthStore";

/**
 * Mobile-only: the web loads its tab pages on the server, fresh on every
 * navigation (`app/summary/page.tsx`, `app/groups/page.tsx`). A tab here
 * fetches over `/api` instead and refetches at the moments a navigation
 * would have: when the tab regains focus (coming back from a detail screen,
 * or the app returning to the foreground), when the signed-in user changes,
 * on `reload` (the web's `router.refresh()`), and on `refresh` for
 * pull-to-refresh. A refetch of data already showing keeps it on screen
 * (`refreshing`) rather than flashing back to the spinner, and a failed one
 * keeps the last good data instead of swapping it for the error screen.
 */

export type ApiResourceState<T> =
	| { status: "loading" }
	| ({ status: "ready" } & T)
	/** No credential the server accepts — the web redirects to login here. */
	| { status: "unauthorized" }
	| { status: "error"; error: string };

export type ApiResource<T> = ApiResourceState<T> & {
	reload: () => void;
	refresh: () => Promise<void>;
	/** A refetch is in flight behind already-rendered data. */
	refreshing: boolean;
};

/**
 * @param fetcher Must be stable (a module-level `lib/api/*` function): its
 *   identity is a dependency of the fetch, so an inline arrow would refetch
 *   on every render.
 * @param fallbackError Shown when the failure carries no message of its own.
 */
export function useApiResource<T extends object>(
	fetcher: () => Promise<T>,
	fallbackError: string,
): ApiResource<T> {
	const [state, setState] = useState<ApiResourceState<T>>({
		status: "loading",
	});
	const [refreshing, setRefreshing] = useState(false);
	const [attempt, setAttempt] = useState(0);
	const userId = useAuthStore((s) => s.user?.id ?? null);
	// Skips the focus effect's fetch on first focus, which the mount effect
	// already covers.
	const mounted = useRef(false);
	/**
	 * Ticket of the newest request. Four things fetch — mount, a `userId`
	 * change, `reload`, and a focus or pull-to-refresh — and any of them can be
	 * in flight when the next one starts, so responses can land out of order.
	 * Only the newest request may write state; everything older is a stale
	 * answer to a question nobody is asking any more.
	 */
	const latestRequest = useRef(0);

	const load = useCallback(
		async (quiet: boolean) => {
			const ticket = ++latestRequest.current;
			// Read from the store rather than from a dependency, which would
			// change this callback's identity and make the focus effect refetch on
			// every sign-in. Guarding on the user as well as the ticket means a
			// response may only describe the person who is signed in now.
			const requestUserId = useAuthStore.getState().user?.id ?? null;
			const isCurrent = () =>
				latestRequest.current === ticket &&
				(useAuthStore.getState().user?.id ?? null) === requestUserId;

			if (quiet) setRefreshing(true);
			else setState({ status: "loading" });
			try {
				const data = await fetcher();
				if (isCurrent()) setState({ status: "ready", ...data });
			} catch (error: unknown) {
				if (!isCurrent()) return;
				if (error instanceof ApiError && error.status === 401) {
					setState({ status: "unauthorized" });
				} else {
					setState((prev) =>
						quiet && prev.status === "ready"
							? prev
							: {
									status: "error",
									error: error instanceof Error ? error.message : fallbackError,
								},
					);
				}
			} finally {
				// Whoever is newest owns the spinner and will clear it when it
				// settles; clearing it here too would hide a refetch still running.
				if (isCurrent()) setRefreshing(false);
			}
		},
		[fetcher, fallbackError],
	);

	// `attempt` and `userId` are the real inputs: `reload` bumps `attempt` to
	// fetch again, and a sign-in or sign-out changes `userId`. Going through
	// `load` rather than calling `fetcher` directly is what makes the ticket
	// authoritative — a fetch outside it would not supersede one already
	// running, and could be overwritten by it.
	useEffect(() => {
		// Read so both count as used: the values are the trigger, not an input
		// `load` needs — it takes the current user from the store.
		void attempt;
		void userId;

		void load(false);
		// Retires the request on unmount as well as before the next run.
		return () => {
			latestRequest.current += 1;
		};
	}, [attempt, userId, load]);

	useFocusEffect(
		useCallback(() => {
			if (!mounted.current) {
				mounted.current = true;
				return;
			}
			void load(true);
		}, [load]),
	);

	const reload = useCallback(() => setAttempt((n) => n + 1), []);
	const refresh = useCallback(() => load(true), [load]);

	return { ...state, reload, refresh, refreshing };
}
