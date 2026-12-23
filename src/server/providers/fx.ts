import { cached, getJson } from "../cache";
/** Provider fares may arrive in the account's currency. Converts with the daily ECB reference rate. */
export async function toInr(currency: string) {
  if (currency === "INR") return 1;
  const { value } = await cached(`fx:${currency}`, 60 * 12, async () => (await getJson(`https://api.frankfurter.dev/v1/latest?base=${encodeURIComponent(currency)}&symbols=INR`)).rates.INR as number);
  return value;
}
