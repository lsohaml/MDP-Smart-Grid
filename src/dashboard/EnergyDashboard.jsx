export default function EnergyDashboard({ metrics }) {
  const isExporting = metrics.gridExchangeKw < 0;

  const cardStyle = {
    padding: "12px",
    borderRadius: 10,
    background: "rgba(255,255,255,0.94)",
    color: "#18312b",
  };

  const items = [
    { label: "Solar generation", value: metrics.solarKw, color: "#d38b16" },
    { label: "City demand", value: metrics.demandKw, color: "#3d6fa5" },
    { label: "EV charging", value: metrics.evChargingKw, color: "#1976d2" },
    {
      label: isExporting ? "Grid export" : "Grid import",
      value: Math.abs(metrics.gridExchangeKw),
      color: isExporting ? "#25815b" : "#a94e3a",
    },
  ];

  return (
    <section
      aria-label="Simulated energy overview"
      style={{
        position: "absolute",
        top: 20,
        right: 20,
        width: 280,
        display: "grid",
        gap: 10,
        fontFamily: "Arial, sans-serif",
        pointerEvents: "none",
      }}
    >
      <header style={{ ...cardStyle, display: "flex", justifyContent: "space-between" }}>
        <strong>Energy overview</strong>
        <span style={{ fontSize: 11, color: "#557064" }}>SIMULATED</span>
      </header>

      {items.map((item) => (
        <div key={item.label} style={cardStyle}>
          <div style={{ color: "#60716b", fontSize: 13 }}>{item.label}</div>
          <strong style={{ color: item.color, fontSize: 22 }}>
            {item.value} kW
          </strong>
        </div>
      ))}
    </section>
  );
}