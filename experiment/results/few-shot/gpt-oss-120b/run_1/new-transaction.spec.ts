/// <reference types="cypress" />

/**
 * New Transaction feature tests for Cypress Real World App
 *
 * Covers:
 *  - Contact search & selection
 *  - Payment & request transaction flows
 *  - Form validation (required fields, button disabled)
 *  - Persistence verification via backend test‑data API
 */

describe('New Transaction', () => {
  const userA = 'testuser1';
  const userB = 'testuser2';
  const password = Cypress.env('defaultPassword');

  beforeEach(() => {
    // Reset & seed the in‑memory DB
    cy.task('db:seed');

    // Log in via the UI (ensures auth service state is correct)
    cy.login(userA, password);

    // Prepare network spies
    cy.server();
    cy.route('POST', '/transactions').as('createTransaction');

    // Navigate to the transaction creation page
    cy.visit('/transaction/new');
  });

  it('creates a payment transaction successfully', () => {
    // ---- Step 1: Search & select a contact ----
    cy.getBySel('user-list-search-input')
      .clear()
      .type(userB);

    // Wait for the users list to be filtered (the UI debounces the request)
    cy.getBySelLike('user-list-item-')
      .first()
      .should('contain', userB)
      .click();

    // ---- Step 2: Fill transaction form ----
    // Verify we are on step two (amount input is visible)
    cy.getBySel('transaction-create-amount-input').should('be.visible');

    // Fill amount and description
    const amount = '50';
    const description = 'Lunch with friends';
    cy.getBySel('transaction-create-amount-input')
      .clear()
      .type(amount);
    cy.getBySel('transaction-create-description-input')
      .clear()
      .type(description);

    // Submit as a payment
    cy.getBySel('transaction-create-submit-payment')
      .should('not.be.disabled')
      .click();

    // ---- Network & backend verification ----
    cy.wait('@createTransaction')
      .its('status')
      .should('eq', 200);

    // Verify the transaction exists in the seeded DB
    cy.task('find:database', {
      entity: 'transactions',
      query: { description },
    }).then((tx: any) => {
      expect(tx).to.have.property('description', description);
      expect(tx).to.have.property('amount', Number(amount));
      expect(tx).to.have.property('transactionType', 'payment');
    });

    // ---- Step 3: Confirmation screen ----
    cy.getBySel('new-transaction-return-to-transactions')
      .should('be.visible');

    // The confirmation text should contain the formatted amount and description
    cy.contains(`Paid $${Number(amount).toFixed(2)}`).should('be.visible');
    cy.contains(description).should('be.visible');

    // Return to the transaction list and verify the new entry appears
    cy.getBySel('new-transaction-return-to-transactions').click();
    cy.getBySelLike('transaction-item')
      .first()
      .should('contain', description)
      .and('contain', `$${Number(amount).toFixed(2)}`);
  });

  it('creates a request transaction successfully', () => {
    // ---- Step 1: Search & select a contact ----
    cy.getBySel('user-list-search-input')
      .clear()
      .type(userB);
    cy.getBySelLike('user-list-item-')
      .first()
      .should('contain', userB)
      .click();

    // ---- Step 2: Fill transaction form ----
    const amount = '30';
    const description = 'Movie tickets';
    cy.getBySel('transaction-create-amount-input')
      .clear()
      .type(amount);
    cy.getBySel('transaction-create-description-input')
      .clear()
      .type(description);

    // Submit as a request
    cy.getBySel('transaction-create-submit-request')
      .should('not.be.disabled')
      .click();

    // ---- Network & backend verification ----
    cy.wait('@createTransaction')
      .its('status')
      .should('eq', 200);

    cy.task('find:database', {
      entity: 'transactions',
      query: { description },
    }).then((tx: any) => {
      expect(tx).to.have.property('description', description);
      expect(tx).to.have.property('amount', Number(amount));
      expect(tx).to.have.property('transactionType', 'request');
    });

    // ---- Step 3: Confirmation screen ----
    cy.getBySel('new-transaction-return-to-transactions')
      .should('be.visible');
    cy.contains(`Requested $${Number(amount).toFixed(2)}`).should('be.visible');
    cy.contains(description).should('be.visible');
  });

  it('disables submit buttons and shows validation errors when required fields are missing', () => {
    // ---- Step 1: Select a contact (no need to type, pick the first one) ----
    cy.getBySelLike('user-list-item-')
      .first()
      .click();

    // Buttons should be disabled initially because the form is empty
    cy.getBySel('transaction-create-submit-payment')
      .should('be.disabled');
    cy.getBySel('transaction-create-submit-request')
      .should('be.disabled');

    // Focus amount field and blur without entering a value to trigger validation UI
    cy.getBySel('transaction-create-amount-input')
      .focus()
      .blur();

    // The amount field should now display a validation error
    cy.get('[data-test=transaction-create-amount-input]')
      .parent()
      .should('contain', 'Please enter a valid amount');

    // Fill only the amount, leave description empty – buttons stay disabled
    cy.getBySel('transaction-create-amount-input')
      .type('10');
    cy.getBySel('transaction-create-submit-payment')
      .should('be.disabled');

    // Now fill description – buttons become enabled
    cy.getBySel('transaction-create-description-input')
      .type('Coffee');
    cy.getBySel('transaction-create-submit-payment')
      .should('not.be.disabled');
  });
});
