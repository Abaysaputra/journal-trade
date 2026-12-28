import React, { useCallback, useEffect, useState } from 'react';
import {
    Calendar as CalendarIcon,
    Database,
    KeyRound,
    LayoutDashboard,
    ListOrdered,
    LogOut,
    Menu,
    Moon,
    Plus,
    Settings,
    Sun,
} from 'lucide-react';
import { api, setUnauthorizedHandler } from './services/api';
import { fmtMoney, fmtPct, formatDateKey } from './utils/forex';
import { getExnessRule } from './utils/exness';
import DashboardView from './components/DashboardView';
import CalendarView from './components/CalendarView';
import TradesView from './components/TradesView';
import TradeModal from './components/TradeModal';
import TradeDetailModal from './components/TradeDetailModal';
import AccountModal from './components/AccountModal';
import RiskGuardBanner from './components/RiskGuardBanner';
import LoginView from './components/LoginView';
import ProfileModal from './components/ProfileModal';

export default function App() {
    const [theme, setTheme] = useState(() => localStorage.getItem('AbayFx_theme') || 'dark');
    const [view, setView] = useState('dashboard');
    const [sidebarOpen, setSidebarOpen] = useState(false);

    // Auth state
    const [authChecking, setAuthChecking] = useState(true);
    const [currentUser, setCurrentUser] = useState(null);
    const [profileModalOpen, setProfileModalOpen] = useState(false);

    // Core server state
    const [accounts, setAccounts] = useState([]);
    const [activeAccountId, setActiveAccountId] = useState(null);
    const [instruments, setInstruments] = useState([]);
    const [setups, setSetups] = useState([]);
    const [bootError, setBootError] = useState(null);
    const [loading, setLoading] = useState(true);

    // Filters
    const [period, setPeriod] = useState('all');
    const [instrumentFilter, setInstrumentFilter] = useState('all');
    const [directionFilter, setDirectionFilter] = useState('all');
    const [searchQuery, setSearchQuery] = useState('');

    // View payloads
    const [dashboardData, setDashboardData] = useState(null);
    const [calendarData, setCalendarData] = useState(null);
    const [tradesList, setTradesList] = useState([]);

    // Calendar date cursor
    const today = new Date();
    const [calYear, setCalYear] = useState(today.getFullYear());
    const [calMonth, setCalMonth] = useState(today.getMonth() + 1); // 1-12
    const [selectedCalDate, setSelectedCalDate] = useState(formatDateKey(today));

    // Modals & Toast
    const [tradeModalState, setTradeModalState] = useState({ open: false, trade: null, presetDate: null });
    const [detailTrade, setDetailTrade] = useState(null);
    const [overtradeAlertPopup, setOvertradeAlertPopup] = useState(null);
    const [accountModalState, setAccountModalState] = useState({ open: false, mode: 'edit' });
    const [toast, setToast] = useState('');

    const showToast = useCallback((msg) => {
        setToast(msg);
        window.clearTimeout(showToast._t);
        showToast._t = window.setTimeout(() => setToast(''), 3000);
    }, []);

    useEffect(() => {
        document.documentElement.setAttribute('data-theme', theme);
        localStorage.setItem('AbayFx_theme', theme);
    }, [theme]);

    const activeAccount = accounts.find((a) => a.id === activeAccountId) || accounts[0] || null;

    const loadBootstrap = useCallback(async (preferredAccountId = null) => {
        try {
            setBootError(null);
            const data = await api.bootstrap();
            setAccounts(data.accounts || []);
            setInstruments(data.instruments || []);
            setSetups(data.setups || []);
            const targetId = preferredAccountId || activeAccountId || data.accounts?.[0]?.id || null;
            setActiveAccountId(targetId);
        } catch (err) {
            const msg = err?.response?.data?.message || err?.message || 'Tidak dapat terhubung ke API Laravel / MySQL.';
            setBootError(msg);
        } finally {
            setLoading(false);
        }
    }, [activeAccountId]);

    useEffect(() => {
        setUnauthorizedHandler(() => {
            setCurrentUser(null);
            setAccounts([]);
            setActiveAccountId(null);
            setDashboardData(null);
            setCalendarData(null);
            setTradesList([]);
        });

        let cancelled = false;
        (async () => {
            try {
                const me = await api.authMe();
                if (!cancelled && me.authenticated && me.user) {
                    setCurrentUser(me.user);
                }
            } catch (err) {
                if (!cancelled) {
                    setBootError(err?.response?.data?.message || err?.message || 'Tidak dapat terhubung ke API Laravel / MySQL.');
                }
            } finally {
                if (!cancelled) setAuthChecking(false);
            }
        })();

        return () => { cancelled = true; };
    }, []);

    useEffect(() => {
        if (currentUser) {
            loadBootstrap();
        }
    }, [currentUser]);

    const refreshMainViews = useCallback(async (accIdOverride = null) => {
        const accId = accIdOverride || activeAccountId;
        if (!accId) return;
        setLoading(true);
        try {
            const [dash, cal, tr] = await Promise.all([
                api.getDashboard({
                    account_id: accId,
                    period,
                    instrument: instrumentFilter,
                    direction: directionFilter,
                }),
                api.getCalendar({
                    account_id: accId,
                    year: calYear,
                    month: calMonth,
                }),
                api.getTrades({
                    account_id: accId,
                    period,
                    instrument: instrumentFilter,
                    direction: directionFilter,
                    search: searchQuery,
                }),
            ]);
            setDashboardData(dash);
            setCalendarData(cal);
            setTradesList(tr.trades || []);
        } catch (err) {
            showToast('Gagal memuat data: ' + (err?.response?.data?.message || err.message));
        } finally {
            setLoading(false);
        }
    }, [activeAccountId, period, instrumentFilter, directionFilter, calYear, calMonth, showToast]);

    useEffect(() => {
        if (activeAccountId) {
            refreshMainViews(activeAccountId);
        }
    }, [activeAccountId, period, instrumentFilter, directionFilter, calYear, calMonth, refreshMainViews]);

    // Debounced search-only refresh for Trades table (avoids re-fetching Dashboard & Calendar per keystroke)
    useEffect(() => {
        if (!activeAccountId) return;
        const timer = window.setTimeout(async () => {
            try {
                const tr = await api.getTrades({
                    account_id: activeAccountId,
                    period,
                    instrument: instrumentFilter,
                    direction: directionFilter,
                    search: searchQuery,
                });
                setTradesList(tr.trades || []);
            } catch (err) {
                showToast('Gagal mencari riwayat: ' + (err?.response?.data?.message || err.message));
            }
        }, 250);
        return () => window.clearTimeout(timer);
    }, [searchQuery]);

    // Global Escape key closes active modals cleanly
    useEffect(() => {
        const onKeyDown = (e) => {
            if (e.key !== 'Escape') return;
            if (overtradeAlertPopup) setOvertradeAlertPopup(null);
            else if (detailTrade) setDetailTrade(null);
            else if (tradeModalState.open) setTradeModalState({ open: false, trade: null, presetDate: null });
            else if (accountModalState.open) setAccountModalState({ open: false, mode: 'edit' });
            else if (profileModalOpen) setProfileModalOpen(false);
        };
        window.addEventListener('keydown', onKeyDown);
        return () => window.removeEventListener('keydown', onKeyDown);
    }, [overtradeAlertPopup, detailTrade, tradeModalState.open, accountModalState.open, profileModalOpen]);

    const handleLogout = async () => {
        try {
            await api.logout();
        } catch {
            // ignore network error on logout
        }
        setCurrentUser(null);
        setAccounts([]);
        setActiveAccountId(null);
        setDashboardData(null);
        setCalendarData(null);
        setTradesList([]);
        showToast('Anda telah keluar.');
    };

    const handleChangeMonth = (delta) => {
        let nextM = calMonth + delta;
        let nextY = calYear;
        if (nextM < 1) { nextM = 12; nextY--; }
        if (nextM > 12) { nextM = 1; nextY++; }
        setCalYear(nextY);
        setCalMonth(nextM);
    };

    const handleToday = () => {
        const d = new Date();
        setCalYear(d.getFullYear());
        setCalMonth(d.getMonth() + 1);
        setSelectedCalDate(formatDateKey(d));
    };

    const handleSubmitTrade = async (payload, editId, screenshotFile = null, removeScreenshot = false) => {
        try {
            let res;
            if (editId) {
                res = await api.updateTrade(editId, payload, screenshotFile, removeScreenshot);
                showToast(res.message || 'Posisi berhasil diperbarui.');
            } else {
                res = await api.createTrade(payload, screenshotFile);
                showToast(res.message || 'Posisi berhasil disimpan.');
            }
            if (payload.closed_at) {
                const datePart = payload.closed_at.slice(0, 10);
                const [y, m] = datePart.split('-').map(Number);
                setCalYear(y);
                setCalMonth(m);
                setSelectedCalDate(datePart);
            }
            setTradeModalState({ open: false, trade: null, presetDate: null });
            await loadBootstrap(activeAccountId);
            await refreshMainViews(activeAccountId);

            // Trigger immediate Over-Trade Alert Modal only when a LOSS trade on TODAY breaches the limit
            const todayKey = formatDateKey(new Date());
            const isLoss = res?.trade?.outcome === 'LOSS';
            if (isLoss && res?.risk_guard?.is_overtrade && res?.risk_guard?.date === todayKey) {
                setOvertradeAlertPopup(res.risk_guard);
            }
        } catch (err) {
            showToast('Gagal menyimpan posisi: ' + (err?.response?.data?.message || err.message));
        }
    };

    const handleDeleteTrade = async (trade) => {
        const cur = activeAccount?.currency || 'USD';
        if (!window.confirm(`Hapus posisi ${trade.symbol} ${trade.direction} (${fmtMoney(trade.net_pnl, cur, true)}) pada ${trade.close_date}?`)) {
            return;
        }
        try {
            await api.deleteTrade(trade.id);
            showToast('Posisi berhasil dihapus dari MySQL.');
            await loadBootstrap(activeAccountId);
            await refreshMainViews(activeAccountId);
        } catch (err) {
            showToast('Gagal menghapus posisi: ' + (err?.response?.data?.message || err.message));
        }
    };

    const handleSaveJournal = async (payload) => {
        try {
            await api.saveDailyJournal({
                trading_account_id: activeAccountId,
                ...payload,
            });
            showToast('Jurnal evaluasi harian tersimpan.');
            await refreshMainViews(activeAccountId);
        } catch (err) {
            showToast('Gagal menyimpan jurnal: ' + (err?.response?.data?.message || err.message));
        }
    };

    const handleSaveAccount = async (payload, editId) => {
        try {
            if (editId) {
                await api.updateAccount(editId, payload);
                showToast('Pengaturan portofolio berhasil diperbarui.');
                setAccountModalState({ open: false, mode: 'edit' });
                await loadBootstrap(editId);
                await refreshMainViews(editId);
            } else {
                const created = await api.createAccount(payload);
                showToast(`Portofolio "${created.name}" berhasil dibuat.`);
                setAccountModalState({ open: false, mode: 'edit' });
                await loadBootstrap(created.id);
            }
        } catch (err) {
            showToast('Gagal menyimpan akun: ' + (err?.response?.data?.message || err.message));
        }
    };

    const handleSeedDemo = async (accId) => {
        if (!window.confirm('Muat data contoh Forex & Gold? Data trade pada akun ini akan digantikan.')) return;
        try {
            const res = await api.seedDemo(accId);
            showToast(res.message);
            setAccountModalState({ open: false, mode: 'edit' });
            await loadBootstrap(accId);
            await refreshMainViews(accId);
        } catch (err) {
            showToast('Gagal memuat data contoh: ' + (err?.response?.data?.message || err.message));
        }
    };

    const handleWipeTrades = async (accId) => {
        if (!window.confirm('Yakin hapus SEMUA posisi trade pada portofolio ini?')) return;
        try {
            const res = await api.wipeTrades(accId);
            showToast(res.message);
            setAccountModalState({ open: false, mode: 'edit' });
            await loadBootstrap(accId);
            await refreshMainViews(accId);
        } catch (err) {
            showToast('Gagal menghapus data: ' + (err?.response?.data?.message || err.message));
        }
    };

    const pageTitles = {
        dashboard: 'Dashboard Portfolio',
        calendar: 'Kalender Equity & P&L Harian',
        trades: 'Riwayat Posisi Close',
    };

    if (authChecking) {
        return (
            <div className="auth-page">
                <div className="auth-loading">Memeriksa sesi login...</div>
            </div>
        );
    }

    if (bootError) {
        return (
            <div className="setup-error-card">
                <h2>Koneksi MySQL Belum Aktif</h2>
                <p style={{ color: 'var(--text-secondary)' }}>{bootError}</p>
                <p>Pastikan MySQL di <strong>Laragon</strong> sudah menyala dan database <code>journal_trade</code> sudah diimpor:</p>
                <pre>{`1. Buka Laragon -> klik "Start All"\n2. Impor file: database/journal_trade_mysql.sql (via HeidiSQL / phpMyAdmin)\n   atau jalankan: php artisan migrate --seed\n3. Muat ulang halaman ini.`}</pre>
                <button className="btn btn-primary mt-12" type="button" onClick={() => window.location.reload()}>
                    Coba Hubungkan Ulang
                </button>
            </div>
        );
    }

    if (!currentUser) {
        return (
            <LoginView
                theme={theme}
                onToggleTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
                onLoginSuccess={(user) => {
                    setCurrentUser(user);
                    showToast(`Selamat datang, ${user.name}!`);
                }}
            />
        );
    }

    return (
        <div className="app-shell">
            {/* Sidebar */}
            <aside className={`sidebar ${sidebarOpen ? 'open' : ''}`}>
                <div className="sidebar-header">
                    <div className="brand">
                        <div className="brand-mark">
                            <svg xmlns="http://www.w3.org/2000/svg" width="1em" height="1em" viewBox="0 0 48 48">
                                <path d="M0 0h48v48H0z" fill="none" />
                                <rect width="33.47" height="33.47" x="9.03" y="5.5" fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" rx="6.171" ry="6.171" />
                                <path fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" d="M38.55 38.547A6.15 6.15 0 0 1 32.8 42.5H11.673A6.17 6.17 0 0 1 5.5 36.326V15.2c0-2.63 1.64-4.865 3.953-5.75m27.376-3.93v13.213l-4.226-3.948l-4.225 3.948V5.5" />
                            </svg>
                        </div>
                        <div>
                            <span className="brand-name">AbayFx</span>
                            <span className="brand-sub">Journal Trade</span>
                        </div>
                    </div>
                </div>

                <nav className="sidebar-nav">
                    <button
                        type="button"
                        className={`nav-item ${view === 'dashboard' ? 'active' : ''}`}
                        onClick={() => { setView('dashboard'); setSidebarOpen(false); }}
                    >
                        <LayoutDashboard size={17} />
                        <span>Dashboard</span>
                    </button>

                    <button
                        type="button"
                        className={`nav-item ${view === 'calendar' ? 'active' : ''}`}
                        onClick={() => { setView('calendar'); setSidebarOpen(false); }}
                    >
                        <CalendarIcon size={17} />
                        <span>Kalender P&amp;L</span>
                    </button>

                    <button
                        type="button"
                        className={`nav-item ${view === 'trades' ? 'active' : ''}`}
                        onClick={() => { setView('trades'); setSidebarOpen(false); }}
                    >
                        <ListOrdered size={17} />
                        <span>Riwayat Posisi</span>
                        <span className="nav-badge">{activeAccount?.trade_count ?? 0}</span>
                    </button>
                </nav>

                <div className="sidebar-footer">
                    <div className="account-switcher-row">
                        <select
                            value={activeAccountId || ''}
                            onChange={(e) => setActiveAccountId(Number(e.target.value))}
                            aria-label="Pilih Portofolio"
                        >
                            {accounts.map((acc) => (
                                <option key={acc.id} value={acc.id}>
                                    {acc.name} ({getExnessRule(acc.account_type).shortLabel})
                                </option>
                            ))}
                        </select>
                        <button
                            type="button"
                            className="icon-btn"
                            title="Tambah Portofolio Baru"
                            onClick={() => setAccountModalState({ open: true, mode: 'create' })}
                        >
                            <Plus size={15} />
                        </button>
                    </div>

                    {activeAccount && (
                        <button
                            type="button"
                            className="account-card"
                            onClick={() => setAccountModalState({ open: true, mode: 'edit' })}
                        >
                            <div className="account-card-top">
                                <span className="account-dot" />
                                <span className="account-name">{activeAccount.name}</span>
                                <Settings size={14} className="text-muted" />
                            </div>
                            <div className="account-card-equity">
                                <span className="mono">{fmtMoney(activeAccount.current_equity, activeAccount.currency)}</span>
                                <span className={`pill-mini ${activeAccount.roi_percent < 0 ? 'neg' : ''}`}>
                                    {fmtPct(activeAccount.roi_percent)}
                                </span>
                            </div>
                            <div className="account-card-sub">
                                <span>Modal: <span className="mono">{fmtMoney(activeAccount.initial_balance, activeAccount.currency)}</span></span>
                                <span>{getExnessRule(activeAccount.account_type).label}</span>
                            </div>
                        </button>
                    )}

                    <div className="user-bar">
                        <div className="user-bar-info">
                            <span className="user-bar-name">{currentUser.name}</span>
                            <span className="user-bar-handle mono">@{currentUser.username || currentUser.email}</span>
                        </div>
                        <div className="user-bar-actions">
                            <button
                                type="button"
                                className="icon-btn"
                                title="Profil & Ganti Password"
                                onClick={() => setProfileModalOpen(true)}
                            >
                                <KeyRound size={14} />
                            </button>
                            <button
                                type="button"
                                className="icon-btn"
                                title="Keluar (Logout)"
                                onClick={handleLogout}
                            >
                                <LogOut size={14} />
                            </button>
                        </div>
                    </div>
                </div>
            </aside>

            {/* Main Wrap */}
            <div className="main-wrap">
                <header className="topbar">
                    <div className="topbar-left">
                        <button
                            className="icon-btn mobile-menu-btn"
                            type="button"
                            onClick={() => setSidebarOpen((o) => !o)}
                            aria-label="Menu"
                        >
                            <Menu size={18} />
                        </button>
                        <h1 className="page-title">{pageTitles[view]}</h1>
                        <span className="db-badge">
                            <Database size={12} />
                            {activeAccount ? getExnessRule(activeAccount.account_type).label : 'MySQL Live'}
                        </span>
                    </div>

                    <div className="topbar-right">
                        {view !== 'calendar' && (
                            <div className="filter-bar">
                                <select className="select-compact" value={period} onChange={(e) => setPeriod(e.target.value)}>
                                    <option value="all">Semua Periode</option>
                                    <option value="this_month">Bulan Ini</option>
                                    <option value="30d">30 Hari Terakhir</option>
                                    <option value="7d">7 Hari Terakhir</option>
                                    <option value="90d">90 Hari Terakhir</option>
                                </select>

                                <select className="select-compact" value={instrumentFilter} onChange={(e) => setInstrumentFilter(e.target.value)}>
                                    <option value="all">Semua Instrumen</option>
                                    <option value="GOLD_METALS">Gold &amp; Metals</option>
                                    <option value="INDICES">Indices (USTEC)</option>
                                    <option value="CRYPTO">Crypto (BTCUSD)</option>
                                    <option value="FOREX_ONLY">Forex Saja</option>
                                    {(dashboardData?.available_symbols || []).map((sym) => (
                                        <option key={sym} value={sym}>{sym}</option>
                                    ))}
                                </select>

                                <select className="select-compact" value={directionFilter} onChange={(e) => setDirectionFilter(e.target.value)}>
                                    <option value="all">BUY &amp; SELL</option>
                                    <option value="BUY">BUY Saja</option>
                                    <option value="SELL">SELL Saja</option>
                                </select>
                            </div>
                        )}

                        <button
                            className="icon-btn"
                            type="button"
                            title="Ganti Tema Gelap / Terang"
                            onClick={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
                        >
                            {theme === 'dark' ? <Sun size={16} /> : <Moon size={16} />}
                        </button>

                        <button
                            className="btn btn-primary"
                            type="button"
                            disabled={!activeAccount}
                            onClick={() => setTradeModalState({ open: true, trade: null, presetDate: null })}
                        >
                            <Plus size={16} />
                            <span>Tambah Posisi Close</span>
                        </button>
                    </div>
                </header>

                <main className="content">
                    <RiskGuardBanner
                        riskGuard={dashboardData?.risk_guard || activeAccount?.risk_guard}
                        currency={activeAccount?.currency || 'USD'}
                        onOpenSettings={() => setAccountModalState({ open: true, mode: 'edit' })}
                    />

                    {view === 'dashboard' && (
                        <DashboardView
                            data={dashboardData}
                            loading={loading}
                            theme={theme}
                            currency={activeAccount?.currency || 'USD'}
                            accountType={activeAccount?.account_type || 'STANDARD'}
                            onJump={setView}
                            onViewTrade={(t) => setDetailTrade(t)}
                        />
                    )}

                    {view === 'calendar' && (
                        <CalendarView
                            calendar={calendarData}
                            year={calYear}
                            month={calMonth}
                            selectedDate={selectedCalDate}
                            currency={activeAccount?.currency || 'USD'}
                            accountType={activeAccount?.account_type || 'STANDARD'}
                            onSelectDate={setSelectedCalDate}
                            onChangeMonth={handleChangeMonth}
                            onToday={handleToday}
                            onAddTradeOnDate={(date) => setTradeModalState({ open: true, trade: null, presetDate: date })}
                            onViewTrade={(t) => setDetailTrade(t)}
                            onEditTrade={(t) => setTradeModalState({ open: true, trade: t, presetDate: null })}
                            onDeleteTrade={handleDeleteTrade}
                            onSaveJournal={handleSaveJournal}
                        />
                    )}

                    {view === 'trades' && (
                        <TradesView
                            trades={tradesList}
                            accountId={activeAccountId}
                            currency={activeAccount?.currency || 'USD'}
                            accountType={activeAccount?.account_type || 'STANDARD'}
                            search={searchQuery}
                            onSearchChange={setSearchQuery}
                            onViewTrade={(t) => setDetailTrade(t)}
                            onEditTrade={(t) => setTradeModalState({ open: true, trade: t, presetDate: null })}
                            onDeleteTrade={handleDeleteTrade}
                        />
                    )}
                </main>
            </div>

            {/* Trade Modal */}
            {tradeModalState.open && activeAccount && (
                <TradeModal
                    trade={tradeModalState.trade}
                    presetDate={tradeModalState.presetDate}
                    account={activeAccount}
                    instruments={instruments}
                    setups={setups}
                    onClose={() => setTradeModalState({ open: false, trade: null, presetDate: null })}
                    onSubmit={handleSubmitTrade}
                />
            )}

            {/* Trade Detail Modal (with Screenshot Chart Proof) */}
            {detailTrade && (
                <TradeDetailModal
                    trade={detailTrade}
                    currency={activeAccount?.currency || 'USD'}
                    accountType={activeAccount?.account_type || 'STANDARD'}
                    onClose={() => setDetailTrade(null)}
                    onEdit={(t) => setTradeModalState({ open: true, trade: t, presetDate: null })}
                    onDelete={handleDeleteTrade}
                />
            )}

            {/* Immediate Over-Trade Warning Popup */}
            {overtradeAlertPopup && (
                <div className="modal-backdrop" onClick={() => setOvertradeAlertPopup(null)}>
                    <div className="modal modal-sm overtrade-popup" role="alertdialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
                        <div className="modal-header" style={{ borderBottomColor: 'var(--danger-border)' }}>
                            <div>
                                <h2 className="text-neg">ALERT OVER-TRADE!</h2>
                                <p className="modal-sub">Batas risiko harian pada tanggal {overtradeAlertPopup.date} telah tercapai.</p>
                            </div>
                        </div>
                        <div className="modal-body">
                            <ul className="risk-reasons" style={{ marginTop: 0 }}>
                                {(overtradeAlertPopup.reasons || []).map((r, i) => <li key={i}>{r}</li>)}
                            </ul>
                            <p style={{ fontSize: 13, color: 'var(--text-secondary)', marginBottom: 14 }}>
                                Tutup chart Anda untuk hari ini dan evaluasi jurnal sebelum kembali entry. Melindungi modal lebih penting daripada membalas kerugian.
                            </p>
                            <div className="modal-actions">
                                <button type="button" className="btn btn-primary" onClick={() => setOvertradeAlertPopup(null)}>
                                    Saya Mengerti, Berhenti Trading Hari Ini
                                </button>
                            </div>
                        </div>
                    </div>
                </div>
            )}

            {/* Account Modal */}
            {accountModalState.open && (
                <AccountModal
                    account={activeAccount}
                    mode={accountModalState.mode}
                    onClose={() => setAccountModalState({ open: false, mode: 'edit' })}
                    onSave={handleSaveAccount}
                    onSeedDemo={handleSeedDemo}
                    onWipeTrades={handleWipeTrades}
                />
            )}

            {/* Profile & Change Password Modal */}
            {profileModalOpen && (
                <ProfileModal
                    user={currentUser}
                    onClose={() => setProfileModalOpen(false)}
                    onUpdated={(updatedUser, msg) => {
                        setCurrentUser(updatedUser);
                        setProfileModalOpen(false);
                        showToast(msg || 'Profil berhasil diperbarui.');
                    }}
                />
            )}

            {/* Toast */}
            {toast && <div className="toast">{toast}</div>}
        </div>
    );
}
