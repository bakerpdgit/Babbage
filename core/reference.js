function fraction(numerator, denominator = 1n) {
  let a = numerator < 0n ? -numerator : numerator;
  let b = denominator;

  while (b !== 0n) {
    [a, b] = [b, a % b];
  }

  return [numerator / a, denominator / a];
}

function add([leftNumerator, leftDenominator], [rightNumerator, rightDenominator]) {
  return fraction(
    leftNumerator * rightDenominator + rightNumerator * leftDenominator,
    leftDenominator * rightDenominator,
  );
}

function multiply([leftNumerator, leftDenominator], [rightNumerator, rightDenominator]) {
  return fraction(leftNumerator * rightNumerator, leftDenominator * rightDenominator);
}

// [CONCEIVED] Exact rational recurrence, independent of the engine and its store.
export function reference({ bootstrap = false, corrected = false, negate = true } = {}) {
  const results = bootstrap ? [] : [fraction(1n, 6n), fraction(-1n, 30n), fraction(1n, 42n)];

  for (let n = BigInt(results.length + 1); n <= 4n; n += 1n) {
    const lower = 2n * n - 1n;
    const upper = 2n * n + 1n;
    let sum = corrected ? fraction(-lower, 2n * upper) : fraction(-upper, 2n * lower);
    let coefficient = fraction(n);

    for (let index = 0; index < results.length; index += 1) {
      sum = add(sum, multiply(coefficient, results[index]));

      if (index + 1 < results.length) {
        const order = 2n * BigInt(index) + 1n;
        coefficient = multiply(
          coefficient,
          fraction((2n * n - order) * (2n * n - order - 1n), (order + 2n) * (order + 3n)),
        );
      }
    }

    const [numerator, denominator] = sum;
    results.push([negate ? -numerator : numerator, denominator]);
  }

  return results.map(([numerator, denominator]) =>
    denominator === 1n ? String(numerator) : `${numerator}/${denominator}`,
  );
}
