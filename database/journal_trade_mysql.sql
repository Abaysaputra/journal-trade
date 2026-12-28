-- ============================================================================
-- AbayFx Trading Journal — MySQL 8.0 Schema & Seed Data
-- Siap diimpor langsung ke phpMyAdmin, HeidiSQL, atau MySQL CLI (Laragon)
-- ============================================================================

SET NAMES utf8mb4;
SET FOREIGN_KEY_CHECKS = 0;

CREATE DATABASE IF NOT EXISTS `journal_trade`
  CHARACTER SET utf8mb4
  COLLATE utf8mb4_unicode_ci;

USE `journal_trade`;

-- ----------------------------------------------------------------------------
-- 1. Table: users
-- ----------------------------------------------------------------------------
DROP TABLE IF EXISTS `daily_journals`;
DROP TABLE IF EXISTS `trades`;
DROP TABLE IF EXISTS `trade_setups`;
DROP TABLE IF EXISTS `instruments`;
DROP TABLE IF EXISTS `trading_accounts`;
DROP TABLE IF EXISTS `users`;

CREATE TABLE `users` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `name` VARCHAR(120) NOT NULL,
  `username` VARCHAR(60) NULL DEFAULT NULL,
  `email` VARCHAR(191) NOT NULL,
  `email_verified_at` TIMESTAMP NULL DEFAULT NULL,
  `password` VARCHAR(255) NOT NULL,
  `remember_token` VARCHAR(100) NULL DEFAULT NULL,
  `created_at` TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `users_username_unique` (`username`),
  UNIQUE KEY `users_email_unique` (`email`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 2. Table: trading_accounts
-- Menyimpan portofolio / akun trading (bisa multi-akun: Live, Prop Firm, Demo)
-- ----------------------------------------------------------------------------
CREATE TABLE `trading_accounts` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `user_id` BIGINT UNSIGNED NOT NULL,
  `name` VARCHAR(120) NOT NULL,
  `broker` VARCHAR(120) NULL DEFAULT NULL,
  `account_type` ENUM('STANDARD', 'STANDARD_CENT', 'PRO', 'RAW_SPREAD', 'ZERO') NOT NULL DEFAULT 'STANDARD',
  `currency` VARCHAR(10) NOT NULL DEFAULT 'USD',
  `initial_balance` DECIMAL(15, 2) NOT NULL DEFAULT 10000.00,
  `default_commission_per_lot` DECIMAL(10, 2) NOT NULL DEFAULT 0.00,
  `risk_target_percent` DECIMAL(5, 2) NOT NULL DEFAULT 1.00,
  `max_daily_losses` TINYINT UNSIGNED NOT NULL DEFAULT 3,
  `max_daily_loss_percent` DECIMAL(5, 2) NOT NULL DEFAULT 3.00,
  `max_daily_loss_amount` DECIMAL(15, 2) NULL DEFAULT NULL,
  `is_active` TINYINT(1) NOT NULL DEFAULT 1,
  `created_at` TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_accounts_user` (`user_id`),
  CONSTRAINT `fk_trading_accounts_user`
    FOREIGN KEY (`user_id`) REFERENCES `users` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 3. Table: instruments
-- Master spesifikasi kontrak & pip Forex dan Emas (XAUUSD, XAGUSD, Majors, Crosses)
-- ----------------------------------------------------------------------------
CREATE TABLE `instruments` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `symbol` VARCHAR(20) NOT NULL,
  `name` VARCHAR(100) NOT NULL,
  `category` ENUM('GOLD_METALS', 'INDICES', 'CRYPTO', 'FOREX_MAJOR', 'FOREX_CROSS', 'CUSTOM') NOT NULL DEFAULT 'FOREX_MAJOR',
  `contract_size` DECIMAL(15, 2) NOT NULL DEFAULT 100000.00,
  `pip_size` DECIMAL(10, 6) NOT NULL DEFAULT 0.000100,
  `price_decimals` TINYINT UNSIGNED NOT NULL DEFAULT 5,
  `quote_currency` VARCHAR(10) NOT NULL DEFAULT 'USD',
  `base_is_usd` TINYINT(1) NOT NULL DEFAULT 0,
  `default_quote_to_usd` DECIMAL(12, 6) NOT NULL DEFAULT 1.000000,
  `zero_commission_per_lot` DECIMAL(10, 2) NOT NULL DEFAULT 7.00,
  `created_at` TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `instruments_symbol_unique` (`symbol`),
  KEY `idx_instruments_category` (`category`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 4. Table: trade_setups
-- Master tag strategi / setup untuk evaluasi performa per strategi
-- ----------------------------------------------------------------------------
CREATE TABLE `trade_setups` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `user_id` BIGINT UNSIGNED NULL DEFAULT NULL,
  `name` VARCHAR(80) NOT NULL,
  `color` VARCHAR(20) NOT NULL DEFAULT '#10b981',
  `description` TEXT NULL DEFAULT NULL,
  `created_at` TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_setups_user` (`user_id`),
  CONSTRAINT `fk_trade_setups_user`
    FOREIGN KEY (`user_id`) REFERENCES `users` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 5. Table: trades
-- Ledger utama posisi close Forex & Emas beserta metrik kalkulasi profesional
-- ----------------------------------------------------------------------------
CREATE TABLE `trades` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `trading_account_id` BIGINT UNSIGNED NOT NULL,
  `instrument_id` BIGINT UNSIGNED NOT NULL,
  `trade_setup_id` BIGINT UNSIGNED NULL DEFAULT NULL,
  `direction` ENUM('BUY', 'SELL') NOT NULL,
  `lots` DECIMAL(10, 2) NOT NULL,
  `entry_price` DECIMAL(15, 6) NOT NULL,
  `exit_price` DECIMAL(15, 6) NOT NULL,
  `stop_loss` DECIMAL(15, 6) NULL DEFAULT NULL,
  `take_profit` DECIMAL(15, 6) NULL DEFAULT NULL,
  `commission` DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
  `swap` DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
  `conversion_rate` DECIMAL(12, 6) NULL DEFAULT NULL,
  `use_manual_pnl` TINYINT(1) NOT NULL DEFAULT 0,
  `pips` DECIMAL(12, 2) NOT NULL DEFAULT 0.00,
  `gross_pnl` DECIMAL(15, 2) NOT NULL DEFAULT 0.00,
  `net_pnl` DECIMAL(15, 2) NOT NULL DEFAULT 0.00,
  `risk_pips` DECIMAL(12, 2) NULL DEFAULT NULL,
  `risk_amount` DECIMAL(15, 2) NULL DEFAULT NULL,
  `r_multiple` DECIMAL(8, 2) NULL DEFAULT NULL,
  `planned_rr` DECIMAL(8, 2) NULL DEFAULT NULL,
  `outcome` ENUM('WIN', 'LOSS', 'BE') NOT NULL DEFAULT 'BE',
  `session` ENUM('Asian', 'London', 'London-NY Overlap', 'New York') NOT NULL DEFAULT 'London',
  `opened_at` DATETIME NULL DEFAULT NULL,
  `closed_at` DATETIME NOT NULL,
  `close_date` DATE NOT NULL,
  `notes` TEXT NULL DEFAULT NULL,
  `screenshot_path` VARCHAR(255) NULL DEFAULT NULL,
  `created_at` TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  KEY `idx_trades_account_closed` (`trading_account_id`, `closed_at`),
  KEY `idx_trades_account_date` (`trading_account_id`, `close_date`),
  KEY `idx_trades_instrument` (`instrument_id`),
  KEY `idx_trades_setup` (`trade_setup_id`),
  CONSTRAINT `fk_trades_account`
    FOREIGN KEY (`trading_account_id`) REFERENCES `trading_accounts` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE,
  CONSTRAINT `fk_trades_instrument`
    FOREIGN KEY (`instrument_id`) REFERENCES `instruments` (`id`)
    ON DELETE RESTRICT ON UPDATE CASCADE,
  CONSTRAINT `fk_trades_setup`
    FOREIGN KEY (`trade_setup_id`) REFERENCES `trade_setups` (`id`)
    ON DELETE SET NULL ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- 6. Table: daily_journals
-- Catatan psikologi & evaluasi harian yang terhubung dengan Kalender P&L
-- ----------------------------------------------------------------------------
CREATE TABLE `daily_journals` (
  `id` BIGINT UNSIGNED NOT NULL AUTO_INCREMENT,
  `trading_account_id` BIGINT UNSIGNED NOT NULL,
  `journal_date` DATE NOT NULL,
  `mood` ENUM('CONFIDENT', 'DISCIPLINED', 'NEUTRAL', 'ANXIOUS', 'FOMO', 'REVENGE') NULL DEFAULT NULL,
  `summary_note` TEXT NULL DEFAULT NULL,
  `lesson_learned` TEXT NULL DEFAULT NULL,
  `created_at` TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP,
  `updated_at` TIMESTAMP NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP,
  PRIMARY KEY (`id`),
  UNIQUE KEY `uq_account_journal_date` (`trading_account_id`, `journal_date`),
  CONSTRAINT `fk_daily_journals_account`
    FOREIGN KEY (`trading_account_id`) REFERENCES `trading_accounts` (`id`)
    ON DELETE CASCADE ON UPDATE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;

-- ----------------------------------------------------------------------------
-- SQL View: v_daily_equity_summary
-- Mempermudah query P&L Harian + Running Equity langsung dari MySQL
-- ----------------------------------------------------------------------------
DROP VIEW IF EXISTS `v_daily_equity_summary`;
CREATE VIEW `v_daily_equity_summary` AS
SELECT
  d.trading_account_id,
  a.name AS account_name,
  d.close_date,
  d.total_trades,
  d.wins,
  d.losses,
  d.breakevens,
  d.total_pips,
  d.daily_gross_pnl,
  d.daily_net_pnl,
  ROUND(
    a.initial_balance + SUM(d.daily_net_pnl) OVER (
      PARTITION BY d.trading_account_id
      ORDER BY d.close_date
      ROWS BETWEEN UNBOUNDED PRECEDING AND CURRENT ROW
    ),
    2
  ) AS ending_equity
FROM (
  SELECT
    trading_account_id,
    close_date,
    COUNT(*) AS total_trades,
    SUM(CASE WHEN outcome = 'WIN' THEN 1 ELSE 0 END) AS wins,
    SUM(CASE WHEN outcome = 'LOSS' THEN 1 ELSE 0 END) AS losses,
    SUM(CASE WHEN outcome = 'BE' THEN 1 ELSE 0 END) AS breakevens,
    ROUND(SUM(pips), 2) AS total_pips,
    ROUND(SUM(gross_pnl), 2) AS daily_gross_pnl,
    ROUND(SUM(net_pnl), 2) AS daily_net_pnl
  FROM trades
  GROUP BY trading_account_id, close_date
) d
JOIN trading_accounts a ON a.id = d.trading_account_id;

-- ============================================================================
-- SEED DATA AWAL (Default User, Portfolio, 16 Instrumen Forex & Gold, Setups, Sample Trades)
-- ============================================================================

-- Default login: username = abayfx | email = admin@abayfx.local | password = AbayFx2026!
INSERT INTO `users` (`id`, `name`, `username`, `email`, `password`) VALUES
(1, 'AbayFx Trader', 'abayfx', 'admin@abayfx.local', '$2y$12$E3lxJaj5rpwo2O3QqwuTuuxJbyEMRUCTlF4/gTUTb.mLyEhPwUBR2');

INSERT INTO `trading_accounts` (`id`, `user_id`, `name`, `broker`, `account_type`, `currency`, `initial_balance`, `default_commission_per_lot`, `risk_target_percent`, `is_active`) VALUES
(1, 1, 'Exness Standard — Forex & Gold', 'Exness', 'STANDARD', 'USD', 1000.00, 0.00, 1.00, 1);

INSERT INTO `instruments` (`id`, `symbol`, `name`, `category`, `contract_size`, `pip_size`, `price_decimals`, `quote_currency`, `base_is_usd`, `default_quote_to_usd`, `zero_commission_per_lot`) VALUES
(1,  'XAUUSD', 'Gold / US Dollar',                 'GOLD_METALS',    100.00, 0.100000, 3, 'USD', 0, 1.000000, 11.00),
(2,  'XAGUSD', 'Silver / US Dollar',               'GOLD_METALS',   5000.00, 0.010000, 3, 'USD', 0, 1.000000, 15.00),
(3,  'EURUSD', 'Euro / US Dollar',                 'FOREX_MAJOR', 100000.00, 0.000100, 5, 'USD', 0, 1.000000,  7.00),
(4,  'GBPUSD', 'British Pound / US Dollar',        'FOREX_MAJOR', 100000.00, 0.000100, 5, 'USD', 0, 1.000000,  7.00),
(5,  'AUDUSD', 'Australian Dollar / US Dollar',    'FOREX_MAJOR', 100000.00, 0.000100, 5, 'USD', 0, 1.000000,  7.00),
(6,  'NZDUSD', 'New Zealand Dollar / US Dollar',   'FOREX_MAJOR', 100000.00, 0.000100, 5, 'USD', 0, 1.000000,  7.00),
(7,  'USDJPY', 'US Dollar / Japanese Yen',         'FOREX_MAJOR', 100000.00, 0.010000, 3, 'JPY', 1, 0.006452,  7.00),
(8,  'USDCAD', 'US Dollar / Canadian Dollar',      'FOREX_MAJOR', 100000.00, 0.000100, 5, 'CAD', 1, 0.720000,  7.00),
(9,  'USDCHF', 'US Dollar / Swiss Franc',          'FOREX_MAJOR', 100000.00, 0.000100, 5, 'CHF', 1, 1.130000,  7.00),
(10, 'GBPJPY', 'British Pound / Japanese Yen',     'FOREX_CROSS', 100000.00, 0.010000, 3, 'JPY', 0, 0.006452,  7.00),
(11, 'EURJPY', 'Euro / Japanese Yen',              'FOREX_CROSS', 100000.00, 0.010000, 3, 'JPY', 0, 0.006452,  7.00),
(12, 'AUDJPY', 'Australian Dollar / Japanese Yen', 'FOREX_CROSS', 100000.00, 0.010000, 3, 'JPY', 0, 0.006452,  7.00),
(13, 'EURGBP', 'Euro / British Pound',             'FOREX_CROSS', 100000.00, 0.000100, 5, 'GBP', 0, 1.270000,  7.00),
(14, 'EURAUD', 'Euro / Australian Dollar',         'FOREX_CROSS', 100000.00, 0.000100, 5, 'AUD', 0, 0.650000,  7.00),
(15, 'GBPAUD', 'British Pound / Australian Dollar','FOREX_CROSS', 100000.00, 0.000100, 5, 'AUD', 0, 0.650000,  7.00),
(16, 'EURCHF', 'Euro / Swiss Franc',               'FOREX_CROSS', 100000.00, 0.000100, 5, 'CHF', 0, 1.130000,  7.00),
(17, 'USTEC',  'US Tech 100 (Nasdaq)',             'INDICES',          1.00, 1.000000, 2, 'USD', 0, 1.000000,  1.25),
(18, 'BTCUSD', 'Bitcoin / US Dollar',              'CRYPTO',           1.00, 1.000000, 2, 'USD', 0, 1.000000,  8.75);

INSERT INTO `trade_setups` (`id`, `user_id`, `name`, `color`, `description`) VALUES
(1, 1, 'SMC / BOS',        '#10b981', 'Smart Money Concept & Break of Structure'),
(2, 1, 'Supply & Demand',  '#f59e0b', 'Eksekusi di zona Supply atau Demand HTF'),
(3, 1, 'Breakout',         '#3b82f6', 'Breakout struktur kunci atau sesi Asia/London'),
(4, 1, 'Pullback',         '#8b5cf6', 'Trend continuation melalui retracement'),
(5, 1, 'Price Action',     '#06b6d4', 'Pola candlestick & struktur support/resistance'),
(6, 1, 'Liquidity Sweep',  '#ec4899', 'Fakeout / sweep likuiditas lalu reversal'),
(7, 1, 'News Event',       '#ef4444', 'Eksekusi pasca rilis berita berdampak tinggi');

INSERT INTO `trades` (
  `trading_account_id`, `instrument_id`, `trade_setup_id`, `direction`, `lots`,
  `entry_price`, `exit_price`, `stop_loss`, `take_profit`,
  `commission`, `swap`, `use_manual_pnl`,
  `pips`, `gross_pnl`, `net_pnl`, `risk_pips`, `risk_amount`, `r_multiple`, `planned_rr`,
  `outcome`, `session`, `opened_at`, `closed_at`, `close_date`, `notes`
) VALUES
(1, 1, 1, 'BUY',  0.20, 2618.50, 2631.00, 2613.50, 2633.50, 1.40,  0.00, 0,  125.00,  250.00,  248.60, 50.00, 100.00,  2.49, 3.00, 'WIN',  'London-NY Overlap', '2026-12-02 14:15:00', '2026-12-02 16:40:00', '2026-12-02', 'Break of structure H1 di zona demand, konfirmasi M15 kuat.'),
(1, 3, 2, 'SELL', 0.50, 1.08420, 1.08080, 1.08590, 1.08050, 3.50,  0.00, 0,   34.00,  170.00,  166.50, 17.00,  85.00,  1.96, 2.18, 'WIN',  'London',            '2026-12-03 15:00:00', '2026-12-03 18:25:00', '2026-12-03', 'Rejection kuat di area supply daily sebelum rilis data US.'),
(1, 1, 5, 'SELL', 0.20, 2636.20, 2641.20, 2641.20, 2624.00, 1.40,  0.00, 0,  -50.00, -100.00, -101.40, 50.00, 100.00, -1.01, 2.44, 'LOSS', 'New York',          '2026-12-04 19:30:00', '2026-12-04 20:15:00', '2026-12-04', 'Terkena SL. Terlalu cepat entry counter trend saat momentum bullish kuat.'),
(1, 4, 4, 'BUY',  0.40, 1.26450, 1.26980, 1.26250, 1.27000, 2.80, -0.60, 0,   53.00,  212.00,  208.60, 20.00,  80.00,  2.61, 2.75, 'WIN',  'London',            '2026-12-07 14:20:00', '2026-12-07 21:10:00', '2026-12-07', 'Retest EMA 50 M30 + bullish engulfing, eksekusi disiplin.'),
(1, 1, 3, 'BUY',  0.30, 2642.00, 2653.50, 2637.00, 2654.00, 2.10,  0.00, 0,  115.00,  345.00,  342.90, 50.00, 150.00,  2.29, 2.40, 'WIN',  'London-NY Overlap', '2026-12-08 19:10:00', '2026-12-08 21:45:00', '2026-12-08', 'Breakout London high dengan volume NY open, TP tercapai bersih.'),
(1, 7, 3, 'BUY',  0.50, 153.200, 152.850, 152.850, 154.000, 3.50,  1.10, 0,  -35.00, -114.49, -116.89, 35.00, 114.49, -1.02, 2.29, 'LOSS', 'Asian',             '2026-12-10 09:30:00', '2026-12-10 13:20:00', '2026-12-10', 'False breakout sesi Asia. Pelajaran: tunggu konfirmasi close candle H1.'),
(1, 1, 6, 'SELL', 0.25, 2662.40, 2652.00, 2667.40, 2651.00, 1.75,  0.00, 0,  104.00,  260.00,  258.25, 50.00, 125.00,  2.07, 2.28, 'WIN',  'London',            '2026-12-11 15:30:00', '2026-12-11 18:50:00', '2026-12-11', 'Sweep liquidity Asia High lalu displacement turun tajam.'),
(1, 3, 4, 'BUY',  0.50, 1.07950, 1.08370, 1.07750, 1.08400, 3.50, -0.90, 0,   42.00,  210.00,  205.60, 20.00, 100.00,  2.06, 2.25, 'WIN',  'London-NY Overlap', '2026-12-14 14:45:00', '2026-12-14 19:30:00', '2026-12-14', 'Setup A+, sesuai trading plan dengan R:R > 2R.'),
(1, 10, 7,'BUY',  0.30, 194.400, 193.900, 193.900, 195.400, 2.10,  0.00, 0,  -50.00,  -96.77,  -98.87, 50.00,  96.77, -1.02, 2.00, 'LOSS', 'London',            '2026-12-16 14:10:00', '2026-12-16 16:00:00', '2026-12-16', 'Volatilitas tinggi saat news UK, kena SL cepat. Risk tetap terjaga ~1%.'),
(1, 1, 2, 'BUY',  0.25, 2648.00, 2664.20, 2642.00, 2665.00, 1.75, -1.80, 0,  162.00,  405.00,  401.45, 60.00, 150.00,  2.68, 2.83, 'WIN',  'New York',          '2026-12-17 19:00:00', '2026-12-18 15:10:00', '2026-12-18', 'Hold swing semalam di zona demand H4. Profit terbaik bulan ini.'),
(1, 7, 1, 'SELL', 0.40, 154.600, 153.750, 155.000, 153.700, 2.80, -0.80, 0,   85.00,  221.14,  217.54, 40.00, 104.07,  2.09, 2.25, 'WIN',  'New York',          '2026-12-21 19:45:00', '2026-12-21 22:30:00', '2026-12-21', 'DXY melemah setelah data inflasi, eksekusi tepat di FVG M15.'),
(1, 1, 4, 'BUY',  0.20, 2668.50, 2676.00, 2664.50, 2676.50, 1.40,  0.00, 0,   75.00,  150.00,  148.60, 40.00,  80.00,  1.86, 2.00, 'WIN',  'London-NY Overlap', '2026-12-22 14:30:00', '2026-12-22 17:15:00', '2026-12-22', 'Trend continuation bersih mengikuti struktur bullish Gold.');

INSERT INTO `daily_journals` (`trading_account_id`, `journal_date`, `mood`, `summary_note`, `lesson_learned`) VALUES
(1, '2026-12-04', 'FOMO', 'Masuk posisi counter trend di XAUUSD sebelum konfirmasi struktur.', 'Selalu tunggu BOS M15 sebelum counter trend di sesi New York.'),
(1, '2026-12-18', 'DISCIPLINED', 'Sabar menahan posisi swing XAUUSD hingga dekat TP H4.', 'Eksekusi di zona demand HTF memberikan R-Multiple terbaik.');

SET FOREIGN_KEY_CHECKS = 1;
