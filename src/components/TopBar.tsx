export function TopBar({ pill, onRestart }: { pill: string; onRestart: () => void }) {
  return (
    <header className="topbar">
      <div className="wordmark">
        the <strong>piano</strong> app
      </div>
      <div className="topbar-actions">
        <span className="source-pill tutorial">{pill}</span>
        <button type="button" className="ghost-btn" onClick={onRestart}>
          About this tutorial
        </button>
      </div>
    </header>
  );
}
