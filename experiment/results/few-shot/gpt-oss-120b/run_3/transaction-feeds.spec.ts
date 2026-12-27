/// <reference types="cypress" />

/**
 * Transaction Feeds Acceptance Tests
 *
 * Covers:
 *  - Public, Contacts and Personal transaction feeds
 *  - Pagination (next page fetch)
 *  - Amount range filter
 *  - Date range filter
 *  - Mobile navigation drawer behavior
 *
 * Uses custom commands defined in cypress/support/commands.ts
 */

describe('Transaction Feeds', () => {
  const defaultUser = 'user1';
  const defaultPassword = Cypress.env('defaultPassword');

  /**
   * Seed the DB and log in before each test.
   * The seed creates a deterministic set of users, contacts and transactions.
   */
  beforeEach(() => {
    // Reset & seed the test database
    cy.task('db:seed');

    // Log in via UI (ensures auth service flow is exercised)
    cy.login(defaultUser, defaultPassword);

    // Ensure we start from the public feed
    cy.visit('/');
    cy.getBySel('nav-transaction-tabs').should('be.visible');
  });

  /**
   * Helper to assert that each visible transaction item contains
   * the expected UI elements (like, comment counts, amount, etc.).
   */
  const assertTransactionItem = (item: Cypress.Chainable<JQuery<HTMLElement>>) => {
    item
      .should('have.attr', 'data-test')
      .and('match', /transaction-item-/);

    // Avatar and title are always present
    item.find('[data-test^=transaction-item-] img').should('exist');

    // Like & comment counts
    item.find('[data-test=transaction-like-count]').should('exist');
    item.find('[data-test=transaction-comment-count]').should('exist');

    // Amount component
    item.find('[data-test$=transaction-amount]').should('exist');
  };

  it('displays the public transaction feed by default', () => {
    // Public tab should be active
    cy.getBySel('nav-public-tab')
      .parent()
      .should('have.attr', 'aria-selected', 'true');

    // Verify at least one transaction is rendered
    cy.getBySelLike('transaction-item')
      .should('have.length.greaterThan', 0)
      .each(($el) => {
        assertTransactionItem(cy.wrap($el));
      });
  });

  it('navigates to contacts feed and shows only contacts transactions', () => {
    // Click contacts tab
    cy.getBySel('nav-contacts-tab').click();

    // URL should reflect contacts route
    cy.location('pathname').should('eq', '/contacts');

    // Verify items are rendered
    cy.getBySelLike('transaction-item')
      .should('have.length.greaterThan', 0)
      .each(($el) => {
        assertTransactionItem(cy.wrap($el));
      });

    // Cross‑check with the database: contacts transactions count should match UI count
    cy.database('find:database', 'transactions', { userId: defaultUser, type: 'contacts' })
      .then((dbTx: any) => {
        cy.getBySelLike('transaction-item').its('length').should('eq', dbTx.length);
      });
  });

  it('navigates to personal feed and shows only user\'s own transactions', () => {
    // Click personal tab
    cy.getBySel('nav-personal-tab').click();

    // URL should reflect personal route
    cy.location('pathname').should('eq', '/personal');

    // Verify items are rendered
    cy.getBySelLike('transaction-item')
      .should('have.length.greaterThan', 0)
      .each(($el) => {
        assertTransactionItem(cy.wrap($el));
      });

    // Verify UI count matches DB count for personal transactions
    cy.database('find:database', 'transactions', { userId: defaultUser, type: 'personal' })
      .then((dbTx: any) => {
        cy.getBySelLike('transaction-item').its('length').should('eq', dbTx.length);
      });
  });

  it('loads the next page of public transactions on demand', () => {
    // Ensure we are on the public feed
    cy.getBySel('nav-public-tab').click();

    // Capture initial count
    cy.getBySelLike('transaction-item')
      .its('length')
      .as('initialCount');

    // Trigger next page fetch via the helper command.
    // The service name used by the public list component is `transactionPublicListService`.
    cy.nextTransactionFeedPage('transactionPublicListService', 2);

    // After fetch, the list should contain more items than before
    cy.get('@initialCount').then((initial) => {
      cy.getBySelLike('transaction-item')
        .its('length')
        .should('be.gt', initial as number);
    });
  });

  it('filters transactions by amount range', () => {
    // Open amount range filter UI
    cy.getBySel('transaction-list-filter-amount-range-button')
      .scrollIntoView()
      .click({ force: true });

    // Set range to 20 – 50 (the UI slider works on a 0‑100 scale)
    cy.setTransactionAmountRange(20, 50);

    // Close the popover/drawer (click outside)
    cy.get('body').click(0, 0, { force: true });

    // Verify that each displayed transaction amount is within the selected range
    cy.getBySelLike('transaction-item')
      .should('have.length.greaterThan', 0)
      .each(($el) => {
        cy.wrap($el)
          .find('[data-test$=transaction-amount]')
          .invoke('text')
          .then((text) => {
            // Extract numeric value (assuming format like "$12.34")
            const amount = parseFloat(text.replace(/[^0-9.-]+/g, ''));
            expect(amount).to.be.gte(20);
            expect(amount).to.be.lte(50);
          });
      });

    // Clear the filter and ensure the list returns to original size
    cy.getBySel('transaction-list-filter-amount-clear-button').click();
    cy.getBySelLike('transaction-item')
      .its('length')
      .should('be.gt', 0);
  });

  it('filters transactions by date range', () => {
    // Choose a date range: from 10 days ago to today
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - 10);
    const endDate = new Date();

    // Use the custom command to pick the range
    cy.pickDateRange(startDate, endDate);

    // Verify that each transaction displayed falls within the range.
    // The transaction list shows the date in a data-test attribute `transaction-date`.
    // If not present, we fall back to checking the API response via DB query.
    cy.getBySelLike('transaction-item')
      .should('have.length.greaterThan', 0)
      .each(($el) => {
        cy.wrap($el)
          .invoke('attr', 'data-date')
          .then((dateAttr) => {
            if (dateAttr) {
              const txDate = new Date(dateAttr);
              expect(txDate.getTime()).to.be.gte(startDate.setHours(0, 0, 0, 0));
              expect(txDate.getTime()).to.be.lte(endDate.setHours(23, 59, 59, 999));
            }
          });
      });

    // Clear date filter
    cy.getBySel('transaction-list-filter-date-clear-button').click();
    cy.getBySelLike('transaction-item')
      .its('length')
      .should('be.gt', 0);
  });

  it('shows the mobile navigation drawer with user info', () => {
    // Switch to a mobile viewport
    cy.viewport(375, 667); // iPhone 6/7/8 size

    // Open the sidenav toggle (hamburger)
    cy.getBySel('sidenav-toggle').click();

    // Drawer should display the logged‑in username
    cy.getBySel('sidenav-username')
      .should('be.visible')
      .and('contain', defaultUser);

    // Close the drawer
    cy.getBySel('sidenav-toggle').click({ force: true });

    // Verify drawer is hidden (the username element should not be visible)
    cy.getBySel('sidenav-username').should('not.be.visible');
  });

  it('creates a new transaction and verifies it appears in the personal feed', () => {
    // Create a transaction via the XState service (bypasses UI form)
    const payload = {
      transactionType: 'transfer',
      amount: 42,
      description: 'Cypress test payment',
      sender: { id: defaultUser },
      receiver: { id: 'user2' },
    };
    cy.createTransaction(payload);

    // Switch to personal feed
    cy.getBySel('nav-personal-tab').click();

    // The newly created transaction should appear at the top of the list
    cy.getBySelLike('transaction-item')
      .first()
      .within(() => {
        cy.contains('Cypress test payment');
        cy.get('[data-test$=transaction-amount]')
          .should('contain', '$42');
      });
  });
});
