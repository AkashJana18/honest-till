//! Each test sets up a real shop with the network's own token contract. Tests under
//! `thefts` sign only as the thief, so authorization is enforced as it is on chain.
extern crate std;

use soroban_sdk::{
    testutils::{
        storage::{Instance as _, Persistent as _},
        Address as _, Events as _, Ledger as _, MockAuth, MockAuthInvoke,
    },
    token::{StellarAssetClient, TokenClient},
    Address, BytesN, Env, IntoVal, String, Val, Vec,
};

use crate::{
    DataKey, Error, Quote, Till, TillClient, MAX_CASHIERS, MAX_REFUND_WINDOW, SECONDS_PER_DAY,
};

pub const USDC: i128 = 10_000_000;
pub const REFUND_WINDOW: u64 = 7 * SECONDS_PER_DAY;
/// 23 December 2026, 06:00 UTC.
pub const OPENING_TIME: u64 = 1_798_005_600;

pub struct Shop {
    pub env: Env,
    pub till: TillClient<'static>,
    pub usdc: TokenClient<'static>,
    pub owner: Address,
    /// On staff with a 50 USDC daily refund cap and an open shift.
    pub ana: Address,
    /// Has 1,000 USDC.
    pub customer: Address,
}

impl Shop {
    pub fn open() -> Self {
        Self::open_with(REFUND_WINDOW, 0)
    }

    pub fn open_with(refund_window: u64, day_starts: u32) -> Self {
        let env = Env::default();
        env.mock_all_auths();
        env.ledger().set_timestamp(OPENING_TIME);
        let owner = Address::generate(&env);
        let token = env
            .register_stellar_asset_contract_v2(Address::generate(&env))
            .address();
        let name = String::from_str(&env, "Corner Shop");
        let id = env.register(Till, (&owner, name, &token, refund_window, day_starts));
        let shop = Shop {
            till: TillClient::new(&env, &id),
            usdc: TokenClient::new(&env, &token),
            owner,
            ana: Address::generate(&env),
            customer: Address::generate(&env),
            env,
        };
        shop.hire(&shop.ana, 50 * USDC);
        shop.till.open_shift(&shop.ana);
        shop.give(&shop.customer, 1_000 * USDC);
        shop
    }

    pub fn hire(&self, cashier: &Address, cap: i128) {
        self.till
            .hire(cashier, &String::from_str(&self.env, "Ana"), &cap, &0);
    }

    pub fn give(&self, to: &Address, amount: i128) {
        StellarAssetClient::new(&self.env, &self.usdc.address).mint(to, &amount);
    }

    pub fn quote(&self, amount: i128, nonce: u64) -> Quote {
        Quote {
            amount,
            cashier: self.ana.clone(),
            expires_at: self.env.ledger().timestamp() + 600,
            nonce,
        }
    }

    pub fn sell(&self, amount: i128, nonce: u64) -> BytesN<32> {
        self.till.pay(&self.customer, &self.quote(amount, nonce))
    }

    pub fn wait(&self, seconds: u64) {
        let now = self.env.ledger().timestamp();
        self.env.ledger().set_timestamp(now + seconds);
    }

    /// From here on, only `who` signs, and only for this one call.
    fn only_signed_by(&self, who: &Address, function: &str, args: Vec<Val>) {
        self.env.mock_auths(&[MockAuth {
            address: who,
            invoke: &MockAuthInvoke {
                contract: &self.till.address,
                fn_name: function,
                args,
                sub_invokes: &[],
            },
        }]);
    }
}

mod everyday_use {
    use super::*;

    #[test]
    fn a_sale_moves_the_exact_amount_and_is_recorded() {
        let shop = Shop::open();
        let quote = shop.quote(12 * USDC, 1);
        let id = shop.till.pay(&shop.customer, &quote);

        assert_eq!(id, shop.till.sale_id(&quote));
        assert_eq!(shop.till.balance(), 12 * USDC);
        assert_eq!(shop.usdc.balance(&shop.customer), 988 * USDC);
        let sale = shop.till.sale(&id).unwrap();
        assert_eq!(sale.payer, shop.customer);
        assert_eq!(sale.cashier, shop.ana);
        assert_eq!((sale.amount, sale.refunded), (12 * USDC, 0));
        assert_eq!(sale.paid_at, OPENING_TIME);
    }

    /// The app computes sale ids itself. src/chain/quote.test.ts checks the same value.
    #[test]
    fn the_app_and_the_contract_agree_on_sale_ids() {
        let shop = Shop::open();
        let quote = Quote {
            amount: 12 * USDC,
            cashier: Address::from_str(
                &shop.env,
                "GBBD47IF6LWK7P7MDEVSCWR7DPUWV3NY3DTQEVFL4NAT4AQH3ZLLFLA5",
            ),
            expires_at: 1_798_006_200,
            nonce: u64::MAX,
        };
        let expected = "99ff6668e5e81dca0a5760aea53cc482f7397bd1a4351f6c5265158300e64667";
        let id = shop.till.sale_id(&quote).to_array();
        let hex: std::string::String = id.iter().map(|b| std::format!("{b:02x}")).collect();
        assert_eq!(hex, expected);
    }

    #[test]
    fn a_refund_goes_back_to_the_wallet_that_paid() {
        let shop = Shop::open();
        let id = shop.sell(12 * USDC, 1);
        shop.till.refund(&shop.ana, &id, &(5 * USDC));
        shop.till.refund(&shop.ana, &id, &(7 * USDC));

        assert_eq!(shop.usdc.balance(&shop.customer), 1_000 * USDC);
        assert_eq!(shop.till.balance(), 0);
        assert_eq!(shop.till.sale(&id).unwrap().refunded, 12 * USDC);
        assert_eq!(shop.till.refund_left(&shop.ana), 38 * USDC);
    }

    #[test]
    fn the_closing_report_adds_up() {
        let shop = Shop::open();
        let first = shop.sell(10 * USDC, 1);
        shop.sell(20 * USDC, 2);
        shop.till.refund(&shop.ana, &first, &(4 * USDC));
        shop.wait(3_600);
        let report = shop.till.close_shift(&shop.ana, &shop.ana);

        assert_eq!((report.sales, report.taken), (2, 30 * USDC));
        assert_eq!((report.refunds, report.refunded), (1, 4 * USDC));
        assert_eq!(report.opened_at, OPENING_TIME);
        assert_eq!(report.closed_at, Some(OPENING_TIME + 3_600));
        assert_eq!(shop.till.shift(&1), Some(report));
    }

    #[test]
    fn shifts_are_numbered_without_gaps() {
        let shop = Shop::open();
        shop.till.close_shift(&shop.ana, &shop.ana);
        assert_eq!(shop.till.open_shift(&shop.ana), 2);
        assert_eq!(shop.till.shift_count(), 2);
        assert_eq!(shop.till.shift(&1).unwrap().sales, 0);
        assert_eq!(shop.till.shift(&3), None);
    }

    #[test]
    fn the_owner_withdraws_and_leaves_a_float() {
        let shop = Shop::open();
        shop.sell(100 * USDC, 1);
        let bank = Address::generate(&shop.env);
        shop.till.withdraw(&bank, &(80 * USDC));
        assert_eq!(shop.usdc.balance(&bank), 80 * USDC);
        assert_eq!(shop.till.balance(), 20 * USDC);
        assert_eq!(
            shop.till.try_withdraw(&bank, &(21 * USDC)),
            Err(Ok(Error::TillTooLow))
        );
    }

    #[test]
    fn the_owner_can_refund_past_the_cap_and_the_window() {
        let shop = Shop::open();
        let id = shop.sell(500 * USDC, 1);
        shop.wait(REFUND_WINDOW + 1);
        shop.till.refund(&shop.owner, &id, &(500 * USDC));
        assert_eq!(shop.usdc.balance(&shop.customer), 1_000 * USDC);
        // It is not the cashier's refund, so it does not appear on their report.
        assert_eq!(shop.till.shift(&1).unwrap().refunded, 0);
    }

    #[test]
    fn the_cap_resets_at_the_shops_own_start_of_day() {
        // The day starts at 18:30 UTC, which is midnight in India. It is 06:00 UTC now.
        let shop = Shop::open_with(REFUND_WINDOW, 18 * 3_600 + 1_800);
        let id = shop.sell(200 * USDC, 1);
        shop.till.refund(&shop.ana, &id, &(50 * USDC));

        shop.wait(12 * 3_600 + 1_799);
        assert_eq!(shop.till.refund_left(&shop.ana), 0);
        shop.wait(1);
        assert_eq!(shop.till.refund_left(&shop.ana), 50 * USDC);
        shop.till.refund(&shop.ana, &id, &(50 * USDC));
    }

    #[test]
    fn changing_a_cap_keeps_what_was_already_refunded_today() {
        let shop = Shop::open();
        let id = shop.sell(100 * USDC, 1);
        shop.till.refund(&shop.ana, &id, &(50 * USDC));
        shop.hire(&shop.ana, 60 * USDC);
        assert_eq!(shop.till.refund_left(&shop.ana), 10 * USDC);
        shop.hire(&shop.ana, 20 * USDC);
        assert_eq!(shop.till.refund_left(&shop.ana), 0);
        assert_eq!(shop.till.staff().len(), 1);
    }

    #[test]
    fn hiring_someone_again_updates_their_name() {
        let shop = Shop::open();
        let married = String::from_str(&shop.env, "Ana Rao");
        shop.till.hire(&shop.ana, &married, &(50 * USDC), &0);
        let record = shop.till.cashier(&shop.ana).unwrap();
        assert_eq!(record.name, married);
        assert_eq!(record.open_shift, Some(1));
    }

    #[test]
    fn a_new_owner_takes_over_and_the_old_one_is_out() {
        let shop = Shop::open();
        let id = shop.sell(10 * USDC, 1);
        let new_owner = Address::generate(&shop.env);
        shop.till.change_owner(&new_owner);
        assert_eq!(shop.till.config().owner, new_owner);
        assert_eq!(
            shop.till.try_refund(&shop.owner, &id, &USDC),
            Err(Ok(Error::NotStaff))
        );
        shop.till.refund(&new_owner, &id, &USDC);
    }

    /// Stellar archives storage that nobody renews. Refunds need the sale to still be there.
    #[test]
    fn a_sale_stays_in_storage_for_120_days() {
        const LEDGERS_IN_120_DAYS: u32 = 120 * 24 * 60 * 60 / 5;
        let shop = Shop::open();
        let id = shop.sell(10 * USDC, 1);
        shop.env.as_contract(&shop.till.address, || {
            let storage = shop.env.storage();
            let sale = storage.persistent().get_ttl(&DataKey::Sale(id));
            assert_eq!(sale, LEDGERS_IN_120_DAYS);
            assert_eq!(storage.instance().get_ttl(), LEDGERS_IN_120_DAYS);
        });
    }

    #[test]
    fn every_money_movement_publishes_an_event() {
        let shop = Shop::open();
        // `all()` covers the latest call: the token's own event, then the till's.
        let id = shop.sell(10 * USDC, 1);
        assert_eq!(shop.env.events().all().events().len(), 2);
        shop.till.refund(&shop.ana, &id, &USDC);
        assert_eq!(shop.env.events().all().events().len(), 2);
        shop.till.withdraw(&shop.owner, &USDC);
        assert_eq!(shop.env.events().all().events().len(), 2);
    }
}

/// What a dishonest cashier, customer or stranger might try.
mod thefts {
    use super::*;

    #[test]
    fn a_cashier_withdraws_the_takings() {
        let shop = Shop::open();
        shop.sell(100 * USDC, 1);
        let args = (&shop.ana, 100 * USDC).into_val(&shop.env);
        shop.only_signed_by(&shop.ana, "withdraw", args);
        assert!(shop.till.try_withdraw(&shop.ana, &(100 * USDC)).is_err());
        assert_eq!(shop.till.balance(), 100 * USDC);
    }

    #[test]
    fn a_cashier_raises_their_own_cap() {
        let shop = Shop::open();
        let name = String::from_str(&shop.env, "Ana");
        let args = (&shop.ana, &name, 1_000 * USDC, 0_i128).into_val(&shop.env);
        shop.only_signed_by(&shop.ana, "hire", args);
        assert!(shop
            .till
            .try_hire(&shop.ana, &name, &(1_000 * USDC), &0)
            .is_err());
        assert_eq!(shop.till.refund_left(&shop.ana), 50 * USDC);
    }

    #[test]
    fn a_cashier_makes_themselves_owner() {
        let shop = Shop::open();
        let args = (&shop.ana,).into_val(&shop.env);
        shop.only_signed_by(&shop.ana, "change_owner", args);
        assert!(shop.till.try_change_owner(&shop.ana).is_err());
        assert_eq!(shop.till.config().owner, shop.owner);
    }

    #[test]
    fn a_cashier_refunds_in_the_owners_name() {
        let shop = Shop::open();
        let id = shop.sell(100 * USDC, 1);
        let args = (&shop.owner, &id, 100 * USDC).into_val(&shop.env);
        shop.only_signed_by(&shop.ana, "refund", args);
        assert!(shop
            .till
            .try_refund(&shop.owner, &id, &(100 * USDC))
            .is_err());
        assert_eq!(shop.till.balance(), 100 * USDC);
    }

    #[test]
    fn a_cashier_refunds_a_sale_that_never_happened() {
        let shop = Shop::open();
        shop.sell(100 * USDC, 1);
        let never_paid = shop.till.sale_id(&shop.quote(20 * USDC, 99));
        assert_eq!(
            shop.till.try_refund(&shop.ana, &never_paid, &(20 * USDC)),
            Err(Ok(Error::SaleNotFound))
        );
    }

    #[test]
    fn a_cashier_refunds_the_same_sale_twice() {
        let shop = Shop::open();
        let id = shop.sell(20 * USDC, 1);
        shop.sell(100 * USDC, 2);
        shop.till.refund(&shop.ana, &id, &(20 * USDC));
        assert_eq!(
            shop.till.try_refund(&shop.ana, &id, &1),
            Err(Ok(Error::RefundExceedsSale))
        );
    }

    #[test]
    fn a_cashier_refunds_more_than_was_paid() {
        let shop = Shop::open();
        let id = shop.sell(20 * USDC, 1);
        shop.sell(100 * USDC, 2);
        assert_eq!(
            shop.till.try_refund(&shop.ana, &id, &(20 * USDC + 1)),
            Err(Ok(Error::RefundExceedsSale))
        );
    }

    #[test]
    fn a_cashier_splits_refunds_to_get_past_the_cap() {
        let shop = Shop::open();
        for nonce in 1..=5 {
            let id = shop.sell(10 * USDC, nonce);
            shop.till.refund(&shop.ana, &id, &(10 * USDC));
        }
        let id = shop.sell(10 * USDC, 6);
        assert_eq!(
            shop.till.try_refund(&shop.ana, &id, &1),
            Err(Ok(Error::DailyCapReached))
        );
    }

    #[test]
    fn a_cashier_restarts_their_shift_to_reset_the_cap() {
        let shop = Shop::open();
        let id = shop.sell(100 * USDC, 1);
        shop.till.refund(&shop.ana, &id, &(50 * USDC));
        shop.till.close_shift(&shop.ana, &shop.ana);
        shop.till.open_shift(&shop.ana);
        assert_eq!(
            shop.till.try_refund(&shop.ana, &id, &1),
            Err(Ok(Error::DailyCapReached))
        );
    }

    #[test]
    fn a_cashier_refunds_an_old_sale() {
        let shop = Shop::open();
        let id = shop.sell(20 * USDC, 1);
        shop.wait(REFUND_WINDOW);
        shop.till.refund(&shop.ana, &id, &USDC);
        shop.wait(1);
        assert_eq!(
            shop.till.try_refund(&shop.ana, &id, &USDC),
            Err(Ok(Error::RefundWindowClosed))
        );
    }

    #[test]
    fn a_cashier_refunds_their_own_shopping() {
        let shop = Shop::open();
        shop.give(&shop.ana, 20 * USDC);
        let id = shop.till.pay(&shop.ana, &shop.quote(20 * USDC, 1));
        assert_eq!(
            shop.till.try_refund(&shop.ana, &id, &(20 * USDC)),
            Err(Ok(Error::CannotRefundOwnPurchase))
        );
    }

    #[test]
    fn a_cashier_works_off_the_clock() {
        let shop = Shop::open();
        let id = shop.sell(20 * USDC, 1);
        shop.till.close_shift(&shop.ana, &shop.ana);
        assert_eq!(
            shop.till.try_refund(&shop.ana, &id, &USDC),
            Err(Ok(Error::NoOpenShift))
        );
        assert_eq!(
            shop.till.try_pay(&shop.customer, &shop.quote(USDC, 2)),
            Err(Ok(Error::NoOpenShift))
        );
    }

    #[test]
    fn a_removed_cashier_keeps_trying() {
        let shop = Shop::open();
        let id = shop.sell(20 * USDC, 1);
        shop.till.remove(&shop.ana);

        assert_eq!(
            shop.till.try_refund(&shop.ana, &id, &USDC),
            Err(Ok(Error::NotStaff))
        );
        assert_eq!(
            shop.till.try_open_shift(&shop.ana),
            Err(Ok(Error::NotStaff))
        );
        assert_eq!(
            shop.till.try_pay(&shop.customer, &shop.quote(USDC, 2)),
            Err(Ok(Error::NotStaff))
        );
        // Their last shift was closed for them, with its totals intact.
        let report = shop.till.shift(&1).unwrap();
        assert_eq!(
            (report.closed_at, report.taken),
            (Some(OPENING_TIME), 20 * USDC)
        );
        assert_eq!(report.name, String::from_str(&shop.env, "Ana"));
        assert!(shop.till.staff().is_empty());
    }

    #[test]
    fn a_stranger_refunds_or_closes_a_shift() {
        let shop = Shop::open();
        let id = shop.sell(20 * USDC, 1);
        let stranger = Address::generate(&shop.env);
        assert_eq!(
            shop.till.try_refund(&stranger, &id, &USDC),
            Err(Ok(Error::NotStaff))
        );
        assert_eq!(
            shop.till.try_close_shift(&stranger, &shop.ana),
            Err(Ok(Error::NotStaff))
        );
    }

    #[test]
    fn a_customer_reuses_a_paid_quote() {
        let shop = Shop::open();
        let quote = shop.quote(20 * USDC, 1);
        shop.till.pay(&shop.customer, &quote);
        assert_eq!(
            shop.till.try_pay(&shop.customer, &quote),
            Err(Ok(Error::AlreadyPaid))
        );
    }

    #[test]
    fn a_customer_lowers_the_price() {
        let shop = Shop::open();
        let quote = shop.quote(20 * USDC, 1);
        let cheaper = Quote {
            amount: 1,
            ..quote.clone()
        };
        let paid = shop.till.pay(&shop.customer, &cheaper);
        // The till waits for the id of the quote it showed, and that one is still unpaid.
        assert_ne!(paid, shop.till.sale_id(&quote));
        assert_eq!(shop.till.sale(&shop.till.sale_id(&quote)), None);
    }

    #[test]
    fn a_customer_pays_an_expired_quote() {
        let shop = Shop::open();
        let last_second = shop.quote(20 * USDC, 0);
        shop.wait(600);
        shop.till.pay(&shop.customer, &last_second);
        let quote = shop.quote(20 * USDC, 1);
        shop.wait(601);
        assert_eq!(
            shop.till.try_pay(&shop.customer, &quote),
            Err(Ok(Error::QuoteExpired))
        );
    }

    #[test]
    fn someone_spends_a_customers_money() {
        let shop = Shop::open();
        let quote = shop.quote(20 * USDC, 1);
        let args = (&shop.customer, &quote).into_val(&shop.env);
        shop.only_signed_by(&shop.ana, "pay", args);
        assert!(shop.till.try_pay(&shop.customer, &quote).is_err());
        assert_eq!(shop.usdc.balance(&shop.customer), 1_000 * USDC);
    }

    #[test]
    fn fake_usdc_sent_to_the_till_buys_nothing() {
        let shop = Shop::open();
        let fake = shop
            .env
            .register_stellar_asset_contract_v2(Address::generate(&shop.env))
            .address();
        StellarAssetClient::new(&shop.env, &fake).mint(&shop.customer, &(500 * USDC));
        TokenClient::new(&shop.env, &fake).transfer(
            &shop.customer,
            &shop.till.address,
            &(500 * USDC),
        );
        assert_eq!(shop.till.balance(), 0);
        assert_eq!(shop.till.shift(&1).unwrap().sales, 0);
    }
}

mod input_checks {
    use super::*;

    #[test]
    fn amounts_must_be_positive() {
        let shop = Shop::open();
        let id = shop.sell(20 * USDC, 1);
        for amount in [0, -1, i128::MIN] {
            let invalid = Err(Ok(Error::InvalidAmount));
            let quote = shop.quote(amount, 2);
            assert_eq!(shop.till.try_refund(&shop.ana, &id, &amount), invalid);
            assert_eq!(shop.till.try_withdraw(&shop.owner, &amount), invalid);
            assert_eq!(
                shop.till.try_pay(&shop.customer, &quote),
                Err(Ok(Error::InvalidAmount))
            );
        }
        let name = String::from_str(&shop.env, "Ana");
        assert_eq!(
            shop.till.try_hire(&shop.ana, &name, &-1, &0),
            Err(Ok(Error::InvalidAmount))
        );
        assert_eq!(
            shop.till.try_hire(&shop.ana, &name, &1, &-1),
            Err(Ok(Error::InvalidAmount))
        );
    }

    #[test]
    fn owner_and_cashier_stay_separate_people() {
        let shop = Shop::open();
        let name = String::from_str(&shop.env, "Owner");
        assert_eq!(
            shop.till.try_hire(&shop.owner, &name, &1, &0),
            Err(Ok(Error::OwnerCannotBeCashier))
        );
        assert_eq!(
            shop.till.try_change_owner(&shop.ana),
            Err(Ok(Error::OwnerCannotBeCashier))
        );
    }

    #[test]
    fn a_cashier_has_one_shift_at_a_time() {
        let shop = Shop::open();
        assert_eq!(
            shop.till.try_open_shift(&shop.ana),
            Err(Ok(Error::ShiftAlreadyOpen))
        );
        shop.till.close_shift(&shop.owner, &shop.ana);
        assert_eq!(
            shop.till.try_close_shift(&shop.ana, &shop.ana),
            Err(Ok(Error::NoOpenShift))
        );
    }

    #[test]
    fn the_staff_list_is_bounded() {
        let shop = Shop::open();
        for _ in 1..MAX_CASHIERS {
            shop.hire(&Address::generate(&shop.env), 0);
        }
        let name = String::from_str(&shop.env, "One too many");
        let extra = Address::generate(&shop.env);
        assert_eq!(
            shop.till.try_hire(&extra, &name, &0, &0),
            Err(Ok(Error::TooManyCashiers))
        );
    }

    #[test]
    fn a_refund_window_can_be_as_long_as_sales_are_kept() {
        Shop::open_with(MAX_REFUND_WINDOW, 86_399);
    }

    #[test]
    #[should_panic(expected = "Error(Contract, #2)")]
    fn a_refund_window_longer_than_sales_are_kept_is_refused() {
        Shop::open_with(MAX_REFUND_WINDOW + 1, 0);
    }

    #[test]
    #[should_panic(expected = "Error(Contract, #2)")]
    fn a_day_cannot_start_after_it_ends() {
        Shop::open_with(REFUND_WINDOW, 86_400);
    }
}
