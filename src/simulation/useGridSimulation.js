import { useEffect, useState } from "react";
import { runQaoaSchedule } from "./runQaoa";

const STEP_MINUTES = 5;
const STEP_HOURS = STEP_MINUTES / 60;
const EV_CHARGE_KW = 22;
const MAX_GRID_IMPORT_KW = 1050;
const GRID_RESERVE_KW = 60;

const batterySpecs = [
  { id: "BAT-01", name: "North battery", capacityKwh: 1500, maxPowerKw: 150 },
  { id: "BAT-02", name: "South battery", capacityKwh: 1500, maxPowerKw: 150 },
];

const evSpecs = [
  { id: "EV-01", name: "Fleet sedan", capacityKwh: 75, departureHour: 18, initialSoc: 0.34 },
  { id: "EV-02", name: "City taxi", capacityKwh: 82, departureHour: 20, initialSoc: 0.52 },
  { id: "EV-03", name: "Delivery van", capacityKwh: 95, departureHour: 22, initialSoc: 0.41 },
  { id: "EV-04", name: "Commuter car", capacityKwh: 70, departureHour: 23, initialSoc: 0.68 },
];

const clamp = (value, minimum, maximum) => Math.min(maximum, Math.max(minimum, value));

function initialState() {
  return {
    tick: 0,
    batterySoc: [0.72, 0.58],
    evSoc: evSpecs.map((vehicle) => vehicle.initialSoc),
  };
}

function createGridFrame(state, buildings) {
  const simMinutes = (10 * 60 + state.tick * STEP_MINUTES) % (24 * 60);
  const hour = simMinutes / 60;
  const daylight = clamp(Math.sin((Math.PI * (hour - 6)) / 12), 0, 1);
  const dailyDemand = 0.94 + 0.12 * Math.sin(((hour - 8) / 24) * Math.PI * 2)
    + 0.16 * Math.exp(-(((hour - 19) / 2.8) ** 2));

  const buildingLoads = {};
  let demandKw = 0;
  let rooftopSolarCapacityKw = 0;
  for (let index = 0; index < buildings.length; index += 1) {
    const building = buildings[index];
    const smallLocalVariation = 1 + 0.025 * Math.sin(state.tick * 0.17 + index * 0.71);
    const loadKw = Math.max(1, building.baseDemandKw * dailyDemand * smallLocalVariation);
    buildingLoads[building.id] = Number(loadKw.toFixed(1));
    demandKw += loadKw;
    rooftopSolarCapacityKw += building.rooftopSolarMaxKw;
  }

  const solarFarmKw = 520 * daylight * (0.94 + 0.06 * Math.sin(state.tick * 0.11));
  const rooftopSolarKw = rooftopSolarCapacityKw * daylight * 0.82;
  const windOneKw = 170 * (0.25 + 0.55 * ((Math.sin(state.tick * 0.13 + 0.7) + 1) / 2));
  const windTwoKw = 170 * (0.25 + 0.55 * ((Math.sin(state.tick * 0.13 + 2.4) + 1) / 2));
  const renewableKw = solarFarmKw + rooftopSolarKw + windOneKw + windTwoKw;

  let netLoadKw = demandKw - renewableKw;
  let batteryPowerKw = 0;
  const batteries = batterySpecs.map((spec, index) => {
    let powerKw = 0;
    const soc = state.batterySoc[index];
    if (netLoadKw > 0 && soc > 0.12) {
      powerKw = Math.min(spec.maxPowerKw, netLoadKw, ((soc - 0.12) * spec.capacityKwh * 0.94) / STEP_HOURS);
    } else if (netLoadKw < 0 && soc < 0.94) {
      powerKw = -Math.min(spec.maxPowerKw, -netLoadKw, ((0.94 - soc) * spec.capacityKwh) / (STEP_HOURS * 0.94));
    }

    netLoadKw -= powerKw;
    batteryPowerKw += powerKw;
    const nextSoc = clamp(
      soc - (powerKw * STEP_HOURS) / (spec.capacityKwh * (powerKw >= 0 ? 0.94 : 1 / 0.94)),
      0.12,
      0.94,
    );
    return { ...spec, soc: nextSoc, powerKw: Math.round(powerKw) };
  });

  const eligible = evSpecs.map((spec, index) => {
    let soc = state.evSoc[index];
    const previousMinute = (10 * 60 + Math.max(0, state.tick - 1) * STEP_MINUTES) % (24 * 60);
    const justDeparted = Math.floor(previousMinute / 60) < spec.departureHour && hour >= spec.departureHour;
    if (justDeparted) soc = 0.3 + (index % 2) * 0.08;
    const available = soc < 0.94;
    const hoursUntilDeparture = (spec.departureHour - hour + 24) % 24;
    const deadlineUrgency = Math.max(0, 5 - hoursUntilDeparture) * 5;
    const priority = available ? Math.round(12 + (1 - soc) * 24 + deadlineUrgency) : 0;
    return { ...spec, soc, available, priority };
  });

  const availableHeadroomKw = Math.max(0, MAX_GRID_IMPORT_KW - Math.max(0, netLoadKw) - GRID_RESERVE_KW);
  const availableVehicles = eligible.filter((vehicle) => vehicle.available).length;
  const availableSlots = Math.min(availableVehicles, evSpecs.length, Math.floor(availableHeadroomKw / EV_CHARGE_KW));
  const optimization = runQaoaSchedule(eligible, availableSlots, state.tick + 100);
  const evAssets = eligible.map((vehicle) => {
    const charging = optimization.selectedIds.includes(vehicle.id);
    const nextSoc = charging
      ? clamp(vehicle.soc + (EV_CHARGE_KW * STEP_HOURS) / vehicle.capacityKwh, 0, 0.94)
      : vehicle.soc;
    return {
      ...vehicle,
      soc: Number(nextSoc.toFixed(3)),
      chargingKw: charging ? EV_CHARGE_KW : 0,
      status: charging ? "Charging" : vehicle.available ? "Waiting" : "Ready",
    };
  });

  const evChargingKw = evAssets.reduce((sum, vehicle) => sum + vehicle.chargingKw, 0);
  const gridExchangeKw = netLoadKw + evChargingKw;
  const nextBatterySoc = batteries.map((battery) => battery.soc);
  const nextEvSoc = evAssets.map((vehicle) => vehicle.soc);
  const hourText = String(Math.floor(hour)).padStart(2, "0");
  const minuteText = String(Math.floor((hour % 1) * 60)).padStart(2, "0");

  return {
    tick: state.tick,
    simMinutes,
    timeLabel: hourText + ":" + minuteText,
    stepMinutes: STEP_MINUTES,
    buildingLoads,
    demandKw: Math.round(demandKw),
    solarFarmKw: Math.round(solarFarmKw),
    rooftopSolarKw: Math.round(rooftopSolarKw),
    solarKw: Math.round(solarFarmKw + rooftopSolarKw),
    windKw: Math.round(windOneKw + windTwoKw),
    generationAssets: [
      { id: "PV-FARM", name: "Solar field", kw: Math.round(solarFarmKw), maxKw: 520, color: "solar" },
      { id: "ROOFTOP-PV", name: "Rooftop solar", kw: Math.round(rooftopSolarKw), maxKw: Math.round(rooftopSolarCapacityKw * 0.82), color: "solar" },
      { id: "WT-01", name: "West wind turbine", kw: Math.round(windOneKw), maxKw: 170, color: "wind" },
      { id: "WT-02", name: "East wind turbine", kw: Math.round(windTwoKw), maxKw: 170, color: "wind" },
    ],
    batteries,
    batterySoc: Math.round((batteries.reduce((sum, battery) => sum + battery.soc, 0) / batteries.length) * 100),
    batteryPowerKw: Math.round(batteryPowerKw),
    evAssets,
    evChargingKw: Math.round(evChargingKw),
    availableSlots,
    maxGridImportKw: MAX_GRID_IMPORT_KW,
    gridExchangeKw: Math.round(gridExchangeKw),
    gridImportKw: Math.max(0, Math.round(gridExchangeKw)),
    gridExportKw: Math.max(0, Math.round(-gridExchangeKw)),
    overload: gridExchangeKw > MAX_GRID_IMPORT_KW,
    optimization,
    nextState: { tick: state.tick + 1, batterySoc: nextBatterySoc, evSoc: nextEvSoc },
  };
}

export function useGridSimulation(buildings) {
  const [frame, setFrame] = useState(() => createGridFrame(initialState(), buildings));

  useEffect(() => {
    const timer = window.setInterval(() => {
      setFrame((current) => createGridFrame(current.nextState, buildings));
    }, 2000);
    return () => window.clearInterval(timer);
  }, [buildings]);

  return frame;
}
