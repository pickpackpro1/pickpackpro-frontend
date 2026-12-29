// Remembers the answer for each row while one screen is being drawn, so comparing every product with every
// box reads each box once instead of once per product. Create it inside the render: a new draw starts empty.
export const cacheByRow = (compute) => {
  const answers = new Map();

  return (row, index = -1) => {
    let answersForRow = answers.get(row);
    if (!answersForRow) {
      answersForRow = new Map();
      answers.set(row, answersForRow);
    }
    if (!answersForRow.has(index)) answersForRow.set(index, compute(row, index));
    return answersForRow.get(index);
  };
};
