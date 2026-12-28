use soroban_sdk::{contracterror, contracttype, Address, BytesN, String};

/// The shop's rules. Set when the till is deployed; only `owner` can change afterwards.
#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Config {
    pub owner: Address,
    pub shop_name: String,
    /// The one currency this till accepts, as a token contract address. An asset that
    /// merely calls itself "USDC" has a different address, so it can never be paid in.
    pub token: Address,
    /// How long after a sale a cashier may still refund it, in seconds.
    pub refund_window: u64,
    /// When the shop's day begins, in seconds after midnight UTC. Refund caps reset then.
    pub day_starts: u32,
}

/// A person working the till. The entry existing is what makes them staff.
#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Cashier {
    pub name: String,
    pub daily_refund_cap: i128,
    /// The shop day that `refunded_today` belongs to.
    pub day: u64,
    pub refunded_today: i128,
    pub open_shift: Option<u32>,
}

/// What the cashier asks the customer to pay. It travels in the QR code, not on chain.
/// `sale_id` is its hash, so changing any field makes it a different sale.
#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Quote {
    pub amount: i128,
    pub cashier: Address,
    /// Unix time after which the quote can no longer be paid.
    pub expires_at: u64,
    /// Random, so two sales of the same amount stay distinct.
    pub nonce: u64,
}

#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Sale {
    /// Who paid. Refunds go here and nowhere else.
    pub payer: Address,
    pub cashier: Address,
    pub shift: u32,
    pub amount: i128,
    pub refunded: i128,
    pub paid_at: u64,
}

/// One cashier's session, and the closing report once `closed_at` is set. Every number is
/// added up by the contract as money moves; no function edits them.
#[contracttype]
#[derive(Clone, Debug, Eq, PartialEq)]
pub struct Shift {
    pub cashier: Address,
    /// Copied from the staff list, so the report still says who after they leave.
    pub name: String,
    pub opened_at: u64,
    pub closed_at: Option<u64>,
    pub sales: u32,
    pub taken: i128,
    pub refunds: u32,
    pub refunded: i128,
}

#[contracttype]
#[derive(Clone)]
pub enum DataKey {
    Config,
    /// Addresses of everyone currently on staff.
    Staff,
    /// How many shifts were ever opened. Ids run 1..=count, so a missing report shows.
    ShiftCount,
    Cashier(Address),
    Shift(u32),
    Sale(BytesN<32>),
}

#[contracterror]
#[derive(Copy, Clone, Debug, Eq, PartialEq, PartialOrd, Ord)]
#[repr(u32)]
pub enum Error {
    /// The amount must be greater than zero.
    InvalidAmount = 1,
    /// A setting is outside the allowed range.
    InvalidConfig = 2,
    /// This address is not on the shop's staff.
    NotStaff = 3,
    /// The owner cannot also be a cashier; the two roles check each other.
    OwnerCannotBeCashier = 4,
    /// The shop already has the maximum number of cashiers.
    TooManyCashiers = 5,
    /// The cashier already has a shift open.
    ShiftAlreadyOpen = 6,
    /// The cashier has no shift open.
    NoOpenShift = 7,
    /// The quote ran out before it was paid.
    QuoteExpired = 8,
    /// This quote was already paid.
    AlreadyPaid = 9,
    /// No such sale was ever paid at this till.
    SaleNotFound = 10,
    /// The refund is larger than what is left of the sale.
    RefundExceedsSale = 11,
    /// The sale is too old for a cashier to refund. The owner still can.
    RefundWindowClosed = 12,
    /// The refund would take the cashier past today's cap. The owner still can.
    DailyCapReached = 13,
    /// A cashier cannot refund a sale they paid for themselves.
    CannotRefundOwnPurchase = 14,
    /// The till does not hold enough money for this.
    TillTooLow = 15,
}
