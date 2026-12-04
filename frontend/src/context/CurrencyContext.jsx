import { createContext, useContext, useEffect, useMemo, useState } from "react";
import { catalogApi } from "../services";
import { formatMoney } from "../utils/format";

const CurrencyContext = createContext(null);

/**
 * Display currency toggle. Amounts are stored in each property's own currency (usually USD).
 * When the visitor picks RWF, USD amounts are converted with an indicative rate from the API
 * and labelled as approximate. The property's currency is always what applies to the booking.
 */
export function CurrencyProvider({ children }) {
  const [display, setDisplay] = useState(() => localStorage.getItem("rsf_currency") || "USD");
  const [rate, setRate] = useState(null);
  const [paymentsEnabled, setPaymentsEnabled] = useState(false);

  useEffect(() => {
    catalogApi.config()
      .then((c) => { setRate(Number(c.usd_to_rwf_rate)); setPaymentsEnabled(!!c.payments_enabled); })
      .catch(() => setRate(null));
  }, []);

  const value = useMemo(() => {
    const choose = (c) => { setDisplay(c); localStorage.setItem("rsf_currency", c); };
    /** Format an amount given in `currency`, converting for display when needed. */
    const format = (amount, currency = "USD") => {
      if (amount == null) return "—";
      if (display === currency || !rate) return formatMoney(amount, currency);
      if (currency === "USD" && display === "RWF") return `≈ ${formatMoney(Number(amount) * rate, "RWF")}`;
      if (currency === "RWF" && display === "USD") return `≈ ${formatMoney(Number(amount) / rate, "USD")}`;
      return formatMoney(amount, currency);
    };
    return { display, setDisplay: choose, rate, format, paymentsEnabled };
  }, [display, rate, paymentsEnabled]);

  return <CurrencyContext.Provider value={value}>{children}</CurrencyContext.Provider>;
}

export const useCurrency = () => useContext(CurrencyContext);
