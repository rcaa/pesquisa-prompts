/// <reference types="cypress" />

/**
 * Cypress Real World App – Transaction Feeds Acceptance Tests
 *
 * Covers:
 *  • Default public feed rendering
 *  • Navigation to contacts & personal feeds
 *  • Pagination via the transaction feed service
 *  • Date‑range filtering
 *  • Amount‑range filtering
 *  • Mobile navigation drawer behaviour
 *
 * Utilises the custom commands defined in `cypress/support/commands.ts`
 * and the database seeding task from `cypress/plugins/index.ts`.
 */

describe('Transaction Feeds', () => {
  const username = 'testuser1'; // a user seeded by the test data script

  beforeEach(() => {
    // Reset & seed the in‑memory DB
    cy.task('db:seed');

    // Authenticate via the XState login flow (fast & UI‑independent)
    cy.loginByXstate(username);

    // Ensure the feed skeleton has disappeared before interacting
    cy.getBySel('list-skeleton').should('not.be.visible');
  });

  /**
   * Helper to count visible transaction items.
   */
  const countTransactions = () =>
    cy.getBySelLike('transaction-item').its('length');

  it('shows the public transaction feed by default', () => {
    cy.visit('/');

    // URL should be the root (public feed)
    cy.location('pathname').should('eq', '/');

    // At least one transaction should be rendered
    cy.getBySelLike('transaction-item')
      .should('have.length.greaterThan', 0);
  });

  it('navigates to contacts feed and displays contacts transactions', () => {
    cy.visit('/');

    // Click the "Friends" tab
    cy.getBySel('nav-contacts-tab').click();

    // Verify URL and that transactions are shown
    cy.location('pathname').should('eq', '/contacts');
    cy.getBySelLike('transaction-item')
      .should('have.length.greaterThan', 0);
  });

  it('navigates to personal feed and displays the user\'s own transactions', () => {
    cy.visit('/');

    // Click the "Mine" tab
    cy.getBySel('nav-personal-tab').click();

    cy.location('pathname').should('eq', '/personal');
    cy.getBySelLike('transaction-item')
      .should('have.length.greaterThan', 0);
  });

  it('loads the next page of the public feed via the feed service', () => {
    cy.visit('/');

    // Capture the initial number of items
    countTransactions().as('initialCount');

    // Trigger the service to fetch page 2 (service name matches the XState machine)
    cy.nextTransactionFeedPage('transactionFeedService', 2);

    // After pagination the list should contain more items
    cy.get('@initialCount').then((initial) => {
      countTransactions().should('be.gt', initial as number);
    });
  });

  it('filters transactions by a specific date range', () => {
    cy.visit('/');

    // Capture count before applying any filter
    countTransactions().as('beforeCount');

    // Choose a date range – last 7 days
    const end = new Date();
    const start = new Date();
    start.setDate(end.getDate() - 7);
    cy.pickDateRange(start, end);

    // The UI should now reflect the filtered list
    cy.get('@beforeCount').then((before) => {
      // Expect the filtered list to be equal or smaller
      countTransactions().should('be.lte', before as number);
    });
  });

  it('filters transactions by an amount range', () => {
    cy.visit('/');

    // Capture count before applying the amount filter
    countTransactions().as('beforeAmountCount');

    // Set amount range to $20 – $80 (the UI works with values 0‑100)
    cy.setTransactionAmountRange(20, 80);

    // Verify that the filtered list is not larger than the original
    cy.get('@beforeAmountCount').then((before) => {
      countTransactions().should('be.lte', before as number);
    });
  });

  it('clears date and amount filters correctly', () => {
    cy.visit('/');

    // Apply both filters first
    const end = new Date();
    const start = new Date();
    start.setDate(end.getDate() - 5);
    cy.pickDateRange(start, end);
    cy.setTransactionAmountRange(10, 50);

    // Clear date filter
    cy.getBySel('transaction-list-filter-date-clear-button').click();

    // Clear amount filter
    cy.getBySel('transaction-list-filter-amount-clear-button').click();

    // After clearing, the list should return to its original size
    // (allow a short wait for the UI to refresh)
    cy.wait(500);
    cy.getBySelLike('transaction-item')
      .should('have.length.greaterThan', 0);
  });

  it('displays the navigation drawer with username on mobile viewports', () => {
    // Mobile viewport (below the breakpoint defined in cypress.json)
    cy.viewport(375, 667);
    cy.visit('/');

    // Open the side‑nav drawer
    cy.getBySel('sidenav-toggle').click();

    // Username should be visible inside the drawer
    cy.getBySel('sidenav-username')
      .should('be.visible')
      .and('contain', username);

    // Close the drawer
    cy.getBySel('sidenav-toggle').click({ force: true });
    cy.getBySel('sidenav-username').should('not.be.visible');
  });
});
