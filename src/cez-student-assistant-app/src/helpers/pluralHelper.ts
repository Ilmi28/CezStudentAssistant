export function formatPolishQuestionCount(count: number): string {
  if (count === 1) {
    return "1 pytanie";
  }

  const lastDigit = count % 10;
  const lastTwoDigits = count % 100;
  const usesFewForm =
    lastDigit >= 2 && lastDigit <= 4 && (lastTwoDigits < 10 || lastTwoDigits >= 20);

  return usesFewForm ? `${count} pytania` : `${count} pytań`;
}
