const QUBIT_COUNT = 4;
const SHOTS = 1024;

function bitCount(value) {
  let count = 0;
  while (value) {
    count += value & 1;
    value >>>= 1;
  }
  return count;
}

function makeCostFunction(candidates, slots) {
  const penalty = 40;
  return (state) => {
    let selectedValue = 0;
    for (let index = 0; index < candidates.length; index += 1) {
      if ((state >> index) & 1) {
        selectedValue += candidates[index].available ? candidates[index].priority : -1000;
      }
    }
    const slotError = bitCount(state) - slots;
    return -selectedValue + penalty * slotError * slotError;
  };
}

function statevector(gamma, beta, cost) {
  const size = 1 << QUBIT_COUNT;
  let real = new Float64Array(size).fill(1 / Math.sqrt(size));
  let imaginary = new Float64Array(size);

  for (let state = 0; state < size; state += 1) {
    const angle = gamma * cost(state);
    const cosine = Math.cos(angle);
    const sine = Math.sin(angle);
    const oldReal = real[state];
    const oldImaginary = imaginary[state];
    real[state] = oldReal * cosine + oldImaginary * sine;
    imaginary[state] = oldImaginary * cosine - oldReal * sine;
  }

  const cosine = Math.cos(beta);
  const sine = Math.sin(beta);
  for (let qubit = 0; qubit < QUBIT_COUNT; qubit += 1) {
    const bit = 1 << qubit;
    for (let state = 0; state < size; state += 1) {
      if (state & bit) continue;
      const paired = state | bit;
      const r0 = real[state];
      const i0 = imaginary[state];
      const r1 = real[paired];
      const i1 = imaginary[paired];
      real[state] = cosine * r0 + sine * i1;
      imaginary[state] = cosine * i0 - sine * r1;
      real[paired] = cosine * r1 + sine * i0;
      imaginary[paired] = cosine * i1 - sine * r0;
    }
  }

  return Float64Array.from(real, (value, index) => value * value + imaginary[index] * imaginary[index]);
}

function seededRandom(seed) {
  let value = seed >>> 0;
  return () => {
    value += 0x6d2b79f5;
    let next = value;
    next = Math.imul(next ^ (next >>> 15), next | 1);
    next ^= next + Math.imul(next ^ (next >>> 7), next | 61);
    return ((next ^ (next >>> 14)) >>> 0) / 4294967296;
  };
}

function classicalBest(candidates, slots) {
  const cost = makeCostFunction(candidates, slots);
  let bestState = 0;
  let bestCost = Infinity;
  for (let state = 0; state < 1 << candidates.length; state += 1) {
    if (bitCount(state) !== slots) continue;
    const score = cost(state);
    if (score < bestCost) {
      bestCost = score;
      bestState = state;
    }
  }
  return { state: bestState, value: -bestCost };
}

/** Run depth-one QAOA for the four charger decisions on a local statevector. */
export function runQaoaSchedule(candidates, slots, seed = 1) {
  const boundedSlots = Math.max(0, Math.min(QUBIT_COUNT, slots));
  if (boundedSlots === 0) {
    return {
      selectedIds: [],
      classicalIds: [],
      selectedValue: 0,
      classicalValue: 0,
      expectedCost: 0,
      shots: SHOTS,
      feasibleShots: SHOTS,
      usedProbabilityFallback: false,
      executed: false,
      depth: 1,
      qubits: QUBIT_COUNT,
    };
  }

  const cost = makeCostFunction(candidates, boundedSlots);
  const size = 1 << QUBIT_COUNT;
  let bestExpectedCost = Infinity;
  let bestProbabilities = new Float64Array(size);

  // Small deterministic angle sweep; the best expected QUBO cost is retained.
  for (let betaStep = 0; betaStep <= 12; betaStep += 1) {
    const beta = (Math.PI / 2) * (betaStep / 12);
    for (let gammaStep = 0; gammaStep < 48; gammaStep += 1) {
      const gamma = (2 * Math.PI * gammaStep) / 48;
      const probabilities = statevector(gamma, beta, cost);
      let expectedCost = 0;
      for (let state = 0; state < size; state += 1) expectedCost += probabilities[state] * cost(state);
      if (expectedCost < bestExpectedCost) {
        bestExpectedCost = expectedCost;
        bestProbabilities = probabilities;
      }
    }
  }

  const random = seededRandom(seed);
  const counts = new Uint16Array(size);
  for (let shot = 0; shot < SHOTS; shot += 1) {
    const sample = random();
    let cumulative = 0;
    for (let state = 0; state < size; state += 1) {
      cumulative += bestProbabilities[state];
      if (sample <= cumulative || state === size - 1) {
        counts[state] += 1;
        break;
      }
    }
  }

  let selectedState = -1;
  let feasibleShots = 0;
  for (let state = 0; state < size; state += 1) {
    if (bitCount(state) !== boundedSlots) continue;
    feasibleShots += counts[state];
    if (selectedState < 0 || counts[state] > counts[selectedState] ||
      (counts[state] === counts[selectedState] && cost(state) < cost(selectedState))) {
      selectedState = state;
    }
  }

  // With finite shots, choose the most probable feasible outcome if none landed
  // in the feasible set. This is still an outcome in the simulated distribution.
  const usedProbabilityFallback = feasibleShots === 0;
  if (usedProbabilityFallback) {
    for (let state = 0; state < size; state += 1) {
      if (bitCount(state) !== boundedSlots) continue;
      if (selectedState < 0 || bestProbabilities[state] > bestProbabilities[selectedState]) selectedState = state;
    }
  }

  const classical = classicalBest(candidates, boundedSlots);
  const idsFor = (state) => candidates.filter((_, index) => (state >> index) & 1).map((candidate) => candidate.id);
  return {
    selectedIds: idsFor(selectedState),
    classicalIds: idsFor(classical.state),
    selectedValue: candidates.reduce((sum, candidate, index) => sum + (((selectedState >> index) & 1 && candidate.available) ? candidate.priority : 0), 0),
    classicalValue: classical.value,
    expectedCost: Number(bestExpectedCost.toFixed(2)),
    shots: SHOTS,
    feasibleShots,
    usedProbabilityFallback,
    executed: true,
    depth: 1,
    qubits: QUBIT_COUNT,
  };
}
