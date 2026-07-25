export interface BodyCompositionInput {
  weight: number;
  height: number;
  skinfolds: {
    triceps: number;
    subescapular: number;
    supraespinal: number;
    abdominal: number;
    musloAnterior: number;
    piernaMedial: number;
  };
  diameters: {
    biacromial: number;
    biiliocrestideo: number;
    humero: number;
    femur: number;
  };
  perimeters: {
    brazoRelajado: number;
    brazoContraido: number;
    musloMedio: number;
    pierna: number;
  };
}

export interface BodyCompositionResult {
  muscle: { kg: number; pct: number };
  fat: { kg: number; pct: number };
  bone: { kg: number; pct: number };
  residual: { kg: number; pct: number };
  skin: { kg: number; pct: number };
  bmi: number;
  muscleToSkeletalRatio: number;
}

export function calculateBodyComposition(input: BodyCompositionInput): BodyCompositionResult {
  const { weight, height, skinfolds } = input;

  const sumOfSix =
    skinfolds.triceps +
    skinfolds.subescapular +
    skinfolds.supraespinal +
    skinfolds.abdominal +
    skinfolds.musloAnterior +
    skinfolds.piernaMedial;

  const skinMass = weight * 0.066; 
  const residualMass = weight * 0.20; 
  const boneMass = calculateBoneMass(input); 
  const fatMass = calculateFatMass(weight, sumOfSix); 
  const muscleMass = weight - (skinMass + residualMass + boneMass + fatMass);

  const bmi = weight / ((height / 100) ** 2);

  return {
    muscle: { kg: muscleMass, pct: (muscleMass / weight) * 100 },
    fat: { kg: fatMass, pct: (fatMass / weight) * 100 },
    bone: { kg: boneMass, pct: (boneMass / weight) * 100 },
    residual: { kg: residualMass, pct: (residualMass / weight) * 100 },
    skin: { kg: skinMass, pct: (skinMass / weight) * 100 },
    bmi,
    muscleToSkeletalRatio: muscleMass / boneMass,
  };
}

function calculateBoneMass(input: BodyCompositionInput): number {
  const { height, diameters } = input;
  const heightM = height / 100;
  const boneMass = 3.02 * Math.pow(heightM ** 2 * (diameters.humero + diameters.femur) * 400, 0.712);
  return boneMass;
}

function calculateFatMass(weight: number, sumOfSix: number): number {
  const bodyFatPct = (sumOfSix * 0.143) + 4.56;
  return (bodyFatPct / 100) * weight;
}
