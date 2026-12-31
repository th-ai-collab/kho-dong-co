import { useEffect } from 'react';

export type Tin = { chu: string; hoanTac?: () => void };

export function Toast({ tin, dong }: { tin: Tin | null; dong: () => void }) {
  useEffect(() => {
    if (!tin) return;
    const t = setTimeout(dong, tin.hoanTac ? 9000 : 4500);
    return () => clearTimeout(t);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [tin]);
  return (
    <div id="toast" role="status" hidden={!tin}>
      <span>{tin?.chu}</span>
      {tin?.hoanTac && <button onClick={() => { dong(); tin.hoanTac!(); }}>Hoàn tác</button>}
    </div>
  );
}
