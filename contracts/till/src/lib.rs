//! Honest Till: a shop till whose cashiers can take payments and give refunds, but
//! cannot take the money.
//!
//! The contract holds the shop's takings. Three parties deal with it:
//!
//! - the **owner** hires and removes cashiers, withdraws, and can refund any sale;
//! - a **cashier** can refund a sale that really happened, only to the wallet that paid
//!   it, never beyond what was paid, within a time window and a daily cap;
//! - a **customer** pays a quote the cashier shows them as a QR code.
//!
//! There is no function that lets a cashier choose where money goes. There is also no
//! upgrade function: the rules a shop deploys are the rules it keeps.
#![no_std]

mod events;
mod storage;
mod types;

#[cfg(test)]
mod test;
#[cfg(test)]
mod test_invariants;

use soroban_sdk::{
    contract, contractimpl, token::TokenClient, xdr::ToXdr, Address, Bytes, BytesN, Env, String,
    Vec,
};

pub use types::{Cashier, Config, DataKey, Error, Quote, Sale, Shift};

const SECONDS_PER_DAY: u64 = 86_400;
/// Sales stay in storage for 120 days, so cashiers cannot be allowed to refund for longer.
const MAX_REFUND_WINDOW: u64 = 90 * SECONDS_PER_DAY;
/// Keeps the staff list, which every call loads, small.
const MAX_CASHIERS: u32 = 50;

#[contract]
pub struct Till;

#[contractimpl]
impl Till {
    pub fn __constructor(
        env: Env,
        owner: Address,
        shop_name: String,
        token: Address,
        refund_window: u64,
        day_starts: u32,
    ) -> Result<(), Error> {
        if refund_window > MAX_REFUND_WINDOW || u64::from(day_starts) >= SECONDS_PER_DAY {
            return Err(Error::InvalidConfig);
        }
        storage::set_config(
            &env,
            &Config {
                owner,
                shop_name,
                token,
                refund_window,
                day_starts,
            },
        );
        storage::extend_instance(&env);
        Ok(())
    }

    // ---- Owner ----

    /// Puts a cashier on staff, or changes the name and cap of one who already is.
    ///
    /// `fee_money` is XLM, in stroops, sent from the owner to the cashier for network fees.
    /// If the cashier's account does not exist yet, this creates it (CAP-73), so a new phone
    /// is ready to work after this one call.
    pub fn hire(
        env: Env,
        cashier: Address,
        name: String,
        daily_refund_cap: i128,
        fee_money: i128,
    ) -> Result<(), Error> {
        let owner = require_owner(&env);
        if cashier == owner {
            return Err(Error::OwnerCannotBeCashier);
        }
        if daily_refund_cap < 0 || fee_money < 0 {
            return Err(Error::InvalidAmount);
        }

        let record = match storage::find_cashier(&env, &cashier) {
            // Keep today's refund count, so changing the cap does not hand out a fresh one.
            Some(existing) => Cashier {
                name,
                daily_refund_cap,
                ..existing
            },
            None => {
                let mut staff = storage::staff(&env);
                if staff.len() >= MAX_CASHIERS {
                    return Err(Error::TooManyCashiers);
                }
                staff.push_back(cashier.clone());
                storage::set_staff(&env, &staff);
                Cashier {
                    name,
                    daily_refund_cap,
                    day: 0,
                    refunded_today: 0,
                    open_shift: None,
                }
            }
        };
        storage::set_cashier(&env, &cashier, &record);

        if fee_money > 0 {
            TokenClient::new(&env, &native_token(&env)).transfer(&owner, &cashier, &fee_money);
        }
        events::CashierHired {
            cashier,
            daily_refund_cap,
        }
        .publish(&env);
        Ok(())
    }

    /// Takes a cashier off staff at once, closing their shift if one is open.
    pub fn remove(env: Env, cashier: Address) -> Result<(), Error> {
        let owner = require_owner(&env);
        let mut record = storage::cashier(&env, &cashier)?;
        if record.open_shift.is_some() {
            close(&env, &owner, &cashier, &mut record)?;
        }
        storage::remove_cashier(&env, &cashier);

        let mut staff = storage::staff(&env);
        if let Some(index) = staff.first_index_of(&cashier) {
            staff.remove(index);
        }
        storage::set_staff(&env, &staff);
        events::CashierRemoved { cashier }.publish(&env);
        Ok(())
    }

    /// Moves takings out of the till.
    pub fn withdraw(env: Env, to: Address, amount: i128) -> Result<(), Error> {
        require_owner(&env);
        require_positive(amount)?;
        pay_out(&env, &to, amount)?;
        events::Withdrawn { to, amount }.publish(&env);
        Ok(())
    }

    /// Hands the shop to a new owner. Both sign, so it cannot go to a mistyped address.
    pub fn change_owner(env: Env, new_owner: Address) -> Result<(), Error> {
        let old_owner = require_owner(&env);
        new_owner.require_auth();
        if storage::find_cashier(&env, &new_owner).is_some() {
            return Err(Error::OwnerCannotBeCashier);
        }
        let mut config = storage::config(&env);
        config.owner = new_owner.clone();
        storage::set_config(&env, &config);
        events::OwnerChanged {
            old_owner,
            new_owner,
        }
        .publish(&env);
        Ok(())
    }

    // ---- Cashier ----

    /// Starts a shift and returns its number. A till only takes payments during a shift.
    pub fn open_shift(env: Env, cashier: Address) -> Result<u32, Error> {
        cashier.require_auth();
        storage::extend_instance(&env);
        let mut record = storage::cashier(&env, &cashier)?;
        if record.open_shift.is_some() {
            return Err(Error::ShiftAlreadyOpen);
        }

        let shift = storage::next_shift_id(&env);
        storage::set_shift(
            &env,
            shift,
            &Shift {
                cashier: cashier.clone(),
                name: record.name.clone(),
                opened_at: env.ledger().timestamp(),
                closed_at: None,
                sales: 0,
                taken: 0,
                refunds: 0,
                refunded: 0,
            },
        );
        record.open_shift = Some(shift);
        storage::set_cashier(&env, &cashier, &record);
        events::ShiftOpened { cashier, shift }.publish(&env);
        Ok(shift)
    }

    /// Ends a cashier's shift and returns the closing report. The cashier or the owner may.
    pub fn close_shift(env: Env, by: Address, cashier: Address) -> Result<Shift, Error> {
        by.require_auth();
        if by != cashier && by != storage::config(&env).owner {
            return Err(Error::NotStaff);
        }
        let mut record = storage::cashier(&env, &cashier)?;
        let report = close(&env, &by, &cashier, &mut record)?;
        storage::set_cashier(&env, &cashier, &record);
        Ok(report)
    }

    /// Gives back all or part of a sale, to the wallet that paid it.
    ///
    /// The caller cannot name a destination. The owner is only limited by what was paid;
    /// a cashier is also limited by the refund window and their daily cap.
    pub fn refund(env: Env, by: Address, sale_id: BytesN<32>, amount: i128) -> Result<(), Error> {
        by.require_auth();
        require_positive(amount)?;
        let config = storage::config(&env);
        let is_owner = by == config.owner;
        // Checked first, so a stranger learns nothing about which sales exist.
        let cashier = if is_owner {
            None
        } else {
            Some(storage::cashier(&env, &by)?)
        };

        let mut sale = storage::find_sale(&env, &sale_id).ok_or(Error::SaleNotFound)?;
        if amount > sale.amount - sale.refunded {
            return Err(Error::RefundExceedsSale);
        }
        if let Some(cashier) = cashier {
            spend_refund_cap(&env, &config, &by, cashier, &sale, amount)?;
        }

        sale.refunded += amount;
        storage::set_sale(&env, &sale_id, &sale);
        pay_out(&env, &sale.payer, amount)?;
        events::SaleRefunded {
            by,
            sale_id,
            payer: sale.payer,
            amount,
        }
        .publish(&env);
        Ok(())
    }

    // ---- Customer ----

    /// Pays a quote and returns the sale's id.
    ///
    /// The quote needs no cashier signature: paying can only add money to the till, and
    /// the till screen waits for the id of the exact quote it showed.
    pub fn pay(env: Env, payer: Address, quote: Quote) -> Result<BytesN<32>, Error> {
        payer.require_auth();
        require_positive(quote.amount)?;
        let now = env.ledger().timestamp();
        if now > quote.expires_at {
            return Err(Error::QuoteExpired);
        }
        let shift_id = storage::cashier(&env, &quote.cashier)?
            .open_shift
            .ok_or(Error::NoOpenShift)?;
        let sale_id = Self::sale_id(env.clone(), quote.clone());
        if storage::find_sale(&env, &sale_id).is_some() {
            return Err(Error::AlreadyPaid);
        }

        let Quote {
            amount, cashier, ..
        } = quote;
        storage::set_sale(
            &env,
            &sale_id,
            &Sale {
                payer: payer.clone(),
                cashier: cashier.clone(),
                shift: shift_id,
                amount,
                refunded: 0,
                paid_at: now,
            },
        );
        let mut shift = storage::find_shift(&env, shift_id).ok_or(Error::NoOpenShift)?;
        shift.sales += 1;
        shift.taken += amount;
        storage::set_shift(&env, shift_id, &shift);

        let till = env.current_contract_address();
        TokenClient::new(&env, &storage::config(&env).token).transfer(&payer, &till, &amount);
        events::SalePaid {
            cashier,
            sale_id: sale_id.clone(),
            payer,
            amount,
            shift: shift_id,
        }
        .publish(&env);
        Ok(sale_id)
    }

    // ---- Reads ----

    /// The id a quote will have once paid: the SHA-256 of its XDR encoding.
    pub fn sale_id(env: Env, quote: Quote) -> BytesN<32> {
        env.crypto().sha256(&quote.to_xdr(&env)).to_bytes()
    }

    pub fn config(env: Env) -> Config {
        storage::config(&env)
    }

    /// Everyone currently on staff.
    pub fn staff(env: Env) -> Vec<Address> {
        storage::staff(&env)
    }

    pub fn cashier(env: Env, cashier: Address) -> Option<Cashier> {
        storage::find_cashier(&env, &cashier)
    }

    /// How much this cashier can still refund today.
    pub fn refund_left(env: Env, cashier: Address) -> Result<i128, Error> {
        let record = storage::cashier(&env, &cashier)?;
        let used = used_today(&record, shop_day(&env, &storage::config(&env)));
        Ok((record.daily_refund_cap - used).max(0))
    }

    pub fn sale(env: Env, sale_id: BytesN<32>) -> Option<Sale> {
        storage::find_sale(&env, &sale_id)
    }

    /// Shifts are numbered from 1 to this, with no gaps.
    pub fn shift_count(env: Env) -> u32 {
        storage::shift_count(&env)
    }

    pub fn shift(env: Env, id: u32) -> Option<Shift> {
        storage::find_shift(&env, id)
    }

    /// What the till holds now.
    pub fn balance(env: Env) -> i128 {
        TokenClient::new(&env, &storage::config(&env).token)
            .balance(&env.current_contract_address())
    }
}

fn require_owner(env: &Env) -> Address {
    let owner = storage::config(env).owner;
    owner.require_auth();
    storage::extend_instance(env);
    owner
}

fn require_positive(amount: i128) -> Result<(), Error> {
    if amount > 0 {
        Ok(())
    } else {
        Err(Error::InvalidAmount)
    }
}

/// Applies every limit that binds a cashier but not the owner, then records the refund
/// against their cap and shift.
fn spend_refund_cap(
    env: &Env,
    config: &Config,
    address: &Address,
    mut cashier: Cashier,
    sale: &Sale,
    amount: i128,
) -> Result<(), Error> {
    let shift_id = cashier.open_shift.ok_or(Error::NoOpenShift)?;
    if *address == sale.payer {
        return Err(Error::CannotRefundOwnPurchase);
    }
    if env.ledger().timestamp() > sale.paid_at + config.refund_window {
        return Err(Error::RefundWindowClosed);
    }
    let today = shop_day(env, config);
    let used = used_today(&cashier, today) + amount;
    if used > cashier.daily_refund_cap {
        return Err(Error::DailyCapReached);
    }

    cashier.day = today;
    cashier.refunded_today = used;
    storage::set_cashier(env, address, &cashier);

    let mut shift = storage::find_shift(env, shift_id).ok_or(Error::NoOpenShift)?;
    shift.refunds += 1;
    shift.refunded += amount;
    storage::set_shift(env, shift_id, &shift);
    Ok(())
}

/// Counts days since 1970, each beginning at the shop's own start of day.
fn shop_day(env: &Env, config: &Config) -> u64 {
    // Adding a day first keeps this from going below zero.
    (env.ledger().timestamp() + SECONDS_PER_DAY - u64::from(config.day_starts)) / SECONDS_PER_DAY
}

fn used_today(cashier: &Cashier, today: u64) -> i128 {
    if cashier.day == today {
        cashier.refunded_today
    } else {
        0
    }
}

/// Closes the open shift. The caller stores `record`.
fn close(env: &Env, by: &Address, cashier: &Address, record: &mut Cashier) -> Result<Shift, Error> {
    let id = record.open_shift.take().ok_or(Error::NoOpenShift)?;
    let mut shift = storage::find_shift(env, id).ok_or(Error::NoOpenShift)?;
    shift.closed_at = Some(env.ledger().timestamp());
    storage::set_shift(env, id, &shift);
    events::ShiftClosed {
        cashier: cashier.clone(),
        shift: id,
        closed_by: by.clone(),
        sales: shift.sales,
        taken: shift.taken,
        refunds: shift.refunds,
        refunded: shift.refunded,
    }
    .publish(env);
    Ok(shift)
}

fn pay_out(env: &Env, to: &Address, amount: i128) -> Result<(), Error> {
    let till = env.current_contract_address();
    let token = TokenClient::new(env, &storage::config(env).token);
    if token.balance(&till) < amount {
        return Err(Error::TillTooLow);
    }
    token.transfer(&till, to, &amount);
    Ok(())
}

/// The XLM token contract on whichever network this runs, derived from the native asset.
fn native_token(env: &Env) -> Address {
    const NATIVE_ASSET_XDR: [u8; 4] = [0; 4];
    env.deployer()
        .with_stellar_asset(Bytes::from_array(env, &NATIVE_ASSET_XDR))
        .deployed_address()
}
