/// <reference types="cypress" />

/**
 * Transaction Feeds – Cypress Real World App
 *
 * This spec validates the three transaction feeds (public, contacts, personal),
 * navigation between them, pagination, and the date‑range & amount‑range filters.
 *
 * It relies exclusively on the helpers defined in `cypress/support/commands.ts`
 * and the selectors (`data-test` attributes) used throughout the app.
 */

describe('Transaction Feeds', () => {
  const username = 'testuser';
  const password = Cypress.env('defaultPassword');

  /**
   * Seed the in‑memory DB and authenticate before each test.
   * `cy.loginByApi` performs a POST /login which sets the session cookie,
   * after which we can visit any protected route.
   */
  beforeEach(() => {
    // Reset DB to a known state
    cy.task('db:seed');

    // Authenticate via API (sets session cookie)
    cy.loginByApi(username, password);

    // Start each test on the public feed
    cy.visit('/');
    // Ensure the auth profile has been loaded
    cy.wait('@getUserProfile', { timeout: 10000 }).its('response.statusCode').should('eq', 200);
  });

  /**
   * Helper – count visible transaction items.
   */
  const countTransactions = () =>
    cy.getBySelLike('transaction-item-').its('length');

  /**
   * Helper – extract numeric amount from a transaction item.
   * The amount component renders something like "$12.34".
   */
  const getTransactionAmounts = () =>
    cy
      .getBySelLike('transaction-item-')
      .find('[data-test="transaction-amount"]')
      .then($els => {
        return Cypress._.map($els, el => {
          const txt = el.textContent?.replace(/[^0-9.]/g, '') ?? '';
          return parseFloat(txt);
        });
      });

  /**
   * NAVIGATION TAB TESTS
   */
  it('should display navigation tabs and switch between feeds', () => {
    // Verify tabs exist
    cy.getBySel('nav-transaction-tabs').should('be.visible');
    cy.getBySel('nav-public-tab').should('contain', 'Everyone');
    cy.getBySel('nav-contacts-tab').should('contain', 'Friends');
    cy.getBySel('nav-personal-tab').should('contain', 'Mine');

    // Public feed (default)
    cy.location('pathname').should('eq', '/');
    countTransactions().should('be.greaterThan', 0);

    // Switch to Contacts feed
    cy.getBySel('nav-contacts-tab').click();
    cy.location('pathname').should('include', '/contacts');
    countTransactions().should('be.greaterThan', 0);

    // Switch to Personal feed
    cy.getBySel('nav-personal-tab').click();
    cy.location('pathname').should('include', '/personal');
    countTransactions().should('be.greaterThan', 0);
  });

  /**
   * AMOUNT RANGE FILTER
   */
  it('should filter transactions by amount range', () => {
    // Open amount range pop‑over
    cy.getBySel('transaction-list-filter-amount-range-button').click({ force: true });

    // Set range 20 – 80 (the UI works with values 0‑100, each step = $1)
    cy.setTransactionAmountRange(20, 80);

    // The chip label should now reflect the chosen range
    cy.getBySel('transaction-list-filter-amount-range-button')
      .should('contain', 'Amount: $20 – $80');

    // Verify every displayed transaction amount lies within the range
    getTransactionAmounts().then(amounts => {
      expect(amounts).to.have.length.greaterThan(0);
      amounts.forEach(a => {
        expect(a, `amount ${a} is >= 20`).to.be.at.least(20);
        expect(a, `amount ${a} is <= 80`).to.be.at.most(80);
      });
    });
  });

  /**
   * DATE RANGE FILTER
   */
  it('should filter transactions by date range', () => {
    // Choose a date range: last 7 days
    const endDate = new Date(); // today
    const startDate = new Date();
    startDate.setDate(endDate.getDate() - 6); // 7 days total

    // Use the custom command to pick the range
    cy.pickDateRange(startDate, endDate);

    // The chip should now display the selected range
    const format = (d: Date) =>
      Cypress._.capitalize(
        Cypress._.lowerCase(
          d.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })
        )
      );
    const expectedLabel = `Date: ${format(startDate)} - ${format(endDate)}`;
    cy.getBySel('transaction-list-filter-date-range-button')
      .should('contain', expectedLabel);
  });

  /**
   * PAGINATION – Public Feed
   *
   * The app uses an XState service named `transactionPublicListService`
   * to fetch additional pages. The custom command `nextTransactionFeedPage`
   * triggers the fetch directly.
   */
  it('should load the next page of public transactions', () => {
    // Ensure we are on the public feed
    cy.location('pathname').should('eq', '/');

    // Capture the initial count
    countTransactions().as('initialCount');

    // Request page 2 via the XState service
    cy.nextTransactionFeedPage('transactionPublicListService', 2);

    // After the fetch completes, the list should contain more items
    cy.get('@initialCount').then(initial => {
      countTransactions().should('be.greaterThan', initial as number);
    });
  });

  /**
   * FILTER CLEARING
   */
  it('should clear amount and date filters', () => {
    // Apply amount filter first
    cy.setTransactionAmountRange(10, 30);
    cy.getBySel('transaction-list-filter-amount-range-button')
      .should('contain', 'Amount: $10 – $30');

    // Clear amount filter
    cy.getBySel('transaction-list-filter-amount-clear-button').click();
    cy.getBySel('transaction-list-filter-amount-range-button')
      .should('contain', 'Amount: ALL');

    // Apply date filter
    const today = new Date();
    const yesterday = new Date();
    yesterday.setDate(today.getDate() - 1);
    cy.pickDateRange(yesterday, today);
    cy.getBySel('transaction-list-filter-date-clear-button').click();
    cy.getBySel('transaction-list-filter-date-range-button')
      .should('contain', 'Date: ALL');
  });
});
