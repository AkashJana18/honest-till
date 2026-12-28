//! Plays random days at the shop and checks after every step that the money adds up.
//!
//! The model below knows only what the outside world can see: who paid, who was refunded
//! and what the owner withdrew. It never reads the contract's own totals except to compare.
extern crate std;

use std::{collections::BTreeMap, vec::Vec};

use proptest::prelude::*;
use soroban_sdk::{testutils::Address as _, Address, BytesN};

use crate::{
    test::{Shop, OPENING_TIME, USDC},
    Quote, SECONDS_PER_DAY,
};

const START_MONEY: i128 = 1_000 * USDC;
const CAPS: [i128; 2] = [50 * USDC, 15 * USDC];

#[derive(Clone, Debug)]
enum Step {
    /// People 0 and 1 are the cashiers, who may also shop; 2 and 3 are customers.
    Pay {
        payer: usize,
        cashier: usize,
        amount: i128,
    },
    /// `by` 0 and 1 are cashiers, 2 is the owner, 3 is a stranger.
    Refund {
        by: usize,
        sale: usize,
        amount: i128,
    },
    Withdraw {
        amount: i128,
    },
    ToggleShift {
        cashier: usize,
    },
    Wait {
        seconds: u64,
    },
}

fn steps() -> impl Strategy<Value = Vec<Step>> {
    let amount = 1..=40 * USDC;
    let step = prop_oneof![
        5 => (0..4usize, 0..2usize, amount.clone())
            .prop_map(|(payer, cashier, amount)| Step::Pay { payer, cashier, amount }),
        6 => (0..4usize, any::<usize>(), amount.clone())
            .prop_map(|(by, sale, amount)| Step::Refund { by, sale, amount }),
        1 => amount.prop_map(|amount| Step::Withdraw { amount }),
        1 => (0..2usize).prop_map(|cashier| Step::ToggleShift { cashier }),
        1 => (1..3 * SECONDS_PER_DAY).prop_map(|seconds| Step::Wait { seconds }),
    ];
    prop::collection::vec(step, 1..60)
}

#[derive(Default)]
struct Model {
    sales: Vec<(BytesN<32>, usize, i128, i128)>, // id, payer, paid, refunded
    withdrawn: i128,
    /// Refunds by (cashier, day).
    refunded: BTreeMap<(usize, u64), i128>,
}

proptest! {
    #![proptest_config(ProptestConfig { cases: 48, failure_persistence: None, ..ProptestConfig::default() })]

    #[test]
    fn money_always_adds_up_and_cashiers_never_gain(steps in steps()) {
        let shop = Shop::open();
        shop.env.cost_estimate().budget().reset_unlimited();
        let second = Address::generate(&shop.env);
        shop.hire(&second, CAPS[1]);
        shop.till.open_shift(&second);
        let people = [shop.ana.clone(), second, Address::generate(&shop.env), Address::generate(&shop.env)];
        for person in &people {
            shop.give(person, START_MONEY);
        }
        let mut model = Model::default();

        for (nonce, step) in steps.into_iter().enumerate() {
            match step {
                Step::Pay { payer, cashier, amount } => {
                    let quote = Quote { cashier: people[cashier].clone(), ..shop.quote(amount, nonce as u64) };
                    if let Ok(Ok(id)) = shop.till.try_pay(&people[payer], &quote) {
                        model.sales.push((id, payer, amount, 0));
                    }
                }
                Step::Refund { by, sale, amount } if !model.sales.is_empty() => {
                    let index = sale % model.sales.len();
                    let caller = match by {
                        0 | 1 => people[by].clone(),
                        2 => shop.owner.clone(),
                        _ => Address::generate(&shop.env),
                    };
                    let result = shop.till.try_refund(&caller, &model.sales[index].0, &amount);
                    if matches!(result, Ok(Ok(()))) {
                        prop_assert_ne!(by, 3, "a stranger gave a refund");
                        model.sales[index].3 += amount;
                        if by < 2 {
                            prop_assert_ne!(by, model.sales[index].1, "a cashier refunded themselves");
                            let day = shop.env.ledger().timestamp() / SECONDS_PER_DAY;
                            *model.refunded.entry((by, day)).or_default() += amount;
                        }
                    }
                }
                Step::Refund { .. } => {}
                Step::Withdraw { amount } => {
                    if matches!(shop.till.try_withdraw(&shop.owner, &amount), Ok(Ok(()))) {
                        model.withdrawn += amount;
                    }
                }
                Step::ToggleShift { cashier } => {
                    let who = &people[cashier];
                    if shop.till.cashier(who).unwrap().open_shift.is_some() {
                        shop.till.close_shift(who, who);
                    } else {
                        shop.till.open_shift(who);
                    }
                }
                Step::Wait { seconds } => shop.wait(seconds),
            }
            check(&shop, &people, &model)?;
        }
    }
}

fn check(shop: &Shop, people: &[Address; 4], model: &Model) -> Result<(), TestCaseError> {
    // Every coin is accounted for.
    let paid: i128 = model.sales.iter().map(|s| s.2).sum();
    let refunded: i128 = model.sales.iter().map(|s| s.3).sum();
    prop_assert_eq!(shop.till.balance(), paid - refunded - model.withdrawn);
    prop_assert_eq!(shop.usdc.balance(&shop.owner), model.withdrawn);

    // Nobody ends up with more than they came with, cashiers included, and each
    // person's wallet is explained exactly by their own purchases and refunds.
    for (index, person) in people.iter().enumerate() {
        let own = model.sales.iter().filter(|s| s.1 == index);
        let spent: i128 = own.map(|s| s.2 - s.3).sum();
        prop_assert!(spent >= 0);
        prop_assert_eq!(shop.usdc.balance(person), START_MONEY - spent);
    }

    // No sale is refunded beyond its price, and no cashier beyond their daily cap.
    prop_assert!(model.sales.iter().all(|s| s.3 <= s.2));
    for ((cashier, _day), total) in &model.refunded {
        prop_assert!(*total <= CAPS[*cashier]);
    }

    // The reports, added together, tell the same story as the wallets.
    let reports = (1..=shop.till.shift_count()).map(|id| shop.till.shift(&id).unwrap());
    let (taken, given) = reports.fold((0, 0), |sum, r| (sum.0 + r.taken, sum.1 + r.refunded));
    prop_assert_eq!(taken, paid);
    prop_assert_eq!(given, model.refunded.values().sum::<i128>());
    prop_assert!(shop.env.ledger().timestamp() >= OPENING_TIME);
    Ok(())
}
