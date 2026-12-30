export default function QueryError({retry}: {retry: () => void}) {
    return <span role="alert">
        Couldn’t load results. <button className="btn" onClick={() => retry()}>Retry</button>
    </span>;
}
