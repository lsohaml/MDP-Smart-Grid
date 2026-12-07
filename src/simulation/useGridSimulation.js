import { useEffect, useState } from "react";

export function useGridSimulation() {
  const [tick, setTick] = useState(0);

  useEffect(() => {
    const timer = window.setInterval(() => {
      setTick((current) => current + 1);
    }, 1000);

    return () => window.clearInterval(timer);
  }, []);

  const solarKw = 210 + 50 * Math.sin(tick / 12);
  const demandKw = 440 + 80 * Math.sin(tick / 20 + 1);
  const evChargingKw = 45 + 15 * Math.sin(tick / 8);
  const gridExchangeKw = demandKw + evChargingKw - solarKw;

  return {
    solarKw: Math.round(solarKw),
    demandKw: Math.round(demandKw),
    evChargingKw: Math.round(evChargingKw),
    gridExchangeKw: Math.round(gridExchangeKw),
  };
}