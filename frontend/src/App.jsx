import { useState, useEffect, useCallback } from "react";

// ─── Type Definitions ─────────────────────────────────────────────
type WalletState = "disconnected" | "connecting" | "connected";

interface StakeInfo {
  amount: string;
  lockDuration: number;
  startBlock: number;
  weightMultiplier: number;
  pendingYield: string;
  unlockBlock: number;
  isUnlocked: boolean;
}

// ─── Mock Data / Simulation ───────────────────────────────────────
const MOCK_BLOCK = 850_120;
const PILL_PRICE = 0.0042;

function simulateStakeInfo(amount: string, lockBlocks: number, multi: number): StakeInfo {
  const startBlock = MOCK_BLOCK - Math.floor(Math.random() * 500 + 100);
  const elapsed = MOCK_BLOCK - startBlock;
  const baseEmission = 100;
  const precisionDivisor = 1e18;
  const amountNum = parseFloat(amount) || 0;
  const rawYield = ((elapsed * baseEmission * multi * amountNum) / (precisionDivisor * 10)) * 1e18;
  const unlockBlock = startBlock + lockBlocks;
  return {
    amount,
    lockDuration: lockBlocks,
    startBlock,
    weightMultiplier: multi,
    pendingYield: rawYield.toFixed(4),
    unlockBlock,
    isUnlocked: MOCK_BLOCK >= unlockBlock,
  };
}

function getMultiplier(blocks: number): number {
  if (blocks < 144) return 1;
  if (blocks < 1008) return 2;
  if (blocks < 4320) return 3;
  return 4;
}

function formatAddress(addr: string): string {
  return `${addr.slice(0, 6)}...${addr.slice(-4)}`;
}

// ─── SVG Icons ────────────────────────────────────────────────────
const BitcoinIcon = () => (
  <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor">
    <path d="M11.5 8.5h2.5c.83 0 1.5.67 1.5 1.5s-.67 1.5-1.5 1.5H11.5V8.5zm0 5h3c.83 0 1.5.67 1.5 1.5s-.67 1.5-1.5 1.5h-3V13.5z"/>
    <path d="M12 2C6.48 2 2 6.48 2 12s4.48 10 10 10 10-4.48 10-10S17.52 2 12 2zm2.5 14.5H10V15H8v-1.5h2v-3H8V9h2V7.5h4.5C16.43 7.5 18 9.07 18 11c0 .95-.4 1.8-1.03 2.42C17.58 14.03 18 14.97 18 16c0 1.93-1.57 3.5-3.5 3.5H10V16h4.5c.83 0 1.5-.67 1.5-1.5S15.33 13 14.5 13H10v-1.5h4.5c.83 0 1.5-.67 1.5-1.5S15.33 9 14.5 9H10V7.5h4.5z"/>
  </svg>
);

const ZapIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor">
    <path d="M13 2L4.09 12.97 11 13 11 22 19.91 11.03 13 11z"/>
  </svg>
);

const LockIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <rect x="3" y="11" width="18" height="11" rx="2" ry="2"/>
    <path d="M7 11V7a5 5 0 0 1 10 0v4"/>
  </svg>
);

const WalletIcon = () => (
  <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
    <path d="M20 7H4a2 2 0 0 0-2 2v10a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2V9a2 2 0 0 0-2-2z"/>
    <path d="M16 3H4a2 2 0 0 0-2 2v2"/>
    <circle cx="17" cy="14" r="1"/>
  </svg>
);

const CheckIcon = () => (
  <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5">
    <polyline points="20 6 9 17 4 12"/>
  </svg>
);

// ─── Lock Tier Options ────────────────────────────────────────────
const LOCK_TIERS = [
  { label: "1 Hour", blocks: 6, display: "~6 blocks", multiplier: 1 },
  { label: "1 Day", blocks: 144, display: "~144 blocks", multiplier: 2 },
  { label: "1 Week", blocks: 1008, display: "~1,008 blocks", multiplier: 3 },
  { label: "1 Month", blocks: 4320, display: "~4,320 blocks", multiplier: 4 },
];

// ─── Sub-Components ───────────────────────────────────────────────

function StatCard({ label, value, sub, accent = false }: {
  label: string; value: string; sub?: string; accent?: boolean;
}) {
  return (
    <div style={{
      background: "rgba(255,255,255,0.03)",
      border: "1px solid rgba(255,255,255,0.08)",
      borderRadius: 12,
      padding: "16px 20px",
      position: "relative",
      overflow: "hidden",
    }}>
      {accent && (
        <div style={{
          position: "absolute", top: 0, left: 0, right: 0, height: 2,
          background: "linear-gradient(90deg, #FF9900, #FF6B00)",
        }} />
      )}
      <div style={{ fontSize: 11, color: "#666", textTransform: "uppercase", letterSpacing: 1.5, marginBottom: 6 }}>
        {label}
      </div>
      <div style={{ fontSize: 22, fontWeight: 700, color: accent ? "#FF9900" : "#fff", fontFamily: "'IBM Plex Mono', monospace" }}>
        {value}
      </div>
      {sub && <div style={{ fontSize: 12, color: "#555", marginTop: 4 }}>{sub}</div>}
    </div>
  );
}

function MultiplierBadge({ multi }: { multi: number }) {
  const colors: Record<number, string> = { 1: "#555", 2: "#1a6b3a", 3: "#1a4a6b", 4: "#6b1a1a" };
  const textColors: Record<number, string> = { 1: "#999", 2: "#4ade80", 3: "#60a5fa", 4: "#f87171" };
  return (
    <span style={{
      background: colors[multi] ?? "#333",
      color: textColors[multi] ?? "#fff",
      borderRadius: 6,
      padding: "3px 10px",
      fontSize: 12,
      fontWeight: 700,
      fontFamily: "'IBM Plex Mono', monospace",
      border: `1px solid ${textColors[multi] ?? "#555"}33`,
    }}>
      {multi}× BOOST
    </span>
  );
}

function TxToast({ msg, onClose }: { msg: string; onClose: () => void }) {
  useEffect(() => {
    const t = setTimeout(onClose, 4000);
    return () => clearTimeout(t);
  }, [onClose]);

  return (
    <div style={{
      position: "fixed", bottom: 28, right: 28, zIndex: 999,
      background: "#111", border: "1px solid #FF9900",
      borderRadius: 12, padding: "14px 20px",
      color: "#fff", fontSize: 14, maxWidth: 340,
      boxShadow: "0 0 40px rgba(255,153,0,0.2)",
      animation: "slideUp 0.3s ease",
      display: "flex", alignItems: "center", gap: 10,
    }}>
      <span style={{ color: "#FF9900" }}><CheckIcon /></span>
      {msg}
    </div>
  );
}

// ─── Main App ─────────────────────────────────────────────────────
export default function App() {
  const [walletState, setWalletState] = useState<WalletState>("disconnected");
  const [address, setAddress] = useState("");
  const [pillBalance, setPillBalance] = useState("0");
  const [stakeAmount, setStakeAmount] = useState("");
  const [selectedTier, setSelectedTier] = useState(1);
  const [isApproved, setIsApproved] = useState(false);
  const [stakeInfo, setStakeInfo] = useState<StakeInfo | null>(null);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<"stake" | "position">("stake");
  const [currentBlock, setCurrentBlock] = useState(MOCK_BLOCK);

  // Simulate block ticking
  useEffect(() => {
    const t = setInterval(() => setCurrentBlock(b => b + 1), 8000);
    return () => clearInterval(t);
  }, []);

  const tier = LOCK_TIERS[selectedTier];
  const multi = getMultiplier(tier.blocks);

  const showToast = useCallback((msg: string) => setToast(msg), []);

  const connectWallet = async () => {
    setWalletState("connecting");
    await new Promise(r => setTimeout(r, 1400));
    const fakeAddr = "bc1q" + Math.random().toString(36).slice(2, 14) + "...opnet";
    setAddress(fakeAddr);
    setPillBalance("10,000.00");
    setWalletState("connected");
    showToast("OP_WALLET connected successfully!");
  };

  const handleApprove = async () => {
    if (!stakeAmount || parseFloat(stakeAmount) <= 0) return;
    setActionLoading("approve");
    await new Promise(r => setTimeout(r, 1800));
    setIsApproved(true);
    setActionLoading(null);
    showToast(`Approved ${stakeAmount} PILL for the Staking Vault`);
  };

  const handleDeposit = async () => {
    if (!isApproved || !stakeAmount) return;
    setActionLoading("deposit");
    await new Promise(r => setTimeout(r, 2200));
    const info = simulateStakeInfo(stakeAmount, tier.blocks, multi);
    setStakeInfo(info);
    setPillBalance(b => (parseFloat(b.replace(/,/g, "")) - parseFloat(stakeAmount)).toLocaleString("en-US", { minimumFractionDigits: 2 }));
    setIsApproved(false);
    setStakeAmount("");
    setActiveTab("position");
    setActionLoading(null);
    showToast(`Deposited ${stakeAmount} PILL — locked for ${tier.label}!`);
  };

  const handleHarvest = async () => {
    if (!stakeInfo) return;
    setActionLoading("harvest");
    await new Promise(r => setTimeout(r, 1600));
    const harvestedAmt = stakeInfo.pendingYield;
    setStakeInfo(s => s ? { ...s, pendingYield: "0.0000" } : null);
    setPillBalance(b => (parseFloat(b.replace(/,/g, "")) + parseFloat(harvestedAmt)).toLocaleString("en-US", { minimumFractionDigits: 2 }));
    setActionLoading(null);
    showToast(`Harvested ${harvestedAmt} PILL in yield rewards!`);
  };

  const handleWithdraw = async () => {
    if (!stakeInfo?.isUnlocked) return;
    setActionLoading("withdraw");
    await new Promise(r => setTimeout(r, 2000));
    const returnAmt = parseFloat(stakeInfo.amount);
    const yieldAmt = parseFloat(stakeInfo.pendingYield);
    setPillBalance(b => (parseFloat(b.replace(/,/g, "")) + returnAmt + yieldAmt).toLocaleString("en-US", { minimumFractionDigits: 2 }));
    setStakeInfo(null);
    setActiveTab("stake");
    setActionLoading(null);
    showToast(`Withdrew ${stakeInfo.amount} PILL + ${stakeInfo.pendingYield} yield!`);
  };

  const blocksUntilUnlock = stakeInfo ? Math.max(0, stakeInfo.unlockBlock - currentBlock) : 0;

  // ── Styles ──────────────────────────────────────────────────────
  const styles = {
    root: {
      minHeight: "100vh",
      background: "#080808",
      color: "#fff",
      fontFamily: "'Syne', 'Space Grotesk', sans-serif",
      position: "relative" as const,
      overflow: "hidden",
    },
    bg: {
      position: "fixed" as const,
      inset: 0,
      background: `
        radial-gradient(ellipse 70% 50% at 50% -10%, rgba(255,153,0,0.12) 0%, transparent 60%),
        radial-gradient(ellipse 40% 30% at 80% 80%, rgba(180,30,30,0.08) 0%, transparent 50%)
      `,
      pointerEvents: "none" as const,
    },
    grid: {
      position: "fixed" as const, inset: 0,
      backgroundImage: `linear-gradient(rgba(255,255,255,0.02) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.02) 1px, transparent 1px)`,
      backgroundSize: "60px 60px",
      pointerEvents: "none" as const,
    },
    header: {
      position: "fixed" as const, top: 0, left: 0, right: 0, zIndex: 100,
      backdropFilter: "blur(20px)",
      background: "rgba(8,8,8,0.8)",
      borderBottom: "1px solid rgba(255,255,255,0.06)",
      padding: "0 32px",
      height: 64,
      display: "flex", alignItems: "center", justifyContent: "space-between",
    },
    logo: {
      display: "flex", alignItems: "center", gap: 10,
      fontWeight: 800, fontSize: 18, letterSpacing: -0.5,
    },
    logoAccent: { color: "#FF9900" },
    connectBtn: {
      display: "flex", alignItems: "center", gap: 8,
      background: walletState === "connected" ? "rgba(255,153,0,0.1)" : "linear-gradient(135deg, #FF9900, #FF6B00)",
      border: walletState === "connected" ? "1px solid rgba(255,153,0,0.3)" : "none",
      borderRadius: 10,
      padding: walletState === "connected" ? "8px 16px" : "9px 20px",
      color: walletState === "connected" ? "#FF9900" : "#000",
      fontWeight: 700, fontSize: 13, cursor: "pointer",
      letterSpacing: 0.5,
      transition: "all 0.2s",
    },
    main: {
      paddingTop: 100, paddingBottom: 60,
      minHeight: "100vh",
      display: "flex", flexDirection: "column" as const, alignItems: "center",
      padding: "100px 24px 60px",
    },
    hero: {
      textAlign: "center" as const, marginBottom: 48,
    },
    heroTag: {
      display: "inline-flex", alignItems: "center", gap: 6,
      background: "rgba(255,153,0,0.1)", border: "1px solid rgba(255,153,0,0.25)",
      borderRadius: 20, padding: "5px 14px",
      fontSize: 12, color: "#FF9900", fontWeight: 600, letterSpacing: 1,
      marginBottom: 20, textTransform: "uppercase" as const,
    },
    heroTitle: {
      fontSize: "clamp(36px, 5vw, 60px)", fontWeight: 900,
      letterSpacing: -2, lineHeight: 1.05, marginBottom: 16,
      background: "linear-gradient(135deg, #fff 30%, #888)",
      WebkitBackgroundClip: "text" as const,
      WebkitTextFillColor: "transparent" as const,
    },
    heroBtc: {
      background: "linear-gradient(135deg, #FF9900, #FF6B00)",
      WebkitBackgroundClip: "text" as const,
      WebkitTextFillColor: "transparent" as const,
    },
    heroSub: { color: "#666", fontSize: 16, maxWidth: 500, margin: "0 auto" },
    statsRow: {
      display: "grid",
      gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))",
      gap: 12, width: "100%", maxWidth: 900, marginBottom: 32,
    },
    card: {
      background: "rgba(12,12,12,0.9)",
      border: "1px solid rgba(255,255,255,0.08)",
      borderRadius: 20, width: "100%", maxWidth: 520,
      overflow: "hidden",
      boxShadow: "0 40px 80px rgba(0,0,0,0.6), 0 0 0 1px rgba(255,153,0,0.05)",
    },
    tabs: {
      display: "flex", borderBottom: "1px solid rgba(255,255,255,0.07)",
    },
    tab: (active: boolean) => ({
      flex: 1, padding: "16px", textAlign: "center" as const,
      fontSize: 14, fontWeight: 700, cursor: "pointer",
      letterSpacing: 0.5, transition: "all 0.2s",
      color: active ? "#FF9900" : "#555",
      borderBottom: active ? "2px solid #FF9900" : "2px solid transparent",
      background: "transparent",
      border: "none",
    }),
    cardBody: { padding: 28 },
    label: {
      fontSize: 12, color: "#666", fontWeight: 600,
      textTransform: "uppercase" as const, letterSpacing: 1.2, marginBottom: 10,
      display: "block",
    },
    input: {
      width: "100%", background: "rgba(255,255,255,0.04)",
      border: "1px solid rgba(255,255,255,0.1)", borderRadius: 12,
      padding: "14px 16px", color: "#fff", fontSize: 18,
      fontFamily: "'IBM Plex Mono', monospace", fontWeight: 600,
      outline: "none", boxSizing: "border-box" as const,
      transition: "border-color 0.2s",
    },
    tiersGrid: {
      display: "grid", gridTemplateColumns: "1fr 1fr", gap: 8, marginTop: 0,
    },
    tierBtn: (active: boolean) => ({
      background: active ? "rgba(255,153,0,0.12)" : "rgba(255,255,255,0.03)",
      border: `1px solid ${active ? "rgba(255,153,0,0.5)" : "rgba(255,255,255,0.07)"}`,
      borderRadius: 12, padding: "14px 12px", cursor: "pointer",
      textAlign: "left" as const, transition: "all 0.2s",
      color: "#fff",
    }),
    tierLabel: (active: boolean) => ({
      fontSize: 14, fontWeight: 700, color: active ? "#FF9900" : "#ddd",
    }),
    tierSub: { fontSize: 11, color: "#555", marginTop: 3 },
    tierMulti: (active: boolean) => ({
      fontSize: 11, marginTop: 6, fontWeight: 700,
      color: active ? "#FF9900" : "#444",
    }),
    divider: { borderColor: "rgba(255,255,255,0.06)", margin: "24px 0" },
    previewBox: {
      background: "rgba(255,153,0,0.05)", border: "1px solid rgba(255,153,0,0.15)",
      borderRadius: 12, padding: "16px",
    },
    previewRow: {
      display: "flex", justifyContent: "space-between", alignItems: "center",
      marginBottom: 10,
    },
    previewKey: { fontSize: 13, color: "#666" },
    previewVal: { fontSize: 13, color: "#ddd", fontFamily: "'IBM Plex Mono', monospace" },
    actionBtn: (color: string, disabled = false) => ({
      width: "100%", padding: "16px",
      background: disabled ? "rgba(255,255,255,0.05)" : `linear-gradient(135deg, ${color}, ${color}cc)`,
      border: `1px solid ${disabled ? "rgba(255,255,255,0.08)" : color + "44"}`,
      borderRadius: 14, color: disabled ? "#444" : "#fff",
      fontSize: 15, fontWeight: 800, cursor: disabled ? "not-allowed" : "pointer",
      letterSpacing: 0.5, transition: "all 0.2s",
      boxShadow: disabled ? "none" : `0 8px 24px ${color}22`,
    }),
    positionCard: {
      background: "rgba(255,153,0,0.04)",
      border: "1px solid rgba(255,153,0,0.15)",
      borderRadius: 16, padding: 20, marginBottom: 20,
    },
    progressTrack: {
      height: 6, background: "rgba(255,255,255,0.08)",
      borderRadius: 3, overflow: "hidden", marginTop: 8,
    },
  };

  const canApprove = walletState === "connected" && parseFloat(stakeAmount) > 0;
  const canDeposit = isApproved && parseFloat(stakeAmount) > 0;
  const blocksProgress = stakeInfo
    ? Math.min(100, ((stakeInfo.lockDuration - blocksUntilUnlock) / stakeInfo.lockDuration) * 100)
    : 0;

  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Syne:wght@400;700;800;900&family=IBM+Plex+Mono:wght@400;600;700&display=swap');
        * { box-sizing: border-box; margin: 0; padding: 0; }
        body { background: #080808; }
        @keyframes slideUp { from { transform: translateY(20px); opacity:0 } to { transform: translateY(0); opacity:1 } }
        @keyframes pulse { 0%,100%{opacity:1} 50%{opacity:0.5} }
        @keyframes spin { to { transform: rotate(360deg) } }
        input:focus { border-color: rgba(255,153,0,0.5) !important; box-shadow: 0 0 0 3px rgba(255,153,0,0.08); }
        input::placeholder { color: #333; }
        button:hover:not(:disabled) { opacity: 0.9; transform: translateY(-1px); }
        button:active:not(:disabled) { transform: translateY(0); }
        ::-webkit-scrollbar { width: 4px; }
        ::-webkit-scrollbar-track { background: #111; }
        ::-webkit-scrollbar-thumb { background: #333; border-radius: 4px; }
      `}</style>

      <div style={styles.root}>
        <div style={styles.bg} />
        <div style={styles.grid} />

        {/* Header */}
        <header style={styles.header}>
          <div style={styles.logo}>
            <span style={{ color: "#FF9900", display: "flex" }}><BitcoinIcon /></span>
            <span>OP<span style={styles.logoAccent}>_NET</span></span>
            <span style={{ color: "#333", fontWeight: 400, fontSize: 14, marginLeft: 4 }}>/ Staking Vault</span>
          </div>

          <div style={{ display: "flex", alignItems: "center", gap: 16 }}>
            {walletState === "connected" && (
              <div style={{
                fontSize: 12, color: "#666", fontFamily: "'IBM Plex Mono', monospace",
                background: "rgba(255,255,255,0.04)", borderRadius: 8,
                padding: "6px 12px", border: "1px solid rgba(255,255,255,0.07)",
              }}>
                Block <span style={{ color: "#FF9900" }}>{currentBlock.toLocaleString()}</span>
              </div>
            )}
            <button style={styles.connectBtn} onClick={connectWallet} disabled={walletState !== "disconnected"}>
              <WalletIcon />
              {walletState === "disconnected" && "Connect OP_WALLET"}
              {walletState === "connecting" && "Connecting..."}
              {walletState === "connected" && formatAddress(address)}
            </button>
          </div>
        </header>

        <main style={styles.main}>
          {/* Hero */}
          <div style={styles.hero}>
            <div style={styles.heroTag}>
              <ZapIcon /> OPNet DeFi Signal — Week 2
            </div>
            <h1 style={styles.heroTitle}>
              Bitcoin <span style={styles.heroBtc}>L1</span> Staking Vault
            </h1>
            <p style={styles.heroSub}>
              Deposit $PILL tokens. Lock for yield. Earn block-emission rewards natively on Bitcoin.
            </p>
          </div>

          {/* Global Stats */}
          <div style={styles.statsRow}>
            <StatCard label="Total Value Locked" value="$1,847,293" sub="↑ 12.4% this epoch" accent />
            <StatCard label="PILL Price" value={`$${PILL_PRICE}`} sub="on Bitcoin L1" />
            <StatCard label="Avg APY" value="142.8%" sub="block-height emissions" />
            <StatCard label="Current Block" value={currentBlock.toLocaleString()} sub="Bitcoin mainnet" />
            <StatCard label="Active Stakers" value="2,847" sub="unique addresses" />
          </div>

          {/* Main Card */}
          <div style={styles.card}>
            {/* Tabs */}
            <div style={styles.tabs}>
              <button style={styles.tab(activeTab === "stake")} onClick={() => setActiveTab("stake")}>
                ⚡ Stake PILL
              </button>
              <button style={styles.tab(activeTab === "position")} onClick={() => setActiveTab("position")}>
                📊 My Position
              </button>
            </div>

            <div style={styles.cardBody}>
              {activeTab === "stake" ? (
                <>
                  {/* Amount Input */}
                  <div style={{ marginBottom: 24 }}>
                    <label style={styles.label}>Amount to Stake</label>
                    <div style={{ position: "relative" }}>
                      <input
                        style={styles.input}
                        type="number"
                        placeholder="0.00"
                        value={stakeAmount}
                        onChange={e => { setStakeAmount(e.target.value); setIsApproved(false); }}
                        min="0"
                      />
                      <div style={{
                        position: "absolute", right: 16, top: "50%", transform: "translateY(-50%)",
                        display: "flex", alignItems: "center", gap: 6,
                        fontSize: 13, fontWeight: 700, color: "#FF9900",
                      }}>
                        💊 PILL
                        {walletState === "connected" && (
                          <button
                            style={{ background: "none", border: "none", color: "#555", fontSize: 11, cursor: "pointer", marginLeft: 4 }}
                            onClick={() => setStakeAmount(pillBalance.replace(/,/g, ""))}
                          >MAX</button>
                        )}
                      </div>
                    </div>
                    {walletState === "connected" && (
                      <div style={{ fontSize: 12, color: "#555", marginTop: 6 }}>
                        Balance: <span style={{ color: "#888" }}>{pillBalance} PILL</span>
                      </div>
                    )}
                  </div>

                  {/* Lock Tier */}
                  <div style={{ marginBottom: 24 }}>
                    <label style={styles.label}>Lock Duration</label>
                    <div style={styles.tiersGrid}>
                      {LOCK_TIERS.map((t, i) => (
                        <button key={i} style={styles.tierBtn(selectedTier === i)} onClick={() => { setSelectedTier(i); setIsApproved(false); }}>
                          <div style={styles.tierLabel(selectedTier === i)}>{t.label}</div>
                          <div style={styles.tierSub}>{t.display}</div>
                          <div style={styles.tierMulti(selectedTier === i)}>
                            {t.multiplier}× Yield Multiplier
                          </div>
                        </button>
                      ))}
                    </div>
                  </div>

                  {/* Yield Preview */}
                  {stakeAmount && parseFloat(stakeAmount) > 0 && (
                    <div style={{ ...styles.previewBox, marginBottom: 24 }}>
                      <div style={styles.previewRow}>
                        <span style={styles.previewKey}>Stake Amount</span>
                        <span style={styles.previewVal}>{parseFloat(stakeAmount).toLocaleString()} PILL</span>
                      </div>
                      <div style={styles.previewRow}>
                        <span style={styles.previewKey}>Lock Period</span>
                        <span style={styles.previewVal}>{tier.label} ({tier.blocks.toLocaleString()} blocks)</span>
                      </div>
                      <div style={styles.previewRow}>
                        <span style={styles.previewKey}>Weight Multiplier</span>
                        <span><MultiplierBadge multi={multi} /></span>
                      </div>
                      <div style={{ ...styles.previewRow, marginBottom: 0 }}>
                        <span style={styles.previewKey}>Est. Yield / 100 blocks</span>
                        <span style={{ ...styles.previewVal, color: "#FF9900" }}>
                          {((100 * 100 * multi * parseFloat(stakeAmount)) / 1e18).toFixed(6)} PILL
                        </span>
                      </div>
                    </div>
                  )}

                  <hr style={styles.divider} />

                  {/* Action Buttons */}
                  <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                    <button
                      style={styles.actionBtn("#FF9900", !canApprove || actionLoading === "approve")}
                      onClick={handleApprove}
                      disabled={!canApprove || !!actionLoading}
                    >
                      {actionLoading === "approve" ? "⏳ Approving..." : isApproved ? "✅ Vault Approved" : "🔐 Approve Vault"}
                    </button>

                    <button
                      style={styles.actionBtn("#CC2200", !canDeposit || actionLoading === "deposit")}
                      onClick={handleDeposit}
                      disabled={!canDeposit || !!actionLoading}
                    >
                      {actionLoading === "deposit" ? "⏳ Depositing..." : "💊 Deposit Tokens"}
                    </button>
                  </div>

                  {walletState !== "connected" && (
                    <div style={{
                      textAlign: "center", marginTop: 20,
                      fontSize: 13, color: "#444",
                    }}>
                      Connect your OP_WALLET to start staking
                    </div>
                  )}
                </>
              ) : (
                /* Position Tab */
                <>
                  {stakeInfo ? (
                    <>
                      {/* Position Overview */}
                      <div style={styles.positionCard}>
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 16 }}>
                          <div>
                            <div style={{ fontSize: 12, color: "#666", marginBottom: 4 }}>STAKED AMOUNT</div>
                            <div style={{ fontSize: 28, fontWeight: 800, fontFamily: "'IBM Plex Mono', monospace", color: "#FF9900" }}>
                              {parseFloat(stakeInfo.amount).toLocaleString()}
                            </div>
                            <div style={{ fontSize: 13, color: "#555" }}>PILL tokens</div>
                          </div>
                          <MultiplierBadge multi={stakeInfo.weightMultiplier} />
                        </div>

                        {/* Lock Progress */}
                        <div style={{ marginBottom: 16 }}>
                          <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, color: "#666", marginBottom: 6 }}>
                            <span><LockIcon /> Lock Progress</span>
                            <span style={{ color: stakeInfo.isUnlocked ? "#4ade80" : "#FF9900" }}>
                              {stakeInfo.isUnlocked ? "✅ Unlocked!" : `${blocksUntilUnlock.toLocaleString()} blocks remaining`}
                            </span>
                          </div>
                          <div style={styles.progressTrack}>
                            <div style={{
                              height: "100%", width: `${blocksProgress}%`,
                              background: "linear-gradient(90deg, #FF9900, #FF6B00)",
                              borderRadius: 3, transition: "width 0.5s ease",
                            }} />
                          </div>
                        </div>

                        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10 }}>
                          <div style={{ background: "rgba(0,0,0,0.3)", borderRadius: 10, padding: "10px 14px" }}>
                            <div style={{ fontSize: 11, color: "#555", marginBottom: 4 }}>START BLOCK</div>
                            <div style={{ fontSize: 14, fontFamily: "'IBM Plex Mono', monospace", color: "#ddd" }}>
                              #{stakeInfo.startBlock.toLocaleString()}
                            </div>
                          </div>
                          <div style={{ background: "rgba(0,0,0,0.3)", borderRadius: 10, padding: "10px 14px" }}>
                            <div style={{ fontSize: 11, color: "#555", marginBottom: 4 }}>UNLOCK BLOCK</div>
                            <div style={{ fontSize: 14, fontFamily: "'IBM Plex Mono', monospace", color: "#ddd" }}>
                              #{stakeInfo.unlockBlock.toLocaleString()}
                            </div>
                          </div>
                        </div>
                      </div>

                      {/* Pending Yield */}
                      <div style={{
                        background: "rgba(204,34,0,0.05)", border: "1px solid rgba(204,34,0,0.2)",
                        borderRadius: 16, padding: 20, marginBottom: 24,
                      }}>
                        <div style={{ fontSize: 12, color: "#666", marginBottom: 6 }}>PENDING YIELD</div>
                        <div style={{ fontSize: 32, fontWeight: 800, color: "#ff6b4a", fontFamily: "'IBM Plex Mono', monospace" }}>
                          {stakeInfo.pendingYield}
                        </div>
                        <div style={{ fontSize: 13, color: "#555" }}>
                          PILL ≈ ${(parseFloat(stakeInfo.pendingYield) * PILL_PRICE).toFixed(6)}
                        </div>
                      </div>

                      {/* Buttons */}
                      <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
                        <button
                          style={styles.actionBtn("#CC2200", actionLoading === "harvest" || parseFloat(stakeInfo.pendingYield) === 0)}
                          onClick={handleHarvest}
                          disabled={!!actionLoading || parseFloat(stakeInfo.pendingYield) === 0}
                        >
                          {actionLoading === "harvest" ? "⏳ Harvesting..." : "🌾 Harvest Yield"}
                        </button>

                        <button
                          style={styles.actionBtn("#1a6b3a", !stakeInfo.isUnlocked || actionLoading === "withdraw")}
                          onClick={handleWithdraw}
                          disabled={!stakeInfo.isUnlocked || !!actionLoading}
                        >
                          {actionLoading === "withdraw"
                            ? "⏳ Withdrawing..."
                            : stakeInfo.isUnlocked
                            ? "✅ Withdraw All"
                            : `🔒 Locked (${blocksUntilUnlock} blocks left)`}
                        </button>
                      </div>
                    </>
                  ) : (
                    <div style={{ textAlign: "center", padding: "48px 24px" }}>
                      <div style={{ fontSize: 48, marginBottom: 16 }}>💊</div>
                      <div style={{ fontSize: 18, fontWeight: 700, color: "#444", marginBottom: 8 }}>No Active Position</div>
                      <div style={{ fontSize: 14, color: "#333", marginBottom: 24 }}>
                        Stake PILL tokens to start earning block-emission yield on Bitcoin L1
                      </div>
                      <button
                        style={styles.actionBtn("#FF9900")}
                        onClick={() => setActiveTab("stake")}
                      >
                        ⚡ Start Staking
                      </button>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>

          {/* Footer note */}
          <div style={{ marginTop: 40, textAlign: "center", color: "#333", fontSize: 12 }}>
            Built on <span style={{ color: "#FF9900" }}>OPNet</span> — Native DeFi Composability on Bitcoin L1
            <br />OPNet Vibecoding Challenge · Week 2 · The DeFi Signal
          </div>
        </main>

        {toast && <TxToast msg={toast} onClose={() => setToast(null)} />}
      </div>
    </>
  );
}
