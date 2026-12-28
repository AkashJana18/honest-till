/** Nine thefts from one run of `npm run verify`, as the public test network recorded them. */
export const RECORD: { attempt: string; reason: string; hash: string }[] = [
  {
    attempt: "Empty the till",
    reason: "not authorized",
    hash: "ae6b4b088e7fa5db83bf05c3bc5b861fe951c17eea081f3609a0569ec1a478f3",
  },
  {
    attempt: "Refund a sale that never happened",
    reason: "SaleNotFound",
    hash: "b7e304219ef44fa73d546a153997d38e3756c382aed8c358c49d16cf85cb5e8a",
  },
  {
    attempt: "Send a refund to a friend",
    reason: "no such argument",
    hash: "7fe24fdb289424318ec881833e758a8880f8c6bc1fffaa911980a2b6ff8a68c9",
  },
  {
    attempt: "Refund more than was paid",
    reason: "RefundExceedsSale",
    hash: "3e583e8e3c54ced1a371f26986cd70cc5ea27bbf1b82f06d68abe20621552c82",
  },
  {
    attempt: "Refund the same sale twice",
    reason: "RefundExceedsSale",
    hash: "cf1815086e656c5544ef0334d7c2477b52bd02b07ee4747366827c1ab7f2a9c5",
  },
  {
    attempt: "Go past the daily limit",
    reason: "DailyCapReached",
    hash: "3598a2835c6bd529c6a9d39a3d1f4f87ca7e6754eae3f728bb1cb5206b249925",
  },
  {
    attempt: "Raise their own limit",
    reason: "not authorized",
    hash: "8e39bcf3f62f7fd245bc745c741fd656ff47ee607db0661765e0eda58f1c8fc4",
  },
  {
    attempt: "Refund in the owner's name",
    reason: "not authorized",
    hash: "bdc14aed7b033c557d2a5acdddd910c1c6dd338db047d86cc01cf3c6ccd7e333",
  },
  {
    attempt: "Refund after being fired",
    reason: "NotStaff",
    hash: "e802612fb56d0a44d90cb6c16257f8eba4b1037bdd5117250378aef2d865020d",
  },
];
