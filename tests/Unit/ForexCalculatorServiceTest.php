<?php

namespace Tests\Unit;

use App\Models\Instrument;
use App\Models\TradingAccount;
use App\Services\ExnessRuleService;
use App\Services\ForexCalculatorService;
use PHPUnit\Framework\TestCase;

class ForexCalculatorServiceTest extends TestCase
{
    private ForexCalculatorService $service;
    private ExnessRuleService $exness;

    protected function setUp(): void
    {
        parent::setUp();
        $this->exness = new ExnessRuleService();
        $this->service = new ForexCalculatorService($this->exness);
    }

    public function test_exness_standard_xauusd_001_lot(): void
    {
        $account = new TradingAccount([
            'account_type' => 'STANDARD',
            'currency' => 'USD',
            'default_commission_per_lot' => 0.0,
        ]);

        $xau = new Instrument([
            'symbol' => 'XAUUSD',
            'contract_size' => 100,
            'pip_size' => 0.1,
            'quote_currency' => 'USD',
            'base_is_usd' => false,
            'default_quote_to_usd' => 1.0,
            'zero_commission_per_lot' => 11.0,
        ]);

        // 0.01 lot XAUUSD moving $10.00 (100 pips @ 0.1) = $10.00, $0 commission
        $res = $this->service->calculate($xau, [
            'direction' => 'BUY',
            'lots' => 0.01,
            'entry_price' => 2650.000,
            'exit_price' => 2660.000,
            'stop_loss' => 2645.000,
            'take_profit' => 2665.000,
            'commission' => 0.0,
            'swap' => 0.0,
        ], $account);

        $this->assertEquals(100.0, $res['pips']);
        $this->assertEquals(10.0, $res['gross_pnl']);
        $this->assertEquals(10.0, $res['net_pnl']);
        $this->assertEquals(5.0, $res['risk_amount']);
        $this->assertEquals(2.0, $res['r_multiple']);
        $this->assertEquals(3.0, $res['planned_rr']);
        $this->assertEquals(0.10, $res['pip_value']);
    }

    public function test_exness_standard_cent_xauusd_001_lot_in_usc_and_usd(): void
    {
        $xau = new Instrument([
            'symbol' => 'XAUUSD',
            'contract_size' => 100,
            'pip_size' => 0.01,
            'quote_currency' => 'USD',
            'base_is_usd' => false,
            'default_quote_to_usd' => 1.0,
        ]);

        // Standard Cent in USD: 0.01 cent lot = 0.01 oz -> $10 move = $0.10 USD
        $centUsd = new TradingAccount(['account_type' => 'STANDARD_CENT', 'currency' => 'USD']);
        $resUsd = $this->service->calculate($xau, [
            'direction' => 'BUY',
            'lots' => 0.01,
            'entry_price' => 2650.000,
            'exit_price' => 2660.000,
            'commission' => 0.0,
        ], $centUsd);
        $this->assertEquals(0.10, $resUsd['net_pnl']);

        // Standard Cent in USC: 0.01 cent lot -> $10 move = 10.00 USC (= $0.10 USD)
        $centUsc = new TradingAccount(['account_type' => 'STANDARD_CENT', 'currency' => 'USC']);
        $resUsc = $this->service->calculate($xau, [
            'direction' => 'BUY',
            'lots' => 0.01,
            'entry_price' => 2650.000,
            'exit_price' => 2660.000,
            'commission' => 0.0,
        ], $centUsc);
        $this->assertEquals(10.00, $resUsc['net_pnl']);
    }

    public function test_exness_standard_eurusd_001_lot(): void
    {
        $account = new TradingAccount(['account_type' => 'STANDARD', 'currency' => 'USD']);
        $eur = new Instrument([
            'symbol' => 'EURUSD',
            'contract_size' => 100000,
            'pip_size' => 0.0001,
            'quote_currency' => 'USD',
            'base_is_usd' => false,
            'default_quote_to_usd' => 1.0,
        ]);

        // 0.01 lot EURUSD moving 50 pips = $5.00 ($0.10/pip)
        $res = $this->service->calculate($eur, [
            'direction' => 'SELL',
            'lots' => 0.01,
            'entry_price' => 1.08500,
            'exit_price' => 1.08000,
            'stop_loss' => 1.08750,
            'commission' => 0.0,
            'swap' => 0.0,
        ], $account);

        $this->assertEquals(50.0, $res['pips']);
        $this->assertEquals(5.0, $res['net_pnl']);
        $this->assertEquals(0.10, $res['pip_value']);
        $this->assertEquals(2.0, $res['r_multiple']);
    }

    public function test_exness_raw_spread_and_zero_commissions(): void
    {
        $xau = new Instrument([
            'symbol' => 'XAUUSD',
            'contract_size' => 100,
            'pip_size' => 0.01,
            'quote_currency' => 'USD',
            'base_is_usd' => false,
            'default_quote_to_usd' => 1.0,
            'zero_commission_per_lot' => 11.0,
        ]);

        $std = new TradingAccount(['account_type' => 'STANDARD', 'default_commission_per_lot' => 0]);
        $raw = new TradingAccount(['account_type' => 'RAW_SPREAD', 'default_commission_per_lot' => 7]);
        $zero = new TradingAccount(['account_type' => 'ZERO', 'default_commission_per_lot' => 7]);

        $this->assertEquals(0.0, $this->exness->getCommissionPerLot($std, $xau));
        $this->assertEquals(7.0, $this->exness->getCommissionPerLot($raw, $xau));
        $this->assertEquals(11.0, $this->exness->getCommissionPerLot($zero, $xau));
    }

    public function test_exness_usdjpy_001_lot(): void
    {
        $account = new TradingAccount(['account_type' => 'STANDARD', 'currency' => 'USD']);
        $jpy = new Instrument([
            'symbol' => 'USDJPY',
            'contract_size' => 100000,
            'pip_size' => 0.01,
            'quote_currency' => 'JPY',
            'base_is_usd' => true,
            'default_quote_to_usd' => 0.006452,
        ]);

        // 0.01 lot USDJPY moving 100 pips (150.000 -> 151.000) = $6.62
        $res = $this->service->calculate($jpy, [
            'direction' => 'BUY',
            'lots' => 0.01,
            'entry_price' => 150.000,
            'exit_price' => 151.000,
            'commission' => 0.0,
            'swap' => 0.0,
        ], $account);

        $this->assertEquals(100.0, $res['pips']);
        $this->assertEqualsWithDelta(6.62, $res['gross_pnl'], 0.02);
    }

    public function test_exness_standard_ustec_and_btcusd(): void
    {
        $account = new TradingAccount(['account_type' => 'STANDARD', 'currency' => 'USD']);

        $ustec = new Instrument([
            'symbol' => 'USTEC',
            'contract_size' => 1,
            'pip_size' => 1.0,
            'quote_currency' => 'USD',
            'base_is_usd' => false,
            'default_quote_to_usd' => 1.0,
            'zero_commission_per_lot' => 1.25,
        ]);

        // USTEC 0.10 lot moving +100 points (21500 -> 21600) = +$10.00, 100 pips
        $resUstec = $this->service->calculate($ustec, [
            'direction' => 'BUY',
            'lots' => 0.10,
            'entry_price' => 21500.00,
            'exit_price' => 21600.00,
            'commission' => 0.0,
        ], $account);

        $this->assertEquals(100.0, $resUstec['pips']);
        $this->assertEquals(10.0, $resUstec['net_pnl']);

        $btc = new Instrument([
            'symbol' => 'BTCUSD',
            'contract_size' => 1,
            'pip_size' => 1.0,
            'quote_currency' => 'USD',
            'base_is_usd' => false,
            'default_quote_to_usd' => 1.0,
            'zero_commission_per_lot' => 8.75,
        ]);

        // BTCUSD 0.01 lot (0.01 BTC) moving +$1,000 (95000 -> 96000) = +$10.00, 1000 pips
        $resBtc = $this->service->calculate($btc, [
            'direction' => 'BUY',
            'lots' => 0.01,
            'entry_price' => 95000.00,
            'exit_price' => 96000.00,
            'commission' => 0.0,
        ], $account);

        $this->assertEquals(1000.0, $resBtc['pips']);
        $this->assertEquals(10.0, $resBtc['net_pnl']);
    }
}
