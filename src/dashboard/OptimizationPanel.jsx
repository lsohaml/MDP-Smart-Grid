function formatSchedule(ids) {
  return ids.length ? ids.join(" · ") : "No EVs selected";
}

export default function OptimizationPanel({ result, evAssets, slots, timeLabel }) {
  const sameSchedule = result.selectedIds.length === result.classicalIds.length
    && result.selectedIds.every((id) => result.classicalIds.includes(id));
  const agreementLabel = slots === 0 ? "NO SLOTS" : sameSchedule ? "MATCH" : "DIFFER";

  return (
    <section className="optimization-panel" aria-label="Classical and QAOA scheduling comparison">
      <header className="optimization-heading">
        <div><span className="section-kicker">EV SCHEDULING · {timeLabel}</span><h2>Charging plan</h2></div>
        <span className={`agreement-chip ${slots === 0 ? "idle" : sameSchedule ? "matched" : "different"}`}>
          {agreementLabel}
        </span>
      </header>
      <div className="slot-summary">
        <span>Available now</span>
        <b>{slots} of 4 charger slots</b>
      </div>
      <div className="optimizer-results">
        <article>
          <span>Classical exhaustive search</span>
          <b>{formatSchedule(result.classicalIds)}</b>
          <small>Priority score {result.classicalValue}</small>
        </article>
        <article className="qaoa-result">
          <span>{result.executed ? "QAOA · local statevector" : "QAOA · no run needed"}</span>
          <b>{formatSchedule(result.selectedIds)}</b>
          <small>Priority score {result.selectedValue}</small>
        </article>
      </div>
      <div className="ev-asset-list">
        {evAssets.map((vehicle) => <div className="ev-asset" key={vehicle.id}>
          <span><i className={vehicle.chargingKw ? "charging" : ""} />{vehicle.id}</span>
          <span>{Math.round(vehicle.soc * 100)}% · {vehicle.status}</span>
          <b>{vehicle.chargingKw ? vehicle.chargingKw + " kW" : "—"}</b>
        </div>)}
      </div>
      {result.executed
        ? <p className="quantum-note">
            QAOA p={result.depth}, {result.qubits} qubits · expected QUBO cost {result.expectedCost}
            {slots > 0 ? ` · ${result.feasibleShots.toLocaleString()} of ${result.shots.toLocaleString()} feasible samples` : ""}
          </p>
        : <p className="quantum-note">No charger capacity at this step, so both methods return an empty schedule.</p>}
      {result.usedProbabilityFallback && <p className="quantum-limit">No feasible schedule appeared in the finite sample; showing the most probable feasible state instead.</p>}
      <p className="quantum-limit">
        This is an ideal quantum-circuit simulation running on this computer, not a quantum processor. Matching a classical result does not show quantum advantage.
      </p>
    </section>
  );
}
