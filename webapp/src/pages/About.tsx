export default function About() {
  return (
    <div className="max-w-content mx-auto px-5 py-10 max-w-2xl">
      <h1 className="font-display text-3xl font-semibold mb-4">About Rewards Ledger</h1>
      <p className="text-ink-muted dark:text-ink-dark-muted mb-4">
        Rewards Ledger is a demo project that helps someone pick one to three credit cards by how they actually spend, instead of browsing a flat
        catalog of every card on the market. Pick a category, see a short ranked list with the reasoning shown, and compare your finalists side by
        side.
      </p>
      <p className="text-ink-muted dark:text-ink-dark-muted mb-8">
        There's no account system, no real card applications, and no credit check — this is a product prototype, not a financial institution.
      </p>

      <h2 className="font-display text-lg font-semibold mb-2">Advertiser & affiliate disclosure</h2>
      <p className="text-sm text-ink-muted dark:text-ink-dark-muted mb-8">
        This is illustrative demo copy: in a real deployment of a site like this, card issuers may compensate the site when a reader applies
        through a link here, which can influence which cards appear and how they're ordered. No such relationships exist in this demo — all data
        is hand-entered sample content, not a live offer feed, and nothing here is an actual application.
      </p>

      <h2 className="font-display text-lg font-semibold mb-2">Not financial advice</h2>
      <p className="text-sm text-ink-muted dark:text-ink-dark-muted">
        Nothing on this site is personalized financial advice. Approval odds, rates, and terms vary by issuer and by your individual
        creditworthiness — always confirm current details directly with the issuer before applying for any card.
      </p>
    </div>
  );
}
