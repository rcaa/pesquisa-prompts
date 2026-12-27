/// <reference types="cypress" />

// cypress/tests/ui/transaction-feeds.spec.ts
// ------------------------------------------------------------
// Cypress acceptance tests for the Transaction Feeds feature
// ------------------------------------------------------------

describe('Transaction Feeds', () => {
  const username = 'testuser';
  const password = Cypress.env('defaultPassword') || 'password';

  // ------------------------------------------------------------------
  // Setup: seed the database and log in before each test
  // ------------------------------------------------------------------
  beforeEach(() => {
    // Seed the database
    cy.task('db:seed');

    // Log in via the UI (ensures cookies/session are set)
    cy.login(username, password);
  });

  // ------------------------------------------------------------------
  // Helper: navigate to a feed tab
  // ------------------------------------------------------------------
  const goToTab = (tabDataTest: string) => {
    cy.getBySel('nav-transaction-tabs').within(() => {
      cy.getBySel(tabDataTest).click();
    });
  };

  // ------------------------------------------------------------------
  // 1. Public feed – should display at least one transaction
  // ------------------------------------------------------------------
  it('shows public transactions', () => {
    goToTab('nav-public-tab');

    // Wait for the list to load
    cy.getBySel('list-skeleton').should('not.be.visible');

    // There should be at least one transaction item
    cy.getBySelLike('transaction-item')
      .should('have.length.greaterThan', 0)
      .first()
      .within(() => {
        cy.getBySel('transaction-like-count').should('exist');
        cy.getBySel('transaction-comment-count').should('exist');
      });
  });

  // ------------------------------------------------------------------
  // 2. Contacts feed – only transactions with contacts should appear
  // ------------------------------------------------------------------
  it('shows contacts transactions', () => {
    goToTab('nav-contacts-tab');

    cy.getBySel('list-skeleton').should('not.be.visible');

    cy.getBySelLike('transaction-item')
      .should('have.length.greaterThan', 0)
      .each(($el) => {
        // The avatar badge should indicate a contact (we assume the badge is present)
        cy.wrap($el).find('[data-test="transaction-item-"]').should('exist');
      });
  });

  // ------------------------------------------------------------------
  // 3. Personal feed – only the current user’s transactions
  // ------------------------------------------------------------------
  it('shows personal transactions', () => {
    goToTab('nav-personal-tab');

    cy.getBySel('list-skeleton').should('not.be.visible');

    cy.getBySelLike('transaction-item')
      .should('have.length.greaterThan', 0)
      .each(($el) => {
        // The transaction title should contain the user’s name
        cy.wrap($el).find('[data-test="transaction-title"]').should('contain.text', username);
      });
  });

  // ------------------------------------------------------------------
  // 4. Pagination – fetch the second page of the personal feed
  // ------------------------------------------------------------------
  it('paginates personal feed', () => {
    goToTab('nav-personal-tab');

    cy.getBySel('list-skeleton').should('not.be.visible');

    // Use the custom command to fetch the next page via the service
    cy.nextTransactionFeedPage('transactionPersonalListService', 2);

    // After fetching, the list should still be visible and contain items
    cy.getBySelLike('transaction-item')
      .should('have.length.greaterThan', 0);
  });

  // ------------------------------------------------------------------
  // 5. Date range filter – pick a range and verify the filter button updates
  // ------------------------------------------------------------------
  it('filters transactions by date range', () => {
    goToTab('nav-personal-tab');

    cy.getBySel('list-skeleton').should('not.be.visible');

    const start = new Date();
    start.setDate(start.getDate() - 7); // 7 days ago
    const end = new Date();

    cy.pickDateRange(start, end);

    // The filter button should now display the selected range
    cy.getBySel('transaction-list-filter-date-range-button')
      .should('contain.text', 'Date:');

    // The list should still be populated
    cy.getBySelLike('transaction-item')
      .should('have.length.greaterThan', 0);
  });

  // ------------------------------------------------------------------
  // 6. Amount range filter – set a range and verify the filter button updates
  // ------------------------------------------------------------------
  it('filters transactions by amount range', () => {
    goToTab
