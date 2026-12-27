<?php

namespace Tests\Unit;

use App\Models\TradingAccount;
use App\Services\PortfolioAnalyticsService;
use PHPUnit\Framework\TestCase;

class RiskGuardServiceTest extends TestCase
{
    private PortfolioAnalyticsService $analytics;

    protected function setUp(): void
    {
        parent::setUp();
        $this->analytics = new PortfolioAnalyticsService();
    }

    public function test_overtrade_triggered_by_max_daily_sl_count(): void
    {
        $account = new TradingAccount([
            'initial_balance' => 1000.0,
            'currency' => 'USD',
            'max_daily_losses' => 3,
            'max_daily_loss_percent' => 5.0,
        ]);

        $ledger = [
            ['close_date' => '2026-12-27', 'outcome' => 'LOSS', 'net_pnl' => -10.0, 'equity_before' => 1000.0, 'equity_after' => 990.0],
            ['close_date' => '2026-12-27', 'outcome' => 'LOSS', 'net_pnl' => -10.0, 'equity_before' => 990.0, 'equity_after' => 980.0],
            ['close_date' => '2026-12-27', 'outcome' => 'LOSS', 'net_pnl' => -10.0, 'equity_before' => 980.0, 'equity_after' => 970.0],
        ];

        $risk = $this->analytics->computeDailyRiskStatus($account, $ledger, '2026-12-27');

        $this->assertTrue($risk['is_overtrade']);
        $this->assertTrue($risk['sl_breached']);
        $this->assertFalse($risk['equity_loss_breached']);
        $this->assertEquals('OVERTRADE', $risk['status']);
        $this->assertEquals(3, $risk['daily_losses']);
        $this->assertEquals(30.0, $risk['daily_loss_amount']);
        $this->assertEquals(3.0, $risk['daily_loss_percent']);
    }

    public function test_overtrade_triggered_by_daily_equity_loss_percent(): void
    {
        $account = new TradingAccount([
            'initial_balance' => 1000.0,
            'currency' => 'USD',
            'max_daily_losses' => 5,
            'max_daily_loss_percent' => 3.0, // max -$30
        ]);

        $ledger = [
            ['close_date' => '2026-12-27', 'outcome' => 'LOSS', 'net_pnl' => -20.0, 'equity_before' => 1000.0, 'equity_after' => 980.0],
            ['close_date' => '2026-12-27', 'outcome' => 'LOSS', 'net_pnl' => -15.0, 'equity_before' => 980.0, 'equity_after' => 965.0],
        ];

        $risk = $this->analytics->computeDailyRiskStatus($account, $ledger, '2026-12-27');

        $this->assertTrue($risk['is_overtrade']);
        $this->assertFalse($risk['sl_breached']);
        $this->assertTrue($risk['equity_loss_breached']);
        $this->assertEquals('OVERTRADE', $risk['status']);
        $this->assertEquals(35.0, $risk['daily_loss_amount']);
        $this->assertEquals(30.0, $risk['effective_max_loss_amount']);
        $this->assertEquals(0.0, $risk['remaining_loss_budget']);
    }

    public function test_warning_state_when_approaching_limit(): void
    {
        $account = new TradingAccount([
            'initial_balance' => 1000.0,
            'currency' => 'USD',
            'max_daily_losses' => 3,
            'max_daily_loss_percent' => 3.0,
        ]);

        $ledger = [
            ['close_date' => '2026-12-27', 'outcome' => 'LOSS', 'net_pnl' => -12.0, 'equity_before' => 1000.0, 'equity_after' => 988.0],
            ['close_date' => '2026-12-27', 'outcome' => 'LOSS', 'net_pnl' => -10.0, 'equity_before' => 988.0, 'equity_after' => 978.0],
        ];

        $risk = $this->analytics->computeDailyRiskStatus($account, $ledger, '2026-12-27');

        $this->assertFalse($risk['is_overtrade']);
        $this->assertEquals('WARNING', $risk['status']);
        $this->assertEquals(8.0, $risk['remaining_loss_budget']);
    }
}
