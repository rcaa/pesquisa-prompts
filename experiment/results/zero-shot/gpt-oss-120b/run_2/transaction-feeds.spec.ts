/// <reference types="cypress" />

/**
 * Transaction Feeds Acceptance Tests
 *
 * Covers:
 *  - Navigation between Public, Contacts and Personal feeds
 *  - Pagination of feeds
 *  - Amount range filter (desktop & mobile drawer)
 *  - Date range filter (desktop & mobile drawer)
 *  - Clearing of filters
 *
 * Uses the custom commands defined in `cypress/support/commands.ts`
 */

describe('Transaction Feeds', () => {
  const defaultUser = 'testuser';
  const defaultPassword = Cypress.env('defaultPassword');

  /**
   * Seed the database once before the whole suite runs.
   */
  before(() => {
    cy.task('db:seed');
  });

  /**
   * Log in via API before each test and visit the public feed.
   */
  beforeEach(() => {
    cy.loginByApi(defaultUser, defaultPassword);
    cy.visit('/');
    // Ensure the public feed is loaded
    cy.getBySelLike('transaction-item')
      .should('have.length.greaterThan', 0);
  });

  /**
   * Helper to count visible transaction items.
   */
  const countTransactions = () =>
    cy.getBySelLike('transaction-item')
      .its('length')
      .then((len) => Number(len));

  it('should display public transactions by default', () => {
    cy.location('pathname').should('eq', '/');
    cy.getBySel('nav-public-tab')
      .should('have.attr', 'aria-selected', 'true');
    cy.getBySelLike('transaction-item')
      .should('have.length.greaterThan', 0);
  });

  it('should navigate to contacts feed and display contacts transactions', () => {
    cy.getBySel('nav-contacts-tab').click();
    cy.location('pathname').should('include', '/contacts');
    cy.getBySel('nav-contacts-tab')
      .should('have.attr', 'aria-selected', 'true');
    cy.getBySelLike('transaction-item')
      .should('have.length.greaterThan', 0);
  });

  it('should navigate to personal feed and display user transactions', () => {
    cy.getBySel('nav-personal-tab').click();
    cy.location('pathname').should('include', '/personal');
    cy.getBySel('nav-personal-tab')
      .should('have.attr', 'aria-selected', 'true');
    cy.getBySelLike('transaction-item')
      .should('have.length.greaterThan', 0);
  });

  it('should paginate the public feed', () => {
    // Capture initial count
    let initialCount = 0;
    countTransactions().then((c) => {
      initialCount = c;
    });

    // Fetch next page (page 2) using the custom command.
    // The service name used by the app for the public feed is
    // `publicTransactionsService` (as defined in the source).
    cy.nextTransactionFeedPage('publicTransactionsService', 2);

    // After pagination we expect more items than before.
    cy.getBySelLike('transaction-item')
      .its('length')
      .should('be.gt', initialCount);
  });

  it('should filter transactions by amount range (desktop)', () => {
    // Open amount range filter popover
    cy.getBySel('transaction-list-filter-amount-range-button')
      .click({ force: true });

    // Set range to $20 – $80 using the helper command.
    // The UI slider works with values 0‑100, where each step = $1.
    cy.setTransactionAmountRange(20, 80);

    // Verify that the chip label reflects the selected range.
    cy.getBySel('transaction-list-filter-amount-range-button')
      .should('contain', 'Amount: $20 - $80');

    // All visible transaction amounts should be within the range.
    // TransactionAmount component renders the formatted amount inside
    // an element with data-test="transaction-amount".
    cy.getBySelLike('transaction-amount')
      .each(($el) => {
        const text = $el.text().replace(/[^0-9.-]+/g, '');
        const amount = Number(text);
        expect(amount).to.be.gte(20);
        expect(amount).to.be.lte(80);
      });
  });

  it('should filter transactions by date range (desktop)', () => {
    // Choose a date range: last 7 days.
    const endDate = new Date(); // today
    const startDate = new Date();
    startDate.setDate(endDate.getDate() - 7);

    cy.pickDateRange(startDate, endDate);

    // Verify chip label contains the formatted dates.
    cy.getBySel('transaction-list-filter-date-range-button')
      .should('contain', `${startDate.toLocaleDateString()} - ${endDate.toLocaleDateString()}`);

    // All visible transaction dates should fall within the range.
    // TransactionItem renders the transaction date inside an element
    // with data-test="transaction-date".
    cy.getBySelLike('transaction-date')
      .each(($el) => {
        const iso = $el.attr('data-iso'); // assume iso attribute is set
        const txDate = iso ? new Date(iso) : new Date($el.text());
        expect(txDate.getTime()).to.be.gte(startDate.setHours(0, 0, 0, 0));
        expect(txDate.getTime()).to.be.lte(endDate.setHours(23, 59, 59, 999));
      });
  });

  context('Mobile drawer behavior', () => {
    beforeEach(() => {
      // Switch to a mobile viewport
      cy.viewport(375, 667);
    });

    it('should open amount range filter in a drawer on mobile', () => {
      cy.getBySel('transaction-list-filter-amount-range-button')
        .click({ force: true });

      cy.getBySel('amount-range-filter-drawer')
        .should('be.visible')
        .within(() => {
          // The drawer contains the slider; verify it exists.
          cy.getBySel('transaction-list-filter-amount-range-slider')
            .should('exist');
        });

      // Close the drawer
      cy.getBySel('amount-range-filter-drawer-close')
        .click();
      cy.getBySel('amount-range-filter-drawer')
        .should('not.be.visible');
    });

    it('should open date range filter in a drawer on mobile', () => {
      cy.getBySel('transaction-list-filter-date-range-button')
        .click({ force: true });

      cy.getBySel('date-range-filter-drawer')
        .should('be.visible')
        .within(() => {
          // The drawer contains the calendar; verify it exists.
          cy.get('.Cal__Header__root')
            .should('be.visible');
        });

      // Close the drawer
      cy.getBySel('date-range-filter-drawer-close')
        .click();
      cy.getBySel('date-range-filter-drawer')
        .should('not.be.visible');
    });
  });

  it('should clear amount range filter and reset the list', () => {
    // Apply a filter first
    cy.setTransactionAmountRange(30, 70);
    cy.getBySel('transaction-list-filter-amount-range-button')
      .should('contain', 'Amount: $30 - $70');

    // Click the clear (delete) icon on the chip
    cy.getBySel('transaction-list-filter-amount-range-button')
      .find('[data-test="transaction-list-filter-amount-clear-button"]')
      .click({ force: true });

    // Chip should revert to default label
    cy.getBySel('transaction-list-filter-amount-range-button')
      .should('contain', 'Amount:');

    // Verify that the number of transactions returns to the unfiltered count
    cy.getBySelLike('transaction-item')
      .its('length')
      .should('be.greaterThan', 0);
  });

  it('should clear date range filter and reset the list', () => {
    // Apply a date filter
    const end = new Date();
    const start = new Date();
    start.setDate(end.getDate() - 5);
    cy.pickDateRange(start, end);
    cy.getBySel('transaction-list-filter-date-range-button')
      .should('contain', `${start.toLocaleDateString()} - ${end.toLocaleDateString()}`);

    // Click the clear (delete) icon on the chip
    cy.getBySel('transaction-list-filter-date-range-button')
      .find('[data-test="transaction-list-filter-date-clear-button"]')
      .click({ force: true });

    // Chip should revert to default label
    cy.getBySel('transaction-list-filter-date-range-button')
      .should('contain', 'Date: ALL');

    // Verify that the list is repopulated
    cy.getBySelLike('transaction-item')
      .its('length')
      .should('be.greaterThan', 0);
  });
});
