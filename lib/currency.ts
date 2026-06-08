const symbols: Record<string, string> = {
  AED: "د.إ",
  AUD: "$",
  CAD: "$",
  EUR: "€",
  GBP: "£",
  INR: "₹",
  SGD: "$",
  USD: "$",
}

export function getCurrencySymbol(currency: string) {
  const code = currency.trim().toUpperCase()
  return symbols[code] ?? code
}

export function formatMoney(value: number, currency = "INR") {
  const symbol = getCurrencySymbol(currency)
  const amount = Number.isInteger(value) ? String(value) : value.toFixed(2)
  return symbol.length === 3 ? `${symbol} ${amount}` : `${symbol}${amount}`
}
