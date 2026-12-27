/// <reference types="cypress" />

// cypress/tests/ui/transaction-feeds.spec.ts
// ------------------------------------------------------------
// Cypress acceptance tests for the Transaction Feeds feature
// ------------------------------------------------------------

describe('Transaction Feeds', () => {
  const defaultUser = { username: 'user1', password: 'password' };
  const otherUser = { username: 'user2', password: 'password' };

  // Seed the database before each test run
  beforeEach(() => {
    cy.task('db:seed');
  });

  // Helper to log in via the API and visit the transaction page
  const loginAndVisit = (user = defaultUser) => {
    cy.loginByApi(user.username, user.password).then(() => {
      cy.visit('/transactions');
    });
  };

  // ------------------------------------------------------------
  // 1. Public feed – default view
  // ------------------------------------------------------------
  it('shows the public feed with at least one transaction', () => {
    loginAndVisit();

    // The navigation tabs should be visible
    cy.getBySel('nav-transaction-tabs').should('be.visible');

    // The "Everyone" tab is selected by default
    cy.getBySel('nav-public-tab').should('have.attr', 'aria-selected', 'true');

    // The list skeleton should disappear after data loads
    cy.getBySel('list-skeleton').should('not.be.visible');

    // At least one transaction item should be rendered
    cy.getBySelLike('transaction-item').should('have.length.greaterThan', 0);
  });

  // ------------------------------------------------------------
  // 2. Switching between tabs
  // ------------------------------------------------------------
  it('switches between public, contacts, and personal feeds', () => {
    loginAndVisit();

    // Switch to the "Friends" tab
    cy.getBySel('nav-contacts-tab').click();
    cy.getBySel('nav-contacts-tab').should('have.attr', 'aria-selected', 'true');
    cy.getBySelLike('transaction-item').should('have.length.greaterThan', 0);

    // Switch to the "Mine" tab
    cy.getBySel('nav-personal-tab').click();
    cy.getBySel('nav-personal-tab').should('have.attr', 'aria-selected', 'true');
    cy.getBySelLike('transaction-item').should('have.length.greaterThan', 0);

    // Switch back to the "Everyone" tab
    cy.getBySel('nav-public-tab').click();
    cy.getBySel('nav-public-tab').should('have.attr', 'aria-selected', 'true');
    cy.getBySelLike('transaction-item').should('have.length.greaterThan', 0);
  });

  // ------------------------------------------------------------
  // 3. Pagination – next page
  // ------------------------------------------------------------
  it('loads the next page of the personal feed', () => {
    loginAndVisit();

    // Go to the personal feed first
    cy.getBySel('nav-personal-tab').click();

    // Capture the number of items on the first page
    cy.getBySelLike('transaction-item').then(($items) => {
      const firstPageCount = $items.length;

      // Load the second page using the custom command
      cy.nextTransactionFeedPage('transactionPersonalListMachine', 2);

      // After the page change, the list skeleton should disappear
      cy.getBySel('list-skeleton').should('not.be.visible');

      // The number of items on the second page should be the same or less
      cy.getBySelLike('transaction-item').should('have.length.lte', firstPageCount);
    });
  });

  // ------------------------------------------------------------
  // 4. Date range filter
  // ------------------------------------------------------------
  it('filters transactions by a date range', () => {
    loginAndVisit();

    // Pick a date range that is guaranteed to have data
    const start = new Date();
    start.setDate(start.getDate() - 30);
    const end = new Date();

    cy.pickDateRange(start, end);

    // After applying the filter, the list skeleton should disappear
    cy.getBySel('list-skeleton').should('not.be.visible');

    // All displayed transactions should fall within the selected range
    cy.getBySelLike('transaction-item').each(($el) => {
      const dateText = $el.find('[data-test="transaction-date"]').text();
      const txDate = new Date(dateText);
      expect(txDate).to.be.within(start, end);
    });
  });

  // ------------------------------------------------------------
  // 5. Amount range filter
  // ------------------------------------------------------------
  it('filters transactions by an amount range', () => {
    loginAndVisit();

    // Set an amount range that is likely to match some transactions
    cy.setTransactionAmountRange(10, 50);

    // After applying the filter, the list skeleton should disappear
    cy.getBySel('list-skeleton').should('not.be.visible');

    // All displayed transactions should have amounts within the range
    cy.getBySelLike('transaction-item').each(($el) => {
      const amountText = $el.find('[data-test="transaction-amount"]').text();
      const amount = parseFloat(amountText.replace(/[^0-9.-]+/g, ''));
      expect(amount).to.be.within(10, 50);
    });
  });

  // ------------------------------------------------------------
  // 6. Mobile viewport – navigation drawer
  // ------------------------------------------------------------
  it('opens and closes the navigation drawer on mobile', () => {
    // Set a mobile viewport
    cy.viewport(400, 800);

    loginAndVisit();

    // The sidenav toggle should be visible on mobile
    cy.getBySel('sidenav-toggle').should('be.visible').click();

    // The drawer should open and display the username
    cy.getBySel('sidenav-username').contains(defaultUser.username);

    // Close the drawer
    cy.getBySel('sidenav-toggle').click({ force: true });

    // The drawer should be closed
    cy.getBySel('sidenav-username').should('not.be.visible');
  });

  // ------------------------------------------------------------
  // 7. Switching users via the UI
  // ------------------------------------------------------------
  it('allows switching between users from the UI', () => {
    loginAndVisit();

    // Switch to the other user
    cy.switchUser(otherUser.username);

    // Verify that the new user's transactions are displayed
    cy.getBySelLike('transaction-item').should('have.length.greaterThan', 0);
  });
});
