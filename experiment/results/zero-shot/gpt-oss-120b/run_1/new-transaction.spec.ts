/// <reference types="cypress" />

/**
 * New Transaction feature tests
 *
 * Covers:
 *  - Selecting a contact (search & list)
 *  - Creating a payment transaction
 *  - Creating a request transaction
 *  - Form validation (required amount & description)
 *  - Confirmation step UI
 *  - Transaction appears in the feed after creation
 */

describe('New Transaction', () => {
  const senderUsername = 'testuser1';
  const receiverUsername = 'testuser2';
  const defaultPassword = Cypress.env('defaultPassword');

  /**
   * Seed the database once for the whole suite.
   */
  before(() => {
    cy.task('db:seed');
  });

  /**
   * Log in before each test and ensure we start from the home page.
   */
  beforeEach(() => {
    cy.login(senderUsername, defaultPassword);
    cy.visit('/');
    // make sure the transaction feed is loaded
    cy.getBySelLike('transaction-item').should('exist');
  });

  /**
   * Helper to open the New Transaction flow and select a contact.
   */
  const openNewTransactionAndSelectContact = () => {
    // open the new‑transaction modal / page
    cy.getBySel('new-transaction-fab').click();

    // step 1 – search for the receiver
    cy.getBySel('user-list-search-input')
      .clear()
      .type(receiverUsername, { delay: 50 });

    // the list is filtered; pick the first matching item
    cy.get(`[data-test^="user-list-item-"]`).first().click();

    // now we should be on step two (payment form)
    cy.getBySel('transaction-create-form').should('be.visible');
  };

  it('creates a payment transaction successfully', () => {
    openNewTransactionAndSelectContact();

    // fill out the payment form
    const amount = '25';
    const description = 'Lunch with friends';

    cy.getBySel('transaction-create-amount-input')
      .clear()
      .type(amount);

    cy.getBySel('transaction-create-description-input')
      .clear()
      .type(description);

    // submit as a payment
    cy.getBySel('transaction-create-submit-payment')
      .should('not.be.disabled')
      .click();

    // step three – confirmation
    cy.getBySel('new-transaction-create-another-transaction')
      .should('be.visible');

    // verify the details displayed match the submitted data
    cy.contains(`Paid $${Number(amount).toFixed(2)} for ${description}`)
      .should('be.visible');

    // return to the transaction feed
    cy.getBySel('new-transaction-return-to-transactions')
      .click();

    // the newly created transaction should appear in the feed
    cy.getBySelLike('transaction-item')
      .contains(description)
      .should('be.visible');

    cy.getBySelLike('transaction-item')
      .contains(`$${Number(amount).toFixed(2)}`)
      .should('be.visible');
  });

  it('creates a request transaction successfully', () => {
    openNewTransactionAndSelectContact();

    // fill out the request form
    const amount = '13.5';
    const description = 'Coffee reimbursement';

    cy.getBySel('transaction-create-amount-input')
      .clear()
      .type(amount);

    cy.getBySel('transaction-create-description-input')
      .clear()
      .type(description);

    // submit as a request
    cy.getBySel('transaction-create-submit-request')
      .should('not.be.disabled')
      .click();

    // step three – confirmation
    cy.getBySel('new-transaction-create-another-transaction')
      .should('be.visible');

    // verify the details displayed match the submitted data
    cy.contains(`Requested $${Number(amount).toFixed(2)} for ${description}`)
      .should('be.visible');

    // return to the transaction feed
    cy.getBySel('new-transaction-return-to-transactions')
      .click();

    // the newly created request should appear in the feed
    cy.getBySelLike('transaction-item')
      .contains(description)
      .should('be.visible');

    cy.getBySelLike('transaction-item')
      .contains(`$${Number(amount).toFixed(2)}`)
      .should('be.visible');
  });

  it('validates required fields in the transaction form', () => {
    openNewTransactionAndSelectContact();

    // At first both buttons should be disabled because the form is empty
    cy.getBySel('transaction-create-submit-payment')
      .should('be.disabled');
    cy.getBySel('transaction-create-submit-request')
      .should('be.disabled');

    // Enter only amount – still disabled
    cy.getBySel('transaction-create-amount-input')
      .clear()
      .type('10');
    cy.getBySel('transaction-create-submit-payment')
      .should('be.disabled');
    cy.getBySel('transaction-create-submit-request')
      .should('be.disabled');

    // Enter description – now buttons become enabled
    cy.getBySel('transaction-create-description-input')
      .clear()
      .type('Test description');
    cy.getBySel('transaction-create-submit-payment')
      .should('not.be.disabled');
    cy.getBySel('transaction-create-submit-request')
      .should('not.be.disabled');

    // Clear amount again – buttons should disable again
    cy.getBySel('transaction-create-amount-input')
      .clear();
    cy.getBySel('transaction-create-submit-payment')
      .should('be.disabled');
    cy.getBySel('transaction-create-submit-request')
      .should('be.disabled');
  });
});
