# Honest Till

**A shop till on Stellar. Cashiers can take payments and give refunds. They cannot take the money.**

**Try it now: [honest-till.akashjana.tech](https://honest-till.akashjana.tech)** (Stellar testnet, practice
money, no wallet or sign-up)

![The demo: a cashier, a customer and the shop's owner side by side](docs/demo.jpg)

Whoever can press "refund" can usually refund themselves. Employee theft is
[29% of what US retailers lose to shrink, about $26 billion a year](https://apprissretail.com/2026-total-retail-loss-benchmark-report/),
and that report names fake refunds, unauthorized voids and collusion as the methods. A shop that
takes stablecoins has it worse: whoever holds the wallet's key can take everything, and nobody can
reverse it.

Honest Till is for owners who cannot stand at their own counter. The takings sit in a Stellar smart
contract instead of a wallet, and the contract decides what each person may do:

| | Take a payment | Refund | Withdraw | Hire, remove, set limits |
| --- | --- | --- | --- | --- |
| **Owner** | | any sale, to whoever paid it | yes | yes |
| **Cashier** | yes | a recent sale, to whoever paid it, up to a daily limit | no | no |
| **Anyone else** | | no | no | no |

Each shift ends in a closing report that the contract adds up itself. No function edits it.

## How to run

Open the [live site](https://honest-till.akashjana.tech), or run it on your own computer. For that you
need [Node.js](https://nodejs.org) 22.12 or newer. No wallet, account, key or `.env` file.

```bash
npm install && npm start
```

`npm install` also fetches seven interface effects from [Aceternity UI](https://ui.aceternity.com),
whose licence does not let this repository include them. Without them the app looks plainer and works
the same.

Press **Try a working shop**. In about half a minute you have a new shop on Stellar testnet with an
owner, a cashier, a customer and practice USDC. Take a payment, refund it, then scroll down to
**Now rob the till** and press **Try everything**.

To prove the same thing from the terminal, in about 80 seconds:

```bash
npm run verify
```

It opens another new shop, works an honest day, attempts nine thefts, checks that the closing report
matches the money, and prints a link for every transaction. It exits with 1 if anything is off.

## Proof on testnet

Wallets refuse to send a transaction that would fail, so a blocked theft normally leaves no trace.
[`force.ts`](src/chain/force.ts) writes these by hand and sends them anyway. The network recorded
each one as failed, with this reason:

| The cashier tries to | The ledger says | Transaction |
| --- | --- | --- |
| empty the till | not authorized | [ae6b4b08](https://stellar.expert/explorer/testnet/tx/ae6b4b088e7fa5db83bf05c3bc5b861fe951c17eea081f3609a0569ec1a478f3) |
| refund a sale that never happened | `SaleNotFound` | [b7e30421](https://stellar.expert/explorer/testnet/tx/b7e304219ef44fa73d546a153997d38e3756c382aed8c358c49d16cf85cb5e8a) |
| send a refund to a friend | no such argument | [7fe24fdb](https://stellar.expert/explorer/testnet/tx/7fe24fdb289424318ec881833e758a8880f8c6bc1fffaa911980a2b6ff8a68c9) |
| refund more than was paid | `RefundExceedsSale` | [3e583e8e](https://stellar.expert/explorer/testnet/tx/3e583e8e3c54ced1a371f26986cd70cc5ea27bbf1b82f06d68abe20621552c82) |
| refund the same sale twice | `RefundExceedsSale` | [cf181508](https://stellar.expert/explorer/testnet/tx/cf1815086e656c5544ef0334d7c2477b52bd02b07ee4747366827c1ab7f2a9c5) |
| go past the daily limit | `DailyCapReached` | [3598a283](https://stellar.expert/explorer/testnet/tx/3598a2835c6bd529c6a9d39a3d1f4f87ca7e6754eae3f728bb1cb5206b249925) |
| raise their own limit | not authorized | [8e39bcf3](https://stellar.expert/explorer/testnet/tx/8e39bcf3f62f7fd245bc745c741fd656ff47ee607db0661765e0eda58f1c8fc4) |
| refund in the owner's name | not authorized | [bdc14aed](https://stellar.expert/explorer/testnet/tx/bdc14aed7b033c557d2a5acdddd910c1c6dd338db047d86cc01cf3c6ccd7e333) |
| refund after being fired | `NotStaff` | [e802612f](https://stellar.expert/explorer/testnet/tx/e802612fb56d0a44d90cb6c16257f8eba4b1037bdd5117250378aef2d865020d) |

The same day's honest work: [7a562f6b](https://stellar.expert/explorer/testnet/tx/7a562f6b90b1c10eaecf8d5d68622ca86ce903db056f9e926e1ea61f82870dcb) a payment, [9382e0e5](https://stellar.expert/explorer/testnet/tx/9382e0e575e4e90a961005b2991ae4bec3a2b363e58a3fa8e6317f349af4ca5d) a
refund, [92583e5a](https://stellar.expert/explorer/testnet/tx/92583e5a40a223ec3623393e8fd37766eed1561a543cc21385dc537683329eed) the closing report, [52cfb459](https://stellar.expert/explorer/testnet/tx/52cfb4594f4eadfe946628a27edf0aaf1eeecc4748c0f96687b9f65cb9bdd66c) the owner's
withdrawal.

- Till: [`CAOU6SPPR5PGXTC7DJ7YA6DJQMFUDQ57OIDKXEX6IWQV644K4WXADSVO`](https://stellar.expert/explorer/testnet/contract/CAOU6SPPR5PGXTC7DJ7YA6DJQMFUDQ57OIDKXEX6IWQV644K4WXADSVO)
- Contract code: `201056f112fe3c6dab0fc53189f5a5b07faf51e80ba3fc3fe3cf8e8c5fed70c3`, the SHA-256 of
  [`public/honest_till.wasm`](public/honest_till.wasm)

## How it works

1. The cashier types a price. Their phone makes a *quote* (price, cashier, expiry, random number)
   and shows it as a QR code. Nothing is sent, so this is instant and free.
2. The customer's wallet calls `pay` with that quote. In one step the contract moves the USDC and
   records who paid. The sale's id is the hash of the quote.
3. The cashier's phone already knows that id and watches for it. When the sale is on the ledger, in
   about five seconds, the till says the amount aloud. A screenshot of a payment cannot trigger it.
   Both screens draw the same *seal* for it, a banknote rosette made from the sale's id.
4. A refund names a sale and an amount. **There is no field for a destination.** The contract sends
   the money to the wallet it recorded.

### Decisions worth knowing

- **Customers pay through the contract, not with a plain transfer.** A Stellar contract is not told
  about plain transfers, so it could never know who to refund. This is what makes refunds safe to
  delegate.
- **A cashier's key lives in their phone's browser.** That is a weak place for a key, and it is fine:
  the most a stolen phone can do is give small refunds to past customers until the owner removes it.
- **One transaction gets a new phone working.** Hiring sends it XLM for fees from inside the
  contract, which also creates its account ([CAP-73](https://github.com/stellar/stellar-protocol/blob/master/core/cap-0073.md)).
- **Fake USDC is refused by construction.** Anyone can issue a token called USDC. A till is tied to
  one token contract, so there is no way to pay it in another.
- **The app checks the till's code before showing or paying it,** so a lookalike contract is refused.
- **There is no upgrade function.** The refund window and currency never change after opening.

## What it does not do

- **It cannot stop a cashier who goes around the till,** by pocketing cash, showing a code for a
  wallet of their own, or giving goods away. It protects money once it is in the till.
- **An accomplice can buy, keep the goods and be refunded.** The daily limit caps that loss, and the
  closing report shows it.
- **It runs on testnet and has not been audited.** Do not use it with real money.
- **Customers need a wallet that can call contracts, and a little XLM for the fee.** The app supports
  the Varial browser extension and a built-in practice wallet. Connecting Varial has been built but
  not yet tested with a real extension.
- **To scan with a real phone, use the live site.** On `localhost`, a QR code points at your own
  computer. A new practice wallet has to press **Get practice money** before it can pay. The demo has
  a button that stands in for the camera.
- **Sales older than 120 days go into Stellar's archive.** They can be restored, not lost.

## Tests

```bash
npm test                 # the app: money, quotes, payment links, seals
cargo test               # the contract (needs Rust; the version installs itself)
```

The contract has 40 tests. Nineteen are thefts, written as what a dishonest person would try. One
plays random days at the shop and checks after every step that every coin is accounted for, that no
cashier's wallet ever gains, and that the reports agree with the wallets. We also broke the contract
on purpose with [cargo-mutants](https://mutants.rs): of the 117 changes that compile, the
tests catch 114. Of the other three, one is the XLM sent on hiring, which `npm run verify` covers, and
two only shift how days are numbered and when storage is renewed.

Changing the contract also needs the [Stellar CLI](https://developers.stellar.org/docs/tools/cli) 30:
`npm run contract` rebuilds it and regenerates the app's client, then
`stellar contract upload --wasm public/honest_till.wasm --network testnet --source-account <you>`
publishes the code.

## Where things are

| | |
| --- | --- |
| [`contracts/till/src/lib.rs`](contracts/till/src/lib.rs) | Every rule, in one file |
| [`contracts/till/src/test.rs`](contracts/till/src/test.rs), [`test_invariants.rs`](contracts/till/src/test_invariants.rs) | Thefts, everyday use, random days |
| [`src/chain/`](src/chain) | Talking to Stellar. No interface code; the scripts use it too |
| [`src/screens/`](src/screens) | One screen each for the cashier, customer, owner and thief |
| [`scripts/verify.ts`](scripts/verify.ts) | The proof above |

Built during Stellar Hacks: Full Orbit, December 2026. [MIT license](LICENSE). The Aceternity UI files
that `npm install` downloads are not part of it and keep
[their own licence](https://ui.aceternity.com/licence).
