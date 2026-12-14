export default function EnergyDashboard({ metrics }) {
  const exporting = metrics.gridExchangeKw < 0;
  const items = [
    { label: "Building demand", value: metrics.demandKw, unit: "kW", accent: "demand" },
    { label: "Renewable supply", value: metrics.solarKw + metrics.windKw, unit: "kW", accent: "sun" },
    { label: "EV charging", value: metrics.evChargingKw, unit: "kW", accent: "ev" },
    { label: exporting ? "Grid export" : "Grid import", value: Math.abs(metrics.gridExchangeKw), unit: "kW", accent: "grid" },
  ];

  return (
    <section className="energy-panel" aria-label="Simulated energy overview">
      <header className="energy-heading">
        <div><span className="section-kicker">CITY NETWORK · {metrics.timeLabel}</span><h2>Energy overview</h2></div>
        <span className="simulated-label"><i /> SIMULATED</span>
      </header>
      <div className="energy-grid">
        {items.map((item) => (
          <article className={`metric-card ${item.accent}`} key={item.label}>
            <span className="metric-label">{item.label}</span>
            <strong>{item.value}<small> {item.unit}</small></strong>
            <span className="metric-indicator"><i /></span>
          </article>
        ))}
      </div>

      <div className="asset-generation">
        <div className="asset-generation-heading">GENERATION ASSETS <span>{metrics.solarKw} kW solar · {metrics.windKw} kW wind</span></div>
        {metrics.generationAssets.map((asset) => {
          const percent = asset.maxKw > 0 ? Math.min(100, (asset.kw / asset.maxKw) * 100) : 0;
          return <div className="asset-row" key={asset.id}>
            <span>{asset.name}</span><b>{asset.kw} kW</b>
            <i className={`asset-bar ${asset.color}`}><em style={{ width: `${percent}%` }} /></i>
          </div>;
        })}
      </div>

      <div className="storage-assets">
        <div className="asset-generation-heading">BATTERY STORAGE <span>{metrics.batteryPowerKw > 0 ? "discharging" : metrics.batteryPowerKw < 0 ? "charging" : "idle"}</span></div>
        {metrics.batteries.map((battery) => <div className="storage-row" key={battery.id}>
          <span>{battery.id} · {battery.name}</span>
          <b>{Math.round(battery.soc * 100)}% <small>{battery.powerKw > 0 ? "↓" : battery.powerKw < 0 ? "↑" : "·"} {Math.abs(battery.powerKw)} kW</small></b>
          <i><em style={{ width: `${Math.round(battery.soc * 100)}%` }} /></i>
        </div>)}
      </div>

      <footer className={`grid-capacity ${metrics.overload ? "overload" : ""}`}>
        <span>{metrics.overload ? "Import limit exceeded" : "Feeder import limit"}</span>
        <b>{metrics.gridImportKw} / {metrics.maxGridImportKw} kW</b>
      </footer>
    </section>
  );
}
