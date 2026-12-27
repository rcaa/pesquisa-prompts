/// <reference types="cypress" />

// cypress/tests/ui/transaction-feeds.spec.ts
// Cypress 5.4.0 – Transaction Feeds acceptance tests

describe('Transaction Feeds', () => {
  const username = 'user1';
  const password = Cypress.env('defaultPassword');

  before(() => {
    // Seed the database once for the whole suite
    cy.task('db:seed');
  });

  beforeEach(() => {
    // Login before each test
    cy.login(username, password);
  });

  /**
   * Helper to assert that at least one transaction item is visible
   */
  const expectTransactionsVisible = () => {
    cy.getBySel('transaction-item')
      .should('be.visible')
      .and('have.length.greaterThan', 0);
  };

  it('should load the public feed and display transactions', () => {
    cy.getBySel('nav-public-tab').click();
    cy.getBySel('transaction-item').should('have.length.greaterThan', 0);
  });

  it('should navigate to the contacts feed and display transactions', () => {
    cy.getBySel('nav-contacts-tab').click();
    cy.getBySel('transaction-item').should('have.length.greaterThan', 0);
  });

  it('should navigate to the personal feed and display transactions', () => {
    cy.getBySel('nav-personal-tab').click();
    cy.getBySel('transaction-item').should('have.length.greaterThan', 0);
  });

  it('should paginate the transaction feed', () => {
    cy.getBySel('nav-public-tab').click();
    expectTransactionsVisible();

    // Go to the next page using the XState service
    cy.nextTransactionFeedPage('transactionListService', 2);

    // After pagination we should still see items
    expectTransactionsVisible();
  });

  it('should filter transactions by amount range', () => {
    cy.getBySel('nav-public-tab').click();
    expectTransactionsVisible();

    // Set amount range to $10 – $20
    cy.setTransactionAmountRange(10, 20);

    // The filter button should reflect the new range
    cy.getBySel('transaction-list-filter-amount-range-button')
      .should('contain.text', 'Amount: $10.00 - $20.00');

    // The list should still contain items
    expectTransactionsVisible();

    // Clear the amount filter
    cy.getBySel('transaction-list-filter-amount-clear-button').click();

    // Button text should revert to default
    cy.getBySel('transaction-list-filter-amount-range-button')
      .should('contain.text', 'Amount: $0.00 - $100.00');

    // Items should still be visible
    expectTransactionsVisible();
  });

  it('should filter transactions by date range', () => {
    cy.getBySel('nav-public-tab').click();
    expectTransactionsVisible();

    const start = new Date('2021-01-01');
    const end = new Date('2021-01-31');

    // Pick a date range
    cy.pickDateRange(start, end);

    // The filter button should show the selected dates
    cy.getBySel('transaction-list-filter-date-range-button')
      .should('contain.text', 'Date: Jan, 1 2021 - Jan, 31 2021');

    // The list should still contain items
    expectTransactionsVisible();

    // Clear the date filter
    cy.getBySel('transaction-list-filter-date-clear-button').click();

    // Button text should revert to "Date: ALL"
    cy.getBySel('transaction-list-filter-date-range-button')
      .should('contain.text', 'Date: ALL');

    // Items should still be visible
    expectTransactionsVisible();
  });

  it('should work correctly on mobile viewport', () => {
    // Resize to a mobile width
    cy.viewport(360, 640);

    cy.getBySel('nav-public-tab').click();
    expectTransactionsVisible();

    // Open the amount filter popover (should be a drawer on mobile)
    cy.getBySel('transaction-list-filter-amount-range-button').click();

    // Drawer should be visible
    cy.getBySel('amount-range-filter-drawer').should('be.visible');

    // Close the drawer
    cy.getBySel('amount-range-filter-drawer-close').click();

    // Back to desktop width
    cy.viewport(1280, 1000);
  });
});
