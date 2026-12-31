import type { State } from '../sim/state.ts';
export const MACHINES: Record<number, [string, string, string, string]> = {
  41: ['Divert freight', 'POINTS SET', 'clang', '#75fceb'],
  43: ['Isolate feeds', 'FEED OFF', 'zap', '#faff5a'],
  46: ['Switch lines', 'ROUTE SET', 'clang', '#75fceb'],
  47: ['Restore links', 'TRACK LIVE', 'clang', '#75fceb'],
  34: ['Scrap sorters', 'SORTER DOWN', 'clang', '#ffab45'],
  35: ['Break water mains', 'MAIN OPEN  -4', 'splash', '#46dfee'],
  37: ['Cut power relays', 'RELAY OFF', 'zap', '#ffe456'],
};
export function targetLabel(s: State) {
  const obj = s.props.find((o) => o.k === 'target');
  return (
    MACHINES[s.mission]?.[0] ??
    (
      { board: 'Fell the billboards', spore: 'Burst the spore sacs', anchor: 'Cut the anchors' } as Record<
        string,
        string
      >
    )[obj?.s ?? ''] ??
    'Destroy depots'
  );
}
