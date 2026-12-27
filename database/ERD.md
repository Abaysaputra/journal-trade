# ERD & Skema Database MySQL — AbayFx Trading Journal

Lihat file SQL siap impor di `database/journal_trade_mysql.sql`.

## Entity Relationship Diagram (Mermaid)

```mermaid
erDiagram
    users ||--o{ trading_accounts : "memiliki"
    users ||--o{ trade_setups : "membuat"
    trading_accounts ||--o{ trades : "mencatat"
    trading_accounts ||--o{ daily_journals : "memiliki_evaluasi"
    instruments ||--o{ trades : "diperdagangkan_pada"
    trade_setups ||--o{ trades : "mengkategorikan"
```

## Cara Impor di Laragon (MySQL 8.0)
1. Jalankan Laragon (**Start All**).
2. Buka **HeidiSQL** atau **phpMyAdmin** (`http://localhost/phpmyadmin`).
3. Import file `database/journal_trade_mysql.sql`.
4. Atau jalankan `php artisan migrate --seed` setelah membuat database `journal_trade`.
