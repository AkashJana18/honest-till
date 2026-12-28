use soroban_sdk::{contractevent, Address, BytesN};

#[contractevent]
pub struct CashierHired {
    #[topic]
    pub cashier: Address,
    pub daily_refund_cap: i128,
}

#[contractevent]
pub struct CashierRemoved {
    #[topic]
    pub cashier: Address,
}

#[contractevent]
pub struct ShiftOpened {
    #[topic]
    pub cashier: Address,
    pub shift: u32,
}

/// The closing report, published so it stays readable outside contract storage.
#[contractevent]
pub struct ShiftClosed {
    #[topic]
    pub cashier: Address,
    pub shift: u32,
    pub closed_by: Address,
    pub sales: u32,
    pub taken: i128,
    pub refunds: u32,
    pub refunded: i128,
}

#[contractevent]
pub struct SalePaid {
    #[topic]
    pub cashier: Address,
    #[topic]
    pub sale_id: BytesN<32>,
    pub payer: Address,
    pub amount: i128,
    pub shift: u32,
}

#[contractevent]
pub struct SaleRefunded {
    /// The cashier or owner who gave the refund.
    #[topic]
    pub by: Address,
    #[topic]
    pub sale_id: BytesN<32>,
    pub payer: Address,
    pub amount: i128,
}

#[contractevent]
pub struct Withdrawn {
    #[topic]
    pub to: Address,
    pub amount: i128,
}

#[contractevent]
pub struct OwnerChanged {
    #[topic]
    pub old_owner: Address,
    #[topic]
    pub new_owner: Address,
}
