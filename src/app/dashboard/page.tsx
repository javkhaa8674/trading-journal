"use client";

import { getCurrentUser } from "@/lib/getCurrentUser";
import { supabase } from "@/lib/supabaseClient";
import { useQuery } from "@tanstack/react-query";
import { useEffect, useState } from "react";

import { DailySummaryCalendar } from "@/app/components/dashboard/DailySummaryCalendar";
import DashboardStats from "@/app/components/dashboard/DashboardStats";
import { DateRangeFilter } from "@/app/components/dashboard/DateRangeFilter";
import EquityCurveChart from "@/app/components/dashboard/EquityCurveChart";
import EquityDrawdownChart from "@/app/components/dashboard/EquityDrawdownChart";
import { InstrumentProfitAnalysis } from "@/app/components/dashboard/InstrumentProfitAnalysis";
import { InstrumentVolumeAnalysis } from "@/app/components/dashboard/InstrumentVolumeAnalysis";
import { KeyMetricsCards } from "@/app/components/dashboard/KeyMetricsCards";
import { LongShortAnalysis } from "@/app/components/dashboard/LongShortAnalysis";
import { MonteCarloEquityChart } from "@/app/components/dashboard/MonteCarloEquityChart";
import { MostTradedInstruments } from "@/app/components/dashboard/MostTradedInstruments";
import { StreakRiskTool } from "@/app/components/dashboard/RiskForcasting";
import { RiskOfRuinCalculator } from "@/app/components/dashboard/RiskOfRuin";
import RiskPanel from "@/app/components/dashboard/RiskPanel";
import { TradeDurationPnL } from "@/app/components/dashboard/TradeDurationPnl";
import { TradingDayPerformance } from "@/app/components/dashboard/TradingDayPerformance";

import {
  getDailySummary,
  getInstrumentProfitAnalysis,
  getInstrumentVolumeAnalysis,
  getKeyMetrics,
  getLongShortAnalysis,
  getMostTradedInstruments,
  getPnLByDuration,
  getTradingDayPerformance,
} from "@/lib/advancedAnalytics";
import { buildDashboardData } from "@/lib/dashboardAnalytics";

import { getStatusIcon } from "@/lib/utils/statusUtils";

export default function DashboardPage() {
  const [selectedAccountId, setSelectedAccountId] = useState<string | null>(
    null,
  );

  const [selectedAccountTab, setSelectedAccountTab] = useState<
    "active" | "achieved" | "closed"
  >("active");

  const [dateRange, setDateRange] = useState<{
    from: string;
    to: string;
  } | null>(null);

  // =========================
  // 📥 ACCOUNTS QUERY
  // =========================
  const { data: accounts = [] } = useQuery({
    queryKey: ["accounts"],
    queryFn: async () => {
      const user = await getCurrentUser();
      if (!user) return [];

      const { data } = await supabase
        .from("accounts")
        .select("*")
        .eq("user_id", user.id)
        .order("status", { ascending: true });

      return data || [];
    },
  });

  // =========================
  // 📥 TRADES QUERY
  // =========================
  const { data: trades = [], isLoading } = useQuery({
    queryKey: ["trades", selectedAccountId, dateRange],
    // ✅ Данс сонгоогүй үед дата татахгүй
    enabled: !!selectedAccountId,
    queryFn: async () => {
      if (!selectedAccountId) return [];

      const user = await getCurrentUser();
      if (!user) return [];

      let query = supabase
        .from("trades")
        .select("*")
        .eq("user_id", user.id)
        .eq("account_id", selectedAccountId);

      if (dateRange) {
        query = query
          .gte("close_time", dateRange.from)
          .lte("close_time", dateRange.to);
      }

      const { data, error } = await query;

      if (error) {
        console.error(error);
        return [];
      }

      return data || [];
    },
  });

  // =========================
  // 📊 ACCOUNT TABS
  // =========================
  const activeAccounts = accounts.filter(
    (account) => account.status === "active",
  );

  const achievedAccounts = accounts.filter(
    (account) => account.status === "achieved",
  );

  const closedAccounts = accounts.filter(
    (account) => account.status === "closed",
  );

  const accountGroups = {
    active: activeAccounts,
    achieved: achievedAccounts,
    closed: closedAccounts,
  };

  const selectedTabAccounts = accountGroups[selectedAccountTab];

  // ✅ Сонгосон данс тухайн табын жагсаалтад байхгүй бол null болгох
  useEffect(() => {
    if (
      selectedAccountId &&
      !selectedTabAccounts.some((acc) => acc.id === selectedAccountId)
    ) {
      setSelectedAccountId(null);
    }
  }, [selectedAccountTab, selectedTabAccounts, selectedAccountId]);

  const handleAccountTabChange = (tab: "active" | "achieved" | "closed") => {
    setSelectedAccountTab(tab);
    setSelectedAccountId(null);
  };

  // =========================
  // ⚠️ LOADING
  // =========================
  if (isLoading) {
    return (
      <div className="flex h-96 items-center justify-center p-6">
        <div className="text-center">
          <div className="mb-4 text-2xl">📊</div>
          <div className="text-gray-500 dark:text-gray-400">
            Ачааллаж байна...
          </div>
        </div>
      </div>
    );
  }

  // =========================
  // 📊 ACCOUNT
  // =========================
  const selectedAccount = selectedAccountId
    ? (accounts.find((a) => a.id === selectedAccountId) ?? null)
    : null;

  const balance = selectedAccount?.start_balance;
  const maxLostLimit = selectedAccount?.max_loss_limit;

  const isValidBalance = typeof balance === "number" && balance > 0;

  // =========================
  // 📊 ANALYTICS
  // =========================
  const { chartData } = buildDashboardData(
    trades,
    isValidBalance ? balance : 5000,
    maxLostLimit,
  );

  const tradingDayData = getTradingDayPerformance(trades);
  const mostTradedData = getMostTradedInstruments(trades);
  const dailySummary = getDailySummary(trades);
  const keyMetrics = getKeyMetrics(trades);
  const longShortData = getLongShortAnalysis(trades);
  const durationData = getPnLByDuration(trades);
  const profitAnalysisData = getInstrumentProfitAnalysis(trades);
  const volumeAnalysisData = getInstrumentVolumeAnalysis(trades);

  // =========================
  // 🎯 UI
  // =========================
  return (
    <div className="space-y-6 p-1">
      <h1 className="text-2xl font-bold dark:text-white">Хяналтын самбар</h1>

      {/* Account + Filters */}
      <div className="mb-4 space-y-3">
        {/* Account Tabs */}
        <div className="border-b border-gray-200 dark:border-gray-700 overflow-x-auto">
          <nav
            className="-mb-px flex space-x-4 sm:space-x-8 min-w-max"
            aria-label="Account tabs"
          >
            <button
              type="button"
              onClick={() => handleAccountTabChange("active")}
              className={`whitespace-nowrap border-b-2 py-2 px-1 text-xs sm:text-sm font-medium transition-colors ${
                selectedAccountTab === "active"
                  ? "border-blue-500 text-blue-600 dark:text-blue-400"
                  : "border-transparent text-gray-500 hover:border-gray-300 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-300"
              }`}
            >
              Active
              <span className="ml-1.5 sm:ml-2 rounded-full bg-gray-100 px-1.5 py-0.5 text-xs text-gray-600 dark:bg-gray-800 dark:text-gray-300">
                {activeAccounts.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => handleAccountTabChange("achieved")}
              className={`whitespace-nowrap border-b-2 py-2 px-1 text-xs sm:text-sm font-medium transition-colors ${
                selectedAccountTab === "achieved"
                  ? "border-blue-500 text-blue-600 dark:text-blue-400"
                  : "border-transparent text-gray-500 hover:border-gray-300 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-300"
              }`}
            >
              Achieved
              <span className="ml-1.5 sm:ml-2 rounded-full bg-gray-100 px-1.5 py-0.5 text-xs text-gray-600 dark:bg-gray-800 dark:text-gray-300">
                {achievedAccounts.length}
              </span>
            </button>

            <button
              type="button"
              onClick={() => handleAccountTabChange("closed")}
              className={`whitespace-nowrap border-b-2 py-2 px-1 text-xs sm:text-sm font-medium transition-colors ${
                selectedAccountTab === "closed"
                  ? "border-blue-500 text-blue-600 dark:text-blue-400"
                  : "border-transparent text-gray-500 hover:border-gray-300 hover:text-gray-700 dark:text-gray-400 dark:hover:text-gray-300"
              }`}
            >
              Closed
              <span className="ml-1.5 sm:ml-2 rounded-full bg-gray-100 px-1.5 py-0.5 text-xs text-gray-600 dark:bg-gray-800 dark:text-gray-300">
                {closedAccounts.length}
              </span>
            </button>
          </nav>
        </div>

        {/* Account Selector */}
        <div>
          <select
            className="
              rounded-lg
              border
              px-3
              py-2
              text-sm
              w-full
              sm:w-auto
              bg-white
              dark:bg-gray-800
              dark:border-gray-700
              disabled:opacity-50
              disabled:cursor-not-allowed
            "
            value={selectedAccountId ?? ""}
            onChange={(e) => {
              const value = e.target.value;
              setSelectedAccountId(value === "" ? null : value);
            }}
          >
            {/* ✅ "Бүх данс" сонголтыг хассан. Данс сонгоогүй placeholder */}
            <option value="" disabled>
              Данс сонгоно уу
            </option>

            {selectedTabAccounts.map((acc) => (
              <option key={acc.id} value={acc.id}>
                {getStatusIcon(acc.status)} {acc.name} - $
                {(
                  acc.initial_balance ??
                  acc.start_balance ??
                  0
                ).toLocaleString()}
              </option>
            ))}

            {selectedTabAccounts.length === 0 && (
              <option value="" disabled>
                Энэ ангилалд данс байхгүй
              </option>
            )}
          </select>
        </div>

        <DateRangeFilter onRangeChange={setDateRange} trades={trades} />

        <div className="text-xs text-gray-500 dark:text-gray-400">
          📊 Нийт {trades.length} арилжаа
        </div>
      </div>

      {/* ✅ Данс сонгоогүй үед хоосон / сонголт хийхийг урих */}
      {!selectedAccountId ? (
        <div className="mt-12 rounded-lg border-2 border-dashed p-12 text-center dark:border-gray-700">
          <div className="mb-2 text-4xl">📂</div>
          <h3 className="text-lg font-semibold dark:text-white">
            Данс сонгоно уу
          </h3>
          <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
            Дээрх жагсаалтаас данс сонгосны дараа дата харагдана.
          </p>
        </div>
      ) : (
        <>
          {/* Dashboard */}
          <DashboardStats
            trades={trades}
            balance={isValidBalance ? balance : 5000}
          />

          <EquityCurveChart
            data={chartData.map((point) => ({
              ...point,
              maxLossLimit: point.maxLossLimit ?? undefined,
            }))}
          />

          <EquityDrawdownChart
            trades={trades}
            balance={isValidBalance ? balance : 5000}
            maxLossLimit={maxLostLimit}
          />

          <KeyMetricsCards {...keyMetrics} />

          <TradingDayPerformance data={tradingDayData} />

          <div className="grid gap-6 lg:grid-cols-2">
            <MostTradedInstruments data={mostTradedData} />
            <LongShortAnalysis data={longShortData} />
          </div>

          <DailySummaryCalendar data={dailySummary} />

          <TradeDurationPnL data={durationData} />

          <div className="grid gap-6 lg:grid-cols-2">
            <InstrumentProfitAnalysis data={profitAnalysisData} />
            <InstrumentVolumeAnalysis data={volumeAnalysisData} />
          </div>

          <StreakRiskTool trades={trades} />

          <MonteCarloEquityChart trades={trades} />

          <RiskOfRuinCalculator
            trades={trades}
            initialBalance={isValidBalance ? balance : 5000}
            riskPerTrade={1}
          />

          <RiskPanel data={trades} />

          {trades.length === 0 && (
            <div className="mt-12 rounded-lg border-2 border-dashed p-12 text-center dark:border-gray-700">
              <div className="mb-2 text-4xl">📭</div>
              <h3 className="text-lg font-semibold dark:text-white">
                Арилжаа олдсонгүй.
              </h3>
            </div>
          )}
        </>
      )}
    </div>
  );
}
