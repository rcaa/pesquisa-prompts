/// <reference types="cypress" />

// cypress/tests/ui/new-transaction.spec.ts
// Cypress 5.4.0 – TypeScript test for the New Transaction feature

describe('New Transaction Flow', () => {
  const defaultPassword = Cypress.env('defaultPassword') as string;

  // Seed the database and log in before each test
  beforeEach(() => {
    cy.task('db:seed');
    cy.login('alice', defaultPassword);
    cy.visit('/transaction/new');
  });

  /**
   * Helper to finish the transaction form
   * @param type 'payment' | 'request'
   */
  const submitTransaction = (type: 'payment' | 'request') => {
    // Amount – use a realistic value
    cy.getBySel('transaction-create-amount-input').type('123.45');
    // Description
    cy.getBySel('transaction-create-description-input').type('Test transaction');
    // Click the appropriate button
    const buttonSel =
      type === 'payment'
        ? 'transaction-create-submit-payment'
        : 'transaction-create-submit-request';
    cy.getBySel(buttonSel).click();
  };

  it('creates a payment transaction successfully', () => {
    // Search for a contact
    cy.getBySel('user-list-search-input').type('bob');
    cy.getBySelLike('user-list-item-').first().click();

    // Submit payment
    submitTransaction('payment');

    // Snackbar should appear
    cy.getBySel('snackbar')
      .should('be.visible')
      .and('contain.text', 'Transaction Submitted!');

    // After submission we are on the step three screen
    cy.getBySel('new-transaction-return-to-transactions')
      .should('be.visible')
      .click();

    // Verify the transaction appears in the list
    cy.getBySelLike('transaction-item')
      .should('contain.text', 'Paid')
      .and('contain.text', '123.45')
      .and('contain.text', 'Test transaction');
  });

  it('creates a request transaction successfully', () => {
    // Search for a contact
    cy.getBySel('user-list-search-input').type('charlie');
    cy.getBySelLike('user-list-item-').first().click();

    // Submit request
    submitTransaction('request');

    // Snackbar should appear
    cy.getBySel('snackbar')
      .should('be.visible')
      .and('contain.text', 'Transaction Submitted!');

    // Verify the transaction appears in the list
    cy.getBySelLike('transaction-item')
      .should('contain.text', 'Requested')
      .and('contain.text', '123.45')
      .and('contain.text', 'Test transaction');
  });

  it('shows validation errors when fields are empty', () => {
    // Search and select a contact
    cy.getBySel('user-list-search-input').type('bob');
    cy.getBySelLike('user-list-item-').first().click();

    // Leave amount empty and submit
    cy.getBySel('transaction-create-description-input').type('Missing amount');
    cy.getBySel('transaction-create-submit-payment').click();

    // Amount error should be shown
    cy.getBySel('transaction-create-amount-input')
      .parent()
      .find('.MuiFormHelperText-root')
      .should('contain.text', 'Please enter a valid amount');

    // Now fill amount but leave description empty
    cy.getBySel('transaction-create-amount-input')
      .parent()
      .find('input')
      .clear()
      .type('50');
    cy.getBySel('transaction-create-submit-payment').click();

    // Description error should be shown
    cy.getBySel('transaction-create-description-input')
      .parent()
      .find('.MuiFormHelperText-root')
      .should('contain.text', 'Please enter a note');
  });

  it('filters users by search query', () => {
    // Initially list should contain at least 3 users
    cy.getBySelLike('user-list-item-').its('length').should('be.gte', 3);

    // Search for a specific username
    cy.getBySel('user-list-search-input').type('alice');
    cy.getBySelLike('user-list-item-').should('have.length', 1);
    cy.getBySelLike('user-list-item-').first().should('contain.text', 'alice');

    // Clear search and ensure list restores
    cy.getBySel('user-list-search-input').clear();
    cy.getBySelLike('user-list-item-').its('length').should('be.gte', 3);
  });
});
