export function calculateSomatotype(input: any, bodyComp: any) {
  const { height, skinfolds } = input;
  const { weight } = input;

  // 1. Endomorphy
  const sumOfThree = skinfolds.triceps + skinfolds.subescapular + skinfolds.supraespinal;
  const endomorphy = -0.7182 + 0.1451 * sumOfThree - 0.00068 * (sumOfThree ** 2) + 0.0000014 * (sumOfThree ** 3);

  // 2. Mesomorphy
  const heightCm = height;
  const mesomorphy = 
    0.858 * input.diameters.humero +
    0.601 * input.diameters.femur +
    0.188 * input.perimeters.brazoContraido +
    0.161 * input.perimeters.pierna -
    0.131 * heightCm + 4.5;

  // 3. Ectomorphy (HWR - Height-Weight Ratio)
  const hwr = heightCm / Math.pow(weight, 1/3);
  let ectomorphy = 0;
  
  if (hwr >= 40.75) {
    ectomorphy = 0.732 * hwr - 28.58;
  } else if (hwr > 38.25 && hwr < 40.75) {
    ectomorphy = 0.463 * hwr - 17.63;
  } else {
    ectomorphy = 0.1;
  }

  const classification = classifySomatotype(endomorphy, mesomorphy, ectomorphy);

  return {
    endomorphy: Math.max(0.1, endomorphy),
    mesomorphy: Math.max(0.1, mesomorphy),
    ectomorphy: Math.max(0.1, ectomorphy),
    classification,
  };
}

function classifySomatotype(endo: number, meso: number, ecto: number): string {
  const dominant = Math.max(endo, meso, ecto);
  
  if (dominant === meso && meso - endo > 1 && meso - ecto > 1) {
    return 'Mesomorph';
  } else if (dominant === ecto && ecto - endo > 1 && ecto - meso > 1) {
    return 'Ectomorph';
  } else if (dominant === endo && endo - meso > 1 && endo - ecto > 1) {
    return 'Endomorph';
  } else if (meso > ecto && meso > endo) {
    return ecto > endo ? 'Meso-ectomorph' : 'Meso-endomorph';
  } else if (ecto > meso && ecto > endo) {
    return meso > endo ? 'Ecto-mesomorph' : 'Ecto-endomorph';
  } else {
    return 'Balanced';
  }
}
