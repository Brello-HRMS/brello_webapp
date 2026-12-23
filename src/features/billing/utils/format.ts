/** ₹1,234.50 — drops the paise when the amount is whole. */
export const formatRupees = (amount: number | string) => {
  const value = Number(amount) || 0;
  const whole = Number.isInteger(value);
  return `₹${value.toLocaleString('en-IN', {
    minimumFractionDigits: whole ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
};
