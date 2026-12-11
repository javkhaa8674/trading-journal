"use client";

import { useMemo, useState } from "react";

// ============================================================
// ТОГТМОЛУУД
// ============================================================

const SYMBOLS = {
  EURUSD: {
    label: "EUR/USD",
    pipSize: 0.0001,
    pipDigits: 4,
    contractSize: 100_000, // 1 standard lot = 100,000 units
    pipValuePerLot: 10, // USD per pip per lot (quote = USD)
    minLot: 0.01,
    lotStep: 0.01,
    maxLot: 100,
  },
  GBPUSD: {
    label: "GBP/USD",
    pipSize: 0.0001,
    pipDigits: 4,
    contractSize: 100_000,
    pipValuePerLot: 10,
    minLot: 0.01,
    lotStep: 0.01,
    maxLot: 100,
  },
  XAUUSD: {
    label: "XAU/USD",
    pipSize: 0.01,
    pipDigits: 2,
    contractSize: 100, // 1 lot = 100 troy oz
    pipValuePerLot: 1, // 0.01 move * 100 oz = $1 per lot
    minLot: 0.01,
    lotStep: 0.01,
    maxLot: 100,
  },
} as const;

type SymbolKey = keyof typeof SYMBOLS;

// ============================================================
// ТООЦООЛОЛ
// ============================================================

interface CalcInput {
  symbol: SymbolKey;
  balance: number;
  riskPercent: number;
  entry: number;
  stopLoss: number;
  takeProfit: number;
}

interface CalcResult {
  slPips: number;
  tpPips: number;
  riskAmount: number;
  lotSize: number;
  positionSizeUnits: number;
  pipValue: number; // per lot
  potentialProfit: number;
  rrRatio: number;
  error?: string;
}

function calculate(input: CalcInput): CalcResult {
  const { symbol, balance, riskPercent, entry, stopLoss, takeProfit } = input;
  const cfg = SYMBOLS[symbol];

  const empty: CalcResult = {
    slPips: 0,
    tpPips: 0,
    riskAmount: 0,
    lotSize: 0,
    positionSizeUnits: 0,
    pipValue: 0,
    potentialProfit: 0,
    rrRatio: 0,
  };

  if (!balance || balance <= 0)
    return { ...empty, error: "Balance оруулна уу" };
  if (!riskPercent || riskPercent <= 0 || riskPercent > 100)
    return { ...empty, error: "Risk % (0-100) оруулна уу" };
  if (!entry || entry <= 0) return { ...empty, error: "Entry оруулна уу" };
  if (!stopLoss || stopLoss <= 0)
    return { ...empty, error: "Stop Loss оруулна уу" };
  if (!takeProfit || takeProfit <= 0)
    return { ...empty, error: "Take Profit оруулна уу" };

  // SL / TP зай (raw price diff)
  const slDistance = Math.abs(entry - stopLoss);
  const tpDistance = Math.abs(takeProfit - entry);

  if (slDistance === 0)
    return { ...empty, error: "Stop Loss нь Entry-тэй ижил байж болохгүй" };

  // Pip-ээр илэрхийлэх
  const slPips = slDistance / cfg.pipSize;
  const tpPips = tpDistance / cfg.pipSize;

  // Risk amount (USD)
  const riskAmount = (balance * riskPercent) / 100;

  // Pip value per lot (USD) — quote currency = USD тул тогтмол
  const pipValue = cfg.pipValuePerLot;

  // Lot size = Risk / (SL pips × pip value per lot)
  const rawLot = riskAmount / (slPips * pipValue);

  // Broker-ийн lot step-д тааруулна (round down = илүү аюулгүй)
  const lotSize = Math.floor(rawLot / cfg.lotStep) * cfg.lotStep;
  const clampedLot = Math.min(Math.max(lotSize, cfg.minLot), cfg.maxLot);

  // Position size (units)
  const positionSizeUnits = clampedLot * cfg.contractSize;

  // Potential profit
  const potentialProfit = tpPips * pipValue * clampedLot;

  // RR ratio
  const rrRatio = tpPips / slPips;

  return {
    slPips,
    tpPips,
    riskAmount,
    lotSize: clampedLot,
    positionSizeUnits,
    pipValue,
    potentialProfit,
    rrRatio,
  };
}

// ============================================================
// UI
// ============================================================

export default function PositionSizeCalculatorPage() {
  const [symbol, setSymbol] = useState<SymbolKey>("EURUSD");
  const [balance, setBalance] = useState("10000");
  const [riskPercent, setRiskPercent] = useState("1");
  const [entry, setEntry] = useState("");
  const [stopLoss, setStopLoss] = useState("");
  const [takeProfit, setTakeProfit] = useState("");

  const cfg = SYMBOLS[symbol];

  const result = useMemo(
    () =>
      calculate({
        symbol,
        balance: parseFloat(balance),
        riskPercent: parseFloat(riskPercent),
        entry: parseFloat(entry),
        stopLoss: parseFloat(stopLoss),
        takeProfit: parseFloat(takeProfit),
      }),
    [symbol, balance, riskPercent, entry, stopLoss, takeProfit],
  );

  const fmt = (n: number, digits = 2) =>
    Number.isFinite(n) ? n.toFixed(digits) : "—";

  return (
    <div className="min-h-screen w-full bg-gray-50 p-4 dark:bg-gray-950">
      <main className="mx-auto w-full max-w-3xl space-y-4">
        <header className="rounded-xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-gray-900">
          <h1 className="text-xl font-semibold text-gray-900 dark:text-white">
            Position Size Calculator
          </h1>
          <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
            EURUSD, GBPUSD, XAUUSD — FxVerify-тэй ижил логик
          </p>
        </header>

        <div className="grid gap-4 md:grid-cols-2">
          {/* INPUT PANEL */}
          <section className="space-y-4 rounded-xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-gray-900">
            <div>
              <label className="mb-1 block text-xs font-medium text-gray-600 dark:text-gray-400">
                Symbol
              </label>
              <div className="grid grid-cols-3 gap-2">
                {(Object.keys(SYMBOLS) as SymbolKey[]).map((key) => (
                  <button
                    key={key}
                    type="button"
                    onClick={() => setSymbol(key)}
                    className={`rounded-lg border px-3 py-2 text-sm font-medium transition ${
                      symbol === key
                        ? "border-blue-500 bg-blue-50 text-blue-700 dark:bg-blue-950 dark:text-blue-300"
                        : "border-gray-200 bg-white text-gray-700 hover:bg-gray-50 dark:border-gray-700 dark:bg-gray-800 dark:text-gray-300"
                    }`}
                  >
                    {SYMBOLS[key].label}
                  </button>
                ))}
              </div>
            </div>

            <Field
              label="Account Balance (USD)"
              value={balance}
              onChange={setBalance}
              placeholder="10000"
            />

            <Field
              label="Risk (%)"
              value={riskPercent}
              onChange={setRiskPercent}
              placeholder="1"
            />

            <Field
              label={`Entry Price (${cfg.pipDigits} digits)`}
              value={entry}
              onChange={setEntry}
              placeholder={symbol === "XAUUSD" ? "2050.00" : "1.08500"}
            />

            <Field
              label="Stop Loss"
              value={stopLoss}
              onChange={setStopLoss}
              placeholder={symbol === "XAUUSD" ? "2045.00" : "1.08200"}
            />

            <Field
              label="Take Profit"
              value={takeProfit}
              onChange={setTakeProfit}
              placeholder={symbol === "XAUUSD" ? "2060.00" : "1.09100"}
            />
          </section>

          {/* RESULT PANEL */}
          <section className="space-y-3 rounded-xl border border-gray-200 bg-white p-5 dark:border-gray-800 dark:bg-gray-900">
            <h2 className="text-sm font-semibold text-gray-900 dark:text-white">
              Үр дүн
            </h2>

            {result.error ? (
              <div className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700 dark:border-red-900 dark:bg-red-950 dark:text-red-300">
                {result.error}
              </div>
            ) : (
              <>
                <ResultRow
                  label="Stop Loss"
                  value={`${fmt(result.slPips, 1)} pips`}
                />
                <ResultRow
                  label="Take Profit"
                  value={`${fmt(result.tpPips, 1)} pips`}
                />
                <ResultRow
                  label="Risk Amount"
                  value={`$${fmt(result.riskAmount, 2)}`}
                />

                <div className="my-2 border-t border-gray-200 dark:border-gray-700" />

                <ResultRow
                  label="Pip Value (per lot)"
                  value={`$${fmt(result.pipValue, 2)}`}
                />
                <ResultRow
                  label="Position Size (lots)"
                  value={fmt(result.lotSize, 2)}
                  highlight
                />
                <ResultRow
                  label="Position Size (units)"
                  value={result.positionSizeUnits.toLocaleString()}
                />

                <div className="my-2 border-t border-gray-200 dark:border-gray-700" />

                <ResultRow
                  label="Potential Profit"
                  value={`$${fmt(result.potentialProfit, 2)}`}
                  positive
                />
                <ResultRow
                  label="Risk / Reward"
                  value={`1 : ${fmt(result.rrRatio, 2)}`}
                />
              </>
            )}
          </section>
        </div>

        <p className="text-center text-xs text-gray-400 dark:text-gray-600">
          Энэ тооцоолуур нь зөвхөн мэдээллийн зориулалттай. Арилжааны шийдвэрийг
          өөрөө гаргана уу.
        </p>
      </main>
    </div>
  );
}

// ============================================================
// ЖИЖИГ КОМПОНЕНТУУД
// ============================================================

function Field({
  label,
  value,
  onChange,
  placeholder,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
}) {
  return (
    <div>
      <label className="mb-1 block text-xs font-medium text-gray-600 dark:text-gray-400">
        {label}
      </label>
      <input
        type="number"
        inputMode="decimal"
        step="any"
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="w-full rounded-lg border border-gray-200 bg-white px-3 py-2 text-sm text-gray-900 outline-none transition focus:border-blue-500 focus:ring-2 focus:ring-blue-100 dark:border-gray-700 dark:bg-gray-800 dark:text-white dark:focus:ring-blue-900"
      />
    </div>
  );
}

function ResultRow({
  label,
  value,
  highlight,
  positive,
}: {
  label: string;
  value: string;
  highlight?: boolean;
  positive?: boolean;
}) {
  return (
    <div className="flex items-center justify-between text-sm">
      <span className="text-gray-600 dark:text-gray-400">{label}</span>
      <span
        className={`font-semibold tabular-nums ${
          highlight
            ? "text-blue-600 dark:text-blue-400"
            : positive
              ? "text-green-600 dark:text-green-400"
              : "text-gray-900 dark:text-white"
        }`}
      >
        {value}
      </span>
    </div>
  );
}
