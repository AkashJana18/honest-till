//! Typed access to contract storage. Every write also extends the entry's lifetime.

use soroban_sdk::{Address, BytesN, Env, Vec};

use crate::types::{Cashier, Config, DataKey, Error, Sale, Shift};

const DAY_IN_LEDGERS: u32 = 17_280; // at 5 seconds per ledger
const LIFETIME: u32 = 120 * DAY_IN_LEDGERS;
const RENEW_BELOW: u32 = 100 * DAY_IN_LEDGERS;

pub fn extend_instance(env: &Env) {
    env.storage().instance().extend_ttl(RENEW_BELOW, LIFETIME);
}

fn extend(env: &Env, key: &DataKey) {
    env.storage()
        .persistent()
        .extend_ttl(key, RENEW_BELOW, LIFETIME);
}

pub fn config(env: &Env) -> Config {
    // The constructor always writes it, so it exists for as long as the contract does.
    env.storage().instance().get(&DataKey::Config).unwrap()
}

pub fn set_config(env: &Env, config: &Config) {
    env.storage().instance().set(&DataKey::Config, config);
}

pub fn staff(env: &Env) -> Vec<Address> {
    env.storage()
        .instance()
        .get(&DataKey::Staff)
        .unwrap_or(Vec::new(env))
}

pub fn set_staff(env: &Env, staff: &Vec<Address>) {
    env.storage().instance().set(&DataKey::Staff, staff);
}

pub fn shift_count(env: &Env) -> u32 {
    env.storage()
        .instance()
        .get(&DataKey::ShiftCount)
        .unwrap_or(0)
}

pub fn next_shift_id(env: &Env) -> u32 {
    let id = shift_count(env) + 1;
    env.storage().instance().set(&DataKey::ShiftCount, &id);
    id
}

pub fn find_cashier(env: &Env, address: &Address) -> Option<Cashier> {
    env.storage()
        .persistent()
        .get(&DataKey::Cashier(address.clone()))
}

pub fn cashier(env: &Env, address: &Address) -> Result<Cashier, Error> {
    find_cashier(env, address).ok_or(Error::NotStaff)
}

pub fn set_cashier(env: &Env, address: &Address, cashier: &Cashier) {
    let key = DataKey::Cashier(address.clone());
    env.storage().persistent().set(&key, cashier);
    extend(env, &key);
}

pub fn remove_cashier(env: &Env, address: &Address) {
    env.storage()
        .persistent()
        .remove(&DataKey::Cashier(address.clone()));
}

pub fn find_shift(env: &Env, id: u32) -> Option<Shift> {
    env.storage().persistent().get(&DataKey::Shift(id))
}

pub fn set_shift(env: &Env, id: u32, shift: &Shift) {
    let key = DataKey::Shift(id);
    env.storage().persistent().set(&key, shift);
    extend(env, &key);
}

pub fn find_sale(env: &Env, id: &BytesN<32>) -> Option<Sale> {
    env.storage().persistent().get(&DataKey::Sale(id.clone()))
}

pub fn set_sale(env: &Env, id: &BytesN<32>, sale: &Sale) {
    let key = DataKey::Sale(id.clone());
    env.storage().persistent().set(&key, sale);
    extend(env, &key);
}
