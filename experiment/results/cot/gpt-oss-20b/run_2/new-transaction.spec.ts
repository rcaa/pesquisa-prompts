/// <reference types="cypress" />

// cypress/tests/ui/new-transaction.spec.ts
// Cypress 5.4.0 – TypeScript test suite for the New Transaction feature

describe('New Transaction', () => {
  const apiUrl = Cypress.env('apiUrl');

  // ------------------------------------------------------------------
  // Helpers
  // ------------------------------------------------------------------
  const getUserByUsername = (username: string) =>
    cy.database('find', 'users', { username });

  // ------------------------------------------------------------------
  // Test data setup
  // ------------------------------------------------------------------
  before(() => {
    // Seed the database once for the whole suite
    cy.task('db:seed');
  });

  beforeEach(() => {
    // Login as the first test user (seeded data contains a user with username 'user1')
    cy.login('user1', Cypress.env('defaultPassword'));
  });

  // ------------------------------------------------------------------
  // Test cases
  // ------------------------------------------------------------------
  it('creates a payment transaction successfully', () => {
    // 1️⃣ Visit the new‑transaction page
    cy.visit('/transaction/new');

    // 2️⃣ Search for a contact
    cy.getBySel('user-list-search-input')
      .type('john')
      .should('have.value', 'john');

    // 3️⃣ Select the first matching user
    cy.getBySelLike('user-list-item-')
      .first()
      .click();

    // 4️⃣ Fill the form
    cy.getBySel('transaction-create-amount-input')
      .type('100')
      .should('have.value', '100');

    cy.getBySel('transaction-create-description-input')
      .type('Test payment')
      .should('have.value', 'Test payment');

    // 5️⃣ Submit as a payment
    cy.getBySel('transaction-create-submit-payment').click();

    // 6️⃣ Verify the success snackbar
    cy.getBySel('snackbar')
      .should('be.visible')
      .and('contain', 'Transaction Submitted!');

    // 7️⃣ Verify the transaction appears in the list
    cy.visit('/transactions');
    cy.getBySelLike('transaction-item')
      .should('contain', 'Test payment')
      .and('contain', 'Paid $100.00');
  });

  it('creates a request transaction successfully', () => {
    cy.visit('/transaction/new');

    cy.getBySel('user-list-search-input')
      .type('jane')
      .should('have.value', 'jane');

    cy.getBySelLike('user-list-item-')
      .first()
      .click();

    cy.getBySel('transaction-create-amount-input')
      .type('50')
      .should('have.value', '50');

    cy.getBySel('transaction-create-description-input')
      .type('Request for lunch')
      .should('have.value', 'Request for lunch');

    cy.getBySel('transaction-create-submit-request').click();

    cy.getBySel('snackbar')
      .should('be.visible')
      .and('contain', 'Transaction Submitted!');

    cy.visit('/transactions');
    cy.getBySelLike('transaction-item')
      .should('contain', 'Request for lunch')
      .and('contain', 'Requested $50.00');
  });

  it('shows validation errors when required fields are missing', () => {
    cy.visit('/transaction/new');

    // Search and select a contact
    cy.getBySel('user-list-search-input')
      .type('john')
      .should('have.value', 'john');

    cy.getBySelLike('user-list-item-')
      .first()
      .click();

    // Leave amount empty and submit
    cy.getBySel('transaction-create-description-input')
      .type('Missing amount')
      .should('have.value', 'Missing amount');

    cy.getBySel('transaction-create-submit-payment').click();

    // Amount error
    cy.getBySel('transaction-create-amount-input')
      .parent()
      .find('.MuiFormHelperText-root')
      .should('contain', 'Please enter a valid amount');

    // Description error when empty
    cy.getBySel('transaction-create-description-input')
      .clear()
      .should('have.value', '');

    cy.getBySel('transaction-create-submit-payment').click();

    cy.getBySel('transaction-create-description-input')
      .parent()
      .find('.MuiFormHelperText-root')
      .should('contain', 'Please enter a note');
  });

  it('updates the user balance after a payment', () => {
    // Get the current balance before the transaction
    cy.visit('/transactions');
    cy.getBySel('balance-amount')
      .invoke('text')
      .then((balanceText) => {
        const initialBalance = parseFloat(balanceText.replace(/[^0-9.-]+/g, ''));

        // Create a payment of $20
        cy.visit('/transaction/new');
        cy.getBySel('user-list-search-input')
          .type('john')
          .should('have.value', 'john');

        cy.getBySelLike('user-list-item-')
          .first()
          .click();

        cy.getBySel('transaction-create-amount-input')
          .type('20')
          .should('have.value', '20');

        cy.getBySel('transaction-create-description-input')
          .type('Balance test')
          .should('have.value', 'Balance test');

        cy.getBySel('transaction-create-submit-payment').click();

        cy.getBySel('snackbar')
          .should('be.visible')
          .and('contain', 'Transaction Submitted!');

        // Verify the new balance
        cy.visit('/transactions');
        cy.getBySel('balance-amount')
          .invoke('text')
          .should((newBalanceText) => {
            const newBalance = parseFloat(newBalanceText.replace(/[^0-9.-]+/g, ''));
            expect(newBalance).to.eq(initialBalance - 20);
          });
      });
  });
});
