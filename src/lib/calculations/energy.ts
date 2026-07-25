export function calculateEnergy(weight: number, height: number, age: number) {
  // Simple Harris-Benedict (males)
  const harrisBenedict = 66.5 + (13.75 * weight) + (5.003 * height) - (6.75 * age);
  const kleiber = 70 * Math.pow(weight, 0.75);

  return {
    harrisBenedict: Math.round(harrisBenedict),
    kleiber: Math.round(kleiber)
  };
}
