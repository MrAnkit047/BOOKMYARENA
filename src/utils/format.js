export const todayString = () => new Date().toISOString().split('T')[0];

export const formatCurrency = (amount) => `NPR ${amount.toLocaleString()}`;
