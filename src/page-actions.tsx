/**
 * Per-page actions for the bar beside the phone Nav button. A page opts in by
 * calling usePageActions with the controls it wants there; pages that don't
 * get no bar.
 *
 * Two contexts: pages only see the setter, which never changes, so setting
 * actions re-renders the bar and nothing else. The provider's children come
 * from its parent, so its own state changes don't re-render the page either.
 */
import { createContext, useContext, useEffect, useState, type ReactNode } from 'react';

const SetActions = createContext<(node: ReactNode) => void>(() => {});
const Actions = createContext<ReactNode>(null);

export const PageActionsProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
	const [actions, setActions] = useState<ReactNode>(null);
	return (
		<SetActions.Provider value={setActions}>
			<Actions.Provider value={actions}>{children}</Actions.Provider>
		</SetActions.Provider>
	);
};

/** Put these controls in the page-actions bar while this page is showing. */
export function usePageActions(node: ReactNode): void {
	const set = useContext(SetActions);
	// Every render, so the bar always shows the page's current state.
	useEffect(() => set(node));
	useEffect(() => () => set(null), [set]);
}

export function usePageActionsSlot(): ReactNode {
	return useContext(Actions);
}
